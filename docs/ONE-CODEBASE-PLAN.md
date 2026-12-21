<!-- The plan for retiring the original application. Kept up to date as steps complete; each step lists how it is
verified. The address checklist is scripts/one-codebase/address-checklist.mjs. -->

# One codebase: code review and plan to retire the original application

Prepared 2026-12-21. Read-only review: nothing was changed, built, committed or deployed.

Names used here:

- **The 2027 application** (repo A): `alphaequity123-afk/one-dhs-pac`, release branches `release/one-dsd-2027` and `release/one-dhs-2027`. One codebase that builds One DSD and One DHS (`PAC_UNIT=dsd|dhs`).
- **The original application** (repo B): `alphaequity123-afk/one-dsd-people-access-culture`, branch `main` (reviewed at `02bd02b4`, merged as `5f0beaa5`).
- **The fallback**: any address the 2027 application has no page for is fetched from the original application (`lib/dsd-zone.ts`, setting `DHS_DSD_ZONE_ORIGIN`).

---

## Summary for the owner (one page)

**Where things stand.** The two public sites already come from one codebase. What is left is a second, older application that quietly supplies the pages the 2027 codebase does not have. A reader cannot tell which application drew a page, except when the two disagree, and they have disagreed several times this week.

**How big the job is.**

| | Number |
|---|---:|
| Pages in the original application | 227 |
| Already replaced by a 2027 page (no reader can reach the old one) | 46 |
| Owner, consultant and team tools | 35 |
| Retired stubs that only forward somewhere else | 21 |
| **Reader pages the original application still supplies** | **125** |
| of those, reached from One DSD / from One DHS | 86 / 122 |
| Old addresses that 2027 pages link to today | about 1,150 |
| of those, already have a finished 2027 page to open instead | about 1,090 |
| Recordings and pictures held only by the original application | about 4.4 GB, 7,600 files |

The count of 125 overstates the work. Most of the traffic goes to courses, lessons, readings and policy summaries, and the 2027 application already holds the text of all of them (9,575 records). For those, the job is to point the old address at the page that exists, not to rebuild anything.

Estimated effort: **about 40 to 60 working days of work** if the owner tools are retired and One DHS follows the choices One DSD has already made (the step sizes in section 4 add up to about 50). Steps 6 to 10 do not depend on each other and can run side by side, so the calendar time can be roughly half that. Add 15 to 25 days if the owner tools and in-place page editing are to be rebuilt. The December 7 plan estimated 34 to 54 days for the same ground; the course rebuild of December 20 removed its largest item, and this review adds work that plan did not count (the safety net, the voice path, security settings and the browser-draft handover).

**The order.** Fourteen small steps, each one shippable and reversible on its own:

1. Safety net first: a checklist of every old address, and a switch for each group of pages.
2. Ask's voice stops passing through the original application.
3. Pictures and recordings that 2027 pages already show move into 2027 storage.
4. Old course, lesson, reading, library and policy addresses open the 2027 page.
5. One DHS gets the same forwarding One DSD already has.
6. Small reference pages.
7. Learn hub pages (collections, paths, cultural intelligence and similar).
8. Community outreach.
9. CLAS and intercultural lessons with their recordings.
10. The self-directed course player.
11. Planning tools that keep a draft in the reader's browser.
12. Old bookmarks: the forwarding list.
13. Owner tools and the original database: export, decide, retire.
14. Switch off.

**What a reader will notice.** Ideally nothing, except that Ask, the voices, sharing, downloads and the personal welcome behave the same on every page. Three things will look different and should be expected: old course addresses open the newer course layout; the old top banner (a hand-made copy of the 2027 banner) disappears because the real one is used; and a mistyped address shows the 2027 "page not found" instead of the old one.

**What "done" means.**

- The setting `DHS_DSD_ZONE_ORIGIN` is removed from every hosted service and build file, and `lib/dsd-zone.ts` is deleted.
- Every address on the checklist answers on both sites with the original application stopped.
- The original application's service is switched off, its database is backed up, and its repository is archived read-only.
- One repository remains.

**Three things that could go wrong** (detail in section 4): course wording that exists only in the original application's database; 4.4 GB of recordings that are not in the code repository; and things the original application supplies without anyone having asked for them (the "do not index this site" rule, security settings, old-bookmark forwarding).

**Five questions only you can answer** are in section 5, each with a recommended answer.

---

## Progress

| Date | Step | Done | Verified |
|---|---|---|---|
| 2026-12-21 | 1(c) | The 2027 application sends the standard security headers on every page and file (`lib/security-headers.ts`). A site-wide content security policy is still to do, report-only first. `robots.txt` is still supplied by the original application. | `curl -I` on both Railway 2027 sites; Ask, hub, course, journal and toolkit pages re-checked after the change. |
| 2026-12-21 | 1(a) | The address checklist (`scripts/one-codebase/address-checklist.mjs`). The original application marks its responses `X-Served-By: original` (its PR 271), so the checklist counts what it still supplies. | Baseline 2026-12-21 03:20 UTC, 1,986 addresses per site. One DSD: 1,948 answer, 38 not found, 0 server errors, 0 off site; **1,442 still answered by the original application**, 528 by the 2027 application. One DHS: 1,944 answer, 42 not found, 0 server errors, 0 off site; **1,480 by the original**, 489 by 2027. Most of the not-found entries are fragments of addresses in the code (`/media`, `/r`, `/g`), not links a reader can press; they are to be sorted in step 12. |
| 2026-12-21 | 2 | Blocked: the 2027 services do not hold John's voice credentials, and Railway shows the original service's values to this session by name only. John's voice works today through the original application's read-aloud route (verified 2026-12-20). | |
| 2026-12-21 | 1(b), 1(c), 1(d) | **Per-group switch:** the fallback in `lib/dsd-zone.ts` is now a named list, one line per migration step (2, 4 to 13, and a last line for media and files every remaining original page uses, which goes at step 14); a step removes its own line. Any other unknown address gets the 2027 "page not found", which now keeps "Ask about this page" off. **robots.txt** comes from the 2027 application (`app/robots.ts`) with the original's exact rule (`User-Agent: *`, `Disallow: /`). **Content security policy:** sent site-wide in report-only mode from `proxy.ts` (`lib/security-headers.ts`); it allows this site, inline scripts and styles, `data:`/`blob:`, the media bucket and the original application, so nothing is blocked; enforcing it would stop scripts, pictures, recordings and connections from any other site, plugins, and forms sent elsewhere. Pages the original application still draws keep its own enforced policy. The checklist now records which application answered each hop and has `--uncovered`, to run before removing a line. **1(d)** not done: the database export needs the owner's database access (read-only `pg_dump` of the wording tables). | Live checklist on both sites (2026-12-21, 18:31 and 18:35 UTC, plus 213 original page and redirect addresses): `--uncovered` finds 0 addresses the original answers with a page outside the list on either site (One DHS needed `/favicon.ico`). Same local build of each unit run twice, with the old catch-all and with the list: One DSD 15 of 2,238 addresses changed, One DHS 15 of 2,235, every one an address unknown to both applications (404 from the original before, 404 from 2027 after). Local list build against the live site: the same unknown addresses plus `/robots.txt`, now from 2027 with identical text. Playwright on 70 One DSD and 55 One DHS live pages: 2027 pages load only from the site itself and the media bucket; 46 local pages under the report-only policy: no reports. The community brief download's direct call to the original (`/api/downloads/brief/<id>`) answers and does not use the fallback. `tsc`, full vitest and both builds with the runtime staging pass. |
| 2026-12-21 | 6, 7 | 46 reader addresses now answer from the 2027 application: the step 6 reference pages (Understanding DHS, Approaches to equity, Equity Strategic Framework, Equity Policy and its register, program model and implementation, employee resource groups, team kits, Tribal referral, Find the right person, the DHS offices directory and its nine entries, Share a result) and the step 7 Learn hubs (8 collections, 5 paths, the Cultural Intelligence collection and its two research pages, Emotions and values, Diversity, Teams and Cross-Collaboration, Community connections, the Core 15, Engagement resources, the CLAS and intercultural hubs). Wording is kept as typed data in `data/reference-pages/`, drawn by `components/reference/reference-page.tsx`; 707 course, reading and library links open their `/r/` page (`lib/reference-pages/links.ts`). The five program stages open their `/r/` record and the leaders-only equity baseline opens the Library's equity data (`lib/reference-pages/redirects.ts`). Every page is built ahead of time; each Teams and Cross-Collaboration choice is its own prebuilt page. Still with the original application: `/program/reflection`, `/equity-policy/analysis*`, `/learn/clas/collection` and the CLAS and intercultural lessons (step 9). | `tests/reference-pages.test.ts` (every original item, every link, wording rules, the right-person helper against 83 answers recorded from the original); `scripts/reference-pages/check-live-links.mjs` on both live sites (211 linked and shown addresses, all answer); side-by-side with Playwright, desktop and iPhone. |
| 2026-12-21 | 11 | **Planning tools moved** into the 2027 application, static, both sites: `/practice/clas`, `/practice/requirements`, `/my-work/plan`, `/my-work/action-plan`, `/equity-review` (One DSD; One DHS keeps opening the toolkit), `/equity-review/analyze`, and the Amplify pages `ideas`, `co-leads`, `well-being`. Practice plans and action plans use the original's browser keys and shapes, so drafts made on the original pages open in the new tools. `lib/legacy-notes.ts` offers them, the original's decision records and reflections (`one-dsd-decision-records-v1`, `one-dsd-reflections-v1`, stranded on One DSD since its My work redirect) and kept toolkit or document-analysis work to the journal on both sites. `/equity-review/general` and `/hcbs` forward to the two review tools, `/equity-review/toolkit` to the Equity Analysis Toolkit on both sites, `/equity-review/data` to the consultant data page; One DHS now follows One DSD: `/my-work` and its other addresses (`reflections`, `decision-records`, `explore`, `transfer`) open Your work. "Analyze a document" stays off (question 4): its address says in one line that Ask reads an attached document. The step 11 line and the `beforeFiles` entries for the five Amplify and practice addresses are gone; `/api/tutor` and `/api/practice` moved to the last line because original pages of steps 5, 6 and 9 still call them; `/api/analyze` and `/api/ltss` had no other caller. | `--uncovered` on live receipts of both sites (19:42 and 19:46 UTC, 2,159 addresses each): 16 (One DSD) and 19 (One DHS) addresses leave the list; each answers on the local build of its unit (page, the original's forwarding, or Your work) except `/api/analyze`, `/api/analyze/upload` and `/api/ltss`, which now give "not found" as intended. Drafts made on the live original pages in one browser profile (exact keys confirmed: `one-dsd-practice-plans-v1`, `one-dsd-action-plans-v1`, and on One DHS `one-dsd-reflections-v1`, `one-dsd-decision-records-v1`) open in the local builds served on the same origin name, and the journal offers them. Playwright side by side, desktop and iPhone: no console errors, no sideways overflow, every control reached by Tab; every heading and link of the originals present except the owner-rule removals and the `/ask/study` and team-space links. Time to first byte, local build, 20 at a time: median 65 to 105 ms, p95 under 230 ms (live original before: 0.25 to 0.7 s single requests, up to 4.7 s). `tsc`, full vitest and both builds with the runtime staging pass. |
| 2026-12-21 | 5, 12 | **Step 5:** One DHS opens the same pages One DSD does for the old program addresses (`lib/old-addresses.ts`; the `/one-dsd/<section>` rule in `proxy.ts` now applies on both sites): `/leading*` Leadership, `/learn/sources`, `/minnesota-agencies*`, `/administrations*` the Library, `/operationalizing-equity`, `/explore*` Learn, `/courses` all courses, `/my-work` and `/my-work/explore` Your work, the `/one-dsd` leadership, planning, programs, scenarios, plan and evidence pages Begin with equity. Where One DHS has its own page it opens that: `/practice-guides*` Tools for your work, `/learn/paths` Learn's learning pathways, `/collections` and `/learn/collections` the Library's collections. On both sites `/learn/leadership-styles/<style>` now opens that style's page in the styles guide (all six original styles have one) and the module's other pages open the guide, instead of the Leadership page. Kept on One DHS until step 11: `/my-work/reflections`, `/decision-records`, `/transfer` (they hold drafts in the reader's browser that the journal does not offer yet; One DSD already forwards them). The 13 scenario videos were not rebuilt. **Step 12:** 25 of the original's redirect rules and 4 of its redirect-only pages moved, each opening its final page in one step (orientation, the retired learning stages, `/paths`, `/journeys`, `/contribute`, `/toolkit-studio`, `/blueprint`, `/professional-support`, `/guided-start`, `/my-view`, `/communities`, `/one-dsd/team/learning-lab`, `/program/foundation`, `/program-foundation/legacy-resources`, the Water We Swim In media addresses). Not moved: the guard rule and the ten owner-workspace rules (`/one-dsd-team` now sits on step 13's line); old course, library, resource and reading rules (step 4); the self-directed data files (already in `lib/media/self-directed.ts`); `/videos/end-user-guide/…` (its destination is media only the original holds, step 14). The fallback lines for steps 5 and 12 are removed. | `tests/old-addresses.test.ts` (every address, both sites, destination is a page of this application, no second redirect); `--uncovered` on the local receipts finds 0 on both sites. Local builds against the original application, checklist plus 134 extra addresses: One DSD 2,243 addresses, 0 server errors, the only changes against live besides other merged steps are the 12 leadership-styles addresses; One DHS 2,240 addresses, 0 server errors, 73 fewer answered by the original (1,588 to 1,515), each now a 2027 page. Playwright on 26 landing pages per site, desktop and iPhone: no console errors, no sideways scrolling. The original's own redirect responses carry no `X-Served-By`, so each rule's source was also requested on both live sites before the change. `tsc`, full vitest and both builds with the runtime staging pass. |
| 2026-12-21 | 4 | **Old addresses open the 2027 page.** Route handlers for `/courses`, `/c`, `/ci`, `/library/<id>`, `/resources`, `/share`, `/learn/readings`, `/community-outreach/policies/<id>`, `/podcasts`, `/source-reading` and `/search` look the old address up in the database (`resources.legacy_href`, published records only, `lib/legacy-redirect.ts`) and answer with a temporary relative redirect to `/r/<slug>`; a lesson address opens the lesson in the course layout of December 20, a course address the course. The original's own forwarding comes along (Tribal referral courses, the retired workshop, the retired plan references, the self-directed player numbers). An address with no record opens Learn or the Library with a plain note (`components/moved-note.tsx`). The 8 policy summaries written after the export are imported from `data/community-outreach/policies.json` (`lib/kb/added-policies.ts`), so all 282 link to `/r/`. `/learn/readings/pathways` and its service-notice practice are rebuilt as 2027 pages; `/podcasts/<id>` opens the Audio library; `/source-reading/<id>` opens the publisher's page; `/search` opens the Library search. "Open the interactive lesson" is gone; the four course podcasts the original showed on course pages for courses 2027 holds are on those pages (`components/course-podcast.tsx`). The research catalog links straight to `/r/`. The step 4 line is removed from the fallback list. **Courses the export lacked:** 56 courses the original published later or rebuilt (16 leadership style courses, 7 cultural navigation, 6 culture and well-being, 7 conflict, 6 culture and power, 12 policy and law, the framework introduction, and the rebuilt Equity vs. equality, which replaces the earlier version and keeps its lesson slugs) are imported from the original's course files (`scripts/curation/build-added-courses.mjs`, `data/kb/source/added-pack-courses.json.gz`, `lib/kb/added-pack-courses.ts`), 246 lessons, every one in the course layout; the 87 discussion videos keep their addresses, captions and conversation (`components/lesson-video.tsx`). **Older lesson player material:** the worked examples, practice conversations, timelines and sample data of 44 lessons are on those lessons (`data/legacy/lesson-practice.json`, `components/lesson-practice.tsx`), and their 12 practice recordings are served from the bucket at their own addresses (`/audio/learning-examples/`, in the copy inventory; the route falls back to the original on a miss). Files under `/library/equity-review-tools/` and `/library/one-dsd-planning/` are served from the bucket. | **Wording (risk 1):** the live original page of every course (648), lesson (3,838) and reading (304) was read through the fallback and compared sentence by sentence with the 2027 text and with the export. 138 pages differ by 25 words or more; for 137 the differing wording is in the original application's own files (older course descriptions that 2027 has since revised, the older player's practice companions and prompts, related-reading cards) and 1 is formatting; **none has wording found only in the original's database.** The rebuilt Equity vs. equality course is imported; the rebuilt Equity Analysis Toolkit course opens the toolkit player (`/learn/equity-toolkit`), which holds that version. Local build of each unit with a database: every course, lesson, reading, policy and library address on the checklist (about 7,150 on One DSD) ends 200 on `/r/` except those kept with the original or forwarded as the original did; `--uncovered` finds 0; outside step 4 only pages other merged steps moved changed. Playwright, desktop and iPhone: no console errors, no sideways overflow. |
| 2026-12-21 | 9 | The nine CLAS lessons, their nine job aids, the CLAS curriculum overview and collection, and the seven intercultural lessons with their overview (28 addresses) are pages of the 2027 application (`app/learn/clas`, `app/learn/intercultural`; data in `data/clas-curriculum`, `data/intercultural-curriculum`, written by `scripts/learning/import-clas-intercultural.ts`). Each lesson plays its approved recording with captions and a synced or complete transcript, built from the release's own caption files; the recordings keep their addresses and are still served by the original (the lesson videos, posters and captions are not in the bucket yet). The step 9 line is gone; the CLAS and intercultural hubs stay on the step 7 line until that step ships. The lesson tutor's guidance still calls the original `/api/tutor` (step 11). | `--uncovered` on the 18:31/18:35 full receipts and fresh receipts of the 28 addresses: 0 dropped on either site. Live media checked against the approved release hashes: 64 of 80 files byte-identical; the 16 posters differ only because the original serves its 4K picture at the poster address. Transcripts word-for-word equal to the 16 protected recorded transcripts. Side by side with the live pages (Playwright): every heading and media item present; only the original's own download links, "Study this resource" and the QR link to `/home` differ. Desktop and iPhone: no console errors, no sideways scrolling, every control reached by keyboard. Time to first byte (median of 5): live today 0.28 to 0.49 s through the fallback; a 2027 page of the same kind 0.17 s live; the new pages 0.004 to 0.011 s on a local build, the same as that 2027 page there. |

## How this was checked

- Every `page.tsx` and `route.ts` in both repositories was listed and matched the way Next.js matches a request: redirects, then `proxy.ts`, then the `beforeFiles` rewrites, then the application's own files and pages, then the fallback. Scripts and their output are in `the review's working scripts `.
- Links were read from the 2027 code and data that are loaded at run time (review logs under `data/editorial/` and similar record files were left out).
- The crawl receipts the 221-page crawls of each deployed site taken on 2026-12-20 were classified page by page.
- A few single requests were made to the deployed sites to confirm behaviour. No AI service was called.
- `docs/ZONE-RETIREMENT-PLAN.md` in repo A (2026-12-07) already planned this work in four phases. This review checks it against today's code and replaces its estimates where things have changed. The main change: on 2026-12-20 the catalog courses were rebuilt inside the 2027 application (`docs/RISE-COURSE-FORMAT.md`), which removes the largest item from that plan.

Limits, stated plainly:

- The crawls stopped at 901 pages per site with more than 8,000 links still queued, so they are a sample, not a census.
- Links stored in the 2027 database (resource bodies) and links inside original-application pages were not walked one by one.
- The live databases were not queried. Counts of "already has a 2027 page" come from the import file `data/kb/resources.jsonl`, not from what is published today.
- The deployed One DSD site does not match this worktree in at least one place: `/my-work/plan` redirects to `/work` on `dsd.peopleaccessculture.com`, while `next.config.ts` here deliberately leaves it alone. The findings describe the code; a deploy is needed before they describe the site.

---

## 1. What the original application still supplies

### 1.1 Size of the two applications

| | 2027 application (A) | Original application (B) |
|---|---:|---:|
| Pages (`page.tsx`) | 111 | 227 |
| Route handlers (`route.ts`) | 20 | 99 (93 under `app/api`) |
| TypeScript in `app`, `components`, `lib` | 526 files, 36,551 lines | 1,680 files, 201,366 lines |
| of which `lib/content` | | 413 files, 84,147 lines, plus 623 JSON files (57 MB) |
| Test files | 218 (in `tests/`) | 273 (beside the code) |
| `public/` in the repository | 452 MB, 916 files | 557 MB, 5,848 files |
| Media restored at build time, not in git | (bucket) | 4.4 GB, 7,627 files (`config/railway-release-assets.json`) |
| Database | one `DATABASE_URL`, 22 migrations, about 30 tables | four connection settings, 68 migrations, 69 tables in schemas `pac` and `pac_auth` |

### 1.2 Every route in the original application, in four classes

| Class | Pages | Handlers | Lines in the route files |
|---|---:|---:|---:|
| (a) Reader-facing and reachable through a 2027 front door today | 125 | 16 | 7,222 |
| (b) Owner, editor, team or internal | 35 | 70 | 4,723 |
| (c) Replaced: a 2027 page or redirect answers first on both sites | 46 | 6 | 3,667 |
| (d) Dead or retired stub | 21 | 7 | 396 |
| Total | 227 | 99 | 16,008 |

The line counts are the route files only. Almost every original page imports far more than its own file: the import closure of a typical reader page is 340 to 570 files, 69,000 to 107,000 lines and 43 to 55 MB of JSON, because every page reaches `components/editable-surface.tsx`, `lib/content/corpus.ts` and the database layer (`evidence/b-closure.json`). **Copying page files across is therefore not a workable method**; phase 1 found the same ("their import closure pulled about 850 files").

Of the 125 reader pages, 86 reach the original application from One DSD and 122 from One DHS. 39 are One DHS only, because One DSD already forwards them (see 1.5). 41 of the 125 are linked from running 2027 code; the others are reached from original-application pages or by a typed or bookmarked address.

### 1.3 Class (a): reader-facing groups

"Linked" means distinct addresses in 2027 code or data loaded at run time. "Has /r/" means published records in the 2027 import file whose recorded old address matches.

| Group (repo B `app/…`) | Pages | Lines in folder | Linked from 2027 | Has /r/ | Reach | Notes |
|---|---:|---:|---:|---:|---|---|
| `courses/[courseId]`, `[lessonId]`, index | 3 | 541 | 489 courses, plus "Open the interactive lesson" on course pages | 773 + 3,869 | both (index: DHS only) | Largest group. 16 of the 35 fallback pages in the One DSD crawl. 2027 equivalent is `/r/<slug>`; 484 of the 489 linked courses match exactly one published record. |
| `learn/readings/*` | 4 | 148 | 304 | 304 | both | All 304 match. |
| `community-outreach/*` | 11 | 862 | 288 (282 policies) | 484 | both | 274 of 282 linked policies match; 8 newer ones are not imported. |
| `library/[id]`, `resources`, `resources/[id]` | 3 | 944 | 29 | 90 | both | All 28 linked items match. |
| `learn/collections/[collection]`, `learn/paths/[journeyId]`, indexes | 4 | 192 | 15 | 0 | items both; indexes DHS only | Linked from `app/learn/dsd-learn.tsx`. |
| `learn/clas/*` | 5 | 129 | 1 | 18 | both | 129 MB of lesson recordings. |
| `learn/intercultural/*` | 3 | 145 | 1 | 14 | both | |
| `learn/cultural-intelligence/*` | 3 | 241 | 3 | 21 | both | Linked from `/research-and-evidence`. |
| `learn/{emotions-and-values, diversity, collaboration, community-connections, core-15, engagement-resources, tribal-referral, self-directed}` | 8 | about 240 | 6 | 0 | both | `self-directed` forwards to the static player. |
| `learn/leadership-styles/*`, `learn/sources` | 7 | 543 | 0 | 82 | DHS only | One DSD forwards to `/learn/leadership` and `/library`. |
| `equity-review` hub, `toolkit`, `[tool]`, `analyze` | 4 | 125 | 4 | 0 | DSD: all; DHS: `[tool]`, `analyze` | `analyze` calls an AI route that is switched off in production (see 3.1). |
| `equity-policy/*`, `equity-framework`, `approaches-to-equity`, `understanding-dhs`, `employee-resource-groups`, `operationalizing-equity`, `team-kits` | 10 | 723 | 4 | 3 | both (some DHS only) | Small closures: 12 to 25 files each. |
| `program/{model, implementation, [stage], reflection}` | 4 | 223 | 1 | 33 | both | |
| `data/equity-baseline/*` | 3 | 383 | 2 | 42 | both | |
| `practice/clas`, `practice/requirements` | 2 | 83 | 2 | 1 | both, sent first (`beforeFiles`) | Planning worksheets; drafts stay in the browser. |
| `my-work/*` | 7 | 226 | 1 | 0 | DSD: `plan`, `action-plan`; DHS: all 7 | Browser-only storage (`lib/client/storage-keys.ts`). |
| `one-dsd/amplify/{ideas, co-leads, well-being}` | 3 | 9 | 0 at run time | 0 | both, sent first | |
| `one-dsd/{leadership, planning, programs/*, scenarios/*}` | 6 | 274 | 0 at run time | 2 | DHS only | One DSD sends every such address to `/start` (`proxy.ts`). |
| `leading/*`, `explore/*`, `administrations/*`, `minnesota-agencies/*`, `collections`, `practice-guides/[slug]` | 17 | 1,010 | 0 | 0 | DHS only | One DSD already forwards all of these. |
| `growth/*`, `paths/*`, `domains/[id]`, `areas/work/[areaId]` | 6 | about 300 | 1 | 0 | both | No link from 2027 pages except `/paths` in the charter. |
| `support/{directory, directory/[id], right-person, share-result}` | 4 | 136 | 1 | 0 | both | |
| `share/*` | 5 | 399 | 0 | 0 | both | Share links made on original pages point here. |
| `search`, `podcasts/[id]`, `source-reading/[id]` | 3 | 150 | 0 direct; Ask builds `/podcasts` and `/source-reading` links (`app/ask/page.tsx:31`) | 0 | both | |
| Handlers a reader's browser calls | 16 | 835 | | | both | `/api/ask/read-aloud`, `/api/ask/{voice, voice/worker, transcribe, export}`, `/api/analyze*`, `/api/tutor`, `/api/ltss`, `/api/learn/*`, `/api/downloads/[kind]/[id]`, and four media routes that read a server disk (`/learning/course-media/[name]`, `/learning/leadership-videos/[name]`, `/learning/geffen-read-aloud/courses/[name]`, `/audio/geffen-read-aloud/[...segments]`). |

Static files the 2027 application uses but does not hold (served from the original application's `public/`):

| What | Where it is used in repo A | Size |
|---|---|---:|
| 239 course pictures (`/images/covers/*`, `/images/course-*/*`) | every file under `data/rise/` | 71 MB |
| Three equity videos and the policy recording | `lib/equity-toolkit/media.ts`, `lib/media/protected-recordings.ts`; fetched from the original application's address by `app/recording-file/[id]/route.ts` | about 370 MB |
| Equity in everyday decisions lesson media (24 files) | `data/equity-toolkit/everyday-decisions.json` | small |
| Self-directed player `/learning/self-directed/index.html` and its data | `app/page.tsx:116`, `lib/equity-toolkit/in-practice.ts` | 2.9 GB, 4,898 files |
| `/toolkit-work/*.html` (26 files) | `app/learn/equity-toolkit/apply/page.tsx` | 5.6 MB |

Things supplied without a link, found by request:

- **`/robots.txt`** is answered by the original application (`app/robots.ts`); the 2027 application has none.
- **Security headers.** A 2027 page (`/learn`) is sent with no Content-Security-Policy, no `X-Frame-Options`, no `X-Robots-Tag: noindex` and no HSTS. An original-application page (`/courses/…`) carries all of them (`next.config.ts` in repo B). Readers get two different levels of protection today depending on the page.
- **The "page not found" page.** Any unknown address falls through, so readers see the original application's `not-found.tsx`.
- **Old-bookmark forwarding.** 60 redirect rules in repo B `next.config.ts` plus 89 in `config/legacy-course-data-redirects.json`.
- **A server-to-server call.** `lib/downloads/community-brief.ts` fetches `/api/downloads/brief/<id>` from the original application when a reader downloads a community brief, and silently uses the plainer layout if that fails.

### 1.4 Class (b): owner, editor, team and internal

| Group | Pages | Handlers | Lines | What it is |
|---|---:|---:|---:|---|
| `consultant/*` and `api/consultant/*` | 24 | 33 | 3,740 | Owner workspace behind an access-key form (`app/consultant/layout.tsx`): registry, audit, evaluations, orchestrator, research, resource creation and release, content review, toolkit cases, Ask records. |
| `api/page-edits`, `api/page-text`, `api/owner/*`, `api/media/*`, `api/course-media` | | 8 | 517 | In-place page editing and owner media upload. |
| `equity-workspace/*`, `api/equity-workspace/*` | 3 | 10 | 413 | Policy analysis cases with owner sign-in. |
| `team-space`, `one-dsd/team/{workspace, resource-selections}`, `api/team-space`, `api/one-dsd/team*` | 3 | 4 | about 250 | Team sign-in and decision records. |
| `api/contribute/*`, `api/leaders/*` | | 9 | 613 | Contributor and leaders sign-in. No page links to the contributor routes: `/contribute` redirects to `/support`. |
| `api/offline/*`, `api/cron/orchestrate`, `api/health`, `api/connected`, `api/practice/*` | | 6 | 258 | Offline edition, scheduled job, health check, internal helpers. |
| `embedded-tools/*`, `ask/study`, `home` | 4 | | 152 | Frame-only tools, an owner study view and an alternate home. Unsure whether `home` and `one-dsd/team/resource-selections` are meant for readers; check by opening them signed out. |

These answer on the public front doors today (for example `https://dsd.peopleaccessculture.com/consultant/program` returns the "Consultant Workspace" sign-in). They are protected by sign-in, not by being unreachable.

### 1.5 Class (c): replaced by a 2027 page

No reader can reach these 46 pages and 6 handlers through either front door, and the original application's own address forwards page visits to a One DSD address unless the request carries the front-door mark (repo B `next.config.ts`, first redirect; confirmed: `one-people-access-culture.up.railway.app/learn` answers 307).

| Original route | 2027 route that answers |
|---|---|
| `/`, `/about`, `/start`, `/support`, `/site-map`, `/user-guide`, `/research-and-evidence`, `/equity-centered-practice`, `/audio-library` | same address in repo A |
| `/learn`, `/library`, `/ask`, `/areas`, `/areas/[id]`, `/practice`, `/practice/[id]` (which also takes `/practice/measurement`) | same address |
| `/learn/equity-toolkit` and `/apply`, `/curriculum`, `/curriculum/[lesson]`, `/goals`, `/policy-review`, `/practice`; `/learn/equity-in-practice` | same address (phase 1, 2026-12-07) |
| `/equity-review/structural`, `/equity-review/working-group-plan` | same address |
| `/minnesota-communities/[id]`, `/[id]/[part]`, `/calendar`, `/calendar/cultural-calendar.ics` | same address |
| `/minnesota-communities`, `/program-foundation` | same address on One DSD; on One DHS `lib/unit-redirects.ts` sends them to `/library?collection=minnesota-communities` and `/user-guide` |
| `/one-dsd`, `/one-dsd/team`, `/one-dsd/amplify`, `/amplify/{gatherings, materials, mentoring}` | `/one-dsd`, `/one-dsd/team`, `/one-dsd/amplify/[[...path]]` |
| `/learn/water-we-swim-in` and its six sub-pages | redirect to `/one-dsd/workplace/water-we-swim-in` |
| `/collections/[theme]` | redirect to `/library?collection=<id>` |
| `/api/ask`, `/api/ask-attachment`, `/api/search`, `/api/downloads/page`, `/media/community-heroes/[file]` | same address in repo A (`/media/[...path]` for the last) |

One consequence to check: original-application pages call three of those handlers expecting their own version. `components/page-ask.tsx` in repo B posts to `/api/ask` knowing it is the 2027 one, but `components/analysis/analyze-workspace.tsx` uploads to `/api/ask-attachment`, and the original `/search` page expects its own `/api/search`. Both now land on 2027 handlers with a different contract.

### 1.6 Class (d): dead or retired

| Route | Evidence |
|---|---|
| `/toolkit-studio`, `/toolkit-studio/[card]`, `/one-dsd/team/learning-lab` | Redirected in repo B `next.config.ts` ("Retired Oct 2026"); confirmed 307 on the live site. |
| `/one-dsd/plan`, `/one-dsd/evidence` and its three sub-pages | Each page file is a two-line `redirect("/program/model")`; also in `lib/program/retired-features.ts`. |
| `/support/request`, `/support/track` | Two-line redirects to `/support/right-person`; `CONSULTATION_REQUESTS_REMOVED = true`. |
| `/equity-review/director-toolkit`, `/templates`, `/consultant/studio` | Page files call `notFound()`. Owner decision 2026-11-26 retired the Equity Director Toolkit. |
| `/equity-review/data`, `/consultant`, `/consultant/one-dsd-team`, `/guided-start`, `/domains`, `/learn/[stage]`, `/program-foundation/legacy-resources`, `/one-dsd/planning/report`, `/my-view` | Redirect-only pages or `next.config.ts` redirects. |
| `/api/equity-analysis` (3), `/api/program/outcomes`, `/api/sp-clone-request` | Every method returns `staffWriteClosedResponse()` (`lib/product/staff-lock.ts`, "HARD PRODUCT LOCK, September 2026"). |
| `/api/intake`, `/api/intake/[id]` | Consultation intake was removed; nothing links to them. |

---

## 2. What the reader-facing groups depend on

### 2.1 Data

| Group | Content files in repo B | Database | Media |
|---|---|---|---|
| Courses and lessons | `lib/content/courses/` 46 MB: `recovered.json` (7 MB), `authored/` (17 folders), `rise/`, `manifest.json`, `completed-podcasts.json`, cover and lesson picture overrides | Read through `prepareEditableSurface("course.<id>")`: when production runs with `PAC_CONTENT_SOURCE=postgres` (it does, per `scripts/deploy-production-settings.mjs:36`), the published text is in `pac.surface_revisions` and related tables, not only in the files | `public/images/covers` (755 files, 187 MB), `public/images/course-*`, podcasts, and course audio and video on a server disk (`PAC_GEFFEN_PUBLIC_MEDIA_ROOT`, `RAILWAY_VOLUME_MOUNT_PATH`) |
| Readings | `reading-collection.json` (2.2 MB, 304 readings), `reading-links.json`, `data/source-readings/` (66 files) | none of its own | none |
| Community outreach | `lib/content/hub/` 1.8 MB: `dsd-policies.json` (934 KB, 282 policies), `county-data.json`, `organizations.json`, `county-agencies.json`, `official-providers.json`, `system-connections.json`, `mn-county-shapes.json` | editable surfaces for the hub wording | county map is drawn in the browser |
| CLAS and intercultural | `clas-curriculum.json`, `clas-curriculum-practice.json`, `intercultural-curriculum.json`, `intercultural-transcripts.json` | none | `public/learning/clas-curriculum` 129 MB |
| Self-directed player | `self-directed-data.json`, `self-directed-covers.json`; the player is static HTML | none | `public/learning/self-directed` 2.9 GB |
| Cultural intelligence, collections, paths | `community-research/` (3.6 MB), `community-360/` (3.3 MB), `collections-data.json`, `paths.ts`, `cq-research.ts` | editable surfaces | explainer videos 155 MB |
| Program model, equity pages | `lib/program/` (5,639 lines, 10 JSON files), `lib/content/data/` | editable surfaces | none |
| Planning tools (`practice/clas`, `practice/requirements`, `my-work/*`) | `lib/content/clas-planning.ts`, `lib/client/*` | **none: drafts are kept in the reader's browser** under keys such as `one-dsd-practice-plans-v1`, `one-dsd-action-plans-v1` | none |
| One DSD scenarios and programs | `lib/dsd/`, `config/scenario-video-releases` | staff publications | scenario videos |

The 2027 application already carries a snapshot of most of this: `data/kb/source/one-dsd-export.jsonl.gz` (13 MB) and the course files beside it, built into 9,575 records (711 courses, 3,843 lessons, 304 readings, 274 policy summaries, 87 county agencies and more).

### 2.2 Settings, databases and storage

| | Original application (B) | 2027 application (A) |
|---|---|---|
| Database | `PAC_RUNTIME_DATABASE_URL` (reads, page wording, rate limits, Ask records, work records), `PAC_OWNER_DATABASE_URL` (owner writes), `PAC_PROGRAM_AUTH_DATABASE_URL` and `PAC_CONTRIBUTOR_DATABASE_URL` (sign-in); `PAC_STORE=postgres`, `PAC_CONTENT_SOURCE=postgres` | `DATABASE_URL` (catalog, passages, graph, quality records, Inside DSD ideas) |
| Object storage | `PAC_MEDIA_BUCKET_*` (S3-style), plus a server disk for narration | `GOOGLE_MEDIA_BUCKET` through `/media/[...path]` |
| AI providers | OpenAI, Gemini, Anthropic, OpenRouter, Perplexity, Consensus keys; a local embedding model (`models/bge-small-en-v1.5`, 34 MB) | OpenAI or Vertex (`AI_PROVIDER`), Gemini Live for spoken Ask |
| Voice | `PAC_JOHN_VOICE_URL`, `PAC_KELLY_VOICE_URL`, `PAC_HOSTED_VOICE_*`, `PAC_OVERVIEW_VOICE_URL`, `PAC_CLONE_AGENTS` | `JOHN_VOICE_URL`, `KELLY_VOICE_URL`, `LIVE_VOICE_KEY`, `LIVE_VOICE_SECRET` |
| Front-door awareness | `NEXT_PUBLIC_DHS_AGENCY_ZONE`, `NEXT_PUBLIC_DHS_AGENCY_ORIGIN`, `NEXT_PUBLIC_DSD_FRONT_DOOR_ORIGIN`, `NEXT_PUBLIC_DSD_FRONT_DOOR_HOSTS`, `NEXT_PUBLIC_DHS_FRONT_DOOR_HOSTS`, `PAC_FRONT_DOOR_ORIGINS`, `PAC_FORWARD_ORIGIN` | `PAC_UNIT`, `DHS_DSD_ZONE_ORIGIN`, `ZONE_AUTH`, `PAC_FORWARD_ORIGIN` |
| Sign-in cookies | `pac_dsd_owner`, `pac_editing`, `pac_leaders`, `pac_team`, `pac_program_session`, `one_dsd_context` | `pac_owner` (owner only); `pac_welcomed`, `__session`, `job-family`, `work-area` (reader choices) |

Every front-door setting in the left column exists only because there are two applications. All of it goes when the fallback goes.

### 2.3 Differences that affect moving code

| | A | B | Effect |
|---|---|---|---|
| Next.js / React / zod | 16.4.6 / 19.2.8 / 4.6.6 | same | No framework gap. |
| Build | `next build`, `output: "standalone"` | `next build --webpack`, `next start`, root layout `force-dynamic` | Original pages assume a database read on every request. |
| TypeScript | 5.9.3, target ES2022, `allowJs: false`, `allowImportingTsExtensions` | `^5`, target ES2017, `allowJs: true` | Small; `.mjs`/`.js` helpers would need converting. |
| Styling | Plain CSS class names in shared sheets (`app/unified.css` and others); 16 CSS modules; Tailwind utilities in 15 files | Tailwind utilities in 286 files; 58 CSS modules; 13 global sheets | A moved component arrives looking wrong unless rewritten to the 2027 sheets. This is the main cost of porting page code. |
| Tests | Vitest 5, node only, `tests/` | Vitest 5 with jsdom and Testing Library, tests beside the code | Component tests do not transfer as they are. |
| Lint | none | ESLint 9 with `eslint-config-next` | |
| Node | `>=22.18`, `"type": "module"` | `24.x` | |
| Extra packages in B | | `@anthropic-ai/sdk`, `@huggingface/transformers`, `onnxruntime-node`, `ffmpeg-static`, `htmlparser2`, `sanitize-html`, `saxes`, `yauzl`, `jszip` | Mostly owner tooling and local search; none is needed for the reader pages if they read the 2027 catalog. |
| Security headers | none | CSP, HSTS, frame, referrer, `noindex` | Must be added to A before the switch-off. |

Conclusion for method: **rewrite lean pages in the 2027 layout that read data, or redirect to the `/r/` record that already exists. Do not port original components.** Phase 1 did exactly this and it worked.

---

## 3. Overlap and conflict: which implementation survives

| Feature | In the 2027 application | In the original application | Keep | Why |
|---|---|---|---|---|
| **Ask pipeline** | `lib/ask/*` (38 files, 3,787 lines), `app/api/ask/route.ts`, `components/ask-form.tsx` | `lib/intelligence/*` (103 files, 17,185 lines), `app/api/ask/route.ts`, `components/ask-client.tsx` (512 lines) | **A** | A's is the one readers use; it holds the owner's rules of 2026-12-21 (read-only, nothing stored). B's is switched off in production: `PAC_CLONE_AGENTS` is not on, so its `/api/ask` returns the staff-lock refusal and `/api/ask/voice` answers 404 (checked on the live site). The rewrite `/dsd-api/ask` in `lib/dsd-zone.ts:14` therefore leads to a closed door and can go. Two original pages (`/embedded-tools/ask`, `/ask/study`) still post to it and get the refusal. |
| **Ask about this page** | `components/page-ask.tsx` (30 lines) wraps the one `AskForm`; page text rules in `lib/ask/screen-context.ts` and `screen-policy.ts` | `components/page-ask.tsx` (220 lines): a second form, written to imitate A's, posting to A's `/api/ask` | **A** | Two forms means every Ask change is made twice. B's has dictation and read-aloud but no attached files, no spoken conversation and no share. Its page-privacy list (`WITHOUT_PAGE_ASK`) is shorter than A's. |
| **Voice routing** | `lib/voice-areas.ts` (the owner's table), `lib/ask/voices.ts`, `app/api/ask/speak/route.ts`, `components/ask-speech.ts` | `lib/intelligence/clone/{voice-choice, john-voice, kelly-voice, voice, hosted-voice, overview-voice}.ts`, `app/api/ask/{read-aloud, voice}/route.ts` | **A** | A's route already reaches John and Kelly directly and checks which voice answers. B's `/api/ask/read-aloud` is used only as a second try for John (`components/ask-speech.ts:102`) and through a special case in `proxy.ts:79-93`. This is where this week's "read-aloud refused" defect lived: B checks the caller's address against its own list (`lib/auth/mutation.ts`). |
| **Microphone** | allowed | `Permissions-Policy: microphone=()` on every original page (seen on the live site) | **A** | Dictation and spoken Ask cannot work on original pages today. |
| **Recorded narration** | Kelly readings (`lib/kelly-readings.ts`), training media in the bucket | "Geffen" course narration on a server disk, four routes | **Decide** (question 3) | The owner rule of 2026-12-20 names Kelly for read-aloud and says existing approved recordings keep their cast. Whether the Geffen course recordings are kept is not stated. |
| **Personal welcome, name and privacy** | `components/personal-welcome.tsx`, `lib/owner-name.ts`, `public/profile.js`, wired in `app/layout.tsx` | not present (`app/layout.tsx` has no equivalent) | **A** | Original pages never greet the reader. It becomes universal only when every page is drawn by A's layout. |
| **Owner name and wording rules** | `lib/owner-name.ts`, `lib/kb/retired-labels.ts`, `lib/kb/system-notices.ts` | `lib/program/withheld-terms.ts` | **A** | Applied at import, so every `/r/` page already obeys them. |
| **Journal and notes** | `/journal`, `lib/private-notebook.ts` (encrypted in the browser), `lib/legacy-notes.ts` (offers to bring older drafts in) | `my-work/*`, `lib/client/storage.ts`, about 20 browser keys, unencrypted | **A** | Add the original keys (`one-dsd-practice-plans-v1`, `one-dsd-action-plans-v1`, `one-dsd-reflections-v1`, `one-dsd-decision-records-v1`, `pac_progress_*`) to the list in `lib/legacy-notes.ts` so a reader's drafts are offered to the journal instead of being stranded. |
| **Sharing** | Share row in `components/resource-downloads.tsx` (the page's own link); Share on an Ask answer | `/share/*` (5 stripped-down pages), `lib/product/share-link.ts`, `components/resource-tools.tsx` | **A's model, B's link rule** | 2027 pages open without sign-in, so the page link is already a public share link, which is the owner's rule. Bring over one idea from B: `shareLink()` drops personal query values before a link is copied. Old `/share/...` links should forward to the matching page. A's share row is on resource pages only; "wherever a resource can be shared" still needs it added to tools and briefs. |
| **Downloads** | `lib/downloads/*` (2,364 lines), `/api/downloads/{r/[slug], page, training/[id], manual-companion/[id]}` | `lib/downloads/*` (6,824 lines, 19 adapters), `/api/downloads/[kind]/[id]` | **A** | Same exporters; A's was derived from B's. B's adapters exist to read B's content shapes. Remove the server call in `lib/downloads/community-brief.ts` by building that layout in A. |
| **Header and navigation** | `components/site-header.tsx`, `site-footer.tsx` (`docs/APPROVED-HEADER.md`) | `components/agency-practice-header.tsx` (a hand-made copy of A's header, with its own list of sections and `lib/program/agency-learning-paths.json`), `dsd-program-header.tsx`, `pac-footer.tsx` | **A** | The copy drifts whenever A's menu changes. |
| **Which site am I on** | `lib/unit.ts` (fixed at build), `lib/site-origins.ts`, `lib/forward-address.ts` | `lib/program/{agency-zone, front-door, reader-site, reader-site-server, forward-address}.ts`, `lib/product/{federation, view-proxy, request-context}.ts`, and a script that corrects the tab title in the browser | **A** | B has to guess the site from `X-Forwarded-Host` against a list of known addresses; every new address must be added there. That guess caused two of this week's defects. A knows at build time. |
| **Accessibility helpers** | `docs/ACCESSIBILITY-STANDARD.md`, `components/{link-hints, captions-below, media-failure}.tsx`, `lib/downloads/accessible.ts` | `scripts/accessible-static-assets.mjs`, `components/{open-details-for-hash, navigation-status, article-layout-marker}.tsx` | **A, plus two from B** | `OpenDetailsForHash` (opens a folded section when a link points into it) and `NavigationStatus` (announces page changes) are worth carrying over if A has no equivalent; check before step 6. |
| **Course player** | `lib/rise/*`, `components/rise/*`, `data/rise/` (653 courses, 3,838 lessons) | `components/rise/*`, `lib/content/courses/rise/`, the older lesson player | **A** | Owner direction of 2026-12-20. |
| **Security headers, robots** | none | `next.config.ts`, `app/robots.ts` | **B's rules, moved into A** | |
| **Request limits** | per-route, in memory | `lib/security/rate-limit.ts` in the database | **A** | Revisit only if abuse appears. |

---

## 4. Migration order

Sizes: **S** up to 2 days, **M** 3 to 6 days, **L** 7 days or more. Every step is checked on both sites. "Rollback" always means: put the group's addresses back on the fallback list (one line) and redeploy.

At least four hosted services are built from repo A and use the fallback (`dsd.peopleaccessculture.com`, `dhs.peopleaccessculture.com`, `dsd-web-production-3080eb48`, `web-production-50d04b26`, and the two `…-2027-production` services). Each step ships to all of them.

| Step | Size | Days (estimate) | Touches a database | Needs an owner answer |
|---|---|---:|---|---|
| 1. Safety net | M | 4 | reads only | |
| 2. Ask's voice | S | 1 | no | |
| 3. Media 2027 pages already use | M | 3 | no | |
| 4. Old addresses open the 2027 page | M | 5 | reads only | questions 1 and 3 |
| 5. One DHS follows One DSD | S | 1 | no | question 2 |
| 6. Small reference pages | M | 4 | no | |
| 7. Learn hub pages | M | 4 | no | |
| 8. Community outreach | L | 7 | no | |
| 9. CLAS and intercultural lessons | M | 4 | no | |
| 10. Self-directed player | M | 3 | no | |
| 11. Planning tools | L | 8 | no (browser drafts) | question 4 |
| 12. Old bookmarks | S | 1 | no | |
| 13. Owner tools and the original database | M | 3 | export, then retire | question 5 |
| 14. Switch off | S | 2, then two weeks of watching | | |
| Total | | about 50 | | |

### Step 1. Safety net (M)

- **Moves:** nothing a reader sees.
- **Builds:** (a) *The address checklist*: a script that requests every known original address on both sites and records status and final address. Start from the 1,150 linked addresses, the 227 page patterns, the 149 redirect rules and the crawl receipts. (b) *A switch per group*: change the `fallback` in `lib/dsd-zone.ts` from "everything" (`/:path*`) to a named list of prefixes, one per group in section 1.3. (c) Add to A what B supplies silently: `app/robots.ts`, the security headers from repo B `next.config.ts` (including `X-Robots-Tag: noindex`), and confirm A's `not-found.tsx` is acceptable. (d) A read-only export of the original database's published wording (`pac.surface_revisions`, `pac.page_text_overrides`, staff publications) compared with the files in repo B.
- **Removed from the fallback:** unknown addresses (they now get A's "page not found").
- **Verify:** checklist run before and after is identical except for unknown addresses; `curl -I` on a 2027 page shows the headers; `/robots.txt` answers with the fallback blocked.
- **Risk:** the security policy can block an inline script or a media source A relies on. Ship it in report-only mode first.

### Step 2. Ask's voice without the original application (S)

- **Moves:** nothing; removes a dependency. Delete the second try in `components/ask-speech.ts:102` and the read-aloud special case in `proxy.ts:79-93`; make sure each service has `JOHN_VOICE_URL`, `KELLY_VOICE_URL` and its voice credentials.
- **Removed from the fallback:** `/api/ask/read-aloud`, `/api/ask/voice*`, `/api/ask/transcribe`, `/api/ask/export`, `/dsd-api/ask`.
- **Verify:** on both sites, listen to an Ask answer (John) and a training read-aloud (Kelly); switch a voice address to a wrong value on a test service and confirm the reader is told, with no substitute voice.
- **Rollback:** restore the two code paths.

### Step 3. Media the 2027 pages already use (M)

- **Moves:** 239 course pictures, the three equity videos and the policy recording, the 24 everyday-decisions files and the `/toolkit-work` pages into A's bucket or `public/`, at the same addresses. Change `app/recording-file/[id]/route.ts` and `lib/media/protected-recordings.ts` to read from the bucket.
- **Removed from the fallback:** `/images/covers/*`, `/images/course-*/*`, `/videos/equity-*`, `/audio/dhs-equity-policy-and-toolkit.mp3`, `/learning/equity-everyday-decisions/*`, `/toolkit-work/*`.
- **Verify:** checklist for every media address (status, type, size); play each video to the end and seek; open ten course pages and confirm pictures.
- **Risk:** the hosted site refuses large single responses, which is why `recording-file` serves in parts. Keep that behaviour.

### Step 4. Old addresses for content 2027 already has (M)

- **Moves:** nothing is rebuilt. Add a database-backed redirect from each old address to its `/r/<slug>`, using the lookup already in `lib/kb/source-link-paths.ts`: `/courses/:id`, `/courses/:id/:lesson`, `/c/:id`, `/ci/:id`, `/library/course-:id`, `/learn/readings/:id`, `/library/:id`, `/resources/:id`, `/community-outreach/policies/:id`, `/share/courses/:id`, `/share/library/:id`. Import the 8 policy summaries that are missing. Remove "Open the interactive lesson" (`app/r/[slug]/page.tsx:170` and `:180`, `components/rise/rise-course.tsx:32`). Rewrite the addresses in `lib/content/research-catalog.json` so pages link straight to `/r/`.
- **Removed from the fallback:** `/courses`, `/c`, `/ci`, `/learn/readings`, `/library/*`, `/resources`, `/community-outreach/policies/*`, `/share`.
- **Verify:** checklist: all 489 course, 304 reading, 282 policy and 28 library addresses end on a 200 `/r/` page on both sites; an address with no match opens Learn or the Library with a plain note, never a dead end; spot-read 20 courses against the original.
- **Depends on:** step 1(d) and owner question 1.
- **Risk:** see "riskiest steps".

### Step 5. One DHS follows One DSD (S)

- **Moves:** nothing. Apply to both sites the redirects that are One DSD only today in `next.config.ts` (`/leading*`, `/learn/leadership-styles*`, `/learn/sources`, `/operationalizing-equity`, `/explore*`, `/practice-guides*`, `/minnesota-agencies*`, `/administrations*`, `/collections`, `/learn/paths`, `/learn/collections`, `/courses`, `/my-work` except its two plan tools) and the `/one-dsd/<section>` rule in `proxy.ts`. Choose One DHS destinations where the One DSD page does not exist there.
- **Removed from the fallback:** 39 One DHS-only pages.
- **Verify:** checklist on One DHS. **Depends on:** owner question 2.

### Step 6. Small reference pages (M)

- **Moves:** `/understanding-dhs`, `/approaches-to-equity`, `/equity-framework`, `/equity-policy` and its register, `/program/model`, `/program/implementation`, `/program/[stage]`, `/data/equity-baseline` (three pages), `/employee-resource-groups`, `/team-kits`, `/learn/tribal-referral`, `/support/right-person`, `/support/directory*`, `/support/share-result`. Each has a small import closure (12 to 85 files) and plain data. Where the catalog already has the text (program 33 records, equity data 42), redirect to `/r/` instead.
- **Verify:** side-by-side reading of each page before the switch; checklist.

### Step 7. Learn hub pages (M)

- **Moves:** `/learn/collections/[collection]` (8), `/learn/paths/[journeyId]` (5), `/learn/cultural-intelligence` and its two research pages, `/learn/emotions-and-values`, `/learn/diversity`, `/learn/collaboration`, `/learn/community-connections`, `/learn/core-15`, `/learn/engagement-resources`, `/learn/clas` and `/learn/intercultural` hubs. These are lists of courses; build them from the 2027 catalog (`/library?collection=…` and the Learn views already do most of this), so each item links to `/r/`.
- **Verify:** every item on each original hub appears on its replacement; `app/learn/dsd-learn.tsx` links answer from A.

### Step 8. Community outreach (L)

- **Moves:** the hub, policies index, county agencies, county map, organizations and their pages, providers, how the system connects, plan, sources. Data: `lib/content/hub/` (1.8 MB) copied into `data/`. 484 catalog records already exist for the individual items.
- **Verify:** counts match (282 policies, 87 agencies, 33 providers, 40 connections); the county map is usable by keyboard and has a table alternative; `app/areas/[id]/hbcs-work-group/page.tsx` links answer from A.
- **Risk:** policy summaries carry legal references; move the text unchanged. The owner's "no source-check dating" rule applies, so do not carry the "checked" dates across.

### Step 9. CLAS and intercultural lessons (M)

- **Moves:** nine CLAS lessons with job aids and seven intercultural lessons, as pages in the 2027 layout, with 129 MB of recordings into the bucket.
- **Verify:** each lesson plays with captions and transcript; recordings match their approved releases (`data/editorial/protected-recorded-resources.json` in repo A lists these 16 lesson addresses as protected recordings).

### Step 10. Self-directed player (M)

- **Moves:** the static player and its 4,898 files (2.9 GB) into the bucket, served at the same address `/learning/self-directed/index.html?course=…`. Copy the 89 data-file redirects.
- **Verify:** open all 72 course numbers by script and check that each loads its data and first recording; play three to the end. **Risk:** see below.

### Step 11. Planning tools that keep drafts in the browser (L)

- **Moves:** `/practice/clas`, `/practice/requirements`, `/my-work/plan`, `/my-work/action-plan`, `/equity-review` hub and `/equity-review/[tool]`, `/equity-review/toolkit`, the three Amplify pages. Rebuild on A's workspace pattern (`components/use-workspace-storage.ts`) and extend `lib/legacy-notes.ts` so existing drafts are offered to the journal.
- **Removed from the fallback:** the `beforeFiles` entries in `lib/dsd-zone.ts`.
- **Verify:** make a draft on the original page, deploy, confirm the draft is offered on the new page in the same browser.
- **Depends on:** owner question 4 for `/equity-review/analyze` and the lesson tutor.

### Step 12. Old bookmarks (S)

- **Moves:** the redirect rules from repo B `next.config.ts` whose targets exist in A by then (most of the 60; drop the ten consultant ones and the first rule, which only guards the original address).
- **Verify:** checklist over every rule's source address.

### Step 13. Owner tools and the original database (M if retired, L if rebuilt)

- **Moves:** by default nothing. Export what is worth keeping from the original database (published wording history, resource drafts, Ask records if any are to be kept, work records) to an archive file. Take a full backup.
- **Removed from the fallback:** `/consultant`, `/api/consultant`, `/api/contribute`, `/api/owner`, `/api/page-*`, `/equity-workspace`, `/team-space`, `/one-dsd/team/*`, `/embedded-tools`, `/api/leaders`, `/api/offline`, `/api/cron`.
- **Verify:** the owner confirms the archive opens and nothing wanted is missing. **Depends on:** owner question 5.

### Step 14. Switch off (S, then two weeks of watching)

- Delete the fallback list (now empty), `lib/dsd-zone.ts`, `lib/zone-identity.ts`, the zone lines in `proxy.ts`, `PAC_BUILD_ZONE_ORIGIN` in `next.config.ts`, the build argument in `Dockerfile` and `deploy/google/cloudbuild*.yaml`, `scripts/workforce/verify-live-zone.mjs`, `scripts/check-ask-read-aloud.mjs`, and `DSD_SITE` in `lib/workforce/area-doors.ts`.
- Remove `DHS_DSD_ZONE_ORIGIN` and `ZONE_AUTH` from every service.
- Run the checklist with the original service paused. Watch "page not found" counts for two weeks and add redirects for addresses people still use.
- Then stop the original service for good and archive its repository.
- **Rollback during the two weeks:** unpause the service and restore the setting.

### The three riskiest steps

1. **Step 4, courses and lessons.** The original application reads course wording from its database in production (`PAC_CONTENT_SOURCE=postgres`). The 2027 snapshot was built from the repository files (`e6ad34e5`, and for 42 courses from a November 15 commit). If the owner edited a course in place after those points, that wording exists only in the original database and the redirect would quietly show older text. There are 3,838 lessons, too many to read by hand; 849 of them show as plain reading because their checked text differs from the course file. Mitigation: step 1(d) compares the database with the files before anything is redirected, and a list of differing lessons goes to the owner.
2. **Steps 3 and 10, media.** 4.4 GB in 7,627 files that are not in git, plus narration on a server disk that no manifest lists. A missing recording does not fail a build or a page load; it fails when someone presses play. Mitigation: the checklist requests every media address and compares size and type; copy first, switch second, delete nothing until step 14.
3. **Steps 1 and 14, the catch-all.** Today "anything unknown" works because the original application answers it. The inventory in this review found four things nobody would have listed (`robots.txt`, security headers, the not-found page, a server-to-server download call). There may be a fifth. Losing the "do not index" rule would expose an internal staff site to search engines. Mitigation: narrow the fallback to a named list early (step 1), while the original application is still there to fall back on, instead of discovering gaps on the last day. Deleting the original database is the one irreversible act in the plan; keep the backup.

---

## 5. Questions only the owner can answer

1. **Old course links.** When someone opens an old course or lesson address, may it open the new course page (the layout approved on December 20) instead of the older lesson player? The older player's lesson narration and guided-practice hints would not come with it.
   *Recommended: yes, after you look at 20 courses side by side. Keep the course podcasts.*

2. **One DSD program pages seen from One DHS.** Scenarios, program areas, leadership and planning pages under "One DSD" open "Begin with equity" on the One DSD site already. On One DHS they still show the old pages. Should One DHS do the same as One DSD?
   *Recommended: yes. If the 13 scenario videos are wanted, rebuild only those.*

3. **Course narration recorded in the earlier voice.** Some course pages in the original application offer a recorded reading in the earlier voice. Your December 20 rule gives read-aloud to Kelly. Should those recordings be retired?
   *Recommended: retire them; Kelly reads courses on request. Keep the two-voice podcasts, which your rule already protects.*

4. **Two assistant tools that are already switched off.** "Analyze a document" and the lesson "guided practice" helper in the original application are turned off on the live sites. Should they come back in the new application?
   *Recommended: no. Ask already reads an attached document. Forward "Analyze a document" to Ask.*

5. **Your workspace in the original application.** The consultant workspace (27 screens: registry, audit, evaluations, resource creation, editing words directly on a page), the team space and the contributor sign-in. Do you still use any of them, or is "Manage" in the new application enough?
   *Recommended: retire them and keep an archive copy of what they stored. If one screen is still in regular use, name it and only that one is rebuilt.*

---

## 6. What can be deleted outright

### In the 2027 repository, now

| What | Evidence |
|---|---|
| The rewrite `{ source: '/dsd-api/ask', … }` in `lib/dsd-zone.ts:14` | No 2027 code calls `/dsd-api/ask` (only `scripts/workforce/verify-live-zone.mjs`). The original handler refuses every request while `PAC_CLONE_AGENTS` is off, which it is in production. |
| `scripts/workforce/verify-live-zone.mjs` | It asserts that `/one-dsd`, `/practice`, `/my-work` and two Water We Swim In modules are served by the original application. All five are 2027 pages or redirects now (section 1.5), so the check can no longer pass. Nothing in `package.json` runs it. |

Everything else in repo A that exists for the fallback (`lib/zone-identity.ts`, the zone parts of `proxy.ts`, `PAC_BUILD_ZONE_ORIGIN`, `lib/downloads/community-brief.ts`) is still in use and goes at the step named in section 4.

### In the original repository

Nothing here needs deleting if the application is retired; the point of the list is that these need **no migration work**.

| What | Count | Evidence |
|---|---:|---|
| Pages and handlers a 2027 route answers first on both sites | 46 pages, 6 handlers | Section 1.5; `evidence/b-status.txt`. The original application's own address forwards page visits away. |
| Redirect-only and not-found stubs | 21 pages | Section 1.6; each file is 2 to 12 lines. |
| Handlers closed by the September staff lock, and consultation intake | 7 handlers | `lib/product/staff-lock.ts`; `CONSULTATION_REQUESTS_REMOVED`. |
| Contributor routes `/api/contribute/*` | 7 handlers | No page in repo B references them; `/contribute` redirects to `/support`. To confirm nothing external calls them, check the original service's request log for the last 30 days. |
| The original Ask pipeline `lib/intelligence/*` | 103 files, 17,185 lines | Switched off in production; 2027 pages do not call it. Owner evaluations in the consultant workspace still import it, so it goes with question 5. |
| Front-door detection `lib/program/{agency-zone, front-door, reader-site*, forward-address}.ts` and `components/{agency-practice-header, reader-site}.tsx` | about 600 lines | Exists only to make the original application look like the 2027 one. |
| Local embedding model `models/bge-small-en-v1.5` and `@huggingface/transformers`, `onnxruntime-node` | 34 MB | Pinned to consultant and scheduled-job routes only (repo B `next.config.ts`, `outputFileTracingIncludes`). |

How to confirm before the final switch-off that nothing unexpected still reaches the original application: with the fallback narrowed to a named list (step 1), log every request that uses it for two weeks. An address that never appears is not in use.
