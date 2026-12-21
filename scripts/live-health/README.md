# Nightly live health check

`check.ts` pressure-tests a live site, gently and read-only, and says plainly what broke. It runs every night from
`.github/workflows/live-health.yml` on the repository's default branch (`main`), which checks out this folder from
each site's release branch, so One DSD is checked by `release/one-dsd-2027` and One DHS by `release/one-dhs-2027`.

What it checks, for one site:

| Check | What passes |
| --- | --- |
| Index | `/api/health/index` reports `complete`, every passage indexed |
| Crawl | the site map and main hubs, up to 400 pages: every page answers 200, no redirect loops |
| Files | every same-site image, recording, film, caption file and document those pages link to answers with a fitting content type |
| Browser | 15 key pages, desktop and iPhone: no console errors, no page errors, nothing wider than the screen |
| Speed | time to first byte of the key pages, p95 at most 2 s; 10 requests at once to three pages all answer |
| Ask | two fixed questions from `evals/ask/golden.jsonl` come back answered, with sources |
| Second address | (One DHS) the Railway address runs the same build with a complete index |

Where results appear: the run's job summary, the run artifact `live-health-<site>` (`results.json`, `summary.md`),
and, when a site fails, the issue **Live health check failed: &lt;site&gt;**, which is updated while it keeps failing
and closes itself when a later run passes.

Run it by hand (Playwright is optional locally; `--no-browser` skips that check):

```sh
node scripts/live-health/check.ts --base https://dsd.peopleaccessculture.com --out output/live-health/dsd
PLAYWRIGHT_DIR=/folder/with/node_modules/playwright node scripts/live-health/check.ts \
  --base https://dhs.peopleaccessculture.com --also https://one-dhs-2027-production.up.railway.app --out output/live-health/dhs
```

Options: `--max-pages 400`, `--max-files 600`, `--concurrency 3` (at most 4), `--ask 2` (0 skips Ask),
`--p95-ms 2000`, `--burst 10`, `--burst-p95-ms 5000`, `--no-browser`. Shared crawl scope: `scripts/smoke/crawl-scope.mjs`.
The pure helpers in `lib.ts` are covered by `tests/live-health.test.ts`.
