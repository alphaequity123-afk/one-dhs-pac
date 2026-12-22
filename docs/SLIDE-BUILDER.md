# Slide builder

Where slide courses are made: `/manage/slide-builder`, on One DSD only, for the owner only. Nothing links to it: no
menu, card, site map or search entry. The owner opens it by its address after signing in at `/manage/login`.

A slide course is the format in `docs/SLIDE-FORMAT.md` (`lib/slides/schema.ts`). The builder edits that format and adds
nothing to it. The plan for the whole platform is `docs/COURSE-PLATFORM.md`; the builder is package b of it, and
Preview, Check and Publish are package d.

| Part | Where |
| --- | --- |
| The pages | `app/manage/slide-builder/page.tsx` (the course list), `app/manage/slide-builder/[courseId]/page.tsx` (the editor), `slide-builder.css` |
| The route handlers | `app/manage/slide-builder/api/` (see "Handlers" below) |
| The screens | `components/slide-builder/` (`course-list.tsx`, `editor.tsx`, `course-map.tsx`, `canvas.tsx`, `side.tsx`, `properties.tsx`, `actions.tsx`, `practice.tsx`, `values.tsx`, `narration.tsx`, `fields.tsx`, `context.ts`; `check.tsx`, `publish.tsx`, `preview.tsx`) |
| The preview page | `app/manage/slide-builder/[courseId]/preview/page.tsx` |
| The check before publishing | `lib/slides/checks.ts`, words the program avoids in `lib/slides/wording.ts` |
| Published versions, their packages and the page learners open | `lib/slides/server/store.ts`, `lib/slides/server/packages.ts`, `lib/slides/server/served.ts`, `app/learn/course/[slug]/` |
| Every word the builder shows | `lib/slides/builder-words.ts` |
| The working copy, every change, undo and redo | `lib/slides/draft.ts` |
| Actions and tests in words, their defaults, where a value is used | `lib/slides/rules.ts` |
| Captions: from a script, WebVTT and SRT | `lib/slides/captions.ts` |
| Snapping, guides and handles | `lib/slides/layout.ts` |
| Upload checks: type from the first bytes, size limits, picture and recording sizes | `lib/slides/file-types.ts` |
| One DSD and owner checks | `lib/slides/server/guard.ts` |
| The course store | `lib/slides/server/store.ts`, `lib/slides/server/courses.ts` |
| Uploads to the media bucket | `lib/slides/server/uploads.ts` |
| Files the site already serves, to choose from | `lib/slides/server/site-files.ts` |
| Tables | `supabase/migrations/0024_course_platform.sql`, rollback `supabase/rollback/0024_course_platform.sql` |
| Tests and checks | `tests/slides-draft.test.ts`, `tests/slides-actions.test.ts`, `tests/slides-narration.test.ts`, `tests/slides-file-types.test.ts`, `tests/slides-routes.test.ts`, `tests/slides-migration.test.ts`, `tests/slides-checks.test.ts` (with `tests/fixtures/slides/check-courses.ts`), `tests/slides-package.test.ts`, `scripts/slides/check-migration.mjs`, `scripts/slides/check-builder.mjs`, `scripts/slides/check-player.mjs`, `scripts/slides/check-publishing.mjs`, `scripts/slides/check-packages.mjs` (the last three start the application with `scripts/slides/check-app.mjs`) |

## Who can open it

Every page calls `ownerPage()` first and every handler calls `ownerRequest()` first (`lib/slides/server/guard.ts`):

- on One DHS (`PAC_UNIT=dhs`) every page is "not found" and every handler answers 404 with no body;
- on One DSD, a visitor who is not signed in is sent to `/manage/login` from a page, and a handler answers 401 with no
  body;
- every page is `noindex, nofollow`, and every handler's answer carries `Cache-Control: private, no-store` and
  `X-Robots-Tag: noindex, nofollow`.

`tests/slides-routes.test.ts` holds all of this, and also scans the site's pages, components, data and public files
for any link to `/manage/slide-builder` outside the builder's own files, and for any link to `/learn/course/` outside
the builder and the page itself.

The one page learners open, `/learn/course/<short name>`, is the exception to "owner only": it answers on One DSD to
anyone, but only for a version the owner chose to show (see "Publish"). On One DHS it answers 404.

## The course is always valid

Every change goes through `apply(course, change)` in `draft.ts`. It makes the change on a copy and keeps it only when
the course still fits the format; otherwise nothing changes and the owner is told why in plain words, for example
"X can be from 0 to 880 so the object stays on the slide. Nothing was changed."

- **History.** Each change is one step with a label ("Moved Title", "Added Picture 1"). Undo and Redo keep 200 steps.
  Typing in one field is one step, sealed when the field loses focus.
- **Ids.** New ids never repeat an id the course holds or has held while open.
- **Reading order.** A custom reading order keeps up with added, removed and duplicated objects.

## Saving

- The editor saves the draft a moment (0.7 s) after each change, with the revision it was opened at.
- **Another window.** When another window saved first, the server answers 409 and the editor asks: "Open the newer
  copy" or "Keep this one". Keeping saves over the newer copy.
- **Safety copy.** Each unsaved change is also kept in the browser. If the page is closed before saving, the editor
  offers it the next time, when the server still has the revision it was made from.
- **Course files.** "Download the course file" saves `<short name>.slides.json`, written by `fileText()` so the same
  course always gives the same bytes. "Open a course file" checks and migrates a file, and replaces the course (the
  course keeps its id). The course list can also start a new course from a file.

## The editor

- **Course map.** Sections and slides in order, each with its design, "Extra slide: off the main path" when it is one,
  and "Goes to: <title>" for each slide its buttons go to. Add slide (by design), Add section; each slide's "More" menu
  has Open, Rename, Duplicate, Move up, Move down, Move to section, Change design and Delete. Checkboxes select several
  slides to duplicate, move, change design or delete together. There is no dragging in the map.
- **Canvas.** A same-origin frame (`/manage/slide-builder/api/canvas`) draws the slide with the learner player's own
  `SlidePlayer.drawSlide`, made inert, so the canvas looks as learners see it. Objects hidden at start show faintly.
  A layer over it is the one Tab stop for the canvas:
  - mouse: click selects, Shift+click adds, drag moves, eight handles resize (Shift keeps a picture's shape), moves
    snap to 8 units with guides at the slide's edges and centre and at other objects, Alt turns snapping off;
  - keyboard: arrows move 1 unit (Shift 10), Alt+arrows resize, Delete removes, Ctrl+D duplicates, Esc goes to the
    Objects list, Enter goes to the first field, Ctrl+Z undoes, Ctrl+Shift+Z redoes;
  - each move, resize, deletion, undo and redo is announced politely: "Picture 1 moved to 128, 96".
  There is no rotation.
- **Tabs beside the canvas.**
  - Properties: name, X, Y, Width and Height in units of a 1280 by 720 slide, then each kind's own fields, then the
    slide's title, design (Change design, Reset to design), background and "Extra slide". Words take **bold**,
    *italic*, [words](address) and {{Value name}}; "Insert a value" adds a value's name to the words.
    - A button's actions read as sentences: "When the learner selects this", then each rule as a group named "Rule 1:
      When the learner selects this", with its sentence "In words", an "Only if" select (Always, All of these are true,
      Any of these is true), each test as a group named in words ("Test 1: “Ready” is equal to no"), "Do these, in
      order" and "Otherwise, do these". Each action is a group named in words, with labelled selects for what it does
      and its target, and Move up, Move down and Remove. The actions are show panel, close panel, go to (next,
      previous or a slide), show object, change look, set value, add to value, switch value and play narration. No
      action can hide or stop Previous, Next or Contents. Tests are on a value, a selected object, an opened panel or a
      viewed slide.
    - A practice question: the question, each choice with its words, "This choice fits" and its feedback, "Mix the
      order of the choices for each learner" (off at first) and "Say how many choices fit"; or a sorting question's
      groups and statements, each with its group and feedback. There are no points, tries or pass marks.
    - "Appears at": from the start, or a sentence of the slide's narration. Objects wait for their sentence only while
      the narration plays; paused, without narration or after "Show everything now", everything shows.
  - Objects: add by kind, select, bring forward, send back, name, locked, hide while editing, skip in reading order,
    hidden at start, duplicate, delete.
  - Panels: the base slide and each panel or dialog: show while editing, name, heading, kind, area, "Opened by" (an
    existing button or a new one), delete.
  - Reading order: automatic or custom, Move up and Move down, Skip, each picture's description in place, and numbers
    on the canvas.
  - Narration, for the slide and each panel: the script (exactly what the recording says; learners read it as the
    slide's text), the recording (upload an MP3 or M4A here or in Course media; its length is read), "Make captions
    from the script" (a cue at every sentence, two lines of about 42 characters, timed by length), import WebVTT or
    SRT, download WebVTT, each cue as a group with its start, end and words and Play cue, Set start to now, and
    0.1-second nudges, "Captions checked against the recording", and a note on sounds other than speech.
  - Values: each yes-or-no, number or short-text value with its name, kind, start value and "Used in" list; the
    values the player keeps itself (slide number, slides in course, slides viewed). Values last for one visit: the
    player never saves or sends them.
  - Course media: each item's description, decorative, document title; uploads; files the site already serves.
  - Course: title, short name for addresses, summary.
- **Narrow screens and 200% zoom.** Below 1100 px the three columns stack: canvas, course map, tabs.

## Uploads

`POST /manage/slide-builder/api/media` takes one file (multipart). The first bytes must match the type; the name's ending
must agree. Limits: pictures (JPEG, PNG, WebP, AVIF) 15 MB, recordings (MP3, M4A) 60 MB, captions (VTT, SRT; SRT is kept
as VTT) 1 MB, documents (PDF, Word, Excel, PowerPoint) 25 MB. An accepted file is stored in the media bucket as
`platform/<sha256>.<ending>`, recorded in `platform_media`, and added to the course as `bucket:<sha256>.<ending>`.
`GET /manage/slide-builder/api/media/<sha256>.<ending>` sends the owner to a short-lived link to it.

The upload handler is left out of `proxy.ts`, which holds at most 10 MB of a request body. It checks its owner itself.

The Course media tab also offers the files the application already serves (`public/images`, the toolkit player's
photographs and images, `public/audio`, `public/documents`, `public/downloads`). When no bucket is set up
(`MEDIA_BUCKET_*`), it says uploading is not set up and offers only those.

## Handlers

| Address | Methods | What it does |
| --- | --- | --- |
| `api/courses` | GET, POST | The course list and deleted courses; start a course (new, course file, slide script, copy) |
| `api/courses/<id>` | GET, PUT, DELETE | The draft and its revision; save with a revision check (409 when newer); delete |
| `api/courses/<id>/restore` | POST | Restore a deleted course |
| `api/media` | GET, POST | Uploaded media and site files; add a site file or upload a file |
| `api/media/<file>` | GET | A short-lived link to an uploaded file |
| `api/canvas` | GET | The page the canvas draws slides in |
| `api/courses/<id>/preview` | GET | The learner player with the saved draft (`?start=<slide id>&view=slide` or `reading`) |
| `api/courses/<id>/versions` | GET, POST | The published versions, the one shown and the package size; publish the saved draft (409 when not the saved revision, 422 when an item stops publishing) |
| `api/courses/<id>/versions/<n>/web.zip` | GET | The web copy of version n |
| `api/courses/<id>/versions/<n>/scorm12.zip` | GET | The TrainLink file (SCORM 1.2) of version n |
| `api/courses/<id>/shown` | PUT, DELETE | Show a version in One DSD; stop showing it |

Outside `api/`, with no owner check, on One DSD only:

| Address | What it does |
| --- | --- |
| `/learn/course/<short name>` | The version shown, in the learner player; 404 when none is shown |
| `/learn/course/<short name>/media/<file>` | Sends the learner to the file: a short-lived link (10 minutes) for an upload, the site's copy for a site file |

## Tables

`0024_course_platform.sql` adds `platform_courses` (draft, revision, deleted, the version shown), `platform_course_versions`
(each published version: its number and the course file as it was, never changed afterwards) and `platform_media` (one
row per stored file). The rollback removes all three.
`scripts/slides/check-migration.mjs` applies the migration and the rollback on a throwaway PostgreSQL 16 cluster and
checks both; `tests/slides-migration.test.ts` does the same in memory.

## Checks

```sh
npx vitest run tests/slides-*.test.ts
node scripts/slides/check-migration.mjs
PLAYWRIGHT=<path to playwright> AXE=<path to axe.min.js> node scripts/slides/check-builder.mjs
PLAYWRIGHT=<path to playwright> AXE=<path to axe.min.js> node scripts/slides/check-publishing.mjs
PLAYWRIGHT=<path to playwright> AXE=<path to axe.min.js> node scripts/slides/check-player.mjs
PLAYWRIGHT=<path to playwright> AXE=<path to axe.min.js> node scripts/slides/check-packages.mjs
```

`check-builder.mjs` starts a throwaway PostgreSQL 16 cluster, applies the migrations, starts a stand-in media bucket and
`next dev` with `PAC_UNIT=dsd`, then:

1. checks the guards signed out and that `/`, `/site-map`, `/learn`, `/search` and `/manage/login` have no link in;
2. walks the keyboard-only course (no pointer events at all), undoes and redoes every step, and compares the saved
   course with `tests/fixtures/slides/builder-walk.expected.json` (ids numbered in order; `UPDATE=1` rewrites it);
3. walks the mouse checks: snapping to 8, the centre guide, a handle resize, the fields agreeing, Alt without snapping;
4. reloads, opens a second window that is then older, downloads and opens the course file byte for byte, and uploads a
   fake JPEG (refused), an oversized picture (refused) and a real picture (accepted, with its description field);
5. by keyboard alone, adds a value, gives a button an action with a condition and an otherwise, moves an action up,
   adds narration, makes captions and nudges a cue, times the button to a sentence and adds a true-or-false question,
   checking each group's name, the sentence "In words" and the saved course, with axe on the actions editor, the
   Values tab, the Narration tab and a question's fields;
6. starts a course from a slide script shaped like the Equity Analysis Toolkit's;
7. runs axe on the list and the editor at 1440 and 640 pixels wide, in every tab, and checks there is no sideways
   scrolling and that every control has a label and a visible focus ring.

It removes the cluster, and `.next` when it made it, when it ends. `BASE` and `PASSWORD` run it against a server that is
already running instead.

`check-publishing.mjs` starts the same things and uses Preview, Check and Publish by keyboard alone on the course in
`tests/fixtures/slides/check-courses.ts`, which has one of each problem:

1. the Check panel lists each problem exactly once (words past their box measured in the browser), and each item moves
   the focus to its field;
2. Publish is blocked by the button and by the server while items stop publishing; the three are then fixed through
   their items, and version 1 is published;
3. both downloads give the same bytes twice, and answer 401 when signed out;
4. "Show in One DSD": the page opens without sign-in, its pictures load through its media address, axe finds nothing
   on clean slides and only the contrast the Check pointed out on the slide that keeps it, and the page answers 404
   once the owner stops showing it;
5. Preview opens at the chosen slide at each size, reading view has no sideways scroll at 320, 390 and 640, and the
   learner's saved place and settings are unchanged afterwards;
6. axe on the editor with the Check panel open, the Publish dialog and the preview page; no pointer event at all;
7. a One DHS server on the same database answers 404 for the preview, the downloads and the shown page
   (`SKIP_DHS=1` leaves it out).

`check-packages.mjs` takes the two packages as they are delivered ([COURSE-ENGINE.md](COURSE-ENGINE.md), "Slide
courses").

`check-player.mjs` uses the example course as learners do. Among its checks, by keyboard alone in slide view and reading
view, it answers, checks, shows the answer, changes and skips each kind of practice question, hears each answer's
"Fits" or "Does not fit" and feedback in the polite status while the focus stays on "Check my answer", and finds no
score on the page, in the browser's storage or sent to the learning system.

## Preview

**Preview** above the editor saves any changes and opens `/manage/slide-builder/<id>/preview?slide=<slide id>`, at the
slide being edited. The page frames the real learner player with the saved draft
(`api/courses/<id>/preview`), so the course plays as learners will see it, narration, panels and practice included.

- **Size:** Wide (1280 by 800), Tablet (820 by 1180), Phone (390 by 844), 200% text (640 wide, the layout at 200%
  zoom) and Narrow (320 wide). A frame wider than the screen scrolls inside its own area.
- **View:** slide view or reading view. **Start at:** any slide.
- A preview keeps the place and the viewed slides in memory only: nothing is written to the browser's storage, so it
  never changes a learner's saved place or settings, and it never reaches a learning system.

## Check

**Check** opens a panel above the canvas; Publish shows the same items first. Items that stop publishing come first;
the rest are suggestions. Each item says where it is and what to do, and is a button that opens its slide, panel, tab
and field and moves the focus there ("Opened …" is announced). "Check again" measures again.

| Item | Stops publishing |
| --- | --- |
| A picture with neither a description nor "decorative" | Yes |
| A video with no transcript | Yes |
| A video or narration with no captions | Yes |
| Captions not yet checked against the recording | No |
| Words below 4.5 to 1 against their fill (3 to 1 for large words), worked out from the look; words over a picture are listed as "check by eye" | No |
| An empty slide title, or one that repeats another slide's | No |
| A panel no button opens; an object hidden at the start that nothing shows | No |
| A custom reading order far from the order on the slide | No |
| Words that run past their box, measured in a hidden copy of the canvas page at full size | No |
| Starter words and files still to add | No |
| Buttons on one slide with the same label that go to different places | No |
| An object timed to a sentence on a slide with no recording; a link that is not https | No |
| Words the program avoids (the list is in `lib/slides/wording.ts`), with what to say instead | No |
| Packages over 100 MB | No |

`lib/slides/checks.ts` works the items out from the course alone (only the overflow comes from the browser), so the
server runs the same check when asked to publish. `tests/slides-checks.test.ts` holds a course with one of each
problem, a clean course, and the target of each item.

## Publish

**Publish** saves any changes and shows the check. Only the items that stop publishing keep **Publish a new version**
from working; suggestions never do. Publishing keeps the saved course as the next numbered version in
`platform_course_versions`. A version never changes: publishing again makes a new one. The server refuses to publish a
revision that is not the saved one (409) or a course with an item that stops publishing (422).

Each version then offers:

- **Download the web copy** and **Download the TrainLink file (SCORM 1.2)**: built on the server from the version and
  its files (site files from `public/`, uploads from the media bucket), byte for byte the zips `npm run course:export --
  store:<id>@<n>` writes (`tests/slides-package.test.ts`). The same version always gives the same bytes. The dialog points out
  packages over 100 MB, which are slow to send and to open in TrainLink.
- **Show version n in One DSD**: the version is then at `/learn/course/<short name>`, unlisted (no menu, card, site map
  or search entry, `noindex`). One version is shown at a time. **Stop showing in One DSD** takes it down; the address
  then answers 404. The page has its own content security policy (scripts from the site, and the course's data by its
  hash), and its media are sent from `/learn/course/<short name>/media/<file>`.
