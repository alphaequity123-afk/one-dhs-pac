# Performance and responsiveness

Measured and changed on December 20, 2026. This page records what was measured, what the code now does about it,
what only the hosting can change, and how to check each claim. Raw measurements are kept outside the repository
(`/home/user/smoke/perf` on the machine that ran them); the numbers below are copied from them.

Nothing on this page has been checked on a deployed copy of this build. The live sites ran an older build while
these measurements were taken.

## What was measured

Both live sites, 14 pages each, two runs per page: a desktop browser, and a mid-range phone on a slow connection
(1.6 Mbit/s down, 150 ms delay, processor slowed four times). One hundred Ask questions with full timings.

| Rank | Where the time went | Evidence |
| --- | --- | --- |
| 1 | Ask: the library search in the database | 2.2 to 5.2 s on a quiet system; 11 to 39 s when two test runs overlapped. First words of an answer: median 5.8 s (One DSD), 21 s (One DHS, tested under load). |
| 2 | Equity Analysis Toolkit on a phone | Largest content after 10.5 to 14.8 s; layout shift 0.20; 1.5 MB of script sent uncompressed with `no-cache` by the live build. |
| 3 | A training page's video still on a phone | A 703 kB PNG still; largest content after 9 s. |
| 4 | Every file in `public/` re-checked on every page | `Cache-Control: public, max-age=0` on fonts (117 kB), pictures, and the compact pages' style sheets and scripts. |
| 5 | Full-size pictures sent where a small one is shown | One DSD Learn (older build): 1.37 MB in three pictures used as card backgrounds. One DSD home: a 3840-pixel JPEG (449 kB) as the welcome video's still. One DHS home: the same file as the landing picture. |

Not a problem: time to first byte (35 to 390 ms), script weight on ordinary pages (160 to 270 kB), layout shift
(under 0.03 everywhere except the toolkit), long tasks on a desktop.

## What the code now does

### Ask

- **Every database statement of an answer has a time limit.** Work a person is waiting on runs on a few connections
  whose statements the database stops after `ASK_DB_TIMEOUT_MS` (default 10,000 ms; `0` turns it off). See
  `lib/db-interactive.ts` and `lib/db.ts`. Maintenance scripts under `scripts/` open their own connections and are
  not limited.
- **A skipped stage is recorded.** The `timings` of an answer gain `search_timed_out`, `search_failed`,
  `graph_timed_out`, `graph_failed`, `related_timed_out`, `related_failed`, `web_timed_out`, `research_timed_out`
  (each `1` when it happened, absent otherwise) and `web_wait_ms`. One log line per skipped stage:
  `{"event":"ask_stage_skipped","stage":"search","outcome":"timeout","ms":10012}`. No question or answer text is logged.
- **`timings.build`** names the build that answered (Cloud Run revision, Railway commit, or the commit recorded at build).
- **The wait is described in plain words.** The server reports `library`, `sources` and `writing`; the Ask box shows
  "Searching the program library…", "Checking current sources…", "Writing the answer…" in the status line that
  said "Thinking…", which is also what a screen reader hears.
- **The wait for the web is 5 s instead of 8 s** when the library found enough and the person did not ask for
  current or outside information. In the recorded answers every web result that was used had arrived within 4.4 s.

When the library search is stopped at its limit, the answer is written without library sources. That is the
behaviour Ask already had for a failed search; it is now recorded instead of silent. Whether the reader should be
told in the answer itself is a decision for the owner.

### The search function (migration `0022_search_passages_index_first.sql`)

Not yet run against the production database. `npm run deploy:prepare` applies it.

| 100 real questions on a local copy of the full catalog (PostgreSQL 16, pgvector 0.6) | 0009 | 0022 |
| --- | --- | --- |
| Median / 90th percentile | 518 ms / 661 ms | 373 ms / 519 ms |
| Meaning-search candidates returned | 40 (the index's default limit) | 120 |
| Keyword-only top 8 the same as an exact reference | 99.5% | 99.3% (ties only) |
| Combined top 8 the same as an exact reference | 63% | 92% |

The stand-in vectors used locally are harder for the index than real embeddings, so the last row is a floor.
The keyword ranking (`ts_rank_cd` over every matching passage) is unchanged and is where most of the remaining
time goes: a six-word question matches about 35,000 of 61,140 passages.

Tested and not adopted, because results changed:

| Variant | Median | Library sources the live answers cited, found in the keyword top 8 (of 189) |
| --- | --- | --- |
| 0009 (ts_rank_cd over all matches) | 518 ms | 116 |
| ts_rank for all, ts_rank_cd for the best 2,000 | about 150 ms | 115, but 8% of the keyword top 8 differ and the best match can be lost |
| ts_rank only | about 150 ms | 59 |
| Dropping words found in more than 10% of passages | about 80 ms (keyword step) | 77 |
| Keyword cap of 12 words instead of 24 | no change | 116 (the questions average 6.5 words) |

So `lib/kb/text.ts` is unchanged: neither the 24-word cap nor the stop list was altered.

After applying, check one call:

```sql
explain (analyze, buffers)
select * from search_passages('equity | analysis', (select embedding from passages where embedding is not null limit 1), 40);
```

and, with `auto_explain` and `log_nested_statements` on for that session, confirm `Index Scan using
passages_embedding_idx` (180 rows) and `Bitmap Index Scan on passages_fts_idx`. To undo:
`supabase/rollback/0022_restore_search_passages_0009.sql`.

### Search suggestions (`GET /api/search`)

Stops waiting after 4 s and says "Search is taking longer than usual. Please try again in a moment, or browse the
Library." The same words are answered from memory for one minute. The search uses no cookie, role or sign-in, so
nothing about who asked is part of what is kept.

### Index health (`GET /api/health/index`)

No sign-in. Counts only.

```json
{
  "build": "one-dsd-2027-00042-abc", "unit": "dsd", "quality_automation": "off", "database_configured": true,
  "status": "complete",
  "measured_at": "2026-12-20T23:01:00.698Z",
  "index": {
    "published_resources": 9347, "published_resources_without_passages": 0,
    "passages": 61140, "passages_without_embedding": 0, "published_resources_with_unembedded_passages": 0,
    "newest_resource_update": "2026-12-20T21:28:02.039Z",
    "graph_edges": 7125, "published_top_level_resources": 3518, "published_top_level_resources_without_edges": 0,
    "migrations_applied": 22, "newest_migration": "0022_search_passages_index_first.sql"
  }
}
```

- `status` is `complete` when every published resource has passages and every passage has a vector, `incomplete`
  otherwise, `unavailable` (HTTP 503) when the database did not answer in time.
- `?slugs=a,b,c` (up to 80, lowercase letters, numbers and hyphens) adds `resources`: for each slug `found`,
  `published`, `passages`, `embedded_passages`. Use it for the canonical sources.
- One read-only transaction; each statement limited to 2.5 s; the result is kept for five minutes (a failure for
  thirty seconds), so calling it often cannot load the database.

### Page weight and delivery

- **Files in `public/` may be kept by the browser** (`lib/static-cache.ts`): fonts 30 days; pictures, audio and
  video 1 day, then a stale copy while a fresh one is fetched; the compact pages' and toolkit's style sheets and
  scripts 5 minutes. Documents and downloads are still checked every time. Nothing is marked immutable, because
  these files keep their names when they change. Resized pictures (`/_next/image`) follow the 1-day rule.
- **The approved landing picture** (3840 pixels, 449 kB) is no longer sent whole to every device. On One DSD it is
  the welcome video's still: requested at 1200 pixels (96 kB), and screens above 1400 device pixels then ask for the
  full size. On One DHS it is the landing picture of the compact home page: offered at 640, 1200, 1920 and 3840
  pixels so each screen takes the size it needs. The picture itself is unchanged.

Same build with and without the cache rules, on the phone profile:

| Measure | Without the rules | With the rules |
| --- | --- | --- |
| One DSD Learn (compact page), second visit: requests over the network | 14, of which 11 are re-checks | 1 (the page itself) |
| One DSD Learn, second visit: first paint, median of three pairs | 684 ms | 360 ms |
| A resource page or Ask, second visit: requests over the network | 6 and 4 (the font is re-checked) | 5 and 3 |
| One DSD home, first visit: bytes sent / largest picture / largest content shown | 802 kB / 449 kB / 4.6 s | 447 kB / 94 kB / 2.6 s |
| Any other page, first visit | unchanged | unchanged |

The test machine was busy while these ran, so the times are indicative; the request counts and byte counts are exact.
Pages that need the database were measured without one for the first-visit rows, so their content was the
"temporarily unavailable" version; the delivery of fonts, scripts, styles and pictures is the same either way.

Already right in this build, and left alone: the compact pages' pictures (sized sets of 400 to 3840 pixels, lazy
below the fold, width and height set); `next/image` with `sizes` on the full pages; the font's `font-display: swap`.

## What only the hosting can change

Prices are approximate list prices for us-central1 and should be checked in Google's pricing calculator before
deciding. Nothing here was changed; the code has no access to these settings.

| Change | Measured reason | Cost | Covered by |
| --- | --- | --- | --- |
| Move the database off the shared-core tier (`db-g1-small`) to one with a dedicated processor and more memory, for example `db-custom-1-3840` or `db-custom-2-7680`. | The same search on the same catalog takes about 0.5 s on a four-core test machine and 2.2 to 5.2 s on the live database when quiet, and 11 to 39 s with two requests at once: one shared processor does one search at a time. The passages table with vectors and its index (about 1.7 GB on the test copy) is also larger than the 1.7 GB of memory. | About $25 a month today; about $50 (1 processor, 3.75 GB) or about $100 (2 processors, 7.5 GB). The largest single improvement available for Ask. | `deploy/google/README.md` section 3 |
| Keep one instance of each front door warm (`--min-instances=1`). | Not measured as a problem while the sites were warm (first byte in 35 to 390 ms); a cold instance adds seconds to the first visit, and the README sets a warm instance for the zone only. The one-minute search memory and five-minute index-health memory are per instance. | Roughly $10 to $20 a month per service while idle. | section 6 (front doors have no minimum there) |
| Serve recordings from the bucket by signed address, or put Cloud CDN in front of it, instead of passing them through the application. | `/media/...` recordings of 36 to 148 MB stream through the Node process with `private, max-age=300` (a 36 MB read was verified on the live One DSD site). That holds an instance for the length of the download. The code already redirects to a signed address when the bucket is configured with access keys. | Signed addresses: none. Cloud CDN with a load balancer: about $18 a month plus traffic. | section 4 (bucket); CDN is not covered by any document |
| Run `npm run deploy:prepare` as part of every deployment that changes content, and `npm run kb:embed` when it reports passages without vectors. | See "Deployment and indexing" below. `GET /api/health/index` reports the result. | The job's run time; embedding new passages is a paid AI call and stays a separately authorized step. | section 6 ("Database step") |
| The two equity recordings over 32 MiB (51 MB and 36 MB) need `DHS_DSD_ZONE_ORIGIN` set at run time on both front doors, or a copy in the bucket. | With the setting they are served in 8 MiB parts (verified on the live One DSD site); without it the live One DHS site answered 500 for both. The 33.7 MB policy recording is always served in parts by this build; the live (older) builds answered 500 for it on both sites. | None for the setting. | section 5 (settings); `docs/ZONE-RETIREMENT-PLAN.md` |

## Deployment and indexing

`npm run deploy:prepare` is the only step that loads content: it applies migrations, loads
`data/kb/resources.jsonl` into `resources` and splits changed resources into `passages` **without vectors**
(`kb:load -- --no-embed`), loads blocks and workforce tags, and then **fails** if any passage lacks a vector
(`kb:embed -- --check-only`). Making the vectors is a separate, paid, authorized step: `npm run kb:embed`.

So a deployment that skips `deploy:prepare` leaves new resources out of the database entirely, and a deployment
that runs it but not `kb:embed` leaves new passages findable by keyword only. On Railway only the `web` service
runs `deploy:prepare`. On Google Cloud the build (`deploy/google/cloudbuild*.yaml`) does not run it at all: it is a
separate Cloud Run job, run by hand. `GET /api/health/index` shows which of these has happened.

## Ask read aloud (December 22, 2026)

The owner asked by microphone on a phone and waited almost 90 seconds for John. Measured on the live sites that night:
the answer took 8 to 18 seconds, and John started 1 minute 55 seconds (One DHS, Listen) to 2 minutes 25 seconds (One DSD,
automatic reading) after that request began. John's service made sound at less than half the speed it plays, and the
page waited for the whole answer and then for enough sound to play it without a pause.

- **John starts on the first finished sentence.** `components/ask-reader.ts` sends each checked sentence to
  `/api/ask/john` as it is written and plays its first sound at once. It needs the quick voice service:
  `JOHN_LIVE_VOICE_URL` and `JOHN_LIVE_VOICE_TOKEN`. Without them the earlier John service reads the finished answer.
- **The opening does not wait for the web** when the answer is read aloud and the library already answers
  (`lib/ask/opening.ts`). The rest continues from it with every source. Answers that are not read aloud are unchanged.
- **The library search is made ready when Ask opens** (`lib/ask/warm-library.ts`, migration `0024_pg_prewarm.sql`).
- **The knowledge graph is read while the web search runs**, not after it.
- One log line per answer, `ask_first_words`, gives the wait for the first words and its parts. Numbers only.
- **The two halves of the library search run at the same time** (`lib/ask/retrieve.ts`). The keyword half no longer
  waits for the question's vector. The results are the same (`tests/search-passages-migration.test.ts`).
