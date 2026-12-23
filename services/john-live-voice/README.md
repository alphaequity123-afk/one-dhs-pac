# John's live voice

Speaks Ask's answers in John's voice, one sentence at a time, on the CPU. It is `services/kelly-live-voice` without
listening and with John's voice; that README explains the engine, its licences, sizes and measurements.

- `POST /speech` with `{ "text": "<one sentence>" }` (at most 600 characters) streams 24 kHz mono 16-bit PCM with
  `X-Voice: john`. It needs `Authorization: Bearer <token>` (`JOHN_LIVE_VOICE_TOKEN`, or `KELLY_LIVE_VOICE_TOKEN` on the
  server that John took over from Kelly).
- `GET /health` says whether the voice is ready. Nothing that is spoken is stored; logs hold lengths and times only.

## John's recording

This repository is public, so the recording is not in it. Mount private storage at `/private`, open `/recording` once
and add the file. Only the file with the SHA-256 in `app.py` is accepted. The page is gone once the file is in place.
Then remove any public address: the applications reach the service over the private network.

## Going back to Kelly

Point the service at branch `claude/kelly-live-voice`, folder `/services/kelly-live-voice`, and deploy.
