"""Kelly's live voice: speaks one sentence at a time in Kelly's voice and listens to one spoken utterance at a time.

POST /speech      {"text": "<one sentence>"}  -> 24 kHz mono 16-bit PCM, streamed as soon as the first chunk is ready
POST /transcribe  audio/wav (16 kHz mono)      -> {"text": "..."}
GET  /health                                   -> {"voice": "kelly", "ready": true, ...}

Speech: ZONOS3-Mini (Zyphra, Apache-2.0) through its native ggml server, run on the CPU as a child process on
127.0.0.1 only. Kelly's voice is a speaker embedding computed at image build time from her approved reference
(voice/kelly-reference.wav). Listening: NVIDIA Parakeet TDT 0.6B v2 (CC-BY-4.0), int8 ONNX, in process.
Nothing is stored: text, audio and transcripts live only for the request that carries them.
"""
from __future__ import annotations

import asyncio
import base64
import hmac
import io
import json
import logging
import os
import subprocess
import time
from contextlib import asynccontextmanager
from pathlib import Path

import httpx
import numpy as np
import soundfile as sf
import soxr
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse, Response, StreamingResponse

log = logging.getLogger("kelly-live-voice")
logging.basicConfig(level=os.environ.get("LOG_LEVEL", "INFO"), format="%(asctime)s %(levelname)s %(message)s")

HERE = Path(__file__).resolve().parent
MODELS = Path(os.environ.get("KELLY_MODELS_DIR", "/models"))
ENGINE_BIN = os.environ.get("KELLY_ENGINE_BIN", "/opt/zonos3/zonos3-server")
ENGINE_PORT = int(os.environ.get("KELLY_ENGINE_PORT", "1919"))
ENGINE_URL = f"http://127.0.0.1:{ENGINE_PORT}"
KELLY_EMBEDDING = Path(os.environ.get("KELLY_EMBEDDING", str(MODELS / "kelly" / "kelly-embedding.npy")))
ASR_DIR = Path(os.environ.get("KELLY_ASR_DIR", str(MODELS / "asr")))

TOKEN = os.environ.get("KELLY_LIVE_VOICE_TOKEN", "")
# Syntheses run side by side inside the engine (continuous batching); more requests wait their turn, first come first
# served. Past the waiting limit a request is told the voice is busy instead of waiting without end.
SPEECH_SLOTS = int(os.environ.get("KELLY_SPEECH_SLOTS", "2"))
SPEECH_QUEUE = int(os.environ.get("KELLY_SPEECH_QUEUE", "24"))
LISTEN_SLOTS = int(os.environ.get("KELLY_LISTEN_SLOTS", "2"))
LISTEN_QUEUE = int(os.environ.get("KELLY_LISTEN_QUEUE", "24"))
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


THREADS = int(os.environ.get("KELLY_THREADS", str(usable_cpus())))
# Keep the service (and the engine it starts) on THREADS CPUs. Under a CPU quota on a many-core host, worker threads
# spread over every core use up the quota early in each scheduling period and the whole container is then paused
# until the next one; on exactly as many cores as the quota allows, that cannot happen.
if hasattr(os, "sched_getaffinity") and len(os.sched_getaffinity(0)) > THREADS:
    os.sched_setaffinity(0, sorted(os.sched_getaffinity(0))[:THREADS])
ASR_THREADS = int(os.environ.get("KELLY_ASR_THREADS", "2"))
KELLY_LOUDNESS = float(os.environ.get("KELLY_LOUDNESS_LUFS", "-25.7"))
KELLY_RATE = float(os.environ.get("KELLY_SPEAKING_RATE", "15.6"))
KEEP_WARM_S = float(os.environ.get("KELLY_KEEP_WARM_SECONDS", "120"))
MAX_TEXT = 600           # characters: one sentence, generously
MAX_AUDIO_SECONDS = 30    # one utterance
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
    ready_listen = False
    engine: subprocess.Popen | None = None
    client: httpx.AsyncClient | None = None
    kelly_b64 = ""
    asr = None
    speech_gate: Turnstile
    listen_gate: Turnstile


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
        "speaker_embedding_base64": S.kelly_b64,
        "speaker_mode": "embedding",
        # Kelly's reference measures -25.7 LUFS and about 15.6 UTF-8 bytes of text per second; asking the engine for
        # the same loudness and pace brought its output closer to her (speaker match 0.778 -> 0.797 on six takes).
        "condition_values": {"loudness": KELLY_LOUDNESS, "speaking_rate": KELLY_RATE},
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


def load_asr():
    import onnx_asr
    import onnxruntime as ort

    so = ort.SessionOptions()
    so.intra_op_num_threads = ASR_THREADS
    so.inter_op_num_threads = 1
    return onnx_asr.load_model("nemo-parakeet-tdt-0.6b-v2", str(ASR_DIR), quantization="int8", sess_options=so)


async def warm() -> None:
    """Loads and warms both models so the first visitor gets the fast path."""
    S.client = httpx.AsyncClient()
    S.kelly_b64 = base64.b64encode(KELLY_EMBEDDING.read_bytes()).decode()
    S.engine = start_engine()
    await wait_for_engine()
    for sentence in ("Hello, I am Kelly.", "Ask me about any course, and I will show you where the answer comes from."):
        t = time.time()
        async for _ in engine_stream(sentence):
            pass
        log.info("speech warm-up %.2fs", time.time() - t)
    S.ready_speech = True
    loop = asyncio.get_running_loop()
    S.asr = await loop.run_in_executor(None, load_asr)
    probe, rate = sf.read(HERE / "voice" / "kelly-reference.wav", dtype="float32", frames=24000 * 5)
    probe = soxr.resample(probe, rate, 16000)
    for _ in range(2):
        t = time.time()
        text = await loop.run_in_executor(None, S.asr.recognize, probe)
        log.info("listening warm-up %.2fs: %s", time.time() - t, text)
    S.ready_listen = True
    S.last_used = time.time()
    log.info("ready")
    asyncio.create_task(keep_warm(probe))


async def keep_warm(probe) -> None:
    """After a quiet spell the first request was measured at 3.8 s to first audio (1.1 s for the second, then 0.3-0.5 s):
    the idle engine and its memory go cold. A short sentence and a short transcription every two quiet minutes keep
    both on the fast path. Never while a visitor is being served."""
    loop = asyncio.get_running_loop()
    while True:
        await asyncio.sleep(30)
        if time.time() - S.last_used < KEEP_WARM_S or S.speech_gate.inside or S.listen_gate.inside:
            continue
        try:
            await S.speech_gate.enter()
            try:
                async for _ in engine_stream("Hello, I am here."):
                    pass
            finally:
                S.speech_gate.leave()
            await S.listen_gate.enter()
            try:
                await loop.run_in_executor(None, S.asr.recognize, probe[:16000 * 2])
            finally:
                S.listen_gate.leave()
        except Exception as exc:  # noqa: BLE001 - the next real request reports any real failure
            log.warning("keep-warm failed: %s", exc)
        S.last_used = time.time()


@asynccontextmanager
async def lifespan(_: FastAPI):
    S.speech_gate = Turnstile(SPEECH_SLOTS, SPEECH_QUEUE)
    S.listen_gate = Turnstile(LISTEN_SLOTS, LISTEN_QUEUE)
    task = asyncio.create_task(warm())
    task.add_done_callback(lambda t: t.cancelled() or not t.exception() or log.error("warm-up failed: %r", t.exception()))
    yield
    task.cancel()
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
    ready = S.ready_speech and S.ready_listen and engine_alive
    # 503 until both models are warm, so a platform health check only sends traffic to a ready voice.
    return JSONResponse({"voice": "kelly", "ready": ready, "speech": S.ready_speech and engine_alive, "transcribe": S.ready_listen},
                        status_code=200 if ready else 503, headers={"Cache-Control": "no-store"})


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
        return error(503, "Kelly's voice is starting")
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
        return error(502, "Kelly's voice could not read this")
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
        "Cache-Control": "no-store", "X-Voice": "kelly", "X-Sample-Rate": str(OUT_RATE), "X-First-Audio-Ms": str(int(ttfb * 1000))})


@app.post("/transcribe")
async def transcribe(request: Request):
    if not authorized(request):
        return error(401, "unauthorized")
    if not S.ready_listen:
        return error(503, "listening is starting")
    raw = await request.body()
    if not raw:
        return error(400, "audio/wav body is required")
    if len(raw) > MAX_AUDIO_SECONDS * 16000 * 2 * 2 + 4096:
        return error(413, f"one utterance at a time (at most {MAX_AUDIO_SECONDS} s)")
    try:
        audio, rate = sf.read(io.BytesIO(raw), dtype="float32", always_2d=True)
    except Exception:  # noqa: BLE001
        return error(415, "send audio/wav")
    audio = audio.mean(axis=1)
    if rate != 16000:
        audio = soxr.resample(audio, rate, 16000)
    if audio.size / 16000 > MAX_AUDIO_SECONDS:
        return error(413, f"one utterance at a time (at most {MAX_AUDIO_SECONDS} s)")
    if audio.size < 1600:
        return JSONResponse({"text": ""}, headers={"Cache-Control": "no-store"})
    if S.listen_gate.full():
        return error(429, "busy")
    await S.listen_gate.enter()
    try:
        S.last_used = t = time.time()
        text = await asyncio.get_running_loop().run_in_executor(None, S.asr.recognize, audio.astype(np.float32))
        log.info("transcribe audio=%.2fs took=%.3fs", audio.size / 16000, time.time() - t)
    finally:
        S.listen_gate.leave()
    return JSONResponse({"text": (text or "").strip()}, headers={"Cache-Control": "no-store"})


@app.exception_handler(json.JSONDecodeError)
async def bad_json(_: Request, __: json.JSONDecodeError):
    return error(400, "send JSON")
