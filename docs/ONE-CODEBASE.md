# One codebase, two applications

Prepared 2026-12-05 for the owner. This explains how One DHS and One DSD People, Access and Culture now come
from one shared set of code, what was different between them, and which version was kept for each difference.

## 1. What we found first

**Where the two applications come from.** Both hosted applications are built from this repository
(`alphaequity123-afk/one-dhs-pac`), from two different branches:

| Application | Railway service | Branch it builds from | Unit setting |
|---|---|---|---|
| One DHS People, Access and Culture | `web` | `main` | `PAC_UNIT` not set, which means One DHS |
| One DSD People, Access and Culture | `dsd-web` | `dsd/approved-20261121` | `PAC_UNIT=dsd` |

The separate repository `one-dsd-people-access-culture` is a different, much larger and older application, the
"division program". One DHS already sends it any address it does not handle itself (the `DHS_DSD_ZONE_ORIGIN`
fallback). It is **not** the code behind the One DSD People, Access and Culture site, so it was left out of this
merge. The local edition on the Surface laptop (`OneApps\dsd`) also comes from this repository, not from that one.

**How far apart the branches were.** They split on 2026-11-19. Since then about 205 changes were made only to One
DHS and 238 only to One DSD. Most were the same change made twice. What actually differs today is 244 files.

**The large `lib/ask` differences in the brief were mostly line endings.** In the local install, `compose.ts`
appeared to differ by about 509 lines and `vertex.ts` by about 392. Ignoring Windows line endings, `vertex.ts`,
`read-attachment.ts`, `screen-context.ts` and `web-search.ts` are identical in the two local copies, and
`compose.ts` differs by 43 lines. The real Ask differences are listed in section 3.

## 2. The design

- **One branch, two builds.** Both Railway services build from the same branch. The only difference is the
  setting `PAC_UNIT` (`dhs` or `dsd`), which must be available **when the application is built**, not only when it
  runs. Some pages are prepared at build time, and the site's address forwarding rules are fixed then.
- **One place for what is meant to differ.** `lib/unit.ts` holds each application's name, organization and
  description, plus a small helper `byUnit({ dhs: …, dsd: … })` for the few pages whose wording is written
  differently for each audience. The build also passes the unit to the browser as `NEXT_PUBLIC_PAC_UNIT`, so
  interactive parts of a page can use the right wording too.
- **Everything else is shared.** A fix made once now reaches both applications.
- **Full catalog on both** (your decision). Every course, lesson, practice guide and page that existed on either
  application now exists on both.

## 3. Every difference and what happened to it

"Intentional" means it was meant to differ between the applications; it is kept, behind the unit setting.
"Drift" means one copy had a fix or feature the other lacked; one version was chosen for both.

### Ask (the assistant)

| Area | Kind | Kept | Why |
|---|---|---|---|
| Equity-policy answers (`policy-evidence`, `policy-answer-notes`, `policy-attribution`, `requested-ownership`, `availability-update`) | Drift | One DHS's version, plus three One DSD refinements | The policy work was built separately on each branch. One DHS's is more complete and has about 320 lines of end-to-end tests. Added from One DSD: a stricter check for implementation partnerships, the "questions do not replace the instrument" correction, and recognising "responsibilities" in coaching scope. |
| `availability-update`, `requested-ownership`, `outreach` scope | Drift | Kept for both | These were missing from One DSD. They are not specific to One DHS. |
| Outreach guide link | Drift, now shared | Same for both | Both applications open their own `/practice/disability/outreach` (owner, 2026-12-05). |
| "Your One DHS notes stay in this tab" note | Removed | Neither | It described opening the guide on the other site, which no longer happens. |
| Suggested follow-up question on a resource | Intentional | Per unit | One DSD asks about "Disability Services Division work"; One DHS asks about "my work". |
| Retrieval (`retrieve.ts`) | Drift | One DSD | Includes checks that hide unpublished material, removes duplicates and keeps the timing records. |
| Ask Live sources, answer timeout, source links in the form | Drift | One DSD | These are newer fixes. |
| One DHS name in the writing instructions | Intentional | Per unit | It now says "One DSD" on One DSD. |

### Today's fixes from the local edition (2026-12-04)

| Fix | Where it is now |
|---|---|
| When the model cannot finish an answer, a bold notice says so and explains that the passages below are quoted directly | `lib/ask/answer-failed.ts`, used by `ask.ts` |
| Passages from scenarios, case studies, role-plays, vignettes and practice exercises are labeled "Training scenario … not the person's situation" | `scenarioLabel()` in `lib/ask/compose.ts` |
| The reasoning guidance never presents a scenario's details as the person's own situation | `lib/ask/reasoning-guidance.ts` |
| Voices: Kelly, John and Geffen are accepted; any other voice gets a clear 400 error instead of silently reading as Kelly | `lib/ask/voices.ts`, used by `/api/ask/speak` |

Since December 20, 2026 the voice follows the area (`lib/voice-areas.ts`): John for Ask, Kelly for every other
read-aloud, the owner's recordings for the cultural briefs. The hosted `/api/ask/speak` reads in Kelly's or John's
voice, each from its own voice service, and gives a clear 400 error for any other voice. John can also be reached
through `/api/ask/read-aloud`, which the division program provides. The local edition's own speech routes, which talk to the speech
server on port 8942, and its local Qwen provider and `warm-prompt` route, are **not** in this code. They stay in the
local edition only, as you asked.

### Knowledge base, data and infrastructure

| Area | Kind | Kept | Why |
|---|---|---|---|
| Assertive Communication course (data, transcripts, pictures) | Drift | Kept for both | One DHS added it on 11-25. One DSD never had it; it was not deleted there. |
| Racism and anti-racism lessons (12), organizational-culture course, leadership research block | Drift | Kept for both | Added by One DSD; full catalog. |
| Text chunking, owner sign-in cookie hardening, malformed-cookie crash, reindex report, health audit (`kb:audit`) | Drift | One DSD | Bug fixes made on 11-21 that never reached One DHS. |
| Database migrations 0008 and 0009 | Drift | One DSD, plus a corrective 0017 | Both applications share one database. 0008 and 0009 have probably already run (One DSD has deployed since 11-21). 0008 dropped the job-family ordering of related resources; the new migration 0017 restores it. |
| Library/Learn hiding of DSD program, policy, waiver and HCBS material on One DSD | Intentional, now removed | Same rule for both | One DSD hid this background material from its Library and Learn lists. That conflicts with "One DSD shows everything", so both applications now hide only the retired Water We Swim In packaging. |
| Culture Navigator cloud origins | Intentional | Per unit | Each branch had overwritten the other's addresses. Both are now listed, each for its own application. |
| Learning-path summaries | Intentional | Per unit | One DSD rewrote the 11 summaries for disability-services work. |
| Address redirects in `next.config.ts` | Intentional | Per unit | One DSD's consolidation and Learn redirects stay One DSD only. |
| Forwarding to `dsd.peopleaccessculture.com` | Intentional | One DSD only | Controlled by `PAC_FORWARD_ORIGIN`, which stays unset on One DHS. |
| Test setup (`pretest`, line endings, `.mjs` tests) | Drift | Both sides combined | |
| "·" separator shown as "Â·" in search headings and topic lists | Drift (same bug on both) | Fixed | A character-encoding slip present on both branches. |

### Pages and components

| Area | Kind | Kept | Why |
|---|---|---|---|
| Home page (hero picture, second door, lower section) | Intentional | Per unit | Both landings were approved separately on 12-03. |
| Footer links | Intentional | Per unit | Per-app footer, as decided 11-22. |
| Learn landing page and User guide | Intentional | Per unit | One DSD's calmer Learn page and rebuilt guide were approved for One DSD; One DHS keeps its own. Each page is now two small components (`dhs-…`, `dsd-…`) and the page picks one. |
| Former `/one-dsd/...` addresses | Intentional | Per unit | On One DSD, unknown addresses under `/one-dsd` open Begin with equity. On One DHS the division program still answers them. |
| Wording on about 10 pages written for DSD readers | Intentional | Per unit | One DSD's 11-21 "ground learning in disability services" wording stays on One DSD; One DHS keeps its wording. |
| `/practice`, `/practice/disability`, `/start`, `/support`, racism and anti-racism lessons, organizational-culture course | Drift | Shared | Full catalog. On One DHS these pages are now served by One DHS itself instead of the division program. |
| "One DSD Leadership" headings | Drift | One DHS's wording, which follows the unit | It reads "One DSD Leadership" on One DSD and "One DHS Leadership" on One DHS. |
| Library page (grouped collections, pages of results), Work page, role list, Practice Companion due dates and calendar export, audio-missing fallback | Drift | One DSD | Newer and written to serve both applications. **You will see these change on One DHS.** |
| One DSD program pages reached from One DHS (2026-12-07) | Intentional | Per unit | On One DHS these addresses have no One DHS page here and used to fall through to the original One DSD app, with One DSD branding. They open One DHS pages (`lib/unit-redirects.ts`, used in `next.config.ts`): `/equity-review` and `/equity-review/toolkit` open the DHS Equity Analysis Toolkit; `/equity-policy` opens the DHS Equity Policy summary; `/minnesota-communities` opens the Library's Minnesota communities collection; `/program-foundation` opens How to use One DHS. One DSD is unchanged. The redirects for the toolkit pages, the full calendar, About and Site map were removed in phase 1 of retiring the original app (next row). Links to the toolkit (home task finder, Workplace, analysis toolkit, Ask return) follow the unit through `equityToolkitHref()`: One DSD opens `/learn/equity-toolkit`, One DHS still opens the toolkit course `/r/dhs-equity-analysis-toolkit`. |
| Pages moved from the original One DSD app, phase 1 (2026-12-07) | Intentional | Per unit where noted | These pages are now part of this application, use its layout (one header, one footer) and serve both sites; see `docs/ZONE-RETIREMENT-PLAN.md`. **Equity Analysis Toolkit** (`/learn/equity-toolkit` and `/goals`, `/practice`, `/apply`, `/policy-review`, `/curriculum`, `/curriculum/[lesson]`): One DHS frames the hub with the DHS Equity Policy and links only to pages of this application; One DSD keeps its links to division tools still in the original app (`/equity-review/toolkit`, `/equity-review/analyze`, `/practice/clas`, `/practice/requirements`). The goals page is "ADSA's six equity goals" on One DHS, one administration's goals, not DHS-wide; it keeps the `#equity-work-plan` planner and its Word and web-page downloads on both. `/apply` is One DSD only (One DHS opens practice). **People, Access and Culture in Practice** (`/learn/equity-in-practice`): on One DHS the examples are labeled "Examples from the Disability Services Division" and division-only tools are left out. **Community briefs** (`/minnesota-communities/[id]`) show the published brief `community-<id>` on both sites; a former part address (`/[id]/[part]`) opens the brief. The Minnesota Communities page itself stays One DSD only. **Full culture calendar** (`/minnesota-communities/calendar` and its `.ics` file): "One DSD Culture Calendar" on One DSD, "DHS Culture Calendar" on One DHS; the `/calendar` page now links to it on both. **About** and **Site map** are written for each site. **Program charter** (`/program-foundation`) is One DSD only. **Structural equity analysis** and **Plan a legislatively required working group** (`/equity-review/structural`, `/equity-review/working-group-plan`) serve both; on One DHS the working group plan says its example comes from the Disability Services Division. Owner editing of these pages in the original app was not moved. |
| Culture Calendar "browse the full calendar" link | Shared (since 2026-12-07) | Both | The full calendar by community or month is now a page of this application, so both calendar pages link to it and to "more dates connected with" a community. |
| Home "Apply a tool" card and bare `/practice` | Intentional | Per unit | One DSD opens its practice guides (`/practice/disability`). One DHS opens Tools for your work (`/learn/tools`), because the practice guides are written for the Disability Services Division. Former practice addresses (`/practice/gp-…`, `/practice?topic=…`) work the same on both. |
| Begin with equity (`/start`) opening | Intentional | Per unit | One DSD keeps "In the Disability Services Division, equity takes shape in …". One DHS reads "At the Department of Human Services, equity takes shape in … The examples here come from the Disability Services Division." The page title is "Begin with equity" on both, matching the menu. |
| `/trainings` | Shared | Both | Has no page of its own; it opens Learn. Each training address still opens directly. |
| Former practice addresses gp-7 and gp-12 | Shared | Both | gp-7 ("Work through an equity analysis") opens the equity impact assessment in the analysis toolkit; gp-12 ("Start an Equity Pause") opens the equity impact questions. The learning path "Analyze a funding proposal" links to the funding guide directly. |
| Across DHS resource counts | Shared | Both | The count on each area now counts exactly what the area page lists (published, staff-visible, top-level resources of the area and its divisions). Archived Equity Director Toolkit templates no longer count. The two retired templates that were still mapped to areas (procurement and grant worksheet, Tribal consultation screening checklist, both 404) are mapped to no area; Equity in contracts, grants, and procurement now carries the Chief Financial Office area, and Tribal Nations of Minnesota already carries Indian policy. |
| Inside DSD sections | Shared | Both | Cards in "What's happening in DSD" and "You said, we heard" appear only when they have content (`lib/inside-dsd.ts` and published updates). The ideas form always shows. |

## 4. What needs your decision

Answered by the owner on 2026-12-05: One DSD is the `dsd/approved-20261121` branch and the division program stays
separate; One DHS accepts One DSD's newer Library, Work page and role list; the full catalog applies to the Library
and Learn too, so no per-unit hiding. Later the same day: One DHS's `/practice` becomes its own practice-guides page (yes); Ask on both applications sends
people to the outreach guide inside their own application, so the note about notes staying in another tab is no longer
added; and One DHS's footer lists "Begin with equity" and "Support". Then: One DHS's Ask does **not** use the practice
guides as evidence for now (unchanged), and a sentence naming both the equity director's advice and the
director–Committee partnership cites **both** page 4 and page 1 of the policy (kept). The only item still open is
the deploy below, which waits for your go-ahead.


1. **Visible changes on One DHS.** The Library (grouped collections, pages of results), the Work page layout
   and the role list come from One DSD's newer versions (accepted).
2. **Implementation-partnership citations in Ask.** The two applications cited this sentence differently. The
   merged code keeps One DHS's page-by-page citations and adds One DSD's stricter check, so a sentence naming both
   the equity director's advice and the director–Committee partnership cites page 4 and page 1 (confirmed). If the
   sentence already cites the policy and mentions no requested advice, it is left as it is, as One DHS did.
3. **The disability practice guides on One DHS.** The guides at `/practice/disability` are pages on both
   applications and can be downloaded on both. On One DHS, `/practice` is now One DHS's own page, and Ask links to the
   outreach guide inside One DHS. Ask on One DHS does not use the guides as evidence; that can be switched on later.
4. **Read-only checks run on 2026-12-05** against the shared database (read-only session, no AI calls):
   - `kb:audit`: 9,340 resources, 12,958 links, **0 issues**, so the stricter loader will not stop a deploy.
   - Migrations 0001–0016 are applied, plus `0003_reading_depths` (added and undone on 11-15; harmless) and
     `0017_anonymous_page_counts` (from the A/B branches, below). This branch's new `0017_related_resources_depth` has
     a different name, so it will run once; the runner tracks migrations by file name, not by number.
   - Only the `web` service runs `npm run deploy:prepare` (migrations and catalog load) before it deploys. `dsd-web`
     has no pre-deploy step, so it never changes the database. With one codebase, the catalog that `web` loads is the
     full catalog for both apps. Deploy `web` first, then `dsd-web`.
   - Two more services share this database: `web-ab` (branch `ab/railway/one-dhs`) and `dsd-web-ab` (branch
     `ab/railway/one-dsd`). Their branches hold work this merge does not include: anonymous page counts, Listen /
     Pause / Stop read-aloud buttons, John's read-aloud voice, and Google Cloud preparation. Bringing that work in is a
     separate decision.
5. **Before the first deploy** (nothing has been deployed):
   - make sure the `dsd-web` service passes `PAC_UNIT=dsd` when it builds;
   - point `dsd-web` at the merged branch, so both services build from one branch;
   - the read-only checks are done (item 4); rerun `npm run kb:audit` if the catalog changes before the deploy;
   - deploy `web` first (it runs the migrations and loads the full catalog), then `dsd-web`, close together.
6. **The local edition** is a separate, older copy. It can be rebuilt from this branch later, with its local-only
   pieces (local Qwen provider, local speech and transcription routes, warm-up) added behind a local setting.

## 5. How this was checked

- Every test runs under both units: `PAC_UNIT=dhs npx vitest run` and `PAC_UNIT=dsd npx vitest run` (885 tests each).
  Tests that describe one application's wording now set their unit themselves.
- Production builds: `PAC_UNIT=dhs npm run build` and `PAC_UNIT=dsd npm run build`.
- No paid service was called. Tests run with no OpenAI key or database address set.
- Nothing has been deployed, and neither Railway service has been changed.

## 6. The A/B test-version branches (brought in 2026-12-05)

The `web-ab` and `dsd-web-ab` services built from `ab/railway/one-dhs` and `ab/railway/one-dsd`. Their work from
11-28 to 12-02 was compared with `main` file by file. Most of it had already reached `main`: the Ask redesign
(#409), web search, attached files, John's voice and the read-aloud buttons, the Library page fixes and the welcome
page. Where `main` changed the same thing later (the 12-03 approved landing page and header, the 12-04 Ask with
published research and readiness checks), `main`'s version was kept.

Brought in from the A/B branches:
- Anonymous page counts and the optional "How useful was this?" question for the quality page **(removed 2026-12-09: counting what people read is counting learning, so the privacy promise governs; migration 0021 drops the tables)**. (The database tables
  already exist).
- Photo headers on resource, topic, HCBS tools and project-practice pages, and hover descriptions on links.
- The introduction video without the course count, and sized to fit the screen.
- Ask's first follow-up labeled "Recommend" in DHS navy (#427).
- Google Cloud preparation (Vertex AI option, Cloud Build file, setup guide, password-free database sign-in, the
  spoken-Ask relay). None of it is active on Railway. Railway builds
  these apps from the repository's `Dockerfile`, but each service's own start command
  (`node .next/standalone/server.js`) replaces the Dockerfile's `live-relay.cjs`, so the relay never starts there,
  and the Vertex and Google sign-in options stay off unless their settings are added. Each service's `PAC_UNIT` is
  passed into the Dockerfile build, so One DSD still builds as One DSD.

Left out, for the owner to decide: the 11-30 "Typography everywhere, no exceptions" rule. It is weighted to override
every other style, so it would change the 12-03 approved landing and leadership pages; the round header tool sizing
went with it. One DSD's A/B copy also removed some explanatory sentences on the project-practice page; `main`'s
sentences ("participation is voluntary", "an illustrative example", owner review of changes) were kept.

## 7. One line again (2026-12-23)

The two release branches drifted apart after section 2 was written. This branch brings them back to one: it starts from
`release/one-dsd-2027` at `c2dfd021` and adds what `release/one-dhs-2027` at `fa4a7046` does differently. Nothing was
chosen or improved on the way: built with `PAC_UNIT=dsd` it is the first, built with `PAC_UNIT=dhs` it is the second.

**Where a difference lives**

| Kind | Where |
|---|---|
| Wording, links and small behavior | `byUnit({ dsd: …, dhs: … })` or `unitId()` from `lib/unit.ts`, at the place it applies. Browser code gets the same answer through `NEXT_PUBLIC_PAC_UNIT`. |
| The compact pages | One shared `lib/essentials/content.ts` and `render.ts`; each difference is a `byUnit` in place. |
| A page or handler only One DSD has | Its file is named `page.dsd.tsx` or `route.dsd.ts`. `next.config.ts` leaves that ending out when One DHS is built (`pageExtensions`), so the address does not exist there. |
| A public file only One DSD serves | It stays in `public/` and is listed in `scripts/units/public.mjs`. The build leaves it out of One DHS's served folder. |
| A public file One DHS has in its own version, or alone | `public-dhs/`, at the same path as under `public/`. The build copies it over the shared file for One DHS. |
| A browser script One DHS has in its own version | `browser/dhs/<area>/`, compiled into `public-dhs/<area>/`. Today only the toolkit player. |
| A source-link repair only One DSD applies | `"unit": "dsd"` on the entry in `data/editorial/external-link-repairs.json`. |

To make something shared, delete the difference: remove the `byUnit`, the `.dsd` ending, the line in
`scripts/units/public.mjs` or the file in `public-dhs/`.

`next dev` serves `public/` as it is, so it shows One DSD's toolkit player and films even with `PAC_UNIT=dhs`. To see
One DHS's, build it and run `node .next/standalone/server.js`.

**Checks.** The release gate runs the type check, every test, the build and the staging once for each application. Tests
that describe one application set or read their unit. `node scripts/one-codebase/compare-lines.mjs` makes each
application's choices in every source file, compares the result with the release it replaces, and compares every served
public file byte for byte. It prints what is left for a person to read.

**Pointing the two Railway services at this branch**

The shared branch is `release/one-code-2027`. A change for either application is proposed to it, and one merge
redeploys both. The two earlier release branches stay as they were, to go back to; a change merged to one of them no
longer reaches staff once its service is switched.

1. Note the active deployment and the branch of each service (`one-dhs-2027` for One DHS, `one-dsd-2027` for One DSD).
2. Check the variable `PAC_UNIT` on each service: `dhs` on `one-dhs-2027` (unset also means One DHS) and `dsd` on `one-dsd-2027`. It
   must be there before the build, because the build decides which pages and files are included.
3. In each service's Settings, under Source, change only the branch. Keep the start command, the pre-deploy command and
   every other variable.
4. Deploy `one-dhs-2027` first. It is the one that runs `npm run deploy:prepare`. It also
   sets levels and areas on 55 courses, and adds one new table, `editorial_steps` (migration 0025), for the owner's
   review and approval dates. Nothing existing in the database is changed or removed by the migration.
5. Look at One DHS: Home, `/learn/equity-toolkit` (lessons play, and the course is the one with One DHS's recordings),
   `/community-briefs`, `/areas`. `/learn/community-stories` and `/learn/equity-in-practice/course` say page not found, as today.
6. Deploy `one-dsd-2027` and look at Home, `/learn/equity-toolkit` (the Rise course), `/learn/community-stories`,
   `/learn/equity-in-practice/course` and Ask.

**Pointing back.** Change the service's branch back to `release/one-dhs-2027` or `release/one-dsd-2027`, or redeploy the
deployment noted in step 1. Each service goes back on its own. The new table can stay: the earlier releases do not read it. The 55 course
levels and areas stay as set until the earlier release prepares its catalog again. Keep both release
branches, unchanged, until the shared branch has served both applications for a while. A change made only on the
shared branch in the meantime is not on them.

From then on, both services watch one branch, so one merge redeploys both.
