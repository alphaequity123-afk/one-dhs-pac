# Google Cloud: setup, step by step

Railway stays as it is. Google Cloud gets its own copies, its own database and its own files.
**Nothing below has been run yet.** Commands are run together, one step at a time, in Google's Cloud
Shell (a terminal inside the Google Cloud website, so nothing needs installing on the laptop).

Steps marked **$** start costing money. Each needs a yes at the time.

## 0. Only Gary

1. Create the Google Cloud project and turn on billing.
2. Create a budget with email alerts. It warns; it does not stop charges.

## 1. Switch on the services

```bash
gcloud config set project PROJECT_ID
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com \
  secretmanager.googleapis.com aiplatform.googleapis.com sqladmin.googleapis.com storage.googleapis.com \
  compute.googleapis.com servicenetworking.googleapis.com iap.googleapis.com
gcloud artifacts repositories create pac --repository-format=docker --location=us-central1
gcloud iam service-accounts create pac-run --display-name="PAC applications"
gcloud projects add-iam-policy-binding PROJECT_ID \
  --member=serviceAccount:pac-run@PROJECT_ID.iam.gserviceaccount.com --role=roles/aiplatform.user
```

## 2. Database **$**

Cloud SQL for PostgreSQL with the `vector` extension, one database per application, private address
only. The instance size is chosen at the time, with its monthly price shown.

The Google database starts as **a copy of the Railway database**, so edits made on Railway come along.
Then the search numbers made by OpenAI are cleared **in the Google copy only**, and the database step
in section 5 makes new ones with Google's model:

```sql
-- Run in the Google (Cloud SQL) database. Never in Railway.
update passages set embedding = null;
```

## 3. Files **$**

A private Cloud Storage bucket, copied from the Railway bucket and checked by checksum. The
application's existing storage code works with it through Google's S3-compatible access keys.

## 4. Settings

Keys go in Secret Manager, never in a file: `DATABASE_URL`, `OWNER_PASSWORD`, `SESSION_SECRET`,
`MEDIA_BUCKET_ACCESS_KEY_ID`, `MEDIA_BUCKET_SECRET_ACCESS_KEY`. Use new passwords and a new session
secret, not Railway's.

Plain settings:

| Setting | Value |
| --- | --- |
| `AI_PROVIDER` | `vertex` |
| `VERTEX_PROJECT` | the project ID |
| `VERTEX_LOCATION` | `global` |
| `VERTEX_EMBEDDING_LOCATION` | `us-central1` |
| `VERTEX_ASK_MODEL` | optional; defaults to `gemini-3.8-flash` |
| `VERTEX_RERANK_MODEL` | optional; defaults to `gemini-3.5-flash-lite` |
| `QUALITY_AUTOMATION` | `off` (it would otherwise call the AI every 15 minutes) |
| `PAC_UNIT` | `dhs` or `dsd` |
| `DHS_DSD_ZONE_ORIGIN` | the Google copy of the original One DSD app |
| `MEDIA_BUCKET_ENDPOINT` | `https://storage.googleapis.com` |
| `MEDIA_BUCKET_NAME` | the bucket |
| `MEDIA_BUCKET_REGION` | `auto` |
| `MEDIA_BUCKET_URL_STYLE` | `path` |

No `OPENAI_API_KEY` on Google.

## 5. Deploy **$**

1. Connect the GitHub repository to Cloud Build and create the two triggers named in `cloudbuild.yaml`.
2. Create each service **private** (`--no-allow-unauthenticated`) with the `pac-run` service account.
3. Run the database step once, as a Cloud Run job using the same image and settings:
   `npm run deploy:prepare`. It applies database changes, loads content, and builds search for any
   passage that has none. This is the first real Vertex use; show the estimate before running it.
4. Turn on Google sign-in for Gary only (Identity-Aware Proxy).

## 6. Compare before relying on it

Run the same questions on Railway and Google (`npm run ask:eval`, then `npm run quality:compare`), and
Gary reads the answers side by side. Ask on Google is not trusted until he has.

## To be proven on the first real run

- The Gemini request addresses (`lib/ask/vertex.ts`).
- Whether one embedding request may carry several texts. The code sends one.
- The original One DSD app stays private while the two front doors can still reach it: internal-only
  access, with the front doors routing through the private network. Confirm this before loading content.
- Google sign-in for a personal account may need a consent screen set up first.
- The original One DSD app does not have the Vertex option yet; that is the next piece of work.
