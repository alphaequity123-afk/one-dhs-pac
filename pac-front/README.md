# pac-front

Rust front door for One DHS and One DSD People, Access and Culture. It starts the complete application on a
private port, forwards every page and API unchanged, and adds Ask Live to the Ask page:

- **Listen**: an answer read aloud in Kelly's approved voice (`PAC_HOSTED_VOICE_URL`, `PAC_HOSTED_VOICE_KEY`,
  `PAC_HOSTED_VOICE_SECRET`). Hidden when not configured.
- **Talk with Ask**: a real Gemini Live session (`GEMINI_API_KEY`; optional `GEMINI_LIVE_MODEL`,
  `GEMINI_LIVE_VOICE`). Hidden when not configured. Gemini Live speaks in a Google voice; it cannot use Kelly's.

Build: `docker build -f pac-front/Dockerfile --build-arg PAC_UNIT=dsd --build-arg DHS_DSD_ZONE_ORIGIN=... .`
Health: `GET /healthz`. Tests: `cargo test`.
