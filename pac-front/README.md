# pac-front

Rust front door for One DHS and One DSD People, Access and Culture. It starts the complete application on a
private port, forwards every page and API unchanged, and adds read aloud to the Ask page. A question can be typed or spoken; both go through the same Ask:

- **Listen**: an answer read aloud in Kelly's approved voice (`PAC_HOSTED_VOICE_URL`, `PAC_HOSTED_VOICE_KEY`,
  `PAC_HOSTED_VOICE_SECRET`). Hidden when not configured.

Build: `docker build -f pac-front/Dockerfile --build-arg PAC_UNIT=dsd --build-arg DHS_DSD_ZONE_ORIGIN=... .`
Health: `GET /healthz`. Tests: `cargo test`.
