# The course platform for One DSD: design, and the Slide builder build plan

## In plain words (a two-minute read)

We are building our own place to write e-learning courses, inside the One DSD application. It does the jobs a
commercial e-learning suite does, in our own design and words. Nothing is copied from any vendor. Until you name it,
each part has a plain label.

**The five parts**

1. **Course builder.** Courses made of lessons and blocks that scroll, like the Equity Analysis Toolkit course. This
   is nearly finished.
2. **Slide builder.** Courses made of slides. You place words, pictures, buttons and practice questions on each
   slide. Buttons can open extra panels. Each slide can carry your recorded narration with captions. This plan
   covers this part.
3. **Review.** You send a reviewer a link, and they leave comments beside each block or slide. They need no account
   and no email address.
4. **Course library.** One unlisted page where staff find finished courses, open them, and download the TrainLink
   file or the web copy. It keeps no record of who opens what.
5. **Media library.** One shared shelf of photographs, recordings and documents. Each one carries its description,
   transcript and captions, so they are written once and reused.

**How they fit together.** Both builders save into one course store in the One DSD application. A course is published
through one packager, which makes the same three things every time:

- a page in One DSD that anyone with the link can open;
- a web copy, a folder that opens by double-clicking;
- a SCORM 1.2 file for TrainLink. It reports "completed" once every slide has been opened, and it never sends a
  score.

Only you can write, review comments, publish and manage media. You do this behind the application's existing owner
sign-in, and none of it appears in One DHS or in any menu.

**What learners get.** Every slide works with a keyboard and a screen reader. On a phone, or with large text, a slide
becomes an easy-to-read page with nothing scrolling sideways. Narration starts only when the learner chooses it. It
always comes with captions and the full words in text. Practice questions are there to try, can always be skipped,
and are never scored. Nothing is locked.

**What comes first.** The Slide builder is built in four steps:

1. the course format and the player learners use;
2. the editor;
3. buttons, narration and practice questions;
4. preview, checks and publishing.

The first real course for it is the slide version of the Equity Analysis Toolkit. Its slide-by-slide script, with
short words on screen and the full words in narration, can be brought in directly. Review, the Course library and
the Media library follow in a later round. So does moving the Course builder behind your sign-in.

**Choices waiting for you** are listed at the end (section 15). The main ones:

- names for the parts;
- whether a missing picture description should stop publishing or only warn;
- whether narration should play by itself on each new slide once a learner has chosen to hear it.

## What is built, and what comes next

**Built.** All four steps of the Slide builder are in place in One DSD, behind the owner sign-in, out of every menu,
and absent from One DHS. `docs/SLIDE-BUILDER.md` describes each screen and handler.

1. **The course format and the learner player.** Slide view, and a reading view for phones and large text with
   nothing scrolling sideways. Panels and dialogs, looks, values and rules on buttons, narration with captions and
   the full script in text, practice questions (choose one, choose all, sort) that are always optional and never
   scored, Contents, Settings, and "pick up where you left off".
2. **The editor.** A course list (start new, from a course file, from a slide script, or as a copy; delete and restore),
   the course map, a canvas that works by keyboard as well as by mouse, the eight tabs beside it, Undo and Redo, and
   saving with a check for a newer copy and a safety copy in the browser. Uploads go to the media bucket.
3. **Buttons, narration and practice.** Rules in plain sentences, captions made from the script and timed by
   sentence, objects that appear at a sentence, and the practice question editor.
4. **Preview, Check and Publish.** Preview at five sizes in both views, the Check before publishing, numbered versions
   that never change, the web copy and the TrainLink file (SCORM 1.2, completion only, no score) for each version, and
   "Show in One DSD" at an unlisted address.

**The last round of fixes** made these safer and calmer:

- a slide keeps its number from one published version to the next, so saved progress always points at the right
  slide, and the editor never hands out a number twice after Undo or opening a file;
- deleting a slide, object, panel, look or narration tidies the rules that used it, and says what went;
- a button in a panel plays that panel's narration; shorter scripts move timed objects to the last sentence;
- the focus stays in place after deleting, moving, renaming, showing and stopping, and inside dialogs announcements
  are read where the owner is;
- a save the server refuses says why ("Not saved: …"), a short name can belong to only one course, and changing
  requests from another site are refused;
- words typed with bold, italic and links are read back without losing or changing a word; a missing captions file
  no longer takes down the learner page.

**A sample course** is in `docs/slide-courses/clear-team-check-ins.slides.json`: five slides on running a team
check-in, with a panel, a value and a rule that asks about it, an optional practice question and a summary. Open it
with "Open a course file".

**How it was checked.** Unit tests for the format, every change, rules, narration, checks, packages, routes and the
migration; and browser checks that start the application with a throwaway database: the builder by keyboard and by
mouse, publishing and showing, the learner player, both packages in the stand-in learning system, and one keyboard
walk from an empty list to a published course and a learner reaching its end (`scripts/slides/check-walk.mjs`). axe
finds nothing on the editor, the preview, the Publish dialog or any learner page.

**What comes next.**

1. The owner's choices in section 15, above all names, whether missing descriptions stop publishing, and narration.
2. The first real slide course: the slide version of the Equity Analysis Toolkit, brought in from its slide-by-slide
   script, with your own narration recorded slide by slide.
3. Review (section 9), then the Course library (section 10) and the Media library (section 11).
4. Moving the Course builder behind the owner sign-in (section 12).
5. Small things noticed while checking: the course map column is narrow on a laptop screen, so long slide titles wrap
   over several lines; and the selection outline on the canvas sits over the first letter of words at a box's edge.

---

## 1. Decisions this design follows

| Decision | What it means in the build |
| --- | --- |
| One DSD only | Every new address checks `unitId() === "dsd"` (lib/unit.ts) and answers "not found" otherwise. This covers pages, route handlers and server actions alike. Tests run each address with `PAC_UNIT=dhs`. |
| Only the owner writes and publishes | Builders, publishing, the review list and the Media library sit under `/manage/...`. Each request checks `currentOwner()` (lib/auth.ts): pages redirect to `/manage/login`, and handlers answer 401 with no data. Ask has no route to any of them. |
| Out of navigation menus | No menu, card, site map or search entry links to these addresses. Owner pages send `noindex`. |
| Voluntary learning, no scores, no locks | The format has no fields for points, pass marks, timers, attempts or disabled states. Previous, Next and Contents belong to the player, so no action can reach them. A SCORM package writes only status, location, suspend data and session time. |
| Completion by viewing | SCORM 1.2: `incomplete` on first launch, `completed` once every main-path slide has been opened, and completed forever after. No `cmi.core.score.*`, `cmi.interactions.*` or `cmi.objectives.*` is written. |
| No gimmicks | No confetti, celebration effects, emoji, decorative icon sets, pulsing pins, motion paths or transitions in the first release. |
| DHS look | Navy `#003865`, ink `#243f52`, green `#3b6812` (white text on it measures 6.61:1) used on title bars and accents only, light blue `#D3E5F3`, the player's sans font, and large type. The lime `#78be20` only ever sits on navy (5.24:1), never on white (2.29:1). |
| WCAG 2.1 AA for authors and learners | Every canvas action has a keyboard and form route. Changes are announced in a polite live region. Learners get a reading view with no sideways scrolling at 320 CSS pixels or at 200% text. |
| Wording | docs/WRITING-STANDARD.md, plus the program's word rules: "example", "equity professional", voluntary wording, no system-sounding lines, no reassurance lines, no dates of source checks, no names of people or narrator voices. All player wording lives in one file. |

## 2. How the five parts connect

```
                 owner sign-in, One DSD only, /manage/...
   +----------------+   +----------------+   +----------------+
   | Course builder |   | Slide builder  |   | Media library  |
   | (lessons)      |   | (slides)       |   | (shared files) |
   +-------+--------+   +-------+--------+   +-------+--------+
           |  drafts            |  drafts            | files + descriptions
           v                    v                    v
   +--------------------------------------+   +-----------------+
   | Course store (One DSD database)      |   | Media bucket    |
   | drafts, published versions, review   |   | (private, links |
   | copies, comments, library entries    |   |  that expire)   |
   +------------------+-------------------+   +--------+--------+
                      | a fixed version                |
                      v                                v
   +-------------------------------------------------------------+
   | Packager (scripts/courses/export.ts and package/)           |
   |  lesson player or slide player + course data + media        |
   +------+--------------------+--------------------+------------+
          |                    |                    |
          v                    v                    v
   page in One DSD      <slug>-web.zip       <slug>-scorm12.zip
   /learn/course/<slug> (double-click)       (TrainLink)
          ^
          | open by link                Review: /review/<token>
   Course library: /learn/course-library   (reviewer page, same player,
                                             comments beside each part)
```

- **One course store.** A course has a permanent id, a kind (`lessons` or `slides`), a working draft, and numbered
  versions that never change once written. A version is either published (what learners see) or a review copy (what
  a review round shows). Review comments point at a version and at the stable id of a block, slide or object.
- **One player family.**
  - Lesson courses keep the existing player (`browser/equity-toolkit-player/`).
  - Slide courses get the slide player (`browser/slide-player/`). Both are plain browser TypeScript, compiled by type
    stripping as today, and loaded as classic scripts so a web copy opens by double-clicking.
  - Both use the same SCORM runtime (`browser/course-copy/scorm.ts`, unchanged), DHS header, font and colour table.
  - The same player runs in the builder preview, on the One DSD page, in the web copy, in the SCORM file and on the
    reviewer page. What the owner previews is what learners get.
- **One packager.** The course engine's exporter learns a second kind of course. It keeps one zip writer, one
  manifest writer, one stand-in learning system and one browser check script. It runs from the command line
  (`npm run course:export -- <file>`) and from owner-only download routes in the application.
- **Media.** Files the application already serves (under `public/`) are named by their address. Uploaded files go to
  the existing private media bucket (lib/media/bucket.ts), named by their content (`bucket:<sha256>.<ext>`). Each use
  of a file in a course carries its description, transcript and captions with it, so a course file is complete on
  its own. The Media library adds sharing, "Used in" and "Replace everywhere" on top of the same files.

## 3. Where things are kept

| Kept | Where | Notes |
| --- | --- | --- |
| A course's working draft | Course store: `platform_courses.draft` (jsonb), with a revision number | Saved a moment after each change. A save names the revision it started from, so a second window cannot silently overwrite newer work. A safety copy stays in the owner's browser. |
| Published and review versions | Course store: `platform_course_versions` | Never changed once written. Packages and pages are made from a version. |
| Uploaded files | Media bucket, key `platform/<sha256>.<ext>`; details in `platform_media` | Same file uploaded twice is stored once. Presigned links for the owner. Published pages redirect to short-lived links. |
| The course file | A download, `<slug>.slides.json` | Opens again in the builder. It can also be kept in the repository beside `data/courses/`. |
| Web copy and SCORM file | Made on demand from a version | Never edited by hand. The Course library may keep one cached copy per version in the bucket. |
| Player, designs, look, player wording, packager | The repository | Reviewed and shipped like the rest of the application. |
| A learner's place, viewed slides, settings | The learner's browser (web copy and One DSD page) or TrainLink (SCORM: location and suspend data) | Practice answers and values last only for the visit and are never saved or sent. |
| Review comments (later) | Course store | Text as typed, the name the reviewer chose, a hash of a random key held in the reviewer's browser. No email, no account. |

If One DSD and One DHS share a database, every platform row carries `unit text not null check (unit = 'dsd')`, and
every query filters on it.

## 4. Addresses

| Address | Who | Part | Package |
| --- | --- | --- | --- |
| `/manage/slide-builder` | Owner | List of slide courses, new course, import a slide script, open a course file, deleted courses | b |
| `/manage/slide-builder/<courseId>` | Owner | The editor | b |
| `/manage/slide-builder/<courseId>/preview` | Owner | The real player with the saved draft, at chosen sizes | d |
| `/manage/slide-builder/api/...` | Owner | Draft save and load, uploads, media links, publish, downloads | b, d |
| `/learn/course/<slug>` | Anyone with the link (One DSD) | The published course page, latest shown version | d |
| `/learn/course/<slug>/media/<file>` | Anyone with the link | Redirect to a short-lived bucket link, or the site file | d |
| `/manage/course-builder` | Owner | The Course builder, moved from `/learn/course-builder` | later |
| `/manage/reviews`, `/review/<token>` | Owner / anyone with the link | Review list / reviewer page | later |
| `/learn/course-library` | Anyone (One DSD), unlisted | Course library | later |
| `/manage/media` | Owner | Media library | later |

Before building any route, read `node_modules/next/dist/docs/` for route handlers, `notFound`, `redirect`, `cookies`
and `proxy.ts`. This Next.js has breaking changes.

---

## 5. The slide course format

A slide course is one versioned JSON document. `lib/slides/schema.ts` describes it with zod strict objects, so an
unknown field is an error. Cross-reference rules are written as refinements, and the TypeScript types for the editor
and the player come from the same schema. Every change in the editor goes through one `apply()` function. It makes
the change on a copy and keeps it only when the result still fits the format. This is the same "always valid"
pattern as `lib/courses/builder/draft.ts`.

### 5.1 The file

```ts
type SlideCourseFile = {
  format: "slide-course";
  version: 1;            // raised only for a breaking change; lib/slides/migrate.ts upgrades older files on open
  course: SlideCourse;
};
```

### 5.2 Ids

Every section, slide, panel, object, choice, card, sort item, group, value, look, download and media item has an
`id` matching `/^[a-z][a-z0-9]{7,15}$/`.

- Ids are random, unique within the course, and kept through edits, reordering and moves.
- A duplicate gets new ids.
- An id is never reused.
- Review comments, "Used in" lists, actions, reading order and saved progress all point at ids, never at positions.

Each slide also has a permanent `number` (1, 2, 3...), handed out from `course.nextNumber`. It is used only as the
bit position of the slide in saved progress, so adding or moving slides never confuses a learner's saved place.

### 5.3 Course, sections, slides

```ts
type SlideCourse = {
  id: Id;                       // permanent; the SCORM manifest identifier is "course-<id>" and never changes
  slug: string;                 // /^[a-z0-9-]{3,60}$/: names the packages and the One DSD address; may change
  title: string;                // at most 120 characters
  shortTitle?: string;
  summary: string;              // at most 300 characters; on the start slide
  minutes?: number;             // "About 25 minutes"
  language: "en";
  cover?: { media: Id; alt?: string };
  look: "dhs-1";                // the one course look (lib/slides/look.ts)
  resume: "offer" | "start-over";
  nextNumber: number;
  values: Value[];              // author values ("variables"), section 5.8
  sections: Section[];          // at least one; the first slide of the first section is where the course starts
  downloads: { id: Id; title: string; media: Id }[];   // the "Downloads and links" panel
  media: MediaItem[];           // every file the course uses, section 5.10
};

type Section = { id: Id; title: string; slides: Slide[] };   // a "scene"; titles feed the Contents menu

type Slide = {
  id: Id;
  number: number;               // permanent, unique, below nextNumber
  title: string;                // the slide heading (h1), the Contents entry and part of the window title; the checks list repeats
  design: DesignId;             // section 5.5
  background: "white" | "light" | "navy";
  extra?: true;                 // a "go deeper" slide: reachable and listed, but not needed for completion
  objects: SlideObject[];       // the base of the slide, back to front
  panels: Panel[];              // "layers", section 5.6
  narration?: Narration;        // section 5.9
  readingOrder?: Id[];          // only when the author changed the automatic order, section 5.7
  authorNote?: string;          // design notes and source references; never exported
};
```

### 5.4 Objects

All positions are in design units on a fixed 16:9 stage of 1280 x 720. `Box = { x, y, w, h }` holds whole numbers, and
the box must sit inside the stage. Panel objects must also sit inside their panel's area. There is no rotation.

```ts
type Common = {
  id: Id;
  name: string;                 // shown in the Objects list, such as "Title" or "Photo of the team"
  box: Box;
  role?: PlaceholderRole;       // which design placeholder it fills: title, body, picture, caption, question...
  startHidden?: true;           // appears when an action shows it ("hidden at start")
  reading?: "skip";             // left out by screen readers and by reading view (decorative)
  locked?: true;                // editor only: cannot be moved by mistake
  cue?: number;                 // appears at sentence n of the narration, only while narration plays (section 5.9)
  looks?: Look[];               // custom looks (section 5.8)
};

type SlideObject =
  | Common & { kind: "title" }                                   // draws slide.title as the h1; at most one per slide
  | Common & { kind: "text"; paragraphs: Paragraph[]; size?: "body" | "large"; align?: "start" | "center" }
  | Common & { kind: "shape"; shape: "rectangle" | "rounded" | "circle" | "line" | "arrow";
               fill?: Swatch; outline?: Swatch; description?: string; paragraphs?: Paragraph[] }
  | Common & { kind: "picture"; media: Id; fit: "fill" | "fit"; focus?: string; alt?: string; decorative?: true }
  | Common & { kind: "button"; label: string; style: "primary" | "secondary"; when: ActionRule[] }
  | Common & { kind: "cards"; prompt?: string; cards: { id: Id; front: string; back: string }[] }  // reveal cards
  | Common & { kind: "question"; question: Question }                                              // practice
  | Common & { kind: "video"; media: Id; poster?: Id };                                            // "next"

type Paragraph = { style: "heading" | "subheading" | "body" | "list" | "numbered" | "quote"; runs: Run[] };
type Run = { text: string; strong?: true; em?: true; href?: string; value?: Id };  // value: shows a value's current text
type Swatch = "navy" | "green" | "blue" | "ink" | "light" | "pale" | "white" | "line";  // from the course look only
```

Rules the format holds:

- **The title.** A slide's title is written once, in `slide.title`. A `title` object draws it as the slide's h1 where
  the design places it, and editing it on the canvas edits `slide.title`. A slide with no `title` object (a Blank or
  full-picture slide) still has the h1, drawn visually hidden, so every slide has a heading.
- **Text.** Text is real HTML text, never baked into pictures. It renders with `textContent`, never as HTML. Sizes are
  fixed by style: title 56 units, heading 48, subheading 36, body 28, large body 32, and nothing below 24. Text boxes
  grow to fit their words and text never shrinks to fit. `heading` paragraphs are h2 and `subheading` paragraphs h3.
- **Links.** Links are `https:` addresses or site addresses only.
- **Shapes.** A shape with no words and no `description` is decorative (`reading: "skip"` implied). Fill and outline
  come from the course look's swatches only: no shadows, glows, gradients or 3D.
- **Pictures.** A picture has a description (its own `alt`, or the media item's default) or is marked decorative. Both
  cannot be missing. A picture with neither fits the format, so drafts stay workable, but it is listed by the checks
  and stops publishing (section 15, choice 2).
- **Buttons.** A button is a real `<button>` with a text label and no icon-only form. It is at least 66 units tall, which
  is 44 CSS pixels at the smallest slide view. Hover, pressed and focus looks come from the course look.
- **Reveal cards.** Two to eight cards. Each card is a button showing its front. Selecting it turns the card over in
  its own place (`aria-expanded`), and it can be turned back. It moves only then, and not at all with less movement
  asked for. Reading view shows the same cards, one under the other on a phone. This covers the "flip cards" in the
  Toolkit slide script.

### 5.5 Slide designs and the course look

`lib/slides/designs.ts` holds the built-in designs, each with named placeholders (role, box, kind, text style) and a
background:

- Title, and Opening photograph
- Title and text, Text and picture, Two columns, Picture with caption
- Words beside a photograph
- Six built on fields of colour and photographs that run to the slide's edges, for slides with few words: Words on
  navy beside a photograph, Photograph beside a list, Photograph across the slide, Two halves, A key point and its
  details, and One sentence, set large
- Practice, Summary and Blank

The title bar is green with white text (6.61:1), or navy with a lime accent rule. "Change design" moves objects to the
new design's placeholders by role. Objects with no matching role stay where they are. "Reset to design" puts
placeholders back without touching their words.

`lib/slides/look.ts` is one table of colours, fonts and sizes. It feeds:

- the editor's swatches;
- the player's stylesheet variables;
- the contrast arithmetic in the checks.

Because one table feeds all three, they cannot drift apart. This mirrors `lib/courses/builder/look.ts`.

### 5.6 Panels and dialogs (layers)

```ts
type Panel = {
  id: Id;
  name: string;                 // used in the editor and in actions
  kind: "panel" | "dialog";
  heading: string;              // h2; focus lands here when it opens
  area: Box;                    // where it sits on the stage
  objects: SlideObject[];       // positioned in stage units, inside area
  narration?: Narration;
};
```

**Panel.** A panel opens in its area on top of the slide. Focus moves to its heading. A Close button (wording fixed by
the player) closes it and returns focus to the button that opened it. Opening one panel closes any other.

**Dialog.** A dialog is a native modal `<dialog>` labelled by its heading. Esc or Close returns focus to the opener,
and the rest of the slide is inert while it is open.

Both kinds:

- The base slide always stays visible behind.
- Panels have no timeline of their own.
- Visited looks carry over.
- Content inside a closed panel is not in the accessibility tree.
- In reading view every panel and dialog becomes a disclosure. Its button toggles `aria-expanded`, and its content
  follows the button directly.

### 5.7 Reading order

**The automatic order.**

1. Base objects run top to bottom, then left to right, with a 24-unit tolerance for rows.
2. The objects of each panel come directly after the first button whose actions show that panel.
3. Skipped (decorative) objects are left out.

**When the author changes it.** `readingOrder` lists every reachable object exactly once. The validator checks it is a
complete list of the slide's reachable objects, with nothing missing and nothing extra. A new object is placed where
it naturally falls, and the editor says so.

**What it drives.**

- the DOM order of the drawn slide, so tab order, screen-reader order and visual order stay matched;
- the order of reading view;
- the "Slide text" panel;
- the export.

### 5.8 Looks, actions, values and conditions

```ts
type Look = { id: Id; name: string; label?: string; paragraphs?: Paragraph[]; media?: Id; alt?: string };

type ActionRule = { onlyIf?: Condition; then: Action[]; otherwise?: Action[] };  // the one event: "when selected"
type Action =
  | { do: "show-panel"; panel: Id }                // a panel on this slide
  | { do: "close-panel" }
  | { do: "go-to"; slide: "next" | "previous" | Id }
  | { do: "show"; object: Id }                     // reveals a hidden-at-start object on this slide
  | { do: "change-look"; object: Id; look: Id | "normal" }
  | { do: "set-value"; value: Id; to: boolean | number | string }
  | { do: "add-to-value"; value: Id; amount: number }
  | { do: "switch-value"; value: Id }              // yes/no
  | { do: "play-narration" };

type Condition = { all: Test[] } | { any: Test[] };
type Test =
  | { value: Id; is: "equal" | "not-equal" | "at-least" | "at-most"; to: boolean | number | string }
  | { object: Id; was: "selected" }
  | { panel: Id; was: "opened" }
  | { slide: Id; was: "viewed" };

type Value = { id: Id; name: string; type: "yes-no" | "number" | "text"; start: boolean | number | string };
```

**Built-in looks.**

- Normal.
- Visited: automatic for buttons and cards once selected. It shows the word "Viewed" and a changed outline, never
  colour alone.
- Selected: for choice groups (a later addition), with `aria-pressed`.
- Hidden at start (`startHidden`).

There is no Disabled look, because nothing is ever locked. Custom looks swap a button's label, a text's words or a
picture.

**Actions** run in the listed order. The only event is "selects", which covers click, Enter and Space. There are no
hover, timer, key or drag events.

**Values** start fresh on each visit, are never saved or sent, and never hold anything typed by a learner. Built-in
values are read-only and available to text: slide number, slides in the course, slides viewed.

**Conditions** can only choose what to show or where a button goes. They cannot hide navigation, disable anything or
stop the learner, because no such action exists.

### 5.9 Narration, captions and timing

```ts
type Narration = {
  media?: Id;                   // the recording (MP3 or M4A); absent while it is still to be recorded
  script: string;               // the exact words spoken, paragraphs separated by a blank line: the transcript
  sayAs?: string;               // how to say it, for generated narration only (deferred); never shown
  captions?: Id;                // a WebVTT media item, made from the script or uploaded
  captionsChecked?: true;       // the author listened and checked the captions against the recording
  note?: string;                // what a transcript reader should know that is not speech, such as music
};
```

**Sentences and caption cues.** The script is split into sentences by one fixed rule: `.`, `?` or `!` followed by a
space or a line break. Captions made from the script start a new cue at every sentence and wrap at two lines of about
42 characters. Their timing is spread over the recording's length by the number of characters. The author then
checks each cue by listening.

Imported VTT keeps its own cues. A sentence's start time is the start of the cue that contains its first words. If no
cue matches, its time is spread by characters.

**Timing (`cue: n`).** An object with a cue is hidden only while narration is playing and before sentence n. It appears
when sentence n starts, when narration is paused or ends, or when the learner chooses "Show everything now". A learner
who never plays narration sees everything at once. Reading view always shows everything.

**Captions in the package.** At export, captions travel inside the course data as cues. The player draws them itself
in a band below the slide, never over content. This works when the web copy is opened from a folder, where browsers
refuse to load text-track files.

### 5.10 Media items

```ts
type MediaItem = {
  id: Id;
  kind: "picture" | "audio" | "video" | "captions" | "document";
  src: string;                  // "/site/path.ext" (a file the application serves) or "bucket:<sha256>.<ext>"
  type: string;                 // MIME type, checked against the file's first bytes on upload
  bytes: number;
  width?: number; height?: number; seconds?: number;
  alt?: string; decorative?: true;   // pictures: the default description for every use
  transcript?: string[];        // audio or video used outside narration
  captions?: Id;                // video
  title?: string;               // documents: "Planning sheet"
  credit?: string;
};
```

### 5.11 Practice questions

```ts
type Question =
  | { type: "choose-one"; prompt: string; choices: Choice[]; shuffle?: true }   // 2-8 choices, at most one fits
  | { type: "choose-all"; prompt: string; choices: Choice[]; sayHowMany?: true; shuffle?: true }
  | { type: "sort"; prompt: string; groups: { id: Id; name: string }[];        // 2-4 groups
      items: { id: Id; text: string; group: Id; feedback?: string }[] };       // 2-12 items
type Choice = { id: Id; text: string; fits?: true; feedback: string };
```

**How a question looks.**

- The Practice design labels the slide "Optional practice".
- A choose question is a native radio group or checkbox group inside a `fieldset`, with the prompt as its `legend`.
- Sort items each have a labelled radio group of the groups ("Put in group"). On the slide they are the columns of a
  table, and in reading view each button says its group. Dragging is not part of the first release.

**Checking an answer.**

- "Check my answer" shows feedback in the row it is about, and says it through a polite live region. Focus stays on the
  button, and nothing else on the slide moves.
- Feedback is given for each choice (or each item) in words, with a text marker ("Fits" or "Does not fit"), never by
  colour alone.
- "Show the answer" is always available. Learners can change answers and check again as often as they like.

**What is never there.** No attempts, no points, no counts of right answers. Next is never held back. Answers last
only for the visit.

A choose-one question where no choice "fits" is an opinion question: every choice gets its feedback, and none is
marked right.

### 5.12 What validation catches

These are the cross-reference and sense rules. Each message names the section, slide and object.

- Duplicate ids or slide numbers; a slide number at or above `nextNumber`.
- A box outside the stage; a panel object outside its panel's area.
- A media reference that is missing, or of the wrong kind (a picture pointing at audio).
- An action or condition naming a panel or object not on this slide, or a slide not in the course.
- A `readingOrder` that is not a complete list of the slide's reachable objects.
- A choose-one question with two fitting choices; a sort item in an unknown group.
- Text below 24 units; an empty run list; a link that is neither `https:` nor a site address; two `title` objects on
  one slide.
- A course with no main-path slide; a `cue` on a slide with no narration script.

### 5.13 A small example

```json
{ "format": "slide-course", "version": 1, "course": {
  "id": "c7k2m9qx4w", "slug": "example-course", "title": "An example course",
  "summary": "A short course that shows each kind of slide.", "minutes": 5, "language": "en",
  "look": "dhs-1", "resume": "offer", "nextNumber": 2, "values": [], "downloads": [], "media": [],
  "sections": [{ "id": "s1a2b3c4d", "title": "Getting started", "slides": [{
    "id": "p9x8w7v6u", "number": 1, "title": "What this course offers", "design": "title-and-text",
    "background": "white", "panels": [],
    "objects": [
      { "id": "o1q2w3e4r", "name": "Title", "role": "title", "kind": "title",
        "box": { "x": 64, "y": 40, "w": 1152, "h": 96 } },
      { "id": "o5t6y7u8i", "name": "Body", "role": "body", "kind": "text",
        "box": { "x": 64, "y": 176, "w": 1152, "h": 400 },
        "paragraphs": [{ "style": "body", "runs": [{ "text": "Each slide shows one idea." }] }] }]
  }]}]
}}
```

---

## 6. The slide player (what learners use)

Sources:

- `browser/slide-player/`: `app.ts` (drawing and navigation), `engine.ts` (actions, values, conditions, looks),
  `media.ts` (narration, captions, timing), `saving.ts` (place and viewed slides, web copy or SCORM), `wording.ts`
  (every word the player says, in one file).
- Style: `public/slide-player/style.css`.

It reads the course from `window.SLIDE_COURSE`. In a package, it asks `window.COURSE_COPY`-style helpers where files
are. The drawing code also exposes `SlidePlayer.drawSlide(container, slide, options)`, which the editor uses for its
canvas (section 7.3), so the editor and the player have one renderer.

### 6.1 Page structure

- **Header and page outline.**
  - A skip link, then the DHS header with the course title.
  - Header buttons: Contents, Settings, More, and Exit course in SCORM only.
  - Landmarks: `header`, `nav` (Contents, labelled), `main` (the slide), and a labelled controls `region`.
- **The slide.** It is a `section` labelled by its title, which is the h1. Its objects follow in reading order in the
  DOM.
- **The controls bar.** Previous, "Slide 4 of 18", Next, then narration controls when the slide has narration (Play or
  Pause, Restart, Captions, Slide text), then Reading view or Slide view.
  - All are buttons with text labels and at least 44 by 44 CSS pixels.
  - Previous is hidden on the first slide. Next on the last slide reads "Finish".
- **Window title.** `<slide title> | <course title>`.

### 6.2 Two views of one slide

**Slide view.**

- The same DOM drawn at fixed positions on the 16:9 stage.
- All sizes use container units of the stage, so words and boxes scale together.
- The stage is drawn at its natural size, at most 1,024 CSS pixels wide, and never larger than the window. Browser zoom
  therefore enlarges the slide until it reaches the window's width.

**Reading view.** The same DOM with a different stylesheet class:

- every object stacked in one column in reading order, at normal page width;
- the slide's fields of colour kept, as bands across the column;
- pictures whole and at full width;
- a drawing drawn again at the column's width, or its description where its words would be too small to read; other
  decorative shapes left out;
- text sizes in `rem`, body 1.125rem, so text follows the browser's size fully;
- panels and dialogs become disclosures;
- the narration script is in a "Read the narration" disclosure after the slide's content.

**When the player switches to reading view.**

- The stage would be narrower than 854 CSS pixels. That is the width at which 24-unit text falls below 16 pixels. It
  covers phones, 320 pixels, and 200% zoom on most screens.
- The learner chooses Reading view, or a text size above 100%, in Settings.
- After layout, any text overflows its box or overlaps another object. This happens, for example, when a learner widens
  letter or line spacing (WCAG 1.4.12).

There is no sideways scrolling, at any size, in either view. Orientation is never locked. Pinch zoom is never blocked.

### 6.3 Focus, keyboard and announcements

- **Changing slides.** Focus moves to the slide heading. The visible "Slide n of m" counter is not a live region, so
  nothing is announced twice.
- **Panels.** Opening a panel moves focus to its heading. Closing it returns focus to the button that opened it. A
  dialog traps focus correctly and Esc closes it.
- **Status messages.** One polite live region carries short status lines: "Panel closed", "Captions on", or practice
  feedback.
- **Keys.** Only the browser's own: Tab, Shift+Tab, Enter, Space, Esc and arrow keys inside radio groups and range
  inputs. The first release has no player shortcuts (section 14).
- **Focus ring.** A visible two-colour focus ring on every control, kept in forced-colour modes.
- **Reduced motion.** The system setting and the Settings switch are both honoured. The first release has no motion to
  reduce, apart from the optional fade (later).

### 6.4 Navigation

- **Contents.** A `nav` panel listing sections and slide titles. `aria-current` marks the current slide, and slides
  already opened show the word "Viewed".
- **Narrow screens.** Contents opens as a full-height dialog with focus inside. Esc closes it, and focus returns to the
  Contents button.
- **Free movement.** Navigation is always free: every slide can be reached from Contents, Previous and Next. Next is
  never disabled.
- **Go-deeper slides.** A slide opened through a "go to" action shows a "Back to <slide title>" link. The link returns
  to the slide and the button that led there.

### 6.5 Start and end

**The start slide** is drawn from the course data:

- title, summary, "About n minutes" and the cover with its description;
- "Begin". Courses with narration show "Begin with narration" and "Begin without sound" instead.

**When a learner returns** (resume "offer"), a calm banner at the top of the start slide reads "Welcome back. Continue at
slide 7, <title>." It offers Continue and Start from the beginning, and it is not a pop-up. A course set to
"start-over" always opens at the start slide.

**"Finish"** opens an end page that says the learner has reached the end. Any main-path slides not yet opened are
listed as links, without pressure wording.

### 6.6 Narration and sound

- **When narration plays.** Never before the learner chooses it. Once a learner chooses "Begin with narration", or
  turns "Narration on each slide" on in Settings, each new slide's narration starts when the slide opens. Otherwise it
  waits for Play. Section 15 asks the owner to confirm this.
- **Controls.**
  - Play or Pause shows its state.
  - Restart.
  - A "Position" range reads "1:05 of 2:30". It can always be moved with the mouse or arrow keys. There is no
    read-only seek bar.
  - Captions: a toggle with `aria-pressed`, remembered in the browser.
  - Slide text: opens the full script and the text of every object in reading order.
- **Later.** Speed (0.75 to 2, keeping pitch) and volume come in a later step.
- **No background music.**

### 6.7 Settings and More

**Settings**, kept in the learner's browser only:

- Text size: 100, 125, 150 or 200%. Anything above 100% opens reading view.
- Reading view: Automatic, On or Off.
- Narration on each slide: on or off.
- Captions: on or off.
- Caption size.
- Reduce movement.

**More:**

- Downloads and links, each shown as "Planning sheet, Word, 40 KB". The transcript of every recording is offered here
  too.
- Slide text.
- Later: Words used (a glossary as a `dl`).

### 6.8 What is saved

**On a One DSD page and in the web copy**, saved in the browser under `slides:<course id>`:

- the current slide id;
- the viewed slide numbers as a bit list;
- visited buttons and cards;
- the place in the current recording.

**In the SCORM file.**

| Field | Value |
| --- | --- |
| `cmi.core.lesson_location` | The slide id |
| `cmi.suspend_data` | `{"v":1,"seen":"<base64url bit list by slide number>","at":{"<slide id>":<seconds>},"vis":"..."}` |

Visited marks and recording places are added only while the data stays under 4,096 characters. A 600-slide course
needs about 100 characters for `seen`.

**Status.**

- Launch sets `incomplete`.
- `completed` is set when every main-path slide (not `extra`) has been viewed.
- A completed course is never written again.
- `cmi.core.exit` is always `suspend`.
- Session time is sent as the shared runtime does today (section 15, choice 5).

**How it is built.** `saving.ts` uses `browser/course-copy/scorm.ts` unchanged. Only the slide-specific packing lives
in the slide player, so the course engine's shared files are barely touched while the Course builder workflow is
active.

---

## 7. The Slide builder (what the owner uses)

### 7.1 Screens

- **Your slide courses** (`/manage/slide-builder`).
  - Each course shows its title, when it was last changed, and its published version.
  - Actions: New course, Start from a slide script, Open a course file, Duplicate, Delete (restorable from "Deleted
    courses").
- **The editor** (`/manage/slide-builder/<id>`).
  - Top bar: course title; a polite save status ("Saved", or "Not saved yet. Trying again."); Undo; Redo; Check;
    Preview; Publish.
  - Left: the Course map.
  - Centre: the slide canvas.
  - Right, in tabs:
    - Properties;
    - Objects;
    - Panels;
    - Reading order;
    - Narration (package c);
    - Values (package c).
  - At narrow widths or 200% zoom the panels stack below the canvas. The canvas itself is a two-dimensional editing
    surface, which WCAG 1.4.10 exempts, but every action on it also exists in the panels.

### 7.2 Course map

An outline with sections as headings and each slide as a row. A row shows:

- a small drawing of the slide;
- its title and its design name;
- "Goes to: <title>" in words when the slide branches;
- "Extra" for go-deeper slides.

A row's menu button offers Open, Rename, Duplicate, Move up, Move down, Move to section..., Change design and Delete.
Delete can be undone.

Checkboxes select several slides, to change their design or move them together. Dragging rows is an extra and never
the only way. There is no arrow diagram at first.

### 7.3 Canvas

- **One renderer.** The canvas draws the slide with the player's own drawing code (`SlidePlayer.drawSlide`, made
  `inert`), then lays selection handles over it. So the canvas looks exactly as learners will see it.
- **Mouse.**
  - Click to select. Shift+click adds to the selection.
  - Drag to move. Eight handles resize; Shift keeps a picture's proportions.
  - Moves snap to an 8-unit grid, with guides at the stage centre and edges and at other objects' edges and centres.
    Alt turns snapping off.
- **Keyboard.** The canvas is one Tab stop, and the selected object carries a visible focus ring.
  - Arrow keys nudge by 1 unit. Shift+arrow nudges by 10.
  - Alt+arrow resizes by 1 unit. Alt+Shift+arrow resizes by 10.
  - Delete removes. Ctrl+D duplicates, together with the object's actions.
  - Enter opens the object's first field. Esc returns focus to its row in the Objects list.
  - These keys work only while the canvas has focus, so they never act from elsewhere (WCAG 2.1.4).
- **Form route.** Everything also has a form route:
  - the Objects list for selection;
  - X, Y, Width and Height number fields;
  - Bring forward and Send back buttons;
  - Duplicate and Delete buttons.
- **Announcements.** Each change is announced politely, for example "Title moved to 128, 96", "Photo resized to 640 by
  360", or "Deleted Text 3. Undo is available."
- **Undo and Redo.** Ctrl+Z and Ctrl+Shift+Z, and buttons. The history holds the last 200 changes. Typing in one field
  counts as one change. Each undo announces what it undid.
- **Next step.** Group and Align come next. There is no rotation.

### 7.4 Objects list and Properties

**The Objects list** follows stacking order, front at the top. Each row offers:

- Select, and Rename;
- Bring forward, Send back;
- Lock, Hide while editing (not saved), Skip for screen readers, Hidden at start.

**Properties** shows the selected object's fields:

- **Text.** One field holds all the words, a line for each paragraph or list row. A style select is for every line, and
  one more for each line where a text mixes styles. Bold, italic and links use three simple marks shown under the
  field: `**bold**`, `*italic*`, `[words](address)`. The course file keeps them as structured runs, so the player never
  reads markup. A shape's words are written the same way.
- **Shape.** Shape, fill and outline swatches, a description (empty means decorative), and words.
- **Picture.** The file, a description (prefilled from the media item, changeable for this use), "Decorative (screen
  readers skip it)", Fill or Fit, and the part to keep in view.
- **Button.** Label, Primary or Secondary, and "When the learner selects this" (section 7.6).
- **Reveal cards.** Cards with front and back, and Add, Move up, Move down, Remove.
- **Practice question.** See section 7.7.

### 7.5 Panels, looks and reading order

- **Panels list.** The base slide, then each panel and dialog. Each has:
  - Show or hide while editing;
  - name and heading;
  - kind (Panel or Dialog), with the area in X, Y, Width and Height fields;
  - "Opened by" (a button on this slide), which writes the show-panel action.
  Objects are added into whichever panel is shown for editing.
- **Looks.** Visited is automatic. "Hidden at start" is a checkbox, and the checks warn when nothing shows the object.
  Custom looks (an alternative label, words or picture) are added on the object.
- **Reading order panel.** One list of everything the keyboard and screen readers reach, in order.
  - Rows move with Move up and Move down buttons; dragging is optional.
  - Each row has an inline description field (for pictures) and a Skip toggle.
  - "Use the automatic order" undoes a custom order.
  - The editor previews the order by numbering objects on the canvas while the panel is open.

### 7.6 Actions in plain language (package c)

A button's actions read as sentences: "When the learner selects this: Show panel: *Ways to listen*". Selects offer the
action and its target. Then:

- "Add another action";
- Move up and Move down;
- "Only if..." (all or any of the tests in section 5.8);
- "Otherwise...".

The Values tab lists each value with its type, start value and "Used in". "Insert a value" adds a value to text.

### 7.7 Practice questions (package c)

Add a Practice slide or a question object. Then choose:

- **Choose one.** It can be preset as a true or false question.
- **Choose all that apply.**
- **Sort into groups.**

Each choice has its words, "This one fits", and feedback. Each sort item has its group and optional feedback. Shuffle
is off by default. There are no fields for points, attempts or a pass mark.

### 7.8 Narration (package c)

For each slide and each panel:

- **Script.** The exact words spoken, which is also the transcript.
- **Recording.** Upload an MP3 or M4A. Its length is read from the file.
- **Captions.** "Make captions from the script" uses sentence cues with timing spread by length. Captions can also be
  imported as WebVTT (SRT is converted).
  - **Cue list.** Start, end and words for each cue, with "Play this cue", "Set start to now" and nudge buttons of plus
    or minus 0.1 seconds. Every control in it is keyboard operable.
  - **Captions checked against the recording.** The checks keep listing the recording until this is set.
- **Note for transcript readers.**

Timing works through the object's Properties: "Appears at: sentence 3, *Gather the people most affected...*". Every
slide is fully readable with the sound off.

### 7.9 Uploads

Uploads go to an owner-only route handler. It:

- reads the first bytes to confirm the type;
- accepts JPEG, PNG, WebP and AVIF pictures (up to 15 MB);
- accepts MP3 and M4A audio (up to 60 MB);
- accepts MP4 video (up to 300 MB, a later step);
- accepts WebVTT and SRT captions (up to 1 MB);
- accepts PDF, Word, Excel and PowerPoint documents (up to 25 MB);
- stores the file in the bucket by its SHA-256;
- adds a `platform_media` row;
- returns the media item to add to the course.

If the bucket is not configured, the field says so plainly and offers the files the application already serves, as
the Course builder does (`lib/courses/builder/media.ts`). Web-sized copies of photographs come with the Media library.
Until then the checks warn about pictures over 1.5 MB.

### 7.10 Starting from a slide script

`scripts/slides/import-script.ts`, and "Start from a slide script" in the course list, read the slide-by-slide script
shape that the Toolkit slide version is being written in:

- per lesson: `lesson` and `title`;
- per slide: `slides[]`, each with `id`, `kind`, `title`, `on_screen[]`, `narration`, optional `say_as`, `visual`,
  `practice`, `note`, `reuse_audio` and `source_blocks`.

**How each field is placed.**

- Each lesson becomes a section, and each script slide becomes one slide, in order.
- `kind` chooses the design:

  | `kind` | Design |
  | --- | --- |
  | title | Title |
  | content | Title and text |
  | photo | Picture with caption |
  | practice | Practice |
  | summary | Summary |

- `on_screen` lines become the body text.
- `narration` becomes the narration script, unchanged.
- `say_as` becomes `sayAs`.
- `reuse_audio` becomes a recording reference to the site file.
- `visual`, `note`, `source_blocks` and the source slide id go into the slide's `authorNote`.
- `practice` maps by type:

  | Script `practice` type | Slide builder |
  | --- | --- |
  | multiple choice | choose-one question |
  | sorting | sort question |
  | flip cards | reveal cards |

**What needs a person.** Anything the importer cannot place goes into `authorNote`. It is also listed in an import
report, so nothing is lost silently. Pictures named in `visual` are not guessed: they appear as "Files still to add".

### 7.11 Preview, checks and publishing (package d)

- **Preview.** The real player, served by an owner-only route with the saved draft. Sizes:
  - Desktop: 1280 x 800.
  - Tablet: 820 x 1180.
  - Phone: 390 x 844.
  - "200% text": a 640-wide window, the same layout as 200% zoom on a 1280 screen.
  - 320.
  Each opens at the selected slide, in slide view or reading view. Progress is kept in memory only, so a preview never
  changes a real place.
- **Check** (`lib/slides/checks.ts`). Each item names its slide and object and links to the field that fixes it. Focus
  moves there. The items:
  1. A picture with neither a description nor the decorative mark. *(Stops publishing.)*
  2. Audio or video with no script or transcript. *(Stops publishing.)*
  3. Audio or video with no captions. *(Stops publishing.)*
  4. Captions not yet checked against the recording.
  5. Words below 4.5:1 contrast (3:1 for large words), from the look table and the shapes behind the text. Words over
     a picture are listed as "check by eye".
  6. An empty or repeated slide title.
  7. A panel no button opens. An object hidden at start that nothing shows.
  8. A reading order far from the visual order, measured as rank distance against the automatic order.
  9. Text that overflows its box at slide view, measured in the preview.
  10. Starter words still in place. Files still to add.
  11. Repeated button labels on one slide that lead to different places.
  12. Timed objects on a slide with no narration. A link that is not `https:`.
  13. Words the program avoids, from a short list in `lib/slides/wording.ts`. This only advises, because quotations
      and official names may need them.
  14. A package over 100 MB.
- **Publish.**
  - Shows the check list first. Items marked "stops publishing" block publishing; everything else only advises
    (section 15, choice 2).
  - Saves version n.
  - Then offers:
    - Download web copy (`<slug>-web.zip`);
    - Download TrainLink file (`<slug>-scorm12.zip`);
    - Show in One DSD, which publishes the version at `/learn/course/<slug>`, and can be turned off.

---

## 8. Export through the shared packager

### 8.1 Changes to the course engine

The changes are small and add to what is there:

- `readSource()` in `scripts/courses/export.ts` recognises a file whose `format` is `slide-course` (`*.slides.json`).
  It validates it with `lib/slides/schema.ts`.
- A new `scripts/courses/package/slides.ts` builds the entry list. It reuses `zip.ts`, `manifest.ts`,
  `SCORM_DEFINITIONS`, `stand-in.html` and `browser/course-copy/scorm.ts`.
- A media resolver reads `/...` from `public/` and `bucket:...` from the media bucket. The command line can use a
  `--media <folder>` instead.

The lesson-course code path is unchanged. Its tests keep passing untouched.

### 8.2 What a slide package holds

```
index.html                         the page: skip link, DHS header, main, controls; classic scripts in order
imsmanifest.xml + 3 .xsd           SCORM only; identifier "course-<permanent id>", one SCO, every file listed
course-copy/scorm.js               SCORM only, shared, unchanged
slide-player/course-data.js        window.SLIDE_COURSE = {...}: author notes removed, media paths rewritten,
                                   caption cues embedded
slide-player/app.js, engine.js, media.js, saving.js, style.css
slide-player/sans.woff2, logo-3x.webp
media/<id>.<ext>                   every file the course uses, once
```

- The package makes no calls to other sites.
- It opens from a folder by double-clicking, and from any web host.
- Zips are deterministic (fixed timestamps), so the same version gives the same bytes.

### 8.3 Making packages

- **Command line:** `npm run course:export -- path/to/<slug>.slides.json` writes `dist/courses/<slug>-web.zip` and
  `<slug>-scorm12.zip`.
- **In the application:** owner-only route handlers build the same zips for a published version and stream them. Above
  100 MB they show a size warning first.
- **TrainLink.** As for lesson courses, set the course to be complete when its status is completed, with no mastery
  score.

### 8.4 Checking packages

`scripts/courses/check-packages.mjs` (or a slide twin beside it, if the shared script is still changing) does the
following. It uses Playwright and axe-core from outside the application, as today.

1. It opens the web copy over http and from `file://`, and the SCORM file inside `stand-in.html`.
2. It goes through every slide with the keyboard only. It opens every panel and dialog, answers and skips practice
   questions, and plays one narration.
3. It asserts:
   - `incomplete` until the last unviewed main-path slide, then `completed`;
   - no score, interaction or objective calls in the stand-in's log;
   - resume at the saved slide after Exit course and relaunch;
   - completed stays completed after later visits;
   - `suspend_data` under 4,096 characters.
4. It runs axe at 1440 and 390, and checks for no sideways scrolling at 320 and at 640.

The stand-in is not TrainLink. Each new package should be tried on a TrainLink test course before people use it.

---

## 9. Review space (design; built later)

### 9.1 Stable ids first

The Slide builder has ids everywhere from its first commit. The Course builder's format gives ids to lessons but not to
blocks. A later package adds a permanent `id` to every block, so comments can sit beside a block. That package leaves
exported packages unchanged apart from the ids.

### 9.2 Send for review

From either builder, "Send for review" does two things:

- It saves a review version, a fixed copy.
- It gives one long random link per review (`/review/<token>`, 128-bit). The link page sends `noindex` and
  `X-Robots-Tag` and works in One DSD only.

**Rounds.** Each later send adds a numbered round to the same link. The link opens the newest round, and earlier rounds
open read-only.

**The owner's controls.**

- Copy the link.
- "Close comments for this round". The link stays readable, with one line: "Comments are closed for this round."
- "Turn off this link". It then shows a short "This review has ended" page.
- Delete the review.

Each of these can be undone.

### 9.3 The reviewer page

The reviewer page is the normal player, with a collapsible "How to leave a comment" note at the top.

**Where comments go.**

- Each lesson block has "Comment on this block" beside it.
- Each slide has a comments panel, with an optional "About" select that names one object.
- Comments sit in reading order after their block. On wide screens they form a side panel. On narrow screens, or at
  200% text, they stack under the block.
- A comment keeps the round, the block or slide id, and a short text snapshot (the heading and first words, or the slide
  title) instead of a screenshot.
- Recordings and video can carry the current time ("at 1:42"), which links back to that moment.

**Who is commenting.** On the first comment, the reviewer types the name they want shown; initials are fine. Their
browser keeps the name and a random key, so they can edit or delete their own comments later. Only a hash of the key
is stored. There is no email address and no account.

**Threads.**

- Threads are one level deep.
- Enter adds a line; a Post button posts.
- Deleting a first comment asks to confirm.
- The owner or the author marks a thread "Done"; anyone can "Open again". Done is shown in words and with an outline,
  never by colour alone.
- New comments and replies are announced politely.

**Safeguards.** Text only, at most 4,000 characters, rate limits per link and per key. Comments render with
`textContent`.

### 9.4 For the owner

- **In the builders.** A Comments panel opens on the selected block or slide, or shows "All comments". It sorts in
  course order or newest first, and filters by Open, Done and round.
- **Replying.** "Go to block" moves selection and focus there. The owner replies and marks threads done in place.
- **New comments.** Counts of comments added since the owner last looked, read out with the panel button.
- **No email.**
- **Next:**
  - an All comments page;
  - a CSV download and a print view;
  - "What changed since round n", listing added, removed and edited blocks and slides with links;
  - "No longer in the course", for threads whose block or slide was removed.

**Left out:**

- screenshot drawing, emoji, @mentions and attachments;
- due dates, reminders, per-person review status and "who opened it" (no records about people);
- passwords on links (later, only if the owner asks).

## 10. Course library (design; built later)

- **The page.** One unlisted page, `/learn/course-library`, in One DSD only. It lists finished courses of both kinds:
  - published versions from the course store;
  - courses kept in the repository, such as the Equity Analysis Toolkit course.
- **Each entry** shows its title, summary, about how long it takes, the kind ("Slides" or "Lessons"), topics, "Open"
  (`/learn/course/<slug>`, or the course's own page), "Download web copy" and "Download TrainLink file".
- **Finding courses.** A search field and filters for kind and topic. Real links and headings, so it works fully by
  keyboard and at 320 pixels.
- **Downloads.** Made from the listed version on request, and cached in the bucket per version.
- **What it keeps.** Nothing about people: no counts per person, no "who opened", no progress. The program's existing
  page visit totals count these pages like any other page: monthly totals for a page, never for a person.
- **The owner's controls.** List or unlist a course, choose which version is shown, write the summary, set topics and
  set the order. These live in the course list of each builder, behind the owner sign-in.

## 11. Media library (design; built later)

- **What it holds.** Photographs, recordings, video, captions and documents in the existing private bucket. Details
  live in `platform_media` (the table the Slide builder creates in package b):
  - a description and a decorative default;
  - credit and a permission note;
  - transcript and captions (for recordings and video);
  - title (for documents).
- **Upload.** Upload checks type and size. Photographs get web sizes (AVIF and WebP at the widths `lib/courses/schema.ts`
  already uses) with `sharp`, which is already installed.
- **Using a file.** Both builders' pickers open the library. A picture's description is offered again on reuse and can
  be changed for that use.
- **Used in.** Lists every course draft and version that names the file, with a link to each place.
- **Replace everywhere.** A new file under the same media id. Drafts show the new file at once, and published versions
  change only when republished.
- **Delete.** Only when nothing uses the file.
- **Captions and transcripts.** The editor is shared with the Slide builder's narration tab.

## 12. The Course builder behind the owner sign-in (later)

- Move `/learn/course-builder` to `/manage/course-builder`, with DSD-only and owner checks on the page, the preview and
  the course route. Do this before the Course builder branch is released, since today the page has neither check.
- Move its drafts from the browser into the course store, keeping the downloadable course file.
- Publish lesson courses through the same version table and download routes as slide courses.
- Add block ids (section 9.1).

---

## 13. Build plan

### 13.1 Working rules for every package

- **Where to work.**
  - Branch `claude/slide-builder` in `/home/user/slide-builder`, made with
    `git worktree add /home/user/slide-builder -b claude/slide-builder claude/course-engine-builder`.
  - That branch is the Course builder branch, which already holds the course engine and its packager. Merge its later
    commits in before package d.
  - Never edit files in `/home/user/course-builder`. Never touch `/home/user/hybrid-dsd`.
- **Disk.**
  - Reuse dependencies by linking `node_modules` from `/home/user/course-engine`. Never run `npm install` into a fresh
    folder.
  - Delete `.next` and `dist/` output after each build or export.
  - Keep at least 2 GB free; clean your own caches first if it drops below that.
- **Before writing Next.js code,** read `node_modules/next/dist/docs/`.
- **Every package passes:**
  - `npx tsc --noEmit`;
  - `node scripts/browser/build.mjs --typecheck`;
  - `npx vitest run` with `PAC_UNIT=dsd`, and again with `PAC_UNIT=dhs`;
  - for packages b to d, `npm run build` for both units.
- **Commits.** Commit only on `claude/slide-builder`. Every message ends with exactly the two trailer lines the workflow
  gives. Push with `git push -u origin claude/slide-builder`, retrying network errors up to 4 times. No pull request,
  no merge into another branch, no deploy.
- **Content rules.** No model names anywhere in the repository. No owner name, narrator voice names or vendor product
  names in new files. New player and builder wording follows docs/WRITING-STANDARD.md.

### 13.2 Package a: the slide course format and the learner player

**Goal.** A slide course can be written as JSON, checked, and taken by a learner in a browser with every core slide
behaviour, from a folder or a server, with the SCORM runtime. No editor yet.

**Items.**

1. `lib/slides/schema.ts`: the format in section 5, with zod strict objects and cross-reference refinements. Also
   `lib/slides/ids.ts` (id making and checking) and `lib/slides/migrate.ts` (version 1 to itself, with the hook for
   later versions).
2. `lib/slides/look.ts` (colours, fonts, sizes, contrast arithmetic) and `lib/slides/designs.ts` (the designs
   and their placeholders).
3. `lib/slides/reading-order.ts` (automatic order and the check of an author's order), `lib/slides/captions.ts`
   (sentence splitting, captions from a script, WebVTT read and write, SRT to WebVTT) and `lib/slides/inline.ts`
   (the text marks and runs).
4. `browser/slide-player/` (`app.ts`, `engine.ts`, `media.ts`, `saving.ts`, `wording.ts`, a `tsconfig.json`) and
   `public/slide-player/style.css`. They cover:
   - slide view and reading view from one DOM;
   - Contents, Settings, More, Slide text;
   - the start slide with the resume banner, and the end page;
   - panels and dialogs with focus rules;
   - looks (visited, hidden at start, custom);
   - actions, values and conditions;
   - reveal cards;
   - choose-one, choose-all and sort questions with inline feedback;
   - narration with the caption band, position, Play or Pause and Restart;
   - timing by sentence.
   `drawSlide()` is exposed for the editor.
5. `saving.ts`:
   - the browser store for the web copy and the One DSD page;
   - SCORM through `browser/course-copy/scorm.ts`, unchanged;
   - the viewed-slide bit list by slide number;
   - completion when every main-path slide is viewed;
   - the Exit course button and the "not recording" notice, worded as the course engine words them.
6. `scripts/slides/page.ts`: writes the player page for a course file. The packager and the tests share it.
7. `scripts/slides/import-script.ts`: the slide-script importer (section 7.10), with an import report.
8. Fixtures:
   - `tests/fixtures/slides/example.slides.json`: an example course with every object, design, action, condition,
     question, panel kind, narration and caption form. It uses a short MP3 already in `public/` for sound.
   - Invalid fixtures, one problem each.
   - A small script fixture in the Toolkit script shape.
9. Tests:
   - `tests/slides-format.test.ts`, `tests/slides-reading-order.test.ts`, `tests/slides-captions.test.ts`,
     `tests/slides-engine.test.ts`, `tests/slides-saving.test.ts`, `tests/slides-import.test.ts`;
   - `scripts/slides/check-player.mjs`, a browser walk of the example course from `file://` and http with Playwright
     and axe.
10. Docs: `docs/SLIDE-FORMAT.md`, covering every field, the rules, and how to add an object kind.

**Acceptance checks.**

- **Format.** The example course validates. Each of at least 20 invalid fixtures is refused with a message that names
  the section, slide and object:
  - duplicate id;
  - box outside the stage;
  - action to an unknown panel;
  - incomplete reading order;
  - choose-one with two fitting choices;
  - text below 24 units;
  - unknown field;
  - media of the wrong kind;
  - slide number at or above `nextNumber`.
- **Keyboard walk, 1440 x 900, from `file://` and from http.**
  - Every slide is reached with Tab and Enter only, and focus lands on each slide heading.
  - Previous, Next and Contents are never disabled.
  - A practice question can be skipped.
  - A panel opens with Enter, focus moves to its heading, and Close and Esc return focus to the opener.
  - A dialog makes the rest of the slide inert.
  - A hidden-at-start object appears after its action.
  - A condition on a value chooses the right words.
  - A visited button shows "Viewed" in text.
- **Reading view.**
  - At 320, 390 and 640 CSS pixels wide, `scrollWidth <= clientWidth` on every slide.
  - Objects appear in reading order, with panel content directly after its button.
  - Decorative shapes are absent.
  - Body text is at least 16 CSS pixels.
  - Settings text size 200% opens reading view.
- **Accessibility.** axe-core reports zero violations on these, in both views:
  - the start slide;
  - a content slide;
  - an open panel;
  - an open dialog;
  - a practice slide after "Check my answer";
  - the Contents dialog.
- **Narration.**
  - No sound plays until the learner chooses.
  - The caption band shows the cue for the current time, below the slide.
  - Captions work from `file://`.
  - Slide text shows the whole script.
  - Timed objects appear at their sentence while playing, and all show when paused or never played.
- **Saving.**
  - The web copy resumes at the last slide with its viewed list.
  - The packed SCORM data for a generated 600-slide course is under 4,096 characters.
  - With the stand-in:
    - `incomplete` at launch;
    - `completed` only after the last main-path slide;
    - extra slides not needed;
    - no `cmi.core.score`, `cmi.interactions` or `cmi.objectives` calls;
    - practice answers and values absent from saved data.
- **Importer.** The script-shape fixture imports to a valid course. Each script slide gives one slide in order. The
  narration text is unchanged, and every unplaced field appears in `authorNote` and the report.
- **Shared code.** The lesson-course tests (`tests/course-*.test.ts`) pass unchanged. `browser/course-copy/scorm.ts`
  is not modified.

### 13.3 Package b: the Slide builder editor, owner-only in One DSD

**Goal.** The owner can sign in on One DSD, create and lay out a slide course entirely by mouse or entirely by keyboard,
and keep it on the server. Nothing appears in One DHS or in any menu.

**Items.**

1. Routes: `app/manage/slide-builder/page.tsx`, `app/manage/slide-builder/[courseId]/page.tsx` and route handlers under
   `app/manage/slide-builder/api/`.
   - Each checks `unitId() === "dsd"` (otherwise `notFound()`) and `currentOwner()` (pages redirect to
     `/manage/login`; handlers answer 401 with no body data).
   - `noindex` on every page.
   - No links added to any menu, card, site map or search.
2. Migration `supabase/migrations/00NN_course_platform.sql` and its rollback, using the next free number when written:
   - `platform_courses`: id, unit, kind, slug (unique per unit), title, draft jsonb, revision, created_at, updated_at,
     deleted_at, shown_version;
   - `platform_course_versions`: course_id, number, document jsonb, purpose, created_at;
   - `platform_media`: id, unit, sha256, kind, type, bytes, width, height, seconds, name, alt, decorative, transcript,
     created_at.
3. Drafts:
   - autosave a moment after each change, with a revision check;
   - a safety copy in the browser;
   - a clear message when another window saved newer work, with a choice between "Open the newer copy" and "Keep
     this one";
   - Download the course file, and Open a course file (validated and migrated);
   - Duplicate;
   - Delete and Restore.
4. `lib/slides/draft.ts`: `apply(doc, action)`, the always-valid change function. It covers every change in this
   package, plus undo and redo with labels, coalesced typing, and 200 steps.
5. The Course map (section 7.2).
6. The canvas (section 7.3): `drawSlide` with handles over it, snapping and guides, multi-select move, keyboard nudge
   and resize, and announcements.
7. The Objects list and the Properties panel (section 7.4) for the title, text, shape, picture, button (label, style and one
   simple action: show a panel or go to a slide) and reveal cards.
8. Slide designs: Add slide (by design), Change design, Reset to design, background.
9. The Panels list and panel editing (section 7.5), with "Opened by".
10. Looks: hidden at start; custom looks for a button label, text words or a picture.
11. The Reading order panel (section 7.5).
12. Uploads (section 7.9) and the site-file picker.
13. "Start from a slide script" in the course list, using the importer from package a.
14. Editor layout that reflows. The editor's own wording goes in one file.
15. Tests:
    - `tests/slides-draft.test.ts` (every action, refusals and undo);
    - `tests/slides-routes.test.ts` (unit and owner checks for every page and handler);
    - `scripts/slides/check-builder.mjs` (Playwright keyboard-only and mouse author walks, plus axe);
    - a migration test on a throwaway local Postgres 16 cluster, run up and down.
16. Docs: `docs/SLIDE-BUILDER.md`, covering parts, files and tests, as `docs/COURSE-BUILDER.md` does.

**Acceptance checks.**

- **Access.**
  - With `PAC_UNIT=dhs`, every slide-builder page and handler answers 404.
  - With `PAC_UNIT=dsd` and signed out, pages redirect to `/manage/login` and handlers answer 401 without course data.
  - A crawl of the application's menus, landing cards and site map finds no link to `/manage/slide-builder`.
- **A keyboard-only author walk** (Playwright, no pointer events) makes this course:
  - create a course;
  - add a Title and text slide;
  - add a picture with a description;
  - move it with arrow keys (announced as "moved to x, y");
  - resize it with Alt+arrows;
  - set X, Y, Width and Height in the fields;
  - send it back;
  - add a panel opened by a new button;
  - reorder the reading order;
  - undo and redo each step.
  The saved JSON then equals the expected fixture.
- **A mouse walk.** Drags snap to 8 units, guides appear at centres and edges, and handles resize. The result matches
  the fields.
- **Refused changes.** A change that would break the format (for example X = 1300 typed in a field) is refused with a
  plain message, and nothing changes.
- **Saving.**
  - Reloading shows the server draft.
  - Two windows: the older one is told before it overwrites.
  - Download, then Open, gives byte-identical JSON.
- **Uploads.**
  - A renamed text file posing as a JPEG is refused.
  - An oversized file is refused with a plain message.
  - An accepted picture appears in the course media with its description field.
- **Importing.** Importing the script-shape fixture through the course list opens a valid course in the editor.
- **Accessibility.**
  - axe reports zero violations on the course list and the editor at 1440 and at 640 wide.
  - Every control has a visible focus ring and a label.
  - The live region announces moves, resizes, deletes and undo.
- **Migration.** It runs up and down cleanly on a throwaway database. The full test suite and `npm run build` pass for
  both units.

### 13.4 Package c: interactions, narration and practice

**Goal.** The owner can make slides that respond, using plain-language actions, conditions and values. The owner can
add their own narration with captions and timing, and write practice questions with feedback. Nothing gates, scores
or records a learner.

**Items.**

1. The actions editor (section 7.6): every action in section 5.8, several per button, Move up and Move down,
   "Only if" with all or any, and "Otherwise".
2. The Values tab: add, rename, type, start value, "Used in", insert into text, built-in values.
3. Custom looks with a "Change look" action. The Course map shows "Goes to: <title>". Extra (go-deeper) slides have an
   automatic "Back to" link.
4. The Narration tab for slides and panels (section 7.8):
   - script;
   - recording upload;
   - captions made from the script;
   - VTT and SRT import, VTT export;
   - the cue list editor with Play cue, Set start to now and nudge;
   - "Captions checked";
   - note.
5. Timing: "Appears at: sentence n" on objects, and "Show everything now" in the player.
6. Practice questions (section 7.7): the Practice design and question objects for choose one (with a true-or-false
   preset), choose all that apply and sort into groups, with per-choice feedback and a shuffle option.
7. Tests:
   - `tests/slides-actions.test.ts` (editor writes the expected JSON for each action and condition; the engine runs
     each);
   - `tests/slides-narration.test.ts` (captions from the script, VTT round trip, SRT conversion, sentence timing);
   - browser walks for authoring an action with a condition by keyboard, and for answering, checking, revealing and
     skipping each question kind by keyboard.

**Acceptance checks.**

- **Actions and conditions.**
  - Every action and condition type has an engine test and an editor test.
  - A course with a value and a condition shows the right words after the learner's choices.
  - Values reset on a new visit and appear nowhere in localStorage or `suspend_data`.
  - No editor control can disable Previous, Next or Contents.
  - Each sentence-style action reads correctly with a screen reader: each select has a label, and the whole sentence
    is the group's name.
- **Narration and captions.**
  - Captions made from a script start a cue at every sentence.
  - A VTT import followed by an export gives the same cues.
  - SRT converts correctly.
  - Captions not marked checked are listed.
  - In the player, captions sit below the slide and never over content.
  - The transcript in Slide text matches the script exactly.
- **Timing.**
  - With narration playing, timed objects appear at their sentence.
  - Without narration, after pausing, or after "Show everything now", all are visible.
  - Reading view shows all.
- **Practice.**
  - Each question kind can be answered, checked, changed, revealed and skipped by keyboard only.
  - Feedback is announced politely, and focus stays on "Check my answer".
  - "Fits" and "Does not fit" appear as words.
  - No score appears in the DOM, in storage or in SCORM calls.
- **Accessibility and tests.** axe reports zero violations on the actions editor, the Values tab, the Narration tab and
  each question in both views. All earlier tests still pass for both units.

### 13.5 Package d: preview, checks and publishing

**Goal.** The owner can see a course as learners will on any screen, fix what the checks list, publish a version, and
get the One DSD page, the web copy and the TrainLink file from the shared packager. All of it is proven in a browser
and in the stand-in learning system.

**Items.**

1. Merge the latest Course builder branch commits into `claude/slide-builder`.
2. Preview (section 7.11): an owner-only route serving the real player with the saved draft, at 1280 x 800,
   820 x 1180, 390 x 844, 640 (200% text) and 320, in slide view or reading view, opening at the selected slide, with
   progress in memory only.
3. `lib/slides/checks.ts` and the Check panel (section 7.11), with links that move focus to the field. Overflow is
   measured in a hidden preview.
4. Publish: numbered versions in `platform_course_versions`. The dialog lists the checks; items that stop publishing
   block it.
5. Packager (section 8):
   - `readSource` learns `*.slides.json` and store versions;
   - `scripts/courses/package/slides.ts`;
   - the media resolver (`public/`, bucket, `--media <folder>`);
   - author notes stripped;
   - caption cues embedded;
   - deterministic zips;
   - manifest identifier `course-<permanent id>`;
   - `npm run course:export -- <file>.slides.json`.
6. In-app downloads: owner-only handlers that stream `<slug>-web.zip` and `<slug>-scorm12.zip` for a version, with a
   size warning over 100 MB.
7. Show in One DSD: `/learn/course/<slug>` (One DSD only) serves the shown version with the player.
   - Media come through `/learn/course/<slug>/media/<file>`, which redirects to a short-lived bucket link or the site
     file.
   - The same content security policy approach as `app/learn/equity-toolkit/route.ts`.
   - It can be turned off.
8. The package check for slide courses (section 8.4).
9. Docs: update `docs/COURSE-ENGINE.md` (a second kind of course) and `docs/SLIDE-BUILDER.md` (preview, checks,
   publishing).

**Acceptance checks.**

- **Preview.** It opens at each size. Reading view at 320, 390 and 640 has no sideways scrolling. The preview never
  changes a saved place.
- **Checks.**
  - A fixture with one of each problem lists each exactly once, with a link that moves focus to the right field.
  - A clean course lists none.
  - Publishing is blocked only by the items marked "stops publishing".
- **Command-line export.** `npm run course:export -- tests/fixtures/slides/example.slides.json` writes both zips, then:
  - the web copy works from `file://` and over http;
  - `imsmanifest.xml` is at the root and validates against the three bundled XSDs (`xmllint --schema`);
  - the identifier is unchanged after republishing with slides added and moved;
  - no `authorNote` text is in any packaged file.
- **Stand-in learning system.**
  - Launch gives `incomplete`.
  - A keyboard walk of every main-path slide gives `completed`.
  - Exit course and relaunch resume at the saved slide.
  - A later visit keeps `completed`.
  - The log shows no score, interaction or objective calls.
  - `suspend_data` stays under 4,096.
- **Accessibility of the packages.** axe reports zero violations at 1440 and 390 on every slide of both packages, and
  there is no sideways scrolling at 320.
- **In the application.**
  - The published page opens without signing in on One DSD and answers 404 on One DHS.
  - Downloads answer only for the signed-in owner.
  - The same version downloaded twice gives byte-identical zips.
  - Turning "Show in One DSD" off makes the page answer 404.
- **Build and clean-up.** `npm run build` passes for both units. `.next` and `dist/` are removed afterwards.

---

## 14. Deferred, with reasons

| Feature | Why it waits |
| --- | --- |
| Narration made from the script by a speech service | It needs an outside speech service. The owner chose their own voice on every slide, and the program's voice rules allow no substitute voice. It waits for an owner decision. `sayAs` and a pronunciation list are kept in the format for it. |
| Automatic caption timing (matching words to the recording) | It needs a speech-recognition service. Script-based captions with a check-by-listening step cover the need meanwhile. |
| Recording narration in the browser | Browsers record in different formats (WebM or MP4), and turning them into MP3 would add a new encoder. Uploading an MP3 or M4A covers "your voice, every slide" now. It comes once the format is chosen. |
| Email for review comments or reminders | It needs a mail service and reviewers' addresses, which the link-and-name design avoids. |
| Suggested picture descriptions | It needs an outside service, and suggestions are often wrong. Descriptions are written once and reused through the Media library instead. |
| Embedded web pages and video-site embeds | They depend on other sites, break offline packages, and bring their own accessibility gaps. A plain "opens in a new tab" link comes later. |
| SCORM 2004, xAPI, cmi5, record stores | TrainLink takes SCORM 1.2, and the other standards send more data about people. |
| Scores, pass marks, question banks, result slides, timers, attempts | These are owner decisions: practice only, no scores, no gates. The format has no fields for them. |
| Drag-and-drop tasks, dials, shortcut-key questions | They are hard to make equally usable by keyboard and screen reader, or are only useful for scoring. Sort questions use radio buttons, and sliders come later. |
| Stock characters, animations beyond one optional fade, slide transitions | The no-gimmicks rule and the calm style. |
| Author-made slide designs (a master editor) | It is a large build that pays off little while one person writes. The built-in designs come first. |
| Player keyboard shortcuts and swipe gestures | Shortcuts can clash with screen readers and keyboard layouts, and swipes can clash with scrolling and screen-reader gestures. Every action is already a labelled button. Revisit after testing with assistive technology. |
| Speed, volume, Words used, hotspots, pop-up notes, sliders, typed and ordered answers | Good next steps, but not needed for the first slide courses. They are listed as "next" or "later" in the research and fit the format without breaking it. |
| Review passwords, due dates, reviewer status | Not needed yet. Per-person status is the record of people the owner does not want. |
| Per-course player wording, other player styles, a frameless player | Consistency and the wording rules come first. One wording file serves every course. |
| One DHS availability, more authors or editor roles | Owner decisions: One DSD only, and only the owner writes. |

## 15. Open choices for the owner

1. **Names.** Names for the platform and for each part. Plain labels are used until then.
2. **Missing descriptions, transcripts and captions.** Should a picture with no description (or decorative mark),
   audio or video with no transcript, or audio or video with no captions stop publishing and downloads? The
   alternative is a warning only. Recommended: stop publishing. Preview stays open at all times.
3. **Narration source for slide courses.** Your own recordings uploaded slide by slide is recommended, and matches
   "your voice, every slide". Later choices are recording in the browser, and whether narration made by a speech
   service may ever be used for slide courses.
4. **When narration plays.** Once a learner chooses "Begin with narration", should each new slide's narration start by
   itself? This is recommended, and the learner can turn it off in Settings. The alternative is waiting for Play on
   every slide.
5. **Session time.** Keep sending the length of each visit to TrainLink, as the Course builder's packages already do?
   Or stop sending it, and send status and place only?
6. **Where drafts live.** In the One DSD application's database, with a downloadable course file, is recommended.
   The alternative is the browser only, as the Course builder does today.
7. **Published slide courses in One DSD.** An unlisted address only, until the Course library exists, is recommended.
   The alternative is a card on Learn.
8. **The Course library page.** Should it stay out of menus once a few courses are there, or get a link?
9. **Reviewers.**
   - Is link-only with a typed name right? (Recommended.)
   - Should reviewers see one another's comments? (Recommended: yes.)
10. **Photograph details.** Should each photograph in the Media library carry a credit and permission note before it
    can be reused?
11. **Go-deeper slides.** Should slides reached only through a "go deeper" button count toward completion?
    Recommended: no.
12. **The first slide course.** The slide version of the Equity Analysis Toolkit, imported from its slide-by-slide
    script, is recommended. Please confirm.
13. **Keeping old work.** How long are deleted courses restorable, and are all published versions kept? Recommended:
    keep every version, and keep deleted courses restorable for 90 days.
