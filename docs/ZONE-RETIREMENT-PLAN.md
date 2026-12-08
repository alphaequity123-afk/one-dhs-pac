# Zone retirement plan

Date: 2026-12-07. Branch: feat/zone-phase1; phase 2 part A on feat/zone-phase2a, part B on feat/zone-phase2b (same day).

The shared app serves One DHS and One DSD. Any address it has no page for falls through to the original One DSD app (the zone) through the `fallback` rewrite in `lib/dsd-zone.ts`. A few addresses go to the zone first, before the shared app's own pages (`beforeFiles`): `/one-dsd/amplify/{ideas,co-leads,well-being}`, `/practice/clas*`, `/practice/requirements*`, `/dsd-static/*` and `/dsd-api/ask`.

This plan lists what the zone still serves after Phase 1, how many links in the shared code lead there, and how to move the rest in three more phases so the fallback can be switched off.

## Summary

| Phase | Scope | Link occurrences | In files loaded at run time | Distinct addresses linked | Rough effort |
|---|---|---:|---:|---:|---|
| 1 (done on this branch) | Equity Analysis Toolkit pages, equity in practice, community briefs, full culture calendar, About, Site map, charter, structural analysis, working group plan | (treated as shared) | | | done |
| 2A (done on feat/zone-phase2a) | Readings, library items, `/c/` and `/resources` redirects | 533 before, 0 after | 346 before, 0 after | 363 before, 0 after | done |
| 2B (done on feat/zone-phase2b) | Courses and lessons (self-directed player and course media upload left) | 2,730 course links before, 0 after | | 693 before, 0 after | done, except the media upload (about 1 day) |
| 3 | Community outreach and HCBS policy library, CLAS, intercultural, cultural intelligence, collections, paths, leadership styles, scenarios, One DSD service pages, Amplify subpages | 433 | 334 | 361 | 12 to 20 days |
| 4 | Remaining pages, consultant and admin pages, legacy redirects, zone media, switch-off | 84 | 67 | 27 | 10 to 16 days |
| Total (at the phase 1 count) | | 3,976 | 2,683 | 1,440 | 34 to 54 days |

"Link occurrences" counts every internal address string in the shared code that would fall through to the zone. "In files loaded at run time" leaves out record files that the shared app never reads (review logs, release notes and editorial records under `data/editorial`, `data/workforce/learning-level-review.json`, `data/trainings/sources/*`). Those record files hold 1,293 of the 3,976 occurrences.

Recounted after phase 2 part A on the same branch state plus part A (same script, see "How the counts were computed"): **4,104 occurrences before part A and 3,574 after** (run time 2,811 to 2,468; distinct addresses 1,487 to 1,125). The before figure is higher than the 3,976 in the table because phase 1 itself added links that still reach the zone (the eight lesson videos, `/library/<id>` links in the toolkit goals data and others). The phase 2B, 3 and 4 rows above are the figures after part A; phase 3 and 4 rows are unchanged except `/practice/clas` (11 occurrences, 3 added by the reading pathways and the service-notice example, shown on One DSD only).

## Phase 2, part A: what moved (2026-12-07)

Done on `feat/zone-phase2a`, for both sites, in the shared layout:

- **Readings.** `/learn/readings` (search by words, subject and collection, 12 per page), `/learn/readings/<id>` for all 304 readings, `/learn/readings/pathways` and `/learn/readings/practice/service-notice`. The pages read `data/readings/reading-collection.json` (copied from the original's `lib/content/reading-collection.json`, keeping only the fields the pages show; three sentences in reading-121 that called the site "this program" were reworded) and `data/readings/reading-connections.json`. Code: `lib/readings/`, `app/learn/readings/`, `components/readings/reading-practice.tsx`. `/learn/readings/reading-068` (withdrawn) opens the list, as in the original.
- On One DHS, a reading whose "connections to your work" notes were written for Disability Services Division staff (88 of 304) shows "From the Disability Services Division" above those notes. The pathways and the service-notice example leave out the division-only CLAS planning tool on One DHS, and the example is framed for any public service.
- **Not moved for readings:** the knowledge-graph lists ("where these ideas live", community briefs that suggest the book), owner editing, and the service-notice example video (zone media). "Put an idea into practice" links to `/courses/<id>`, a page or redirect here since part B.
- **Library items.** All 59 item ids that the shared code links to, and 31 more from the original library, are published resources here. `data/library/legacy-ids.json` (90 items, written by `node scripts/zone/library-redirect-map.mjs` from the generated catalog `data/kb/resources.jsonl`; `--check` reports if it is out of date) maps each id to its `/r/<slug>`. `/library/<id>` and `/resources/<id>` redirect there (`lib/zone-redirects.ts`, used by `next.config.ts`). **90 redirects, 0 ported pages.** An id that is not in the file still falls through to the zone, so nothing that worked before now answers "not found". `/r/` pages already label resources from the Disability Services Division.
- **Redirects copied from the original** (both sites, temporary 307s): `/c/<id>` and `/c/<id>/<lesson>` to `/courses/...`, `/library/course-<id>` to `/courses/<id>`, `/library/self-directed-<n>` and `/resources/self-directed-<n>` to the self-directed player, `/resources` to `/library` and any other `/resources/<path>` to `/library/<path>`. Courses are pages here since part B; the player is still served by the zone.
- **Menu names.** The main menu's accessible name is "Main menu" (was "Program") and the footer menu's is "Help and information" (was "Help and program information"), on both sites. The page copy tool (`lib/downloads/page-document.ts`) and the print stylesheet recognise both names.

Checked on 2026-12-07: `npx tsc --noEmit` clean; all tests pass under `PAC_UNIT=dsd` and `PAC_UNIT=dhs` (936 each, including `tests/zone-phase2a.test.ts`); production builds for both sites. Each site was started locally (no database, no zone): 26 readings plus the list, pathways and example answered 200 with the right title on both, with the One DHS label on the readings written for division staff; 25 `/library/<id>` and 5 `/resources/<id>` addresses redirected to their `/r/` page; the `/c/`, `/library/course-`, `/library/self-directed-` and `/resources` redirects answered as expected. The link check found no reading or library address that fails on either site. Locally the `/r/` pages say the resource is unavailable, because they need the database.

Decision for the owner: all 304 readings are also published resources (`/r/<slug>`, legacy address `/learn/readings/<id>`). Part A keeps the reading pages as their own pages, as briefed; they could instead redirect to `/r/<slug>` like the library items, which would leave one copy of each reading to edit through `/manage`.

## Phase 2, part B: what moved (2026-12-07)

Done on `feat/zone-phase2b`, for both sites, in the shared layout. Every course address the original app answers is now answered here; none falls through to the zone.

- **Overlap measured first.** `scripts/zone/export-courses.mjs --original <original app>` reads the original's 712 courses (688 course packs, 86 recovered and 602 authored, as the original serves them from its code, two of which are replaced at the same address by newer-structure versions, plus the 26 courses in the newer lesson structure) and compares each lesson with the published resources in the generated catalog (`data/kb/resources.jsonl`, matched by legacy address). A course counts as already published when there is exactly one published course resource for `/courses/<id>` and, for every lesson, a published lesson resource under it with the lesson's legacy address that holds at least 90 percent of the lesson's distinct words.
- **Split.** 635 courses (3,740 lessons) redirect: `/courses/<id>` opens `/r/<slug>` and `/courses/<id>/<lesson>` opens the lesson's `/r/` page (`data/courses/redirects.json`; a lesson address the course no longer has opens the course). **73 courses are pages here**: 47 course packs and all 26 courses in the newer lesson structure (none of these is fully on `/r/`). 16 of the 47 have `/r/` pages that hold less than 90 percent of some lesson's words (for example Somali Minnesota, Cultural humility vs. a checklist, Plain language); 31 have no `/r/` course at all (the Culture at work, organizational culture, Culture Navigator and workforce series). 4 Tribal courses open the Tribal referral page.
- **Pages** (`app/courses/[courseId]`, `app/courses/[courseId]/[lessonId]`, `components/courses/`, `lib/courses/`): course overview with start or continue, outline, outcomes, the introduction or podcast with its transcript, the job aid and sources; lessons with previous and next, the lesson list, knowledge checks, sorting, situations to try, tabs (arrow keys), flashcards, timelines, examples to download, "Finish this lesson", mark complete and reset. Progress stays in the browser under the original's keys, so a learner's saved progress carries over. Newer-structure courses keep their course menu, sections, "Continue" steps, scenarios, knowledge checks, narration with its script, and video lessons with captions and transcript (`app/courses/rise.css` is the original's stylesheet).
- **Not moved:** owner editing (editable surfaces), staff publications, course downloads and sharing, related readings and "connected with" lists, the course read-aloud, learning-journey links, the plain-language and critical-incident multimedia scenes, and the original's video-only presentation (those courses show in the normal layout). If the zone's database holds owner revisions of a course, they are not in these pages (see Risks).
- **One DHS label.** Courses written for the Disability Services Division (the title, series or summary names the division, or One DSD alone wrote it; 7 courses) show "From the Disability Services Division" on One DHS, on the course and its lessons. Redirected courses use the `/r/` page's own labels.
- **Wording.** Sentences in the moved courses that called the site a program are reworded for display ("This program does not score employees" reads "This course does not score employees"; four more, listed in the export script). Course topics about public programs are unchanged. The training-credit notice reads "This site does not offer training credits ...".
- **Redirects copied from the original** (both sites): the seven Tribal course addresses and `/library/course-<id>` for them to `/learn/tribal-referral` (now a page here, linking to Tribal Nations of Minnesota and Support), the two retired AI courses to `/learn`, the four retired workshop addresses to the cultural values course, `/courses/self-directed-<n>` to the player, `/courses` to `/learn?browse=all` (One DSD had this already) and `/ci/<id>` to `/courses/cultural-intelligence-<id>`.
- The `/r/` page offers "Open the interactive lesson" only when that lesson is a page here (otherwise the link would come back to the same `/r/` page).
- **Media.** Course media are not copied into `public/`. Every course page builds media addresses with `lib/media/course-media.ts` from one build setting, `NEXT_PUBLIC_COURSE_MEDIA_BASE`. Not set (today): the original address, which falls through to the zone while it runs. Set to `/media/zone`: the shared bucket through `app/media/[...path]/route.ts`, which now also accepts keys `zone/<original path>`. Pictures and players that do not load are hidden; transcripts, narration scripts and captions stay, and a video's transcript opens. `data/courses/media-manifest.json` lists all 584 files the pages use (390 MB: 239 pictures, 172 audio, 87 videos with 87 caption files), each with its source in the original (`public/...`) and its bucket key; `node scripts/zone/course-media-manifest.mjs --check` fails if a page uses a file the manifest does not list. The pictures alone are 58 MB, too large for `public/`, so they go to the bucket too.
- **Upload (not run).** `node scripts/zone/upload-course-media.mjs --original <original app> --bucket gs://<media bucket>` prints the 163 `gcloud storage cp --no-clobber` commands (one per folder, at most 40 files each); add `--run` to copy, then build both sites with `NEXT_PUBLIC_COURSE_MEDIA_BASE=/media/zone`. `--later` adds the self-directed player folder.
- **Self-directed player** (`/learning/self-directed/index.html?course=...`, 2,652 files, 2.4 GB) stays in the zone. Links to it fall through as before. It is in the manifest under `later` as one folder (`zone/learning/self-directed/`).
- **Checks.** `node scripts/zone/check-course-redirects.mjs` (after `npm run kb:build`) confirms that every redirect target is the published course or lesson resource with the matching legacy address and that every other course has its page data. Rerun the export when the catalog or the original's courses change; it rewrites `data/courses/`.

Zone links after part B (same static count as above: links in the shared code resolved through this branch's redirects and routes, no server): One DSD 3,504 occurrences at 1,118 addresses before, 798 at 425 after; One DHS 3,515 at 1,128 before, 781 at 434 after. Course and lesson links went from 2,730 (693 addresses) to 0. The moved course data add 1,269 occurrences of the 584 media files in the manifest; they reach the zone only until the upload. The largest groups left are `/community-outreach` (312), the self-directed player (185), `/one-dsd/scenarios` (43), `/understanding-dhs` (35) and `/equity-review` (17 before, 41 after on One DSD: the newer-structure toolkit course links to the division's `/equity-review/toolkit`, which One DHS already redirects to its own toolkit).

Checked on 2026-12-07: `npx tsc --noEmit` clean; all tests pass under `PAC_UNIT=dsd` and `PAC_UNIT=dhs` (948 each, including `tests/zone-phase2b.test.ts`); production builds for both sites. Each site was started locally (no database, no zone, no media setting): all 73 course pages and 202 lesson pages (every lesson of every third course, the first and last of the others) answered 200 with the right title on both, in the shared layout, with the One DHS label on the 7 division courses and not on One DSD; three course introductions (stay and exit interviews, viewpoint and well-being surveys, employee life cycle) already redirected to `/r/` in `next.config.ts` and still do, while their lessons are pages here; 26 redirected courses and one lesson of each answered 307 to the right `/r/` page; the Tribal, AI, workshop, self-directed, `/courses`, `/c/` and `/library/course-` redirects answered as expected, and an unknown course 404. In the browser, a video lesson with no media hides the player and opens the transcript. The link check found no `/courses` address that fails and nothing served by the zone on either site (locally every zone address answers 404); what does not answer 200 locally is course media (1,274 occurrences, in the manifest), the self-directed player, the shared `/media/` training media (need the bucket) and the phase 3 and 4 pages.

## Phase 1: what moved and what was left out

Moved into the shared app for both sites, in the shared layout: the Equity Analysis Toolkit hub and its goals, practice, apply (One DSD only), policy review and Equity in everyday decisions pages (all eight lessons); People, Access and Culture in Practice; community brief pages `/minnesota-communities/[id]` (the published brief `community-<id>`); the full culture calendar and its `.ics` file; About; Site map; the Program charter (One DSD only); structural equity analysis; and the working group plan. The Minnesota Communities page is One DSD only. Details per site are in `docs/ONE-CODEBASE.md`.

Simplified or left out, honestly:

- Owner editing (editable surfaces) on these pages was not moved; the wording is the approved wording as of 2026-12-07, now in code and data files.
- The private decision workspace on the toolkit practice page was not moved; "Work through your decision" opens the shared analysis toolkit.
- Community pages: the original app's richer page (separate parts for history, numbers, organizations, profile and people, research sections, explainer video) was not rebuilt. The brief shows as `/r/community-<id>` shows it, and `/minnesota-communities/<id>/<part>` opens the brief. Rebuilding the parts is about 3 to 5 days if the owner wants it.
- Links to `/library/<id>` on the moved pages open `/r/<slug>` when that item is published here (looked up by its original id); otherwise they are not shown.
- Media stays in the zone for now: the equity videos, the lesson videos and `/toolkit-work/*` (see Phase 4).

## Comparison with the earlier estimates

| Area | Estimate in the brief | Computed occurrences | Computed distinct addresses | Comment |
|---|---:|---:|---:|---|
| Courses and lessons | about 677 | 2,760 (2,273 course, 487 lesson) | 687 (525 courses, 162 lessons) | The estimate matches distinct addresses, not occurrences. |
| Readings | about 304 | 320 | 304 | Every one of the 304 readings in the original is linked. |
| Library items | about 57 | 192 | 56 | Only 6 occurrences are in files loaded at run time. |
| Community outreach | about 287 | 306 (298 policy pages, 8 others) | 287 (282 policies, 5 other pages) | Matches. All 282 policy summaries in the original are linked. |

The large difference for courses has one cause: `lib/content/research-catalog.json` (the Research and evidence catalog) lists courses that cite each source, so the same course appears many times. That one file holds 2,333 of the 3,976 occurrences (59 percent). The page shows each entry's own link and at most two "Used in" links, so about 1,970 zone links actually render on `/research-and-evidence`.

Lesson links are almost all in record files: 486 of the 487 occurrences. Only `app/r/[slug]/page.tsx` has one at run time. Lesson pages still need to keep working, because people may have them bookmarked and course pages link to them.

## Top zone routes by inbound links

| Rank | Zone route | Occurrences | Files | At run time | Distinct addresses | Phase |
|---:|---|---:|---:|---:|---:|---|
| 1 | `/courses/[courseId]` | 2,273 | 17 | 1,829 | 525 | 2 |
| 2 | `/courses/[courseId]/[lessonId]` | 487 | 49 | 1 | 162 | 2 |
| 3 | `/learn/readings/[readingId]` | 320 | 3 | 319 | 304 | 2 |
| 4 | `/community-outreach/policies/[id]` | 298 | 3 | 297 | 282 | 3 |
| 5 | `/library/[id]` | 192 | 4 | 6 | 56 | 2 |
| 6 | `/learning/self-directed/index.html` (static file in the zone) | 180 | 4 | 123 | 1 page, many `?course=` values | 2 |
| 7 | `/one-dsd/scenarios/[id]` | 43 | 3 | 2 | 13 | 3 |
| 8 | `/understanding-dhs` | 35 | 1 | 35 | 1 | 4 |
| 9 | `/learn/cultural-intelligence/research/case-studies` | 15 | 2 | 15 | 1 | 3 |
| 10 | `/one-dsd/programs/[id]` | 12 | 1 | 0 | 12 | 3 |

Files with the most zone links: `lib/content/research-catalog.json` (2,333), `data/editorial/retained-resource-reviews.json` (228, record), `data/editorial/protected-recorded-resources.json` (224, record), `data/editorial/source-mapping-review.json` (171, record), `data/editorial/workplace-followup-editorial-revisions.json` (126, loaded), `data/editorial/workplace-lesson-editorial-revisions.json` (92, loaded), `app/areas/[id]/hbcs-work-group/page.tsx` (45), `app/learn/dsd-learn.tsx` (17).

## What the zone serves today

The original app has 193 page routes (not counting 93 API routes) that the shared app does not answer after Phase 1. 54 of them have inbound links from the shared code; 139 have none (26 of those are consultant pages).

Some zone pages can no longer be reached at all, because a shared dynamic route answers first:

- `/practice/[id]` in the shared app answers `/practice/measurement`, so the zone's page there is unreachable (only `clas` and `requirements` are sent to the zone first).
- `/one-dsd/amplify/[[...path]]` answers every Amplify address except the three sent to the zone first, so the zone's `gatherings`, `materials` and `mentoring` pages are unreachable.
- Shared pages also take `/library`, `/learn`, `/start`, `/support`, `/ask`, `/audio-library`, `/areas/[id]`, `/user-guide`, `/research-and-evidence` and `/equity-centered-practice`.

Unit differences that change what reaches the zone:

- One DSD: `proxy.ts` sends every `/one-dsd/<section>` address except `workplace`, `team` and `amplify` to `/start`. So on One DSD the 55 links to `/one-dsd/scenarios/*` and `/one-dsd/programs/*` open Start, not the zone. On One DHS they still open zone pages with One DSD branding.
- One DSD: `next.config.ts` redirects `/learn/leadership-styles*`, `/learn/paths`, `/learn/collections`, `/my-work*`, `/operationalizing-equity`, `/leading*`, `/explore*` and others to shared pages. On One DHS the same addresses fall through to the zone.
- One DHS: `lib/unit-redirects.ts` sends `/equity-review`, `/equity-review/toolkit`, `/equity-policy` and the Phase 1 addresses to One DHS pages. On One DSD they reach the zone.

The counts in this plan include unit-specific redirects as zone links and mark them, because on the other unit those links do reach the zone. They are 18 occurrences in total, plus the 55 `/one-dsd/` links above.

## Phase 2: courses, readings and library items

Readings, library items and the `/c/` and `/resources` redirects were done in part A (section above). Courses and lessons were done in part B (section above); the self-directed player and the course media upload remain. What follows is the original plan.

Pages:

| Route | Occurrences | Distinct | Notes |
|---|---:|---:|---|
| `/courses/[courseId]` | 2,273 | 525 | Includes 274 `/c/<id>` links, which the original redirects to `/courses/<id>`. |
| `/courses/[courseId]/[lessonId]` | 487 | 162 | Almost all in record files. |
| `/learning/self-directed/index.html?course=...` | 180 | 1 | Static player in the zone's `public/`. |
| `/learn/readings/[readingId]` | 320 | 304 | Done in part A. |
| `/library/[id]` | 192 | 56 | Done in part A (redirects). Items named `ja-*`, `lm-*`, `pn-*`, `tool-*` and `ext-*`; 11 links arrive through `/resources/<id>`. |
| `/library` (via `/resources`), `/learn/self-directed`, `/learn/tribal-referral`, `/images/course-sm/*` | 7 | 4 | |

Library addresses: the shared app has `/library` and `/library/areas/[home]`. Every other `/library/<id>` falls through to the zone. In the original, `/library/[id]` renders `app/resources/[id]/page.tsx`, and `/library/course-<id>` and `/library/self-directed-<n>` are redirects to courses and the self-directed player. `/library/areas` appears once as a link and is a shared page.

Data and dependencies:

- Course packs: `lib/content/courses/recovered.json` (86 courses, 7 MB), `lib/content/courses/authored/` (17 folders, 706 files, 38 MB), `rise/` renderer data, `manifest.json`, `completed-podcasts.json`, cover and lesson image overrides. About 600 course ids exist in the original; 525 are linked.
- Course pages call `prepareEditableSurface` and `staff-publications`, which read Postgres when the zone runs with `PAC_CONTENT_SOURCE=postgres` (migrations `0004` scoped staff publications, `0018` editable surfaces, `0036` structured course publications, `0049` page text overrides). Owner edits made in the zone live there.
- Readings: `lib/content/reading-collection.json` (304 readings, 2.2 MB), `reading-connections.json`, `knowledge-graph`.
- Library items: `app/resources/[id]` pulls `staff-publications`, `resource-drafts`, `corpus-inventory`, the inline editor and media gallery.
- Media: `public/learning/self-directed` is 2,652 files, about 2.4 GB (still in the zone after part B). Course audio, read-aloud and course media under `public/learning` (about 3.0 GB in all) and `public/images/course-sm`.
- The shared `resources` table has a `legacy_href` column, and `lib/kb/source-link-paths.ts` already resolves `/c/` and `/courses/` paths to `/r/<slug>` when exactly one published resource matches. For items already imported as `/r/` resources, a redirect generated from `legacy_href` can replace a port. How many match is not known; that needs a read-only query of the shared database, which was not run for this plan.

Approach (done in parts A and B): write lean course, lesson and reading pages in the shared layout that read the course and reading JSON directly. Do not port `editable-surface` or `staff-publications`; in Phase 1 their import closure pulled about 850 files. Use redirects to `/r/<slug>` for courses and library items that already exist as shared resources. Copy the self-directed player and its data to the shared media bucket, not to `public/`.

Effort: courses and lessons 6 to 10 days, readings 2 to 3, library items 2 to 3, self-directed media 1 to 2, link checks 1. About 12 to 18 days. Readings, library items and the link check are done (part A); courses and lessons are done (part B). Left: the media upload (about 1 day) and moving the self-directed player (1 to 2 days).

Risks:

- If the zone reads Postgres for courses, the JSON in the repository may be older than what people see. Export the published course and surface content before rewriting.
- Owner editing of courses and library items is lost unless the item moves to `/r/` and is edited through `/manage/<id>`.
- 2.4 GB of self-directed media must move to the bucket before the fallback goes; a broken player is easy to miss in tests.
- 525 course pages are too many to check by hand; plan an automated status check of every linked address on both units.

## Phase 3: community outreach, learning collections and One DSD service pages

Pages:

| Route | Occurrences | Distinct | Notes |
|---|---:|---:|---|
| `/community-outreach/policies/[id]` | 298 | 282 | HCBS policy library; 45 links from `app/areas/[id]/hbcs-work-group/page.tsx`. |
| `/community-outreach` and 4 subpages (`county-map`, `county-agencies`, `organizations/[slug]`, `how-the-system-connects`) | 8 | 5 | `organizations`, `plan`, `providers`, `sources`, `policies` index have no links but are linked from zone pages. |
| `/one-dsd/scenarios/[id]` | 43 | 13 | One DSD sends these to `/start`; One DHS shows the zone page. |
| `/one-dsd/programs/[id]` | 12 | 12 | Same unit behaviour as scenarios. |
| `/learn/cultural-intelligence`, `/research`, `/research/case-studies` | 21 | 3 | Added to Phase 3 as the closest fit. |
| `/learn/clas`, `/learn/clas/curriculum/[lesson]` | 10 | 10 | |
| `/learn/intercultural/curriculum/[lesson]` | 7 | 7 | |
| `/learn/collections/[collection]` | 8 | 8 | From `app/learn/dsd-learn.tsx`. |
| `/learn/leadership-styles/*` | 11 | 9 | Already redirected to `/learn/leadership` on One DSD. |
| `/learn/paths/[journeyId]`, `/learn/paths`, `/paths` | 7 | 7 | Added to Phase 3 with collections. |
| `/one-dsd/amplify/{ideas,co-leads,well-being}` | 6 | 3 | Sent to the zone first by `beforeFiles`. |
| `/learn/emotions-and-values`, `/learn/community-connections` | 2 | 2 | Added to Phase 3. |
| `/resources` | 0 direct | | The original redirects `/resources` to its own `/library`; counted under Phase 2. |
| `/learn/water-we-swim-in*` | 0 | | Already redirected on both units to `/one-dsd/workplace/water-we-swim-in`. |

Data and dependencies:

- `lib/content/hub/` (1.9 MB): `dsd-policies.json` (282 policies, 952 KB), organizations, county agencies, county data, official providers, record findings. The county map uses a chart component.
- `lib/content/clas-curriculum.json`, `lib/content/intercultural-curriculum.json` and their media under `public/learning/clas-curriculum` and `public/learning/intercultural-curriculum`.
- Scenarios and service pages: `lib/dsd`, `lib/dsd/published` (staff publications and editable surfaces), scenario videos (`config/scenario-video-releases`).
- Amplify subpages: `components/amplify-page.tsx` with editable surfaces and interactive tools (`amplify-tools`).
- Cultural intelligence hub: about a dozen content modules plus editable surfaces.

Approach: port the policy library first; it is plain JSON and carries most of the links. Decide with the owner whether scenarios, service pages, leadership styles, collections and paths are rewritten or redirected on One DHS as they already are on One DSD. Redirecting is a day; rewriting scenarios with video is several.

Effort: community outreach 4 to 6 days, CLAS and intercultural curricula 3 to 4, cultural intelligence 2 to 3, Amplify subpages 1 to 2, scenarios and service pages 1 (redirect) to 4 (rewrite), collections, paths and leadership styles 1 to 2. About 12 to 20 days.

Risks:

- Policy summaries carry dates and legal references; a port must keep the "checked" dates and not present old summaries as current.
- Scenario and service pages behave differently on the two units today. Pick one behaviour before porting.
- Amplify and cultural intelligence pages depend on editable surfaces; their current text may only be in the zone's database.

## Phase 4: remaining pages, admin pages, redirects and switch-off

Pages with inbound links:

| Route | Occurrences | Notes |
|---|---:|---|
| `/understanding-dhs` | 35 | All from the research catalog. Small page: `data/organization/minnesota-dhs.json` (40 KB). Could move to Phase 3 if wanted. |
| `/approaches-to-equity` | 5 | `lib/content/community-release/approaches-to-equity.json`. |
| `/program/model`, `/program/implementation`, `/program/[stage]` | 10 | Logic model pages; from `lib/content/approaches-impact.ts`. |
| `/practice/clas`, `/practice/requirements` | 7 | Interactive planning worksheets; linked from the toolkit and the HCBS work group page. |
| `/equity-review/[tool]`, `/toolkit`, `/analyze`, `/director-toolkit`, `/director-toolkit/templates`, `/equity-review` | 10 | `/equity-review` and `/toolkit` go to the One DHS toolkit on One DHS only. |
| `/equity-policy`, `/equity-framework`, `/data/equity-baseline`, `/data/equity-baseline/glossary` | 6 | |
| `/toolkit-work/*` (24 standalone HTML pages) | 1 template link | Linked from the One DSD `/learn/equity-toolkit/apply` page. They carry the original app's own header and footer and its stylesheets, so they were not copied in Phase 1. Rebuild as pages or retire. |
| `/consultant/workforce/[areaId]` | 3 | Owner page; links are in records. |
| `/search`, `/areas/work/[areaId]`, `/my-work` | 4 | |
| Zone static files: `/audio/dhs-equity-policy-and-toolkit.mp3`, `/podcasts/*`, `/source-reading/*`, `/blueprint` | 4 | The audio file is linked from the shared `/audio-library`. |

Pages with no inbound links from the shared code (139), to retire or redirect: the 26 `/consultant/*` owner pages, `/share/*` (5), `/support/{directory,request,right-person,share-result,track}`, `/my-work/*`, `/leading/*`, `/growth/*`, `/explore/*`, `/domains/*`, `/administrations/*`, `/minnesota-agencies/*`, `/team-kits`, `/team-space`, `/toolkit-studio/*`, `/one-dsd/{evidence,planning,plan,leadership}/*`, `/one-dsd/team/{workspace,resource-selections,learning-lab}`, `/equity-workspace/*`, `/equity-policy/{analysis,register}`, `/embedded-tools/*`, `/podcasts/[id]`, `/source-reading/[id]`, `/learning/*` media routes, `/audio/geffen-read-aloud/*`, `/operationalizing-equity`, `/program/reflection`, `/program-foundation/legacy-resources`, `/learn/readings/pathways`, `/learn/[stage]` and others. Zone pages link to many of them, so they stay reachable until the switch-off.

Data and dependencies:

- Consultant and admin pages use the zone's Postgres (consultations, receipts, work records, Ask records: migrations `0011` to `0069`) and the zone's own Ask route (`/dsd-api/ask` is rewritten to it). Owner edit features are dropped; the shared app's equivalent is `/manage/<id>` for `/r/` resources. Before switch-off, export anything in the zone database that the owner wants kept.
- Videos under `/videos/...` (`equity-outcome-map`, `equity-in-practice`, `equity-toolkit-worked-example`, `explainers`, `end-user-guide`, `practice`): 84 files, 638 MB, in the zone's `public/videos`. Phase 1 pages link to them (paths in `lib/equity-toolkit/media.ts`) and they are not known to be in the shared media bucket. The eight Equity in everyday decisions lesson videos (`/learning/equity-everyday-decisions/0N/`, about 7 MB each, paths in `data/equity-toolkit/everyday-decisions.json`) are in the same position. The shared `/media/` route only accepts keys like `<course>/v<N>/video.mp4`, so they must be uploaded under such keys and the links changed before switch-off.
- Legacy redirects in the original `next.config.ts` that should be copied to the shared `next.config.ts` (only those whose target exists by then; `/c/:id`, `/c/:id/:lesson`, `/library/course-:id`, `/library/self-directed-:n`, `/resources/self-directed-:n`, `/resources`, `/resources/:path*` and `/learn/readings/reading-068` were copied in phase 2 part A): `/ci/:id`, the seven Tribal course addresses to `/learn/tribal-referral`, two retired course addresses, `/journeys`, `/paths`, `/paths/:id`, `/guided-start`, `/orientation`, `/learn/{orientation,foundations,intercultural-practice,application,systems-practice,leadership-continuity}`, `/blueprint`, `/contribute`, `/professional-support`, `/toolkit-studio`, `/one-dsd/team/learning-lab`, `/practice/{audit,evals,orchestrator,queue,registry,research,resources,review}` and `/one-dsd-team` (drop these with the consultant pages), and the 89 entries in `config/legacy-course-data-redirects.json` (old self-directed data file names).
- The original also redirects every request to its old Railway address that does not come through the front door to the current site (`has host` rule). That stops mattering once the zone is off.

Effort: small content pages 3 to 4 days, planning worksheets 2, equity review and director toolkit 2 to 4 (or redirects to the toolkit), redirects 1, video upload and link changes 1 to 2, database export 1, switch-off and monitoring 1 to 2. About 10 to 16 days.

Risks:

- `/practice/clas` and `/practice/requirements` are interactive worksheets; check whether they save anything before rewriting.
- Dropping consultant pages removes owner tools that have no shared equivalent; confirm with the owner first.
- Anything the zone database holds that is not exported is lost at switch-off.

## Checking links

`scripts/check-zone-links.mjs` requests every internal address the shared code links to against a running site and reports which ones do not answer 200 and which ones the zone still serves.

```
node scripts/check-zone-links.mjs --base http://localhost:8931 --unit dsd
node scripts/check-zone-links.mjs --base https://<site> --unit dhs --only library --json dhs-links.json
node scripts/check-zone-links.mjs --list            # only list the addresses, no requests
```

- It collects links as this plan counts them (app, components, lib and data, not `data/kb`, tests, docs or public). Addresses with a dynamic part are skipped, and it never requests `/api`, `/dsd-api`, `/ask`, `/manage`, `/login`, `/logout` or `/owner`, so it never calls Ask or a paid service.
- Pages are fetched with GET (to see which app answered), files with HEAD. Redirects are followed on the same site, up to 6 steps.
- A page is counted as the zone's when it carries the original app's header (`class="agency-practice-header"` or `class="dsd-header"`); this application's pages carry `id="site-nav"`. A file is this application's when it is in `public/` or answered by a `route.ts` here.
- `--unit` is checked against the home page title. Run it once per site. On a local build without `DHS_DSD_ZONE_ORIGIN`, every zone address answers 404, so a local run lists exactly what still depends on the zone. In Git Bash, pass `--only library` rather than `--only /library`.
- Use it for step 1 and step 7 of the switch-off below.

## How the counts were computed

Computed on 2026-12-07 with a script kept outside the repository (scratchpad `zone_links.py`).

1. Routes: every `page.tsx` and `route.ts` under the shared `app/` and the original `app/`. Route groups `(x)` are dropped; `[x]` matches one segment, `[...x]` one or more, `[[...x]]` zero or more. Static segments win over dynamic ones, as in Next.js. The Phase 1 routes were added to the shared list.
2. Links: in shared `app`, `components`, `lib` and `data` (excluding `data/kb`, tests, docs, `node_modules`, `.next` and `public`), every string starting with `/` that follows a quote, a backtick, an opening bracket, an escaped quote or `href=`. Template literals keep their static parts and treat `${...}` as one dynamic segment; a string ending in `/` gets a dynamic segment added. Query strings and anchors are removed. Strings whose first segment is not a known route, public folder or legacy prefix are ignored (this drops things like `/g` in regular expressions). Strings with `:` in a segment (route patterns in config) are ignored.
3. Order of checks, matching how a request is handled: links to `/api/*`, `/media/*` and `/_next/*` are dropped (195). Redirects that apply on both units are treated as handled (183): `/trainings`, the old toolkit lesson addresses, `/collections/:id`, the five course-to-`/r/` redirects, the old leadership course addresses and `/learn/water-we-swim-in*`. Files in the shared `public/`, plus `/documents/program-evidence/*` (copied in Phase 1), are shared (444). `/toolkit-work/*` was counted as shared here but in the end stayed in the zone (see Phase 4). Addresses sent to the zone first by `beforeFiles` go to the zone. Any other address that matches a shared route is shared (1,419). The rest fall through to the zone (3,976).
4. Unit-only redirects (One DSD redirects in `next.config.ts`, One DHS redirects in `lib/unit-redirects.ts`, the One DSD `/one-dsd/` rule in `proxy.ts`) were not treated as handled, because the same link reaches the zone on the other unit. They are marked in the tables.
5. Zone addresses were matched to the original's routes after applying the original's `/c/`, `/ci/`, `/library/course-` and `/resources` redirects. Addresses with no original route but a file in the original `public/` were counted as zone static files.
6. "Loaded at run time" means the file is source code or a JSON file named in an import or path in `app`, `components` or `lib`. `data/trainings/sources/*` was checked by hand and is not loaded.

Limits: links stored in the shared database (resource bodies, `legacy_href`) and links inside zone pages were not counted. Three dynamic paths to shared media were not resolved and were left out.

## Switching off the fallback

1. Run a status check of every zone address in this plan on both units through the shared app with the fallback still on; save the result.
2. Confirm every Phase 2 to 4 page is served by the shared app or redirected, and that every redirect target exists.
3. Confirm all zone media in use (self-directed player, course audio, `/videos/...`, `/audio/...`) is in the shared media bucket and the links point there. For courses: run `scripts/zone/upload-course-media.mjs --run` (and `--later` for the player) and build with `NEXT_PUBLIC_COURSE_MEDIA_BASE=/media/zone`.
4. Export what the owner wants kept from the zone's Postgres (published surfaces, course publications, page text overrides, work records), and confirm with the owner that the rest can go.
5. Remove the `beforeFiles` entries and the `fallback` rewrite in `lib/dsd-zone.ts`, and the `DHS_DSD_ZONE_ORIGIN`, `ZONE_AUTH` and zone identity handling in `proxy.ts` and `lib/zone-identity.ts`.
6. Remove the `/one-dsd/` rule in `proxy.ts` if every `/one-dsd/` page is now shared or redirected, and remove redirects in `lib/unit-redirects.ts` that only existed to avoid the zone.
7. Rerun the status check from step 1 on both units; every address must answer 200 or a redirect to a 200 page.
8. Watch not-found responses in the shared app's logs for two weeks and add redirects for addresses people still use.
9. Then stop the zone service and keep its database backup and repository for reference.
