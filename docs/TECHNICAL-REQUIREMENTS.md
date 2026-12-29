# People, Access and Culture: Technical Requirements Document

One DSD and One DHS · updated 2026-12-09 · Gary Banks

Read from the code and from the program's own database on 2026-12-09. No paid service was called to
write this. The product requirements are in `PROGRAM-REQUIREMENTS.md`; this document says how they are
met and what must stay true.

Earlier technical documents (July 2026 for One DSD, September 2026 for One DHS) described an
architecture that was not the one built — a fleet runtime, an `agentos` governance schema, a model
registry, an agent framework with autonomy tiers. None of that exists. This document describes the
system that runs.

## 1. What runs

| Part | What it is |
|---|---|
| Application | Next.js 16.4.6, App Router, React 19.2.8 server components, TypeScript 5.9.3, Tailwind 4.3.3 |
| Pages and endpoints | 98 pages, 17 API routes |
| Database | PostgreSQL with `pgvector` and `pg_trgm`, one database shared by both front doors |
| Database driver | `postgres` 3.4.9, no ORM, SQL written where it runs |
| Media | S3-compatible object storage for course audio, video and images |
| Tests | Vitest 5.0.5 — 164 files, 968 tests |
| Hosting | Railway, region `sfo`, one replica per front door |

## 2. One codebase, two front doors

| Front door | Service | Branch | Unit |
|---|---|---|---|
| One DHS People, Access and Culture | `web` | `main` | `PAC_UNIT` unset, meaning `dhs` |
| One DSD People, Access and Culture | `dsd-web` | `main` | `PAC_UNIT=dsd` |

**The unit must be known at build time, not only at run time.** Some pages are prepared during the
build and the address-forwarding rules are fixed then. The Dockerfile takes it as a build argument
(`ARG PAC_UNIT=dhs`) and carries it into both the build and the runtime stage, alongside
`DHS_DSD_ZONE_ORIGIN` and `DSD_FRONT_DOOR_ORIGIN`.

- `lib/unit.ts` holds each front door's name, organization and description, and `byUnit({ dhs, dsd })`
  for the few places whose wording differs.
- The build publishes the unit to the browser as `NEXT_PUBLIC_PAC_UNIT`, so interactive parts of a page
  use the right wording.
- Everything else is shared. **A fix made once must reach both front doors**; anything that cannot be
  shared belongs behind `byUnit`, never in a divergent copy.

The Dockerfile's own `CMD` is `node live-relay.cjs`, which Railway replaces with each service's start
command `node .next/standalone/server.js`. The relay therefore never starts on Railway, and the Vertex
and Google sign-in options stay off unless their settings are added.

## 3. Database

33 tables in `public`, two of which migrations `0020` and `0021` remove once deployed. The two that
matter most:

- **`resources`** — every course, lesson, brief, summary, tool and calendar entry. 9,655 rows, of
  which **9,353 are published**. Carries slug, kind, title, summary, body, collection, parent,
  tier, outcome area, audience, source URL and name, status, owner, and the unit it originated in.
- **`passages`** — the retrievable text. **61,221 rows**, each with heading, content, a content hash,
  a `tsvector` for keyword search and a 1,536-dimension `vector` for meaning search.

Supporting structure: 11 job families, 15 areas and divisions, 9 outcome areas, 13 competencies, 23
collections, 72 topics, 7,520 links between resources.

Indexes that must exist:

```sql
passages_fts_idx        on passages using gin (fts)
passages_embedding_idx  on passages using hnsw (embedding vector_cosine_ops)
resources_title_trgm    on resources using gin (title gin_trgm_ops)
```

**Migrations** are plain SQL in `supabase/migrations`, applied in filename order, once each, tracked by
**filename** in `app_migrations` — so a number may repeat but a name may not. Each runs inside a
transaction holding `pg_advisory_xact_lock(hashtext('one-dhs-schema-migrations'))`, and the applied
check is repeated after the lock is taken, so two deployments cannot run the same migration from a
stale snapshot. 20 migrations exist; `0001`–`0019` are applied.

## 4. Retrieval

One SQL function, `search_passages`, does keyword and meaning search and fuses them **inside the
database**, so two ranked lists are combined where the data is rather than across two round trips.

```
keyword side   ts_rank_cd over to_tsquery('english', …)      top 120
meaning side   embedding <=> query_embedding  (HNSW cosine)  top 120
fusion         1/(60 + keyword_rank) + 1/(60 + meaning_rank)
result         full outer join, ordered by score, limit 40
```

Reciprocal rank fusion with k = 60. A passage found by only one side still scores; a passage found by
both outranks it. From the 40 candidates, 8 reach the model.

Filters are arguments, not separate queries: tier, collection, job family, block, area. Eligibility is
enforced in the function (`status = 'published'`) **and** again in the calling query, which also
requires the parent resource to be published — so an unpublished parent cannot leak a published child.

**Embeddings** are `text-embedding-3-small`, 1,536 dimensions, written in batches of 64, each guarded
by `content_hash = … and embedding is null` so a vector can never attach to text it was not computed
from. Every vector is validated for dimension and finiteness before it is trusted.

## 5. Ask

28 modules in `lib/ask`. Ask is not a retrieval pipeline with a prompt on top; retrieval is one of ten
subsystems. `ASK-ARCHITECTURE.md` holds the full review. The requirements:

- **Parallel enrichment.** Library, web search and published research start together, so the slowest
  sets the wait rather than the sum.
- **Policy reasoning is the valuable part.** Eight modules govern scope, attribution, ownership,
  outreach, availability and occupational context. An instructional example must never be attributed
  to published policy text. A request to fix a service names a sponsor and confers no approval
  authority. A job term in a question is a tentative signal and never proof of the reader's role.
- **Verification before display.** Citations are checked; any figure no source supplies is removed.
- **Degradation must tell the truth.** When writing fails after every attempt, Ask quotes the library
  passages under a notice saying so. A quotation is never presented as a written answer.
- **Attachments are untrusted.** Readers run in memory for Word, PowerPoint, Excel, PDF, CSV, TSV,
  text, Markdown, RTF, HTML and JSON. Attachment text is marked untrusted in the prompt. The ZIP
  reader bounds entry count and unpacked size, so a zip bomb is refused rather than unpacked.
- **Published research never carries the question.** OpenAlex receives topic words only, under a daily
  budget and a short in-memory cache.
- **Provider abstraction.** The same calls reach OpenAI or Vertex; switching is a setting, not a
  rewrite.
- **Answers are shaped to the task**, and a spoken answer is shaped to be heard.

The answer is drafted, then repaired by a sequence of transforms (follow-up splitting, stated scope,
case facts, policy attribution, policy completion, unsupported-specifics removal, citation checking).
Each transform is instrumented through `lib/ask/guards.ts`, which records whether it fired, stayed
silent, or did not apply — **names, flags and character counts only, never question or answer text.**

## 6. Privacy, as enforced in code

These are requirements on the implementation, not intentions.

- **No authentication.** No sign-in, no accounts, no sessions for readers.
- **Nothing about a question or an answer is stored.** No question, answer, transcript or count of
  asking reaches the database. An answer cache was built and removed for this reason; migration `0020`
  drops its table. Any future work that recognizes a repeated question has to keep something of the
  first asking, so it is ruled out by this requirement rather than by preference.
- **No learning record.** No table records who read what, which lesson was taken, or how a scenario was
  answered. Branching scenarios keep their path on the open page only.
- **No visit counting.** No count of page visits is kept, by month or otherwise. Migration `0021`
  drops the `page_visits` and `page_pulse` tables that `0017` added, and the endpoint that received
  the counts is gone, so a front door that still posts them gets a 404. Feedback a person chooses to
  send (`quality_feedback`) is kept: it evaluates the response, not the reader.
- **Client-side only for the person's own work.** Saved resources, practice plans, course position, job
  family and area choice live in the browser. The server keeps no copy.
- **Logs carry no question text.** Guard instrumentation and timings carry sizes and flags.
- **Secrets are environment settings**, never files in the repository. `DATABASE_URL`, `OPENAI_API_KEY`,
  `OWNER_PASSWORD`, `SESSION_SECRET` and the media bucket keys are set on the service.

## 7. Build, migrate and deploy

Only the `web` service runs a pre-deploy step; `dsd-web` has none and never changes the database. So
**`web` deploys first**, and `dsd-web` follows closely.

`npm run deploy:prepare` takes `pg_advisory_lock(hashtext('pac-deploy-prepare'))` — serializing
preparation across both applications and overlapping releases — then runs, in order:

1. `db:migrate` — apply pending migrations
2. `kb:load -- --no-embed` — load the catalog, leaving new or changed passages without vectors
3. `kb:blocks` — load blocks and workforce mappings
4. `kb:embed -- --check-only` — **fail if any passage lacks a vector**

Step 4 is a cost gate, not a health check. In check-only mode it throws on the first unembedded passage
and makes no paid call, so filling vectors is always a separate, authorized act. **A deploy that fails
at step 4 has already applied its migrations and loaded its catalog**; the steps before the failure
happened.

When the owner has authorized indexing for a release, that release's pre-deploy command is
`npm run deploy:prepare -- --index` (`lib/deploy/prepare-steps.ts`). It runs the same steps under the same
lock and, after step 3, makes the missing vectors with `kb:embed`; step 4 then has to pass as usual. Set
the command back to `npm run deploy:prepare` afterwards, so later releases stop at the cost gate again.

`GET /api/health/index` (no sign-in, counts only) reports whether every published resource has passages and
every passage has a vector, the newest applied migration and the build that is answering; see
`docs/PERFORMANCE.md`, which also records the December 20, 2026 measurements and what was changed.

`npm run build` runs a media check, the Next build, and a post-build step. Both units must build:
`PAC_UNIT=dhs npm run build` and `PAC_UNIT=dsd npm run build`.

## 8. Testing and evaluation

- **968 tests across 164 files**, run with no OpenAI key and no database address set. **No test may
  call a paid service.** Server-only modules are tested by stubbing `server-only`.
- Tests must pass under **both units**: `PAC_UNIT=dhs npx vitest run` and `PAC_UNIT=dsd npx vitest run`.
  A test that depends on one front door's wording sets its own unit.
- **Retrieval quality is measured, not asserted.** `evals/ask` holds 150 golden cases.
  `run-live.mjs` runs them against a deployed address; `expected-sources.mjs` judges only the
  expectations that name a resource and counts the other eight kinds as unjudged, so the figure is not
  flattered; `compare-runs.mjs` diffs two runs and reports which cases gained a source, which lost one,
  and which got slower.
- A live run costs money and needs authorization naming that use.

## 9. Accessibility requirements

- Keyboard, screen reader and magnification throughout; every page prints in full.
- **44-pixel minimum touch targets** on touch devices (`@media (pointer: coarse)`), verified by
  measuring computed styles in a real browser rather than by reading the CSS.
- Captions and transcripts on all media; podcast transcripts highlight each sentence as spoken.
- Type set for reading: a measured line length, and a scale that does not lock body text to a single
  size.
- No horizontal overflow at 375 pixels in either front door.

## 10. Things that must not regress

1. **The unit reaches the build.** If `dsd-web` loses `PAC_UNIT=dsd` at build time, One DSD builds as
   One DHS and the difference is not obvious from the running site.
2. **One branch.** Both services build from `main`. A second branch per front door was how 244 files
   drifted apart once already.
3. **`web` before `dsd-web`.** The catalog that `web` loads is the catalog both front doors read.
4. **No paid call without authorization**, in tests, scripts, deploys or tooling.
5. **Published-only, parent-published** retrieval, enforced in both the function and its caller.
6. **Nothing about a question or an answer stored**, in the database or the logs.
7. **Both units build and both test runs pass** before a deploy.

## 11. Prepared and not active: Google Cloud

`deploy/google/cloudbuild.yaml` and its README describe running both front doors on Cloud Run with
Cloud SQL, Vertex AI in place of OpenAI, Secret Manager, and password-free database sign-in through
service-account identity. The project, image repository, database and network exist; the build file
has not been run as the live path. Railway remains the live platform. Nothing in the running system
depends on it.

If it is ever used: the Google database must have its OpenAI vectors cleared and rebuilt with Vertex
embeddings, because comparing a Vertex question against OpenAI vectors fails quietly rather than
loudly.

## 12. Open technical items

| Item | State |
|---|---|
| Reranking A/B | Built behind `ASK_RERANK_BUDGET_MS`. A baseline over 45 live questions exists; the comparison run waits on a no-traffic revision with the budget set. |
| Migrations `0020` and `0021` | Written, not deployed. They drop the removed answer-cache table and the two page-count tables, all still present in the database. |
| Structured output for Ask | The draft-then-repair chain could be replaced by schema-constrained generation. Gated on measurement, not yet started. |

## 13. The equity chain, programs and decision routing

The mapping layer is static data that pages and Ask read (docs/MAPPING.md). The equity chain and the DHS
equity ecosystem come from `data/equity-toolkit/ecosystem.json`, in the owner's order and words; every link
from an ecosystem goal to an ADSA goal is shown as a suggested connection. "Start from a decision" on `/work`
resolves a job family and a decision kind (and optionally a program) to a starting step and track in the
Equity Analysis Toolkit from `data/equity-toolkit/routing.json`. It is a GET form rendered on the server, so
it needs no JavaScript or database and its result is a shareable address with nothing personal in it. Ask
receives the same routing as tentative context (`lib/ask/routing-context.ts`) only when a question names a
program or a kind of decision; it never replaces the retrieved passages and never presents a review as an
obligation. The Toolkit player's files are not edited: its route adds a "Find your starting point" link and
accepts `?track=full|scan`.
