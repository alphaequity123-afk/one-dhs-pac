# Zone retirement plan

Date: 2026-12-07. Branch: feat/zone-phase1.

The shared app serves One DHS and One DSD. Any address it has no page for falls through to the original One DSD app (the zone) through the `fallback` rewrite in `lib/dsd-zone.ts`. A few addresses go to the zone first, before the shared app's own pages (`beforeFiles`): `/one-dsd/amplify/{ideas,co-leads,well-being}`, `/practice/clas*`, `/practice/requirements*`, `/dsd-static/*` and `/dsd-api/ask`.

This plan lists what the zone still serves after Phase 1, how many links in the shared code lead there, and how to move the rest in three more phases so the fallback can be switched off.

## Summary

| Phase | Scope | Link occurrences | In files loaded at run time | Distinct addresses linked | Rough effort |
|---|---|---:|---:|---:|---|
| 1 (done on this branch) | Equity Analysis Toolkit pages, equity in practice, community briefs, full culture calendar, About, Site map, charter, structural analysis, working group plan | (treated as shared) | | | done |
| 2 | Courses, lessons, self-directed courses, readings, library items | 3,459 | 2,282 | 1,052 | 12 to 18 days |
| 3 | Community outreach and HCBS policy library, CLAS, intercultural, cultural intelligence, collections, paths, leadership styles, scenarios, One DSD service pages, Amplify subpages | 433 | 334 | 361 | 12 to 20 days |
| 4 | Remaining pages, consultant and admin pages, legacy redirects, zone media, switch-off | 84 | 67 | 27 | 10 to 16 days |
| Total | | 3,976 | 2,683 | 1,440 | 34 to 54 days |

"Link occurrences" counts every internal address string in the shared code that would fall through to the zone. "In files loaded at run time" leaves out record files that the shared app never reads (review logs, release notes and editorial records under `data/editorial`, `data/workforce/learning-level-review.json`, `data/trainings/sources/*`). Those record files hold 1,293 of the 3,976 occurrences.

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
- One DSD: `next.config.ts` redirects `/learn/leadership-styles*`, `/learn/paths`, `/learn/collections`, `/my-work` (but not its two plan tools, `/my-work/plan` and `/my-work/action-plan`), `/operationalizing-equity`, `/leading*`, `/explore*` and others to shared pages. On One DHS the same addresses fall through to the zone.
- One DHS: `lib/unit-redirects.ts` sends `/equity-review`, `/equity-review/toolkit`, `/equity-policy` and the Phase 1 addresses to One DHS pages. On One DSD they reach the zone.

The counts in this plan include unit-specific redirects as zone links and mark them, because on the other unit those links do reach the zone. They are 18 occurrences in total, plus the 55 `/one-dsd/` links above.

## Phase 2: courses, readings and library items

Pages:

| Route | Occurrences | Distinct | Notes |
|---|---:|---:|---|
| `/courses/[courseId]` | 2,273 | 525 | Includes 274 `/c/<id>` links, which the original redirects to `/courses/<id>`. |
| `/courses/[courseId]/[lessonId]` | 487 | 162 | Almost all in record files. |
| `/learning/self-directed/index.html?course=...` | 180 | 1 | Static player in the zone's `public/`. |
| `/learn/readings/[readingId]` | 320 | 304 | |
| `/library/[id]` | 192 | 56 | Items named `ja-*`, `lm-*`, `pn-*`, `tool-*` and `ext-*`; 11 links arrive through `/resources/<id>`. |
| `/library` (via `/resources`), `/learn/self-directed`, `/learn/tribal-referral`, `/images/course-sm/*` | 7 | 4 | |

Library addresses: the shared app has `/library` and `/library/areas/[home]`. Every other `/library/<id>` falls through to the zone. In the original, `/library/[id]` renders `app/resources/[id]/page.tsx`, and `/library/course-<id>` and `/library/self-directed-<n>` are redirects to courses and the self-directed player. `/library/areas` appears once as a link and is a shared page.

Data and dependencies:

- Course packs: `lib/content/courses/recovered.json` (86 courses, 7 MB), `lib/content/courses/authored/` (17 folders, 706 files, 38 MB), `rise/` renderer data, `manifest.json`, `completed-podcasts.json`, cover and lesson image overrides. About 600 course ids exist in the original; 525 are linked.
- Course pages call `prepareEditableSurface` and `staff-publications`, which read Postgres when the zone runs with `PAC_CONTENT_SOURCE=postgres` (migrations `0004` scoped staff publications, `0018` editable surfaces, `0036` structured course publications, `0049` page text overrides). Owner edits made in the zone live there.
- Readings: `lib/content/reading-collection.json` (304 readings, 2.2 MB), `reading-connections.json`, `knowledge-graph`.
- Library items: `app/resources/[id]` pulls `staff-publications`, `resource-drafts`, `corpus-inventory`, the inline editor and media gallery.
- Media: `public/learning/self-directed` is 2,652 files, about 2.4 GB. Course audio, read-aloud and course media under `public/learning` (about 3.0 GB in all) and `public/images/course-sm`.
- The shared `resources` table has a `legacy_href` column, and `lib/kb/source-link-paths.ts` already resolves `/c/` and `/courses/` paths to `/r/<slug>` when exactly one published resource matches. For items already imported as `/r/` resources, a redirect generated from `legacy_href` can replace a port. How many match is not known; that needs a read-only query of the shared database, which was not run for this plan.

Approach: write lean course, lesson and reading pages in the shared layout that read the course and reading JSON directly. Do not port `editable-surface` or `staff-publications`; in Phase 1 their import closure pulled about 850 files. Use redirects to `/r/<slug>` for courses and library items that already exist as shared resources. Copy the self-directed player and its data to the shared media bucket, not to `public/`.

Effort: courses and lessons 6 to 10 days, readings 2 to 3, library items 2 to 3, self-directed media 1 to 2, link checks 1. About 12 to 18 days.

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
| `/one-dsd/programs/[id]` | 12 | 12 | Same unit behavior as scenarios. |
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
- Scenario and service pages behave differently on the two units today. Pick one behavior before porting.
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
- Legacy redirects in the original `next.config.ts` that should be copied to the shared `next.config.ts` (only those whose target exists by then): `/c/:id`, `/c/:id/:lesson`, `/ci/:id`, `/library/course-:id`, `/library/self-directed-:n` and `/resources/self-directed-:n`, `/resources` and `/resources/:path*`, the seven Tribal course addresses to `/learn/tribal-referral`, two retired course addresses, `/learn/readings/reading-068`, `/journeys`, `/paths`, `/paths/:id`, `/guided-start`, `/orientation`, `/learn/{orientation,foundations,intercultural-practice,application,systems-practice,leadership-continuity}`, `/blueprint`, `/contribute`, `/professional-support`, `/toolkit-studio`, `/one-dsd/team/learning-lab`, `/practice/{audit,evals,orchestrator,queue,registry,research,resources,review}` and `/one-dsd-team` (drop these with the consultant pages), and the 89 entries in `config/legacy-course-data-redirects.json` (old self-directed data file names).
- The original also redirects every request to its old Railway address that does not come through the front door to the current site (`has host` rule). That stops mattering once the zone is off.

Effort: small content pages 3 to 4 days, planning worksheets 2, equity review and director toolkit 2 to 4 (or redirects to the toolkit), redirects 1, video upload and link changes 1 to 2, database export 1, switch-off and monitoring 1 to 2. About 10 to 16 days.

Risks:

- `/practice/clas` and `/practice/requirements` are interactive worksheets; check whether they save anything before rewriting.
- Dropping consultant pages removes owner tools that have no shared equivalent; confirm with the owner first.
- Anything the zone database holds that is not exported is lost at switch-off.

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
3. Confirm all zone media in use (self-directed player, course audio, `/videos/...`, `/audio/...`) is in the shared media bucket and the links point there.
4. Export what the owner wants kept from the zone's Postgres (published surfaces, course publications, page text overrides, work records), and confirm with the owner that the rest can go.
5. Remove the `beforeFiles` entries and the `fallback` rewrite in `lib/dsd-zone.ts`, and the `DHS_DSD_ZONE_ORIGIN`, `ZONE_AUTH` and zone identity handling in `proxy.ts` and `lib/zone-identity.ts`.
6. Remove the `/one-dsd/` rule in `proxy.ts` if every `/one-dsd/` page is now shared or redirected, and remove redirects in `lib/unit-redirects.ts` that only existed to avoid the zone.
7. Rerun the status check from step 1 on both units; every address must answer 200 or a redirect to a 200 page.
8. Watch not-found responses in the shared app's logs for two weeks and add redirects for addresses people still use.
9. Then stop the zone service and keep its database backup and repository for reference.
