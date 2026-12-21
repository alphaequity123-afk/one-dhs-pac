# Kelly's live voice

A small service that **speaks in Kelly's voice** and **listens**, for live Ask. It runs entirely on CPU, with no GPU and
no outside speech service: both models are inside the image and run on the machine that runs the container.

- **Speaking**: [ZONOS3-Mini](https://huggingface.co/Zyphra/ZONOS3-Mini) (Zyphra, Apache-2.0), a real-time
  voice-cloning model, run through its native ggml engine. Kelly's voice is a speaker embedding computed at image
  build time from her approved reference (`voice/kelly-reference.wav`, the opening passage of the approved program
  introduction; SHA-256 checked in the Dockerfile). It is not altered and is not served.
- **Listening**: [Parakeet TDT 0.6B v2](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v2) (NVIDIA, CC-BY-4.0),
  int8 ONNX ([`istupakov/parakeet-tdt-0.6b-v2-onnx`](https://huggingface.co/istupakov/parakeet-tdt-0.6b-v2-onnx)),
  English.

Nothing is stored. Text, audio and transcripts exist only for the request that carries them; logs record lengths
and timings, never words.

## Contract

Every request except `GET /health` needs `Authorization: Bearer <KELLY_LIVE_VOICE_TOKEN>` when that variable is set
(401 otherwise).

### `POST /speech`

Request: `Content-Type: application/json`, body `{ "text": "<one sentence>" }` (at most 600 characters).

Response `200`: `Content-Type: audio/pcm;rate=24000`, a stream of raw **24 kHz mono signed 16-bit little-endian PCM**
(no header). The first bytes are sent as soon as the first chunk of audio exists; the rest follows as it is made.
Headers: `X-Voice: kelly`, `X-Sample-Rate: 24000`, `X-First-Audio-Ms` (server-side time to first audio).
The audio begins with about 25 ms of silence.

Errors (JSON `{ "error": "..." }`): `400` no text or not JSON, `401` token, `413` text too long, `429` busy (the
waiting line is full), `502` the engine could not read the text, `503` still starting.

Send one sentence per request and start the next request while the current one plays: each sentence starts in well
under a second, so sentence-by-sentence requests keep Kelly speaking without gaps.

### `POST /transcribe`

Request: `Content-Type: audio/wav`, body a WAV file of **one utterance**, 16 kHz mono 16-bit (other rates and
stereo are accepted and converted), at most 30 s.

Response `200`: `{ "text": "..." }` (empty text for audio under 0.1 s). Errors: `401`, `413` longer than 30 s,
`415` not a WAV file, `429` busy, `503` still starting.

### `GET /health`

`{ "voice": "kelly", "ready": true, "speech": true, "transcribe": true }`. `ready` is `false` (with status `503`)
while the models load and warm up (about a minute after start); requests made before then get `503`.

## Requests at the same time

Speech requests are served first come, first served: `KELLY_SPEECH_SLOTS` (default 2) are synthesized side by side
(the engine batches them), up to `KELLY_SPEECH_QUEUE` (default 24) more wait their turn, and past that a request gets
`429`. Listening has its own line (`KELLY_LISTEN_SLOTS` 2, `KELLY_LISTEN_QUEUE` 24), so a long reply never holds up
transcription.

## Settings

| Variable | Default | Meaning |
| --- | --- | --- |
| `KELLY_LIVE_VOICE_TOKEN` | unset | Bearer token required on `/speech` and `/transcribe` |
| `PORT` | `8080` | Listening port |
| `KELLY_SPEECH_SLOTS` / `KELLY_SPEECH_QUEUE` | `2` / `24` | Concurrent syntheses / waiting line |
| `KELLY_LISTEN_SLOTS` / `KELLY_LISTEN_QUEUE` | `2` / `24` | Concurrent transcriptions / waiting line |
| `KELLY_THREADS` | CPU count | Cores the speech engine's decoders share |
| `KELLY_ASR_THREADS` | `2` | Threads per transcription |
| `KELLY_KEEP_WARM_SECONDS` | `120` | After this long without a request, a short sentence and transcription keep both models warm |
| `KELLY_LOUDNESS_LUFS` / `KELLY_SPEAKING_RATE` | `-25.7` / `15.6` | Kelly's measured loudness and pace, given to the engine |

## Server size

Measured on a shared 4-vCPU Intel Xeon (Sapphire Rapids, 2.3 GHz) while other builds kept the machine at a load of
5 to 9, so these are upper bounds (2026-12-21):

- One sentence of about 15 words, through the service: first audio **0.33–0.62 s (median 0.40 s)**; the sentence
  finishes in about the time it takes to play (real-time factor 0.97–1.22, median 1.06; the engine alone, 0.81–0.93).
  The portable AVX2 build measured the same (median 0.48 s, 1.04).
- Two at once: first audio 0.72–0.76 s, real-time factor 1.4–1.6. A third waits its turn (first audio 7.9 s).
- Transcription: **0.30–0.35 s** for a 5 s utterance, 0.53–0.57 s for 10 s; every test utterance word for word.
- Memory: 1.65 GB for the speech engine, 1.2 GB for the service with listening: about 2.9 GB.
- CPU: the speech engine used about 2.3 core-seconds per second of speech on this machine.

On Railway (8 vCPU / 8 GB limit, AMD EPYC 9655P, measured from another service over the private network,
2026-12-21): first audio **0.30–0.50 s** once warm, a 4.5 s sentence finished in 2.0–2.4 s (real-time factor
0.45–0.52); two at once 1.7–2.3 s to first audio at real-time factor 1.0–1.2; transcription of 5 s in 0.28–0.39 s.
The first request after 20 idle minutes took 3.8 s, hence the keep-warm.

For live use, every sentence should finish faster than it plays (real-time factor under 1), not only start fast.
Sizing from the numbers above, with dedicated (not shared or burstable) x86-64 CPUs with AVX2:

| People talking at once | vCPUs | Memory | `KELLY_SPEECH_SLOTS` |
| --- | --- | --- | --- |
| 1–2 | 8 | 4 GB | 2 |
| 3–4 | 16 | 6 GB | 4 |
| 5–8 | 32 | 8 GB | 8 |

Four vCPUs already give first audio well under a second for one person, but with no headroom: a second request or
a busy neighbour makes the voice fall behind playback. Build with `--build-arg GGML_NATIVE=ON` on the server's own
CPU type for the last bit of speed. Measure on the target machine before release (`/speech` reports
`X-First-Audio-Ms`).

## Build and run

```sh
docker build -t kelly-live-voice services/kelly-live-voice
docker run --rm -p 8080:8080 -e KELLY_LIVE_VOICE_TOKEN=change-me kelly-live-voice
curl -s localhost:8080/health
curl -s -X POST localhost:8080/speech -H 'Authorization: Bearer change-me' -H 'Content-Type: application/json' \
  -d '{"text":"Hello, I am Kelly."}' -o hello.pcm && ffmpeg -f s16le -ar 24000 -ac 1 -i hello.pcm hello.wav
curl -s -X POST localhost:8080/transcribe -H 'Authorization: Bearer change-me' -H 'Content-Type: audio/wav' \
  --data-binary @hello-16k.wav
```

The build downloads the engine source (pinned commit), the model weights (pinned revisions, SHA-256 checked) and
Rust crates for the engine's text normalizer; the running container needs no network.

## How Kelly's likeness was checked

Speaker similarity (ECAPA-TDNN, SpeechBrain `spkrec-ecapa-voxceleb`, cosine against Kelly's reference): the approved
program-introduction recording scores 0.79–0.89 (mean 0.835) in 5-second pieces; eleven sentences from this service
score 0.74–0.84 (mean 0.79). Kelly's recorded readings (Qwen3-TTS) remain the closest to her; ZONOS3-Mini was chosen
because it is the engine that speaks live on a CPU. Every test sentence was transcribed back word for word (whisper
small.en).
