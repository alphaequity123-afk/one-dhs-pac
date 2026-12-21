# Kelly's live voice service: the contract

Owner decision, December 21, 2026: John is taken off Ask, and Kelly is Ask's voice, both in the live conversation
(Talk with Ask) and when a written answer is read aloud. The spoken conversation runs on the program's own voice
service. This document is the contract between that service and the 2027 applications (One DSD and One DHS).

## Where it is set

| Setting (each Railway service) | Meaning |
|---|---|
| `KELLY_LIVE_VOICE_URL` | The service's base address, for example `https://kelly-live.example.org` (no path after the base, no query). The application calls `<base>/speech` and `<base>/transcribe`. |
| `KELLY_LIVE_VOICE_TOKEN` | Optional shared token. When set, every request carries `Authorization: Bearer <token>`. |

When `KELLY_LIVE_VOICE_URL` is not set, or the service fails, Ask says plainly that Kelly's voice is not available
right now, keeps the live captions and the written answer, and never uses another voice.

## How the application uses it

```
browser                         2027 application                      voice service
Silero VAD hears an utterance → POST /api/ask/transcribe-live  →  POST <base>/transcribe  → { "text": "…" }
words                         → POST /api/ask (same Ask as typed questions; streams the answer)
each sentence as it is written → POST /api/ask/kelly-live       →  POST <base>/speech      → 24 kHz PCM stream
```

- Ask sends one sentence, or a few short ones joined, per `/speech` request, as soon as each is written, and
  fetches up to two ahead while one plays. Requests for one answer can overlap.
- When the person starts talking, the browser stops playback and cancels the outstanding `/speech` requests (the
  connection closes). The service should stop work on a request whose connection has closed.
- Nothing is stored by the application: no audio, no text. The service must not keep audio or text either, and its
  logs must not contain the words.

## `POST <base>/speech`

Reads text in Kelly's voice.

Request:

```
POST /speech
Content-Type: application/json
Authorization: Bearer <KELLY_LIVE_VOICE_TOKEN>   (only when set)

{ "text": "One or two plain sentences, up to 1,200 characters." }
```

The text has no markdown, citation marks or links; it is ready to speak.

Success response:

```
200 OK
Content-Type: audio/pcm;rate=24000;channels=1;encoding=s16le
X-Voice: kelly
Transfer-Encoding: chunked

<raw PCM bytes>
```

- **Format:** 24,000 samples a second, one channel, signed 16-bit little-endian PCM, with no header. This plays with
  the lowest delay in both iPhone Safari and desktop Chrome: the page schedules each chunk directly with the Web
  Audio API, with no decoder to wait for (Safari cannot decode Ogg/Opus pieces as they arrive).
- **Stream it.** Send the first audio as soon as it exists; do not wait for the whole sentence. Chunks may be any
  size; a chunk may end in the middle of a sample (the page carries the odd byte over).
- **`X-Voice: kelly`.** The application refuses a response whose `X-Voice` names any other voice, so a wrong address
  can never put another voice in Kelly's place. Leave it out only if the service cannot say.
- The `Content-Type` must start with `audio/pcm` (or `audio/L16`); anything else is treated as a failure.

## `POST <base>/transcribe`

Hears one utterance: what the person said between starting and stopping talking.

Request:

```
POST /transcribe
Content-Type: audio/wav
Authorization: Bearer <KELLY_LIVE_VOICE_TOKEN>   (only when set)

<WAV file: 16,000 samples a second, one channel, 16-bit PCM, up to about 60 seconds (2,000,000 bytes)>
```

The application checks the WAV header before sending it on.

Success response:

```
200 OK
Content-Type: application/json

{ "text": "What the person said, as plain text." }
```

`text` may be an empty string when nothing intelligible was said; the page then just keeps listening.

## Errors (both endpoints)

Any status other than 200, with a JSON body:

```
{ "error": "A short plain message." }
```

| Status | When | What the reader sees |
|---|---|---|
| 400 | The request is malformed (no text, unreadable WAV) | The application never sends these on purpose |
| 401 / 403 | Missing or wrong token | "Kelly's voice is not available right now." / "Ask can't hear spoken questions right now." |
| 413 | Text or audio too long | As above |
| 429 | The service is busy | As above |
| 5xx | The service failed | As above |

The service's own error message is never shown to the reader and never logged with the words.

## Health

`GET <base>/health` should answer `200 { "voice": "kelly" }`. The application does not depend on it; it is for
whoever looks after the service.

## Testing without the service

`scripts/kelly-live-voice-mock.mjs` is a small stand-in that follows this contract (a tone instead of a voice, and
a fixed transcript). The unit tests (`tests/kelly-live-voice.test.ts`) and the browser check
(`scripts/e2e/ask-live.mjs`) use it.
