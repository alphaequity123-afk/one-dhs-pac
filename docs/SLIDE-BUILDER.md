# Slide builder

Where slide courses are made: `/manage/slide-builder`, on One DSD only, for the owner only. Nothing links to it: no
menu, card, site map or search entry. The owner opens it by its address after signing in at `/manage/login`.

A slide course is the format in `docs/SLIDE-FORMAT.md` (`lib/slides/schema.ts`). The builder edits that format and adds
nothing to it. The plan for the whole platform is `docs/COURSE-PLATFORM.md`; the builder is package b of it, and
Preview, Check and Publish are package d.

| Part | Where |
| --- | --- |
| The pages | `app/manage/slide-builder/page.tsx` (the course list), `app/manage/slide-builder/[courseId]/page.tsx` (the editor), and `web.tsx`, which gives each screen the website's host |
| The route handlers | `app/manage/slide-builder/api/` (see "Handlers" below) |
| The screens | `components/slide-builder/` (`course-list.tsx`, `editor.tsx`, `course-map.tsx`, `canvas.tsx`, `side.tsx`, `properties.tsx`, `actions.tsx`, `practice.tsx`, `values.tsx`, `narration.tsx`, `fields.tsx`, `context.ts`; `check.tsx`, `publish.tsx`, `preview.tsx`; `saver.ts`, which keeps the open course; `nav.tsx`, the way from one screen to another; `app.tsx`, every screen in one page) |
| The style sheet | `components/slide-builder/slide-builder.css` (see "The style sheet" below) |
| What the screens ask of wherever they run | `lib/slides/host.ts` (see "The host" below); the website's host `lib/slides/web-host.ts`; the host that keeps everything in memory `lib/slides/memory-host.ts`; `lib/slides/page-files.ts` |
| The preview page | `app/manage/slide-builder/[courseId]/preview/page.tsx` |
| The check before publishing | `lib/slides/checks.ts`, words the program avoids in `lib/slides/wording.ts` |
| Published versions, their packages and the page learners open | `lib/slides/server/store.ts`, `lib/slides/server/packages.ts`, `lib/slides/server/served.ts`, `app/learn/course/[slug]/` |
| Every word the builder shows | `lib/slides/builder-words.ts` |
| The working copy, every change, undo and redo | `lib/slides/draft.ts` |
| Actions and tests in words, their defaults, where a value is used | `lib/slides/rules.ts` |
| Captions: from a script, WebVTT and SRT | `lib/slides/captions.ts` |
| Snapping, guides and handles | `lib/slides/layout.ts` |
| Upload checks: type from what the file holds, size limits, picture and recording sizes | `lib/slides/file-types.ts` |
| One DSD and owner checks | `lib/slides/server/guard.ts` |
| The course store | `lib/slides/server/store.ts`, `lib/slides/server/courses.ts` |
| Uploads to the media bucket | `lib/slides/server/uploads.ts` |
| Files the site already serves, to choose from | `lib/slides/server/site-files.ts` |
| Tables | `supabase/migrations/0024_course_platform.sql`, rollback `supabase/rollback/0024_course_platform.sql` |
| Tests and checks | `tests/slides-draft.test.ts`, `tests/slides-actions.test.ts`, `tests/slides-narration.test.ts`, `tests/slides-file-types.test.ts`, `tests/slides-routes.test.ts`, `tests/slides-saver.test.ts`, `tests/slides-web-host.test.ts`, `tests/slides-memory-host.test.ts`, `tests/slides-screens.test.tsx`, `tests/slides-browser-safe.test.ts`, `tests/slides-plain-page.test.ts`, `tests/slides-migration.test.ts`, `tests/slides-checks.test.ts` (with `tests/fixtures/slides/check-courses.ts`), `tests/slides-package.test.ts`, `tests/slides-numbers-rules.test.ts`, `tests/slides-format.test.ts`, `scripts/slides/check-migration.mjs`, `scripts/slides/check-builder.mjs`, `scripts/slides/check-player.mjs`, `scripts/slides/check-publishing.mjs`, `scripts/slides/check-packages.mjs`, `scripts/slides/check-walk.mjs` (the builder, publishing and walk checks start the application with `scripts/slides/check-app.mjs`), `scripts/slides/check-plain.mjs` (with the plain page in `scripts/slides/plain/`) |

## The host

The screens in `components/slide-builder/` are written once and run in three places: on the website, in a plain page
with no website around it, and in the desktop application. They import nothing from Next.js, name no address, send no
request, keep nothing in the browser and change no page themselves. Each of those is asked of a **host**
(`SlideHost` in `lib/slides/host.ts`), which the page that shows a screen hands to it.

| Asked of the host | What it is for |
| --- | --- |
| `nav.address(place)`, `nav.go(place)` | The way to the list, a course's editor or its preview. Where each screen has an address the screens show a link; where one page shows every screen (`address` answers null) they show a button |
| `courses.list()`, `start(how)`, `remove(id)`, `restore(id)` | The list of courses, and the four ways a course starts: new, from a course file, from a slide script, as a copy |
| `open(id)` | Opens a course: its **store** |
| `store.put(file)` | Keeps the course. Only `{ kept: true }` means it is kept; "failed", "refused" (with the sentence to show) and "newer" (another window kept newer work) are each shown as not saved |
| `store.aside` | The copy of changes not kept yet, put aside and offered back the next time |
| `store.media` | A course's files: the address each loads from, how one is added ("field": a file field in the page; "window": the host opens the system's own window; null: not here), the files the host already has, and a captions file's text |
| `store.publishing` | The published versions and Publish; where the host has them, a version's two packages (addresses to download, or files the host saves) and showing a version to learners |
| `frames.canvas`, `frames.preview(at)` | The page the canvas draws in, and the page that plays a preview |
| `save(name, type, data)` | Saves a file on the person's computer: the course file, a captions file |
| `leaving(work)` | Told while a course is open, so the host can ask before a page or window goes away with changes that are not kept |

Three rules shape every call. No call takes or gives a place on disk. A large file never has to pass whole through
the page: a recording plays from an address, and a file from the page is handed over as it is, to be read in pieces.
And a course is kept only when `put` says so: a `put` that fails, refuses, throws or answers anything else is never
shown as "Saved" (`components/slide-builder/saver.ts`, `tests/slides-saver.test.ts`).

- **The website's host** (`lib/slides/web-host.ts`) is the addresses under `/manage/slide-builder`, asked for exactly
  as the screens used to ask: the handlers below, the revision with each save, the safety copy in the browser, a
  download link for a file, and the browser's own question before a page with unsaved changes goes away.
  `app/manage/slide-builder/web.tsx` makes it with the site's router and hands it to the screens; the three pages read
  their course on the server as before. `tests/slides-web-host.test.ts` holds every address, method and body.
- **The host in memory** (`lib/slides/memory-host.ts`) keeps courses, files, versions and copies put aside in memory,
  by the builder's own rules. It is what the screens' tests run on, and with `SlideBuilderApp`
  (`components/slide-builder/app.tsx`) it is the whole builder in one plain page. It makes no packages.
- **The desktop application's host** is written against a folder on the person's computer.

`tests/slides-browser-safe.test.ts` reads every screen and every file it imports: none may need Node, Next.js or a
server, and no screen may do a host's work itself.

## The style sheet

`components/slide-builder/slide-builder.css` is the builder's one style sheet. It lives beside the screens and
**stands alone**: it asks nothing of the page it is in, so the builder looks and measures the same on the website, in
a plain page and in the desktop application. The website's three pages import it from there.

- **What it sets for itself.** `.sb-root` sets the typeface, the text size, the line height and the color, and holds
  every value the sheet uses (`--sb-navy`, `--sb-link` and the rest). Below it the sheet starts every element from
  nothing (box, border, margin, padding, lists, form controls) and then writes what the websites' own sheets give
  every page: round raised buttons 44 pixels high, the green button that sends a form, fields with an edge, drawn check
  boxes and radio buttons, the headings, the lead paragraph after a heading, links, cards, the focus outline, and
  words for screen readers alone (`.sr-only`).
- **`:where()`.** A rule that only repeats what the websites give every element is written with `:where(.sb-root)`,
  which adds no weight. On the website the site's own rule still decides, so nothing there changes; in a plain page
  the builder's rule does.
- **Nothing reaches out.** Every selector names one of the builder's classes or `#slide-builder`, so the sheet cannot
  restyle the page around it.
- **What the page gives.** One thing: the typeface's file. The page declares `@font-face` for "Google Sans Flex"
  (the websites do in `app/recovered-theme.css`; the plain page does in its `page.css`). Without it the sheet's next
  typeface is used. A page that gives the builder the whole window also takes the browser's margin off `body`.
- **The page to itself.** `SlideBuilderApp` (`app.tsx`) wraps the screens in `.sb-app` (the websites' soft ground,
  the whole height of the window) and gives the list `.sb-shell` (the websites' column, 1180 pixels at most).
- **Text size and motion.** The widths at which the layout changes are measured in the size of the text (`em`), so
  the three columns of the editor stack in a narrow window, at 200% zoom and when a person has set larger text in the
  browser. Under "reduce motion" no button, field or mark slides or lifts.
- **The button that stands for a link.** Where one page shows every screen, `PlaceLink` (`nav.tsx`) is a button with
  the classes `sb-link-button sb-place`; it is drawn as the websites draw a link.

`tests/slides-plain-page.test.ts` holds the sheet to these rules, and builds the plain page.

**The plain page.** `scripts/slides/plain/` is the whole builder in a page with no website around it: `main.tsx`
mounts `SlideBuilderApp` on the host in memory with the example course, and `build.mjs` bundles it with the builder's
sheet and writes the two pages the host's `frames` name: `slide-canvas.html` (the player's style and scripts with the
canvas page's own rules, taken from the website's canvas route) and `slide-preview.html` (the player, which asks the
builder page for the course through `window.slideBuilderPreview()`). It is for tests only and is part of no
application. To look at it: `node scripts/slides/plain/build.mjs` prints an address on this computer. The address can
ask the host to behave differently (`?courses=none`, `?put=failed`, `?put=refused`, `?adding=window`, `?adding=none`,
`?deleting=asked`), so each case can be seen.

## Who can open it

Every page calls `ownerPage()` first and every handler calls `ownerRequest()` first (`lib/slides/server/guard.ts`):

- on One DHS (`PAC_UNIT=dhs`) every page is "not found" and every handler answers 404 with no body;
- on One DSD, a visitor who is not signed in is sent to `/manage/login` from a page, and a handler answers 401 with no
  body;
- a request that changes something (any method but GET and HEAD) must come from the builder's own pages: its `Origin`
  must name this site (the host, or the first `X-Forwarded-Host` behind the proxy), or, with no `Origin`, the browser
  must say `Sec-Fetch-Site: same-origin`. Anything else answers 403 with no body, so another site cannot make a
  signed-in browser save, publish, show or delete;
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
- **Slide numbers.** Each slide keeps a permanent number (progress is kept by number). The editor remembers the highest
  `nextNumber` the course has had while open, so a slide added after Undo, Redo or "Open a course file" never takes a
  number an earlier slide had. Publishing goes further (see "Publish").
- **Deleting what a rule uses.** When a slide, object or panel goes, actions that went to it are removed. A test that
  asked about it is removed too: an "Any of these" rule keeps its other tests; an "All of these" rule can no longer be
  true, so it keeps only its "Otherwise" actions (or goes, when it has none); a rule left with nothing to do goes. The
  label says how many actions and tests went, and Undo brings them back. Removing a look or a slide's narration does
  the same for the actions that changed to it or played it.
- **Shorter narration.** When a slide's script gets shorter, objects timed to a sentence it no longer has move to its
  last sentence, and the label says how many moved.
- **Play narration in a panel.** A button inside a panel with its own narration plays that narration; elsewhere it
  plays the slide's. The action is refused when neither has narration.
- **Reading order.** A custom reading order keeps up with added, removed and duplicated objects.

## Saving

- The editor keeps the course through its host's store a moment (0.7 s) after each change
  (`components/slide-builder/saver.ts`). On the website that is a save with the revision the course was opened at,
  and what follows is what the website's host answers.
- **When a save fails.** A network or server problem shows "Not saved yet. Trying again.", says so once, and tries
  every 5 seconds until it works ("Saved. Your changes are on the server again." is then announced). When the server refuses the draft (a short name
  another course uses, a course it cannot read, or a sign-in that has ended) the top bar and the announcement say why
  in words, starting "Not saved:", and the editor waits for the next change instead of trying again. Preview and
  Publish say the same reason instead of opening.
- **Short names.** A course's short name (its address) is unique among every course: the ones in the list, the
  deleted ones, and the short name a shown version still uses. A save that takes one of those is refused with "Another
  course already uses this short name…", and showing a version whose short name another course now uses is refused
  (409). The course list gives a copy or a new course a free one.
- **Another window.** When another window saved first, the server answers 409 and the editor asks: "Open the newer
  copy" or "Keep this one". Keeping saves over the newer copy.
- **Safety copy.** Each unsaved change is also kept in the browser. If the page is closed before saving, the editor
  offers it the next time, when the server still has the revision it was made from. After each save that the owner
  has already moved past, the safety copy is rewritten with the new revision, so it stays usable.
- **Course files.** "Download the course file" saves `<short name>.slides.json`, written by `fileText()` so the same
  course always gives the same bytes. "Open a course file" checks and migrates a file, and replaces the course (the
  course keeps its id). The course list can also start a new course from a file.

## The editor

- **The window.** In the desktop application, in a window at least 928 by 448, the editor takes exactly the window:
  the bar, the three columns and nothing below them. The course map and the open tab scroll inside their own columns, so
  the slide stays in sight. The slide is as large as the room allows. An open check takes at most two fifths of the
  height. Under 1100 wide or 672 high, which a large screen has too when its computer enlarges everything on it, the
  bar, the map and the details take less room, so the slide has more. In a still smaller window, with larger text, and
  on the website, the page scrolls as any page does. These sizes are written in em in the style sheet, so larger text
  counts as a smaller window.
- **Course map.** Sections and slides in order, each slide with a small picture of itself, "Extra slide: off the main
  path" when it is one, and "Goes to: <title>" for each slide its buttons go to; its design is read by screen readers.
  The picture is the slide drawn by the learner player (`thumbnail.tsx`), made when its row comes near the part of the
  list in sight. A section's heading says how many slides it has, and opens and closes them. A course of more than 40
  slides (`FOLDED_FROM`) starts with only the open slide's section open; going to a slide opens the section it is in.
  Add slide (by design) and Add section stay above the list; each slide's "More" menu
  has Open, Rename, Duplicate, Move up, Move down, Move to section, Change design and Delete. Checkboxes select several
  slides to move, duplicate, change design or delete together: a bar above the list says how many are selected, and the
  rows stay where they were when it appears. A menu opens over the whole window, so no edge of the list cuts it off.
  There is no dragging in the map.
- **Canvas.** A same-origin frame (`/manage/slide-builder/api/canvas`) draws the slide with the learner player's own
  `SlidePlayer.drawSlide`, made inert, so the canvas looks as learners see it. Objects hidden at start show faintly.
  A layer over it is the one Tab stop for the canvas:
  - mouse: click selects, two clicks go to the object's first field, Shift+click adds, drag moves, eight handles resize (Shift keeps a picture's shape), moves
    snap to 8 units with guides at the slide's edges and centre and at other objects, Alt turns snapping off;
  - keyboard: arrows move 1 unit (Shift 10), Alt+arrows resize, Delete removes, Ctrl+D duplicates, Esc goes to the
    Objects list, Enter goes to the first field, Ctrl+Z undoes, Ctrl+Shift+Z redoes;
  - each move, resize, deletion, undo and redo is announced politely: "Picture 1 moved to 128, 96".
  Where the slide's design keeps a place for a picture and none is there yet, the place is marked on the canvas with a
  "Choose a picture" button (`choose-file.tsx`), the next Tab stop after the canvas: the file goes into Course media
  and onto the slide in one step of Undo, and the focus goes on to its description. The mark is for the author alone: it
  is not in the learner's slide, and it goes once something else is put over the middle of the place.
  There is no rotation. Under the slide is a line that says what is selected; "How to work on the slide" opens the list
  of keys, which screen readers have as the canvas's description either way.
- **Tabs beside the canvas.**
  - Properties: first what the selected object says or shows (its words, its picture, a button's label, the cards, the
    question, or for the title the slide's title), then how that is drawn, its looks, when it appears, and last its name
    and its X, Y, Width and Height in units of a 1280 by 720 slide; then the slide's own title, design (Change design,
    Reset to design), background and "Extra slide". A field that still holds what the builder wrote in it ("The words for
    this slide.") has it all selected when it is entered, so what is typed, pasted or dictated takes its place.
    - The words of a text or a shape are in one box, a line for each paragraph or list row (`set-words` in
      `lib/slides/draft.ts`): a line that is changed keeps its style, a new one takes the style of the line above, and
      pasted bullets and numbers become list rows. "Style" is for every line; "Style of each line" is for a text that
      mixes them. Bold, Italic and Link beside the label (`words-field.tsx`), or Ctrl+B, Ctrl+I and Ctrl+K in the box,
      are for the words selected in it, or for the word the caret is in: the marks are written for the author
      (`lib/slides/restyle.ts`), each press is one step of Undo, and Ctrl+Z in the box takes it back too. The marks can
      still be typed: **bold**, *italic*, [words](address) and {{Value name}}. "Insert a value" adds a value's name to
      the words. A shape is given words by writing them, and has none once they are taken out.
    - A picture has a small copy of itself, "Change picture" for another file, which starts with no description, and a
      list of the course's pictures.
    - A text, or a shape with words, has its size, its alignment and "A line between the rows"; with a numbered list,
      also its first number, and with a bulleted one "Open boxes before the rows", for a list of things to do. A
      shape has its fill and outline, how thick the line is, "Dashed", which way an arrow points and, when it holds
      words, their size and alignment.
    - A button's actions read as sentences: "When the learner selects this", then each rule as a group named "Rule 1:
      When the learner selects this", with its sentence "In words", an "Only if" select (Always, All of these are true,
      Any of these is true), each test as a group named in words ("Test 1: “Ready” is equal to no"), "Do these, in
      order" and "Otherwise, do these". Each action is a group named in words, with labelled selects for what it does
      and its target, and Move up, Move down and Remove. The actions are show panel, close panel, go to (next,
      previous or a slide), show object, change look, set value, add to value, switch value, play narration and
      download a file. No action can hide or stop Previous, Next or Contents. Tests are on a value, a selected object,
      an opened panel or a viewed slide.
    - A practice question: the question, each choice with its words, "This choice fits" and its feedback, "Mix the
      order of the choices for each learner" (off at first) and "Say how many choices fit"; or a sorting question's
      groups and statements, each with its group and feedback. There are no points, tries or pass marks.
    - "Appears at": from the start, or a sentence of the slide's narration. Objects wait for their sentence only while
      the narration plays; paused, without narration or after "Show everything now", everything shows.
  - Objects: add by kind, select, bring forward, send back, name, locked, hide while editing, skip in reading order,
    hidden at start, duplicate, delete. A picture is one the course has, or one chosen from a file on the spot. So is
    the document of a "Download button": the button is named after it ("Download Planning sheet (Word)"), and choosing
    a file keeps it in the course, offers it under More and puts the button on the slide in one step of Undo.
    A new object takes the first free place: where its kind starts, else to the right, further down, further up. It
    keeps clear of what the author added, of the title, of the slide's own words and of the panels that open over them
    (`freePlace` in `lib/slides/draft.ts`). In a panel it stays inside the margins and under the heading. Cards and
    questions take the place of the words a design starts with, unless the author did anything with those.
  - Panels: the base slide and each panel or dialog: show while editing, name, heading, kind, area, "Opened by" (an
    existing button or a new one, which carries the panel's heading and is as wide as those words), delete.
  - Reading order: automatic or custom, Move up and Move down, Skip, each picture's description in place, and numbers
    on the canvas, which can stay there in the other tabs.
  - Narration, for the slide and each panel: the script (exactly what the recording says; learners read it as the
    slide's text), the recording (upload an MP3 or M4A here or in Course media; its length is read), "Make captions
    from the script" (a cue at every sentence, two lines of about 42 characters, timed by length), import WebVTT or
    SRT, download WebVTT, each cue as a group with its start, end and words and Play cue, Set start to now, and
    0.1-second nudges, "Captions checked against the recording", and a note on sounds other than speech.
  - Values: each yes-or-no, number or short-text value with its name, kind, start value and "Used in" list; the
    values the player keeps itself (slide number, slides in course, slides viewed). Values last for one visit: the
    player never saves or sends them.
  - Course media: each picture shown whole, each item's description, decorative, document title; uploads; files the site
    already serves. A document is offered to learners under More as soon as it is added, by the title it has here, and
    a line under it says so. It can be removed once no button hands it over. Here and in every list a file goes by a
    name a person can tell it by (`mediaNames` in `lib/slides/draft.ts`): its own title or file name, else the first
    words of its description, else the slide a recording is on; a document's name ends with its kind, "(Word)" or
    "(PDF)". Two of the same name are told apart by a number.
  - Course: title, short name for addresses, summary, and the application the course is for (One DSD or One DHS).
- **Narrow screens and 200% zoom.** Below 1100 px the three columns stack: canvas, course map, tabs.
- **Focus stays in place** (`components/slide-builder/focus.ts`). When a change removes the control that had focus
  (a slide deleted from its menu, an object deleted from the Objects list, the last Move up on a list), the focus moves
  to the same control in the new list when there is one, else to its neighbour, else to the slide being edited in the
  course map; it never drops to the top of the page, so Ctrl+Z still works straight away. A dialog gives the focus
  back to the control that opened it, or its nearest replacement. Move up and Move down at the ends of a list are
  marked unavailable (`aria-disabled`) instead of being disabled, so they keep the focus. Announcements made while a
  dialog is open are read inside the dialog.
- **Numbers typed in a field** that cannot be read ("12px", "1,0") are refused in words under the field, and the
  reason is also announced.

## Uploads

`POST /manage/slide-builder/api/media` takes one file (multipart). What the file holds must match the type; the name's ending
must agree. An M4A recording is taken however it is marked: many phones mark theirs as an MP4, as they do a film, so
its tracks tell the two apart. Limits: pictures (JPEG, PNG, WebP, AVIF) 15 MB, recordings (MP3, M4A) 60 MB, captions (VTT, SRT; SRT is kept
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
PLAYWRIGHT=<path to playwright> AXE=<path to axe.min.js> [SHOTS=<folder>] node scripts/slides/check-walk.mjs
PLAYWRIGHT=<path to playwright> AXE=<path to axe.min.js> [SHOTS=<folder>] node scripts/slides/check-plain.mjs
```

`check-plain.mjs` needs no database and no server. It builds the plain page (see "The style sheet") into a folder of
its own, serves it on this computer only, and at 1440 by 900:

1. checks the page has the builder's sheet and no other, the typeface is loaded, and a heading, a button, the green
   button, a field, the link between screens and the words for screen readers alone are drawn as on the websites; the
   editor's columns and the canvas measure as they do there;
2. opens every screen (the list, the editor with each of its eight tabs, a chosen object, a menu, Check, Publish and
   Preview) and at each one runs axe (WCAG 2.0 and 2.1, A and AA), checks nothing scrolls sideways and no words are
   cut off; the page reports nothing wrong and no file it asks for is missing;
3. does the same at 200% zoom and with the browser's own text size set to twice the usual;
4. changes a slide and checks "Saved" is shown only once the host kept the course; with a host that keeps nothing,
   "Saved" is never shown, however often the save is tried again; a refused save says why, in the warning color;
5. checks an empty list, a host that adds files through its own window, a host that adds none, a host that deletes
   for good after asking, a course that cannot be opened, and that nothing slides under "reduce motion".

With `SHOTS=<folder>` it keeps a picture of each screen.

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
   their items, and version 1 is published; Show moves the focus to Stop showing, and Stop showing moves it back to
   Show;
3. short names: another course cannot take the short name of a course, a deleted course or a shown version; a copy
   gets a free one; a request from another site answers 403 with no body;
4. both downloads give the same bytes twice, and answer 401 when signed out;
5. "Show in One DSD": the page opens without sign-in, its pictures load through its media address, axe finds nothing
   on clean slides and only the contrast the Check pointed out on the slide that keeps it, and the page answers 404
   once the owner stops showing it;
6. Preview opens at the chosen slide at each size, reading view has no sideways scroll at 320, 390 and 640, and the
   learner's saved place and settings are unchanged afterwards;
7. axe on the editor with the Check panel open, the Publish dialog and the preview page; no pointer event at all;
8. a One DHS server on the same database answers 404 for the preview, the downloads and the shown page
   (`SKIP_DHS=1` leaves it out).

`check-walk.mjs` is the whole journey in one run, by keyboard alone: it writes a four-slide course (a panel opened by a
new button, a yes-or-no value, a button whose rule asks about the value and has an Otherwise, a practice question),
renames a slide in its dialog and checks the focus comes back, deletes a slide and checks the focus stays in the course
map and Undo works at once, opens Check, Preview (wide and phone) and Publish, publishes and shows version 1, then walks
the shown page as a learner (the panel opens, the practice question can be passed by, the end page is reached), with
axe on each page. With `SHOTS=<folder>` it also opens the sample course and keeps pictures of the editor, preview,
check, publishing and the published web copy at twice the pixel density.

**The sample course.** `docs/slide-courses/clear-team-check-ins.slides.json` is a short example course (five slides) to
open with "Open a course file", in the course list or in the editor. It has a panel a button opens, a yes-or-no value set by a
button, a button whose rule asks about that value and changes a note's look (with an Otherwise), an optional practice
question and a summary. The Check finds nothing in it (`tests/slides-format.test.ts`), and `check-packages.mjs` passes
on it: `node scripts/slides/check-packages.mjs docs/slide-courses/clear-team-check-ins.slides.json`.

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
The framed page is the host's (`frames.preview`). Where it is one fixed page and not one a server makes for the
course, it asks the page that frames it for the course: the preview screen offers the learner's copy, the slide and
the view as `window.slideBuilderPreview()` whenever it is given them (`PreviewGive` in `lib/slides/host.ts`).

- **Size:** Wide screen (1280 by 800), Tablet (820 by 1180), Phone (390 by 844), Text at 200 percent (640 wide, the
  layout at 200% zoom) and Narrow (320 wide). In a window with less room than the wide screen, it is drawn smaller: all
  of it, or all of its width where the window is low. The learner's page keeps its 1280 by 800 and is laid out for it.
  Where even its width would come out at under 55 percent, it keeps its size and scrolls inside its own area. In the
  desktop application, in a window at least 928 by 448, the preview takes exactly the window: these choices stand at
  the left, and the learner's screen, all of it, has the height beside them.
- **View:** slide view or reading view. **Start at:** any slide.
- **Back to the editor** opens the slide the preview was opened at, or the one chosen under Start at since
  (`?slide=<slide id>` on the editor's address).
- A preview keeps the place and the viewed slides in memory only: nothing is written to the browser's storage, so it
  never changes a learner's saved place or settings, and it never reaches a learning system.
- **Downloads:** the website's preview gives the file. The desktop program saves no file from its preview: when a
  download is pressed, the line beside the preview says that a download saves its file in the published course.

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
`platform_course_versions`. **Slide numbers stay put across versions:** a slide published before keeps its number,
and a new slide never takes a number an earlier version gave another slide (`keepPublishedNumbers` in
`lib/slides/ids.ts`), so a learner's saved progress in one version never marks the wrong slide as viewed in the next.
The message after publishing says how many new slides were given fresh numbers. A version never changes: publishing again makes a new one. The server refuses to publish a
revision that is not the saved one (409) or a course with an item that stops publishing (422).

Each version then offers:

- **Download the web copy** and **Download the TrainLink file (SCORM 1.2)**: built on the server from the version and
  its files (site files from `public/`, uploads from the media bucket; a captions file missing from the bucket is left
  out of the page learners open, with the words still in the transcript, while the downloads stop and say which file
  is missing), byte for byte the zips `npm run course:export --
  store:<id>@<n>` writes (`tests/slides-package.test.ts`). The same version always gives the same bytes. The dialog points out
  packages over 100 MB, which are slow to send and to open in TrainLink.
- **Show version n in One DSD**: the version is then at `/learn/course/<short name>`, unlisted (no menu, card, site map
  or search entry, `noindex`). One version is shown at a time. **Stop showing in One DSD** takes it down; the address
  then answers 404. The page has its own content security policy (scripts from the site, and the course's data by its
  hash), and its media are sent from `/learn/course/<short name>/media/<file>`.
