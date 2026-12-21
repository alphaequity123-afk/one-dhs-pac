# Google Cloud: setup, step by step

Railway stays as it is. Google Cloud gets its own copies, its own database and its own files.
Commands are run together, one at a time, in Google's Cloud Shell
(a terminal inside the Google Cloud website, so nothing needs installing).

**Done on 2026-11-28** (project `project-a2308cbb-5248-45d0-9aa`): the services in section 1 are on;
the `pac` image repository exists in `us-central1` with vulnerability scanning off; `pac-run` exists
with `roles/aiplatform.user` only (the console calls it "Agent Platform User"); the budget
"PAC monthly alerts" emails at $50, $90 and $100 of cost before credits; network `pac` and subnet
`pac-us-central1` exist (no NAT yet). All three apps build. Cloud SQL `pac-db` (PostgreSQL 18, `db-g1-small`, private address only) holds a
verified copy of the front doors' database in `pac`. With `DB_AUTH=google` the front doors sign in to it as
`pac-run` (Cloud SQL IAM authentication): no database password is stored anywhere.
Grant `roles/secretmanager.secretAccessor` to `pac-run` **on each secret** as it is created, not on
the whole project as the loop below shows for the first role.

Steps marked **$** cost money. Each needs a yes at the time.

## What runs on Google

| Service | From | Who can open it |
| --- | --- | --- |
| `one-dhs-pac-web` | this repository, `main` | Gary only, Google sign-in (IAP) |
| `one-dsd-pac-web` | this repository, `dsd/approved-20261121` | Gary only, Google sign-in (IAP) |
| `one-dsd-pac-zone` | `one-dsd-people-access-culture` (the original app) | Nobody directly; only the two above |

**Database:** the two front doors share one database, as they do on Railway (`scripts/db/migrate.ts`).
The original app has its own. Both live on one Cloud SQL server.

## Already in place

The billing account `01389D-C0E529-E4C9A7` is prepaid and in good standing (Google email, 2026-11-28).
The $300 trial credit **does not cover Gemini use** (Google's welcome email), so AI calls are charged.

## 1. Project, services, accounts

```bash
gcloud projects list                 # note the project ID
gcloud config set project PROJECT_ID
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com \
  secretmanager.googleapis.com aiplatform.googleapis.com sqladmin.googleapis.com storage.googleapis.com \
  compute.googleapis.com servicenetworking.googleapis.com iap.googleapis.com
gcloud artifacts repositories create pac --repository-format=docker --location=us-central1
gcloud iam service-accounts create pac-run --display-name="PAC applications"
gcloud projects add-iam-policy-binding PROJECT_ID \
  --member=serviceAccount:pac-run@PROJECT_ID.iam.gserviceaccount.com --role=roles/aiplatform.user
# Once for each secret, after it is created:
gcloud secrets add-iam-policy-binding SECRET_NAME \
  --member=serviceAccount:pac-run@PROJECT_ID.iam.gserviceaccount.com --role=roles/secretmanager.secretAccessor
```

The account Cloud Build runs as also needs `roles/run.developer`, `roles/artifactregistry.writer`,
`roles/logging.logWriter`, and `roles/iam.serviceAccountUser` on `pac-run`.

Set a budget with email alerts now. It warns; it does not stop charges.

## 2. Private network

```bash
gcloud compute networks create pac --subnet-mode=custom
gcloud compute networks subnets create pac-us-central1 --network=pac --region=us-central1 \
  --range=10.10.0.0/24 --enable-private-ip-google-access
gcloud compute addresses create pac-sql-range --global --purpose=VPC_PEERING --prefix-length=20 --network=pac
gcloud services vpc-peerings connect --service=servicenetworking.googleapis.com --ranges=pac-sql-range --network=pac
gcloud compute routers create pac-router --network=pac --region=us-central1
gcloud compute routers nats create pac-nat --router=pac-router --region=us-central1 \
  --auto-allocate-nat-external-ips --nat-all-subnet-ip-ranges                      # $ outside web access
```

### Outside access for Ask

Ask makes two kinds of request to places outside Google from the front doors themselves:

- `api.openalex.org` (published research). Without it every research question comes back with `research_status: not_reachable` and the answer says research could not be searched.
- `vertexaisearch.cloud.google.com` (reading the publisher's own address behind each web source Google returns). Without it web sources are cited by Google's temporary forwarding address, which later stops working.

The web search itself runs inside Vertex AI and needs no outside access.

A front door reaches the public internet in one of two ways. With `--vpc-egress=private-ranges-only` it goes out directly and nothing more is needed. With `--vpc-egress=all-traffic` everything goes through the `pac` network, and the network needs the Cloud NAT in the command above (`pac-nat`). **$**: Cloud NAT is charged per hour for the gateway plus per gigabyte processed, and its reserved address is charged too; check the current prices on Google's Cloud NAT pricing page before saying yes. To see which a service uses: `gcloud run services describe SERVICE --region=us-central1 --format='value(spec.template.metadata.annotations)'` and read `run.googleapis.com/vpc-access-egress`.

Either way, set `OPENALEX_API_KEY` (free, from openalex.org/settings/api-key) on both front doors. Cloud Run shares its outbound addresses with other customers, and OpenAlex counts keyless use by address, so without a key the day's allowance can already be spent by someone else (`research_status: limit_reached`).

On 2026-12-20 every research question on the Cloud Run One DSD site came back with no studies, each within three seconds. To see why, read the log: `gcloud logging read 'jsonPayload.event="ask_research_search"' --limit=20 --format=json`. `outcome: not_reachable` or `failed` with no HTTP status means the network; `allowance_spent` or `refused` with `http_status: 429` means the allowance.

## 3. Database **$**

Cloud SQL for PostgreSQL, private address only, same major version as Railway or newer. The size and
monthly price are chosen together before creating it. `vector` and `pg_trgm` are supported.

Copy each Railway database with `pg_dump -Fc --no-owner --no-acl`, upload the file to a private bucket,
and load it with `gcloud sql import`. Cloud Shell cannot reach a private database directly, so SQL is
run in **Cloud SQL Studio** on the Google website.

Then, **in the Google database only, never Railway**, clear the OpenAI search numbers and rebuild the
index afterwards:

```sql
update passages set embedding = null;
-- after the database job in section 6 has filled them again:
reindex index passages_embedding_idx;
```

If this is skipped, Google questions are compared against OpenAI numbers and search quietly goes wrong.
Do not run the `publish-*`, `apply-*`, `archive-noise` or `workforce` scripts against the Google
database: they still use OpenAI and would mix the two kinds of numbers.

## 4. Files **$**

A private Cloud Storage bucket, copied from the Railway bucket and checked by checksum. Google's
S3-compatible access keys let the existing storage code use it unchanged.

## 5. Settings

**Secrets** (Secret Manager, never in a file; new passwords, not Railway's): `DATABASE_URL`,
`OWNER_PASSWORD`, `SESSION_SECRET`, `MEDIA_BUCKET_ACCESS_KEY_ID`, `MEDIA_BUCKET_SECRET_ACCESS_KEY`.
The database URL uses the private IP; no other change is needed for its encryption.

| Plain setting | Value |
| --- | --- |
| `AI_PROVIDER` | `vertex` (or `gemini` with a `GEMINI_API_KEY` secret, for use outside Google Cloud) |
| `VERTEX_PROJECT` | the project ID |
| `VERTEX_LOCATION` / `VERTEX_EMBEDDING_LOCATION` | `global` / `us-central1` |
| `VERTEX_THINKING_LEVEL` | optional, `LOW` |
| `ASK_MODEL` settings | `VERTEX_ASK_MODEL`, `VERTEX_RERANK_MODEL` optional |
| `QUALITY_AUTOMATION` | `off` (it would otherwise call the AI every 15 minutes) |
| `PAC_UNIT` | `dhs` or `dsd` |
| `ZONE_AUTH` | `google` |
| `DHS_DSD_ZONE_ORIGIN` | the `one-dsd-pac-zone` address |
| `DSD_FRONT_DOOR_ORIGIN` | the `one-dsd-pac-web` address |
| `MEDIA_BUCKET_ENDPOINT` / `REGION` / `URL_STYLE` | `https://storage.googleapis.com` / `auto` / `path` |
| `MEDIA_BUCKET_NAME` | the bucket |

No `OPENAI_API_KEY` on Google.

## 6. Create the services **$**

Each service is created once with all of its settings **before** connecting the GitHub trigger, or the
first automatic deploy would create it with the wrong account and no settings.

```bash
COMMON="--region=us-central1 --service-account=pac-run@PROJECT_ID.iam.gserviceaccount.com \
  --network=pac --subnet=pac-us-central1 --no-allow-unauthenticated --memory=2Gi --max-instances=2 --timeout=300"
# Zone: open to any network but sign-in required; only pac-run may call it (binding below).
# Not --ingress=internal: the front doors run with private-ranges-only egress (the network has no
# Cloud NAT, and all-traffic would cut off outside services), so an internal-only zone answers every
# fallback page "not found". Changed on the live service 2026-12-07.
gcloud run deploy one-dsd-pac-zone --image=IMAGE --ingress=all --min-instances=1 $COMMON
# Front doors: send all traffic through the network so they can reach the zone.
gcloud run deploy one-dhs-pac-web --image=IMAGE --vpc-egress=all-traffic $COMMON
gcloud run services add-iam-policy-binding one-dsd-pac-zone --region=us-central1 \
  --member=serviceAccount:pac-run@PROJECT_ID.iam.gserviceaccount.com --role=roles/run.invoker
```

Database step, run once per deploy that changes content, as a Cloud Run job on the same image,
network and secrets: `npm run deploy:prepare`, with `--task-timeout=3600s --max-retries=0 --memory=2Gi`.
**This is the first paid AI use**; the estimate is shown before running it.

Then connect GitHub and create the triggers named in `cloudbuild.yaml`.

## 7. Sign-in for Gary only

Turn on Identity-Aware Proxy on the two front doors (not the zone). A personal Google account needs an
OAuth consent screen and a custom OAuth client first. Give Google's IAP account
`roles/run.invoker` on each front door, and Gary `roles/iap.httpsResourceAccessor`.

## 8. Compare before relying on it

Run the same questions on Railway and Google (`npm run ask:eval`, then `npm run quality:compare`), and
Gary reads the answers side by side. Ask on Google is not trusted until he has.

## Known limits on Google, today

- **Attachments** in Ask are read by the original app, whose file, image and audio reading is not
  available with Vertex yet.
- The original app's research and consultant tools are switched off on Google.
- The quality dashboard's duplicate check was tuned for OpenAI numbers; its findings need retuning.

## To be proven on the first real run

The Gemini thinking setting and allowance, the embedding field names, the sign-in setup for a personal
account, and that the front doors reach the private zone.
