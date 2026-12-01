# One DHS & One DSD People, Access and Culture (Rust Edition)

Single-binary Rust (`axum` + `tokio` + `serde`) web application serving both **One DHS People, Access and Culture** (`PAC_UNIT=dhs`) and **One DSD People, Access and Culture** (`PAC_UNIT=dsd`) from one shared codebase with zero Node.js dependencies.

## Run Locally

```bash
# One DHS
PAC_UNIT=dhs PORT=8080 cargo run --release

# One DSD
PAC_UNIT=dsd PORT=8081 cargo run --release
```

## Deploy Both Applications to Google Cloud Run

```bash
# 1. Deploy One DSD People, Access and Culture
gcloud run deploy one-dsd-pac-rust \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars PAC_UNIT=dsd \
  --memory 256Mi

# 2. Deploy One DHS People, Access and Culture
gcloud run deploy one-dhs-pac-rust \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars PAC_UNIT=dhs \
  --memory 256Mi
```

Optional environment variable for live LLM synthesis on `/api/ask`:
- `OPENAI_API_KEY` (when omitted, `/api/ask` runs fast grounded local retrieval over all 3,860 catalog resources).

Property of Gary Banks
