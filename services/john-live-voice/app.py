"""John's live voice for Ask: speaks one sentence at a time.

POST /speech   {"text": "<one sentence>"}  -> 24 kHz mono 16-bit PCM, streamed as soon as the first chunk is ready
GET  /health                                -> {"voice": "john", "ready": true, ...}
GET  /recording, POST /recording            -> adds John's recording once, before the voice can start

Speech: ZONOS3-Mini (Zyphra, Apache-2.0) through its native ggml server, on the CPU, as a child process on 127.0.0.1
only. John's voice is a speaker embedding computed from the owner's recording of John. That recording lives only in the
service's private storage; the one accepted is named by its SHA-256, so no other voice can be put in John's place.
Nothing else is stored: text and audio live only for the request that carries them.
"""
from __future__ import annotations

import asyncio
import base64
import hashlib
import hmac
import json
import logging
import os
import subprocess
import time
from contextlib import asynccontextmanager
from pathlib import Path

import httpx
import numpy as np
import soxr
from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse, JSONResponse, StreamingResponse

log = logging.getLogger("john-live-voice")
logging.basicConfig(level=os.environ.get("LOG_LEVEL", "INFO"), format="%(asctime)s %(levelname)s %(message)s")

MODELS = Path(os.environ.get("JOHN_MODELS_DIR", "/models"))
ENGINE_BIN = os.environ.get("JOHN_ENGINE_BIN", "/opt/zonos3/zonos3-server")
ENGINE_PORT = int(os.environ.get("JOHN_ENGINE_PORT", "1919"))
ENGINE_URL = f"http://127.0.0.1:{ENGINE_PORT}"
PRIVATE = Path(os.environ.get("JOHN_PRIVATE_DIR", "/private"))
RECORDING = PRIVATE / "john-reference.wav"
EMBEDDING = PRIVATE / "john-embedding.npy"
RECORDING_SHA256 = "dc99a70a38f55eac2a8d3fc8fb8fd54b05e73490133750c7632a3966fd86663b"
SPK_ENCODER = [os.environ.get("JOHN_SPK_ENCODER", "/opt/zonos3/spk-encoder-cli"), str(MODELS / "spk-encoder.gguf")]

# The variable keeps the name it has on the server that John shares with Kelly, so switching back needs no change there.
TOKEN = os.environ.get("JOHN_LIVE_VOICE_TOKEN") or os.environ.get("KELLY_LIVE_VOICE_TOKEN", "")
# Syntheses run side by side inside the engine (continuous batching); more requests wait their turn, first come first
# served. Past the waiting limit a request is told the voice is busy instead of waiting without end.
SPEECH_SLOTS = int(os.environ.get("JOHN_SPEECH_SLOTS") or os.environ.get("KELLY_SPEECH_SLOTS", "2"))
SPEECH_QUEUE = int(os.environ.get("JOHN_SPEECH_QUEUE", "24"))
def usable_cpus() -> int:
    """CPUs this container may use: the CPU quota of its cgroup when there is one (hosting platforms limit containers
    with a quota, while os.cpu_count() reports every core of the host), else the CPUs it is allowed to run on."""
    n = len(os.sched_getaffinity(0)) if hasattr(os, "sched_getaffinity") else (os.cpu_count() or 4)
    try:
        quota, period = Path("/sys/fs/cgroup/cpu.max").read_text().split()[:2]
        if quota != "max":
            n = min(n, max(1, int(int(quota) / int(period))))
    except (OSError, ValueError):
        pass
    return n


THREADS = int(os.environ.get("JOHN_THREADS", str(usable_cpus())))
# Keep the service (and the engine it starts) on THREADS CPUs. Under a CPU quota on a many-core host, worker threads
# spread over every core use up the quota early in each scheduling period and the whole container is then paused
# until the next one; on exactly as many cores as the quota allows, that cannot happen.
if hasattr(os, "sched_getaffinity") and len(os.sched_getaffinity(0)) > THREADS:
    os.sched_setaffinity(0, sorted(os.sched_getaffinity(0))[:THREADS])
LOUDNESS = float(os.environ.get("JOHN_LOUDNESS_LUFS", "-25.8"))  # the recording's own loudness
RATE = os.environ.get("JOHN_SPEAKING_RATE", "")  # unset: the engine's own pace
KEEP_WARM_S = float(os.environ.get("JOHN_KEEP_WARM_SECONDS", "120"))
MAX_TEXT = 600           # characters: one sentence, generously
OUT_RATE = 24000
ENGINE_RATE = 44100       # the engine streams float32 little-endian mono PCM at 44.1 kHz


class Turnstile:
    """A first-come, first-served gate with a bounded queue (asyncio.Semaphore wakes waiters in FIFO order)."""

    def __init__(self, slots: int, queue: int):
        self.sem = asyncio.Semaphore(slots)
        self.limit = slots + queue
        self.inside = 0

    def full(self) -> bool:
        return self.inside >= self.limit

    async def enter(self) -> None:
        self.inside += 1
        try:
            await self.sem.acquire()
        except BaseException:
            self.inside -= 1
            raise

    def leave(self) -> None:
        self.sem.release()
        self.inside -= 1


class State:
    last_used = 0.0
    ready_speech = False
    engine: subprocess.Popen | None = None
    client: httpx.AsyncClient | None = None
    voice_b64 = ""
    starting: asyncio.Task | None = None
    speech_gate: Turnstile


S = State()


def authorized(request: Request) -> bool:
    if not TOKEN:
        return True
    given = request.headers.get("authorization", "")
    return hmac.compare_digest(given.encode(), f"Bearer {TOKEN}".encode())


def engine_body(text: str) -> dict:
    return {
        "text": text,
        "language": "en_us",
        "stream": True,
        "speaker_embedding_base64": S.voice_b64,
        "speaker_mode": "embedding",
        "condition_values": {"loudness": LOUDNESS, **({"speaking_rate": float(RATE)} if RATE else {})},
    }


async def engine_stream(text: str):
    """Yields 24 kHz mono int16 PCM bytes for one sentence, as the engine produces it."""
    rs = soxr.ResampleStream(ENGINE_RATE, OUT_RATE, 1, dtype="float32", quality="HQ")
    # The high-quality filter holds back its first ~1500 input samples. The engine's first chunk is only 1470 samples,
    # so without this the first audio would wait for the engine's second chunk (0.3-0.7 s later). 23 ms of leading
    # silence lets the first chunk through at once.
    rs.resample_chunk(np.zeros(1024, dtype=np.float32))
    rest = b""
    async with S.client.stream("POST", f"{ENGINE_URL}/v2/generate", json=engine_body(text), timeout=httpx.Timeout(120, connect=5)) as reply:
        if reply.status_code != 200:
            detail = (await reply.aread())[:300]
            raise RuntimeError(f"engine answered {reply.status_code}: {detail!r}")
        async for chunk in reply.aiter_raw():
            buf = rest + chunk
            cut = len(buf) // 4 * 4
            rest = buf[cut:]
            if not cut:
                continue
            y = rs.resample_chunk(np.frombuffer(buf[:cut], dtype="<f4"))
            if y.size:
                yield (np.clip(y, -1.0, 1.0) * 32767.0).astype("<i2").tobytes()
    y = rs.resample_chunk(np.zeros(0, dtype=np.float32), last=True)
    if y.size:
        yield (np.clip(y, -1.0, 1.0) * 32767.0).astype("<i2").tobytes()


def start_engine() -> subprocess.Popen:
    backbone = MODELS / "zonos" / "backbone-ptq.gguf"
    args = [ENGINE_BIN, str(backbone), "--cpu", "--host", "127.0.0.1", "--port", str(ENGINE_PORT),
            "--batch", str(max(2, SPEECH_SLOTS + 1)), "--zac-threads", str(max(1, SPEECH_SLOTS)),
            "--tts-default-voices-dir", ""]
    env = dict(os.environ)
    env.setdefault("ZONOS3_PREFIX_STREAM_FIRST_CHUNK_FRAMES", "1")
    # The backbone runs 4 threads; each decoder lane gets its share of the remaining cores. ggml worker threads spin
    # while they wait, so asking for more threads than there are cores slows every stream down.
    env.setdefault("ZAC_THREADS", str(max(1, (THREADS - 4) // max(1, SPEECH_SLOTS)) if THREADS > 4 else max(1, THREADS // max(1, SPEECH_SLOTS))))
    # OpenBLAS (the decoders' matrix products) would otherwise start one thread per host core, not per usable CPU.
    env.setdefault("OPENBLAS_NUM_THREADS", env["ZAC_THREADS"])
    env.setdefault("OMP_NUM_THREADS", env["ZAC_THREADS"])
    log.info("starting speech engine on %d CPUs (decoder threads %s): %s", THREADS, env["ZAC_THREADS"], " ".join(args))
    return subprocess.Popen(args, env=env, stdin=subprocess.DEVNULL)


async def wait_for_engine(deadline_s: float = 600) -> None:
    t = time.time()
    while time.time() - t < deadline_s:
        if S.engine and S.engine.poll() is not None:
            raise RuntimeError(f"speech engine exited with {S.engine.returncode}")
        try:
            r = await S.client.get(f"{ENGINE_URL}/v2/capabilities", timeout=5)
            if r.status_code == 200:
                return
        except httpx.HTTPError:
            pass
        await asyncio.sleep(1)
    raise RuntimeError("speech engine did not start")


def make_embedding() -> None:
    part = EMBEDDING.with_suffix(".part.npy")
    subprocess.run([*SPK_ENCODER, "--audio", str(RECORDING), str(part), "--cpu"], check=True, stdin=subprocess.DEVNULL, timeout=300)
    part.replace(EMBEDDING)


def recording_present() -> bool:
    return RECORDING.is_file() and hashlib.sha256(RECORDING.read_bytes()).hexdigest() == RECORDING_SHA256


async def warm() -> None:
    """Loads and warms the engine so the first person gets the fast path. Waits for John's recording when it is missing."""
    if not recording_present():
        log.warning("John's recording has not been added yet")
        return
    if not EMBEDDING.is_file():
        await asyncio.get_running_loop().run_in_executor(None, make_embedding)
    S.voice_b64 = base64.b64encode(EMBEDDING.read_bytes()).decode()
    S.engine = start_engine()
    await wait_for_engine()
    for sentence in ("Hello, I am John.", "Ask me about your work, and I will show you where the answer comes from."):
        t = time.time()
        async for _ in engine_stream(sentence):
            pass
        log.info("speech warm-up %.2fs", time.time() - t)
    S.ready_speech = True
    S.last_used = time.time()
    log.info("ready")
    await keep_warm()


def start_warming() -> None:
    S.starting = asyncio.create_task(warm())
    S.starting.add_done_callback(lambda t: t.cancelled() or not t.exception() or log.error("warm-up failed: %r", t.exception()))


async def keep_warm() -> None:
    """An idle engine goes cold: the first request after 20 quiet minutes took 3.8 s to its first sound. A short
    sentence every two quiet minutes keeps it on the fast path, never while a person is being served."""
    while True:
        await asyncio.sleep(30)
        if time.time() - S.last_used < KEEP_WARM_S or S.speech_gate.inside:
            continue
        try:
            await S.speech_gate.enter()
            try:
                async for _ in engine_stream("Hello, I am here."):
                    pass
            finally:
                S.speech_gate.leave()
        except Exception as exc:  # noqa: BLE001 - the next real request reports any real failure
            log.warning("keep-warm failed: %s", exc)
        S.last_used = time.time()


@asynccontextmanager
async def lifespan(_: FastAPI):
    S.speech_gate = Turnstile(SPEECH_SLOTS, SPEECH_QUEUE)
    S.client = httpx.AsyncClient()
    start_warming()
    yield
    S.starting.cancel()
    if S.engine and S.engine.poll() is None:
        S.engine.terminate()
        try:
            S.engine.wait(10)
        except subprocess.TimeoutExpired:
            S.engine.kill()
    if S.client:
        await S.client.aclose()


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


def error(status: int, message: str) -> JSONResponse:
    return JSONResponse({"error": message}, status_code=status, headers={"Cache-Control": "no-store"})


@app.get("/health")
async def health():
    engine_alive = bool(S.engine and S.engine.poll() is None)
    ready = S.ready_speech and engine_alive
    return JSONResponse({"voice": "john", "ready": ready, "recording": recording_present()}, headers={"Cache-Control": "no-store"})


FORM = """<!doctype html><html lang="en"><title>John's recording</title><h1>Add John's recording</h1>
<form method="post" enctype="application/octet-stream"><p><label>Recording <input type="file" id="f"></label></p>
<p><button type="button" id="b">Add recording</button></p><p role="status" id="s"></p></form>
<script>document.getElementById("b").onclick = async () => { const s = document.getElementById("s"), f = document.getElementById("f").files[0];
if (!f) { s.textContent = "Choose the file first."; return; } s.textContent = "Sending";
const r = await fetch("/recording", { method: "POST", body: f }); s.textContent = (await r.json()).message; };</script></html>"""


@app.get("/recording")
async def recording_form():
    """Only until the recording is in place."""
    return error(404, "not found") if recording_present() else HTMLResponse(FORM, headers={"Cache-Control": "no-store"})


@app.post("/recording")
async def add_recording(request: Request):
    """Accepts exactly one file, the one whose SHA-256 is written above, so it needs no password."""
    if recording_present():
        return error(404, "not found")
    raw = b""
    async for part in request.stream():
        raw += part
        if len(raw) > 2_000_000:
            return JSONResponse({"message": "That file is too large."}, status_code=413)
    if hashlib.sha256(raw).hexdigest() != RECORDING_SHA256:
        return JSONResponse({"message": "That is not John's recording."}, status_code=422)
    part = RECORDING.with_suffix(".part")
    part.write_bytes(raw)
    part.replace(RECORDING)
    EMBEDDING.unlink(missing_ok=True)
    start_warming()
    return JSONResponse({"message": "Added. John is getting ready."})


@app.post("/speech")
async def speech(request: Request):
    if not authorized(request):
        return error(401, "unauthorized")
    body = await request.json() if request.headers.get("content-type", "").startswith("application/json") else None
    text = body.get("text") if isinstance(body, dict) else None
    if not isinstance(text, str) or not text.strip():
        return error(400, "text is required")
    text = " ".join(text.split())
    if len(text) > MAX_TEXT:
        return error(413, f"one sentence at a time (at most {MAX_TEXT} characters)")
    if not (S.ready_speech and S.engine and S.engine.poll() is None):
        return error(503, "John's voice is starting")
    if S.speech_gate.full():
        return error(429, "busy")
    await S.speech_gate.enter()
    S.last_used = started = time.time()
    stream = engine_stream(text)
    try:
        first = await stream.__anext__()
    except StopAsyncIteration:
        S.speech_gate.leave()
        return error(502, "no audio was produced")
    except Exception as exc:  # noqa: BLE001 - reported to the caller as a plain failure
        S.speech_gate.leave()
        log.warning("speech failed: %s", exc)
        return error(502, "John's voice could not read this")
    ttfb = time.time() - started

    async def body_stream():
        sent = len(first)
        try:
            yield first
            async for part in stream:
                sent += len(part)
                yield part
        finally:
            await stream.aclose()
            S.speech_gate.leave()
            log.info("speech chars=%d first=%.3fs total=%.3fs audio=%.2fs", len(text), ttfb, time.time() - started, sent / 2 / OUT_RATE)

    return StreamingResponse(body_stream(), media_type="audio/pcm;rate=24000", headers={
        "Cache-Control": "no-store", "X-Voice": "john", "X-Sample-Rate": str(OUT_RATE), "X-First-Audio-Ms": str(int(ttfb * 1000))})


@app.exception_handler(json.JSONDecodeError)
async def bad_json(_: Request, __: json.JSONDecodeError):
    return error(400, "send JSON")
