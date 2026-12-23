# The slide course format

A slide course is one JSON document: a course of sections, each section a run of slides, each slide a set of objects
placed on a fixed stage, with panels that open over it. The same file feeds the learner player, the web copy, the
SCORM package and, later, the slide editor. This page describes every field, the rules the checks hold, the player and
how progress is kept. The plan for the whole course platform is in [COURSE-PLATFORM.md](COURSE-PLATFORM.md).

| Part | Where |
| --- | --- |
| The format, and the checks that reach across a course | `lib/slides/schema.ts` |
| Ids, the built-in values and slide numbers | `lib/slides/ids.ts` |
| Opening files saved by an earlier version | `lib/slides/migrate.ts` |
| The applications a course can be for: their header words and addresses | `lib/slides/applications.ts` |
| The look: stage, text sizes, colours, the player's style sheet values | `lib/slides/look.ts` |
| The sixteen designs and their placeholders | `lib/slides/designs.ts` |
| Reading order | `lib/slides/reading-order.ts` |
| Captions, sentences and timing | `lib/slides/captions.ts` |
| Words inside a paragraph (bold, italic, links, values) | `lib/slides/inline.ts` |
| The learner's copy of a course | `lib/slides/learner.ts` |
| The player | `browser/slide-player/` (`app.ts`, `engine.ts`, `media.ts`, `saving.ts`, `wording.ts`) and `public/slide-player/style.css` |
| The page, the web copy and the SCORM package | `scripts/slides/page.ts` |
| Turning a slide-by-slide script into a course | `lib/slides/import-script.ts` (the importer, which reads no file), `scripts/slides/import-script.ts` (the command line, which reads lesson files and finds recordings in `public/`) |
| An editable PowerPoint file to import into Articulate Storyline, with captions beside it | `python3 scripts/slides/storyline-pptx.py <course.slides.json> <out.pptx>` |
| The example course and the courses the checks refuse | `tests/fixtures/slides/` |
| Tests | `tests/slides-*.test.ts` |
| The player in a browser: keyboard, reading view, axe, narration, SCORM | `node scripts/slides/check-player.mjs` |

Every file in `lib/slides/` imports its neighbours with relative `.ts` paths, so scripts run them with Node as they are.

Everything in `lib/slides/` except `lib/slides/server/` and `lib/slides/media-files.ts` can be bundled for a plain page:
none of it, and nothing it imports, needs Node, Next.js or a server. Files are read as plain bytes (`Uint8Array`), never
as Node's `Buffer`. `tests/slides-browser-safe.test.ts` follows every import and fails when one breaks this.

## Working with a course file

- **Check:** `checkSlideFile(value)` returns the file, or one plain message for each problem. Each message starts
  with where the problem is: `Section 2 "Practice", slide 3 "Sort into groups", object "Practice question"
  (q8sort0001): ...`. `checkSlideCourse(course)` checks a course on its own, as the editor holds it.
- **Open:** `openSlideFile(value)` brings a file saved by an earlier version up to date, then checks it.
- **Package:** `node scripts/slides/page.ts <course.slides.json> <folder>` writes a web copy;
  `--scorm` writes a SCORM 1.2 package; `--scorm --stand-in` puts the package in `<folder>/course/` beside the
  stand-in learning system the lesson courses use, so it can be opened and tried.
- **Import:** see "Importing a script" below.

## The file

```json
{ "format": "slide-course", "version": 1, "course": { ... } }
```

Every object in the format is strict: a field the format does not have is an error, not something quietly kept.

## The course

| Field | What it holds |
| --- | --- |
| `id` | Permanent. The SCORM manifest's identifier is `course-<id>`, and the browser keeps progress under it. |
| `slug` | 3 to 60 small letters, numbers and hyphens. Names the packages and the One DSD address. May change. |
| `title`, `shortTitle` | The course's name, and an optional shorter one for the player bar. |
| `application` | Optional. Which application the course is for: `"dsd"`, One DSD (the default, when it is left out), or `"dhs"`, One DHS. The header of every published copy names that application, and the copy's links to the application open at its address. Both packages, the page the website serves and the preview follow it. Whoever makes the packages may name another (`application` in `lib/slides/publish.ts`, `site` in the packager); the course itself is not changed by that. |
| `summary` | One or two sentences for the start slide (at most 300 characters). |
| `minutes` | Optional: about how long the course takes. Shown on the start slide. |
| `language` | `"en"`. |
| `cover` | Optional picture for the start slide: `media`, and `alt` when the media item's own description does not fit. |
| `look` | `"dhs-1"`, the one look (navy title bars with a short lime rule, white pages, light blue practice, the DSD sans font). |
| `resume` | `"offer"` (the start slide offers to continue where the learner stopped) or `"start-over"`. |
| `nextNumber` | The next permanent slide number to give out. Every slide's number is below it. At most 10,000: a slide number is at most 9,999, so a learner's saved progress fits in every learning system. |
| `values` | The course's values (see "Values"). |
| `sections` | At least one section. |
| `downloads` | Files learners can take away, all offered under More: `id`, `title`, `media`. A button hands one over with `download`. |
| `media` | Every picture, recording, video, captions file and document the course uses (see "Media"). |

## Sections and slides

A section has an `id`, a `title` (shown in Contents) and at least one slide.

| Slide field | What it holds |
| --- | --- |
| `id` | The slide's id. SCORM keeps it as the learner's place. |
| `number` | Permanent and unique, below `nextNumber`. Saved progress counts viewed slides by this number, so it never changes once given, even when slides move. |
| `title` | The slide's heading (its `h1`), its Contents entry and part of the window title. |
| `design` | One of the sixteen designs. |
| `background` | `white`, `light` or `navy`. |
| `extra` | A "go deeper" slide: listed and reachable, but not needed to complete the course. At least one slide is on the main path. |
| `objects` | The slide's objects, back to front. |
| `panels` | Panels and dialogs that open over the slide. |
| `narration` | Optional narration (see "Narration"). |
| `readingOrder` | Only when the author changed the automatic order (see "Reading order"). |
| `authorNote` | Design notes and source references. Never given to the player and never exported. |

## The stage

Slides are laid out on a stage 1280 units wide and 720 tall (16:9). Every box is `{ x, y, w, h }` in whole units and
sits inside the stage. The player draws the stage as large as the window's height allows, up to 1920 CSS pixels wide,
and every size is in container units, so a slide keeps its layout at any width the slide view uses.

Text sizes in units: title 48 (64 in the `title` design), heading 48, subheading 36, large 32, body 28, and never below
24. A figure that is the slide's one point, such as a step's number, can be up to 240, a third of the slide's height.
Buttons are at least 66 units tall, which keeps them at least 44 pixels high on the smallest slide view.

## Designs

A design names a slide's background, how its title is drawn, and its placeholders: where the title, words, picture,
caption or question sit, by role. "Change design" in the editor moves objects to the new design's placeholders by
role; objects with no matching role stay where they are.

| Design | Background | Title | Placeholders |
| --- | --- | --- | --- |
| `title` | navy | large, with a short rule under it | title, subtitle |
| `opener` | navy | under the photograph, with a short lime rule | picture (across the slide), title, subtitle |
| `title-and-text` | white | navy bar | title, body |
| `text-and-picture` | white | navy bar | title, body (left), picture (right) |
| `text-and-photo` | white | navy bar over the words only | title, body (left), picture (the right half, as tall as the slide) |
| `words-on-navy` | white | navy bar | title, body (white words on a navy field at the left), picture (the rest of the slide) |
| `photo-and-list` | light | navy bar | title, picture (the left third, down to the slide's foot), body (a ruled list) |
| `photo-across` | white | navy bar | title, picture (across the slide), body (on a navy field under it) |
| `two-halves` | white | navy bar | title, body (on navy), second (on light blue) |
| `key-point` | white | navy bar | title, body (one large point on navy), second (a ruled list on light blue) |
| `statement` | navy | at the top, with a short lime rule | title, body (one sentence, 72 units) |
| `picture-with-caption` | white | navy bar | title, picture, caption |
| `two-columns` | white | navy bar | title, body, second |
| `practice` | light | navy bar | title, and a question or cards on all of the slide under it; the player adds "Optional practice" at the end of the bar |
| `summary` | light | navy bar with a lime rule | title, body |
| `blank` | white | hidden (the heading is still there for screen readers) | none |

The designs from `words-on-navy` to `statement` are for slides with few words. Their fields of colour and photographs
run from the title bar to the slide's edges, so such a slide is never a bare page. A field is a shape with words: when
a slide takes one of these designs its words move onto the field, and when it leaves they come off again as a text. A
size or ruled rows that came with the design go with it; ones the author chose stay.

The other designs have their words on the plain background, so the words start large (32 to 40 units) and share the
height of their place, with a thin line between them. A slide made from a script starts the same way, at a smaller size
when it has many lines.

## Objects

Every object has:

| Field | What it holds |
| --- | --- |
| `id`, `name` | Its id, and the name the editor and the checks call it by. |
| `kind` | One of the kinds below. |
| `box` | Where it sits. Objects in a panel sit inside the panel's `area`. |
| `role` | Optional placeholder role, when it fills one. |
| `startHidden` | Hidden when the slide opens, until an action shows it. |
| `reading` | `"skip"`: left out of reading order, reading view and screen readers. |
| `locked` | The editor does not move it by accident. |
| `cue` | Appears at sentence n of the slide's narration, only while narration plays in slide view. |
| `looks` | Custom looks an action can change it to (see "Looks"). |

The kinds:

- **`title`**: draws `slide.title` as the slide's `h1`. At most one on a slide, never in a panel. A slide with no
  title object still has its heading: it is visually hidden in slide view and shown in reading view.
- **`text`**: `paragraphs`, with `size` (`body`, `large`, or a number from 24 to 240) and `align` (`start` or `center`).
  From 36 units words take the colour of a heading and its closer lines, and from 72 units the lines are closer still.
  The player chooses where a title, a text, a button's label, a card and an answer break, without adding a line: after a
  comma or before "and" and not after "the", lines of about one length, and no word left alone at the end where it can.
  It never parts a short word at its hyphen or a name from its number ("Step 1"). The words themselves are not changed,
  and reading view leaves its lines to the browser.
  `"ruled": true` makes a ruled list of it: its paragraphs and rows fill the height of the box, with the same room
  around the words of each and a thin line between them; a bulleted row has a square mark and a numbered row a large
  number. Where two ruled lists stand side by side (the same `y` and `h`), their rows are of one height and their words
  start at one height, so both read across. `start` (1 to 999) is the number the first numbered row carries, for a list
  that goes on from the slide before. `"marks": "box"` puts an open box before each bulleted row in place of the
  square, for a list of things to do.
- **`shape`**: `shape` (`rectangle`, `rounded`, `circle`, `line`, `arrow`), `fill` and `outline` from the swatches,
  `description`, and optional `paragraphs` with a `size`, `align`, `ruled`, `start` and `marks` like a text's. The
  words, lines and marks take the colours that suit the fill. A rectangle that runs to the slide's left or right edge
  keeps its words in line with the title, 80 units in. A shape with no words and no description is decorative.
  `stroke` (1 to 16 units) is how thick the outline is drawn, or a line, or an arrow's shaft; without it an outline is
  4 units and a line or an arrow fills its box. `"dashed": true` dashes the outline or the line: something missing, or
  still to come. `direction` (`right`, `left`, `up`, `down`) turns an arrow. A shape less than 96 units across or high
  is a mark: its words sit in its middle. A shape with a description and no words of its own stands for a drawing: the
  shapes and words that lie inside its box. Reading view draws it again, or puts its description in its place
  ([The player](#the-player)).
- **`picture`**: `media`, `fit` (`fill` or `fit`), `focus` (the part kept in view when trimmed, such as `"50% 20%"`),
  `alt`, or `decorative`. Without its own `alt`, a picture uses its media item's description.
- **`button`**: `label`, `style` (`primary` or `secondary`), and `when`, its action rules. A button 110 units or more
  high is a place to press: its label is set large, at its left.
- **`cards`**: reveal cards. `prompt` and two to eight `cards`, each with a `front` and a `back`. Each card is a button
  as large as the card. Pressing it turns the card over, in its own place, and pressing it again turns it back; with
  less movement asked for, it changes sides at once. The words on both sides are set as large as every card has room
  for. Cards stand in a row, or in two rows when there are more than four; in a low box they stand in the columns that
  leave their words most room.
- **`question`**: a practice question (see "Practice").
- **`video`**: `media`, and an optional `poster` picture. Its captions come from the media item.

### Paragraphs and words

A paragraph has a `style` (`heading`, `subheading`, `body`, `list`, `numbered`, `quote`) and `runs`. Paragraphs that
follow one another in a list or numbered style make one list. A run is `text`, with `strong`, `em`, `href` (an `https:`
address, or an address on this site that starts with `/`) or `value` (shows that value's current words in place of
`text`). Authors type three marks, `**bold**`, `*italic*` and `[words](address)`; `parseMarks` and `writeMarks` turn
them into runs and back. The player draws every run as text, never as markup. Links open in a new tab and say so.

## Panels and dialogs

A panel has `id`, `name`, `kind` (`panel` or `dialog`), `heading` (its `h2`), `area`, `objects` and optional
`narration`. A button opens it with the `show-panel` action. Its frame is drawn around the `area`, so an object as
large as the area fits it exactly.

- A **panel** opens beside the button that opened it. In reading view it sits directly after that button.
- A **dialog** is modal in slide view: the rest of the page cannot be reached while it is open. In reading view it
  opens in place, like a panel.
- When either opens, the focus moves to its heading. Close, or Esc, closes it and returns the focus to the button.
- A panel with narration offers "Play narration for this part". Objects in a panel cannot be timed.

## Buttons and actions

A button's `when` is a list of rules. Each rule has `then`, a list of actions run in order; `onlyIf`, a condition;
and `otherwise`, the actions run when the condition does not hold. Conditions are read before any action runs, so a
button's own actions never change which rule applies.

| Action | Does |
| --- | --- |
| `show-panel` `panel` | Opens a panel or dialog on this slide. |
| `close-panel` | Closes the open panel. |
| `go-to` `slide` | Goes to `next`, `previous` or a slide's id. A jump offers "Back to" the slide it came from. `previous` means the slide the learner came from. |
| `show` `object` | Shows an object that started hidden. |
| `change-look` `object` `look` | Changes an object to one of its looks, or back to `normal`. |
| `set-value` `value` `to` | Sets a value. |
| `add-to-value` `value` `amount` | Adds to a number value. |
| `switch-value` `value` | Turns a yes-no value over. |
| `play-narration` | Plays the slide's narration. |
| `download` `file` | Gives the learner one of the course's `downloads`, by its id. |

A condition is `{ "all": [...] }` or `{ "any": [...] }` of tests:

- `{ "value": id, "is": "equal" | "not-equal" | "at-least" | "at-most", "to": ... }`
- `{ "object": id, "was": "selected" }`, `{ "panel": id, "was": "opened" }`, `{ "slide": id, "was": "viewed" }`

A button whose rules open a panel, show an object or go to a slide shows "Viewed", in words, once used. A reveal card
shows "Viewed" once turned.

### Values

A value has `id`, `name`, `type` (`yes-no`, `number`, `text`) and `start`. Values last for one visit only: they are
never saved, so a learner who comes back starts from the values' start. Three values are built in and need no entry:
`slidenumber`, `slidecount` and `slidesviewed`.

### Looks

A look has `id` and `name`, and one of: `label` (a button), `paragraphs` (a text or shape), or `media` and `alt` (a
picture). An action changes an object's look; the look lasts for the visit.

## Practice

Practice is always optional. Nothing is scored, nothing is locked, and Next is always there.

- `choose-one`: `prompt`, two to eight `choices`, at most one marked `fits`, each with its `feedback`.
- `choose-all`: the same, with any number that fit; `sayHowMany` adds "Choose two.", and so on.
- `sort`: `prompt`, two to four `groups`, and two to twelve `items`, each with its `group` and optional `feedback`.

"Check my answer" shows each choice's feedback in place, under the choice. "Show the answer" shows what fits. The
learner's answers are never saved and never sent.

What is asked is navy on light blue, the answers are white, and what is chosen turns navy. On the slide, a question 880
units or more wide has two layouts:

- A `choose-one` or `choose-all` question stands beside its answers, with its buttons under it. The answers share the
  height, and feedback opens inside the row it is about.
- A `sort` is a table: a row for each statement, a column for each group, and one round button where they meet. After
  "Check my answer" the places say "Fits", "Does not fit" and "Belongs here".

A narrower question, and every question in reading view, is one column. The player sets the words as large as they fit
with the longest feedback open, never below 24 units, so checking an answer moves nothing and keeps the slide in view.
A question with more words than that opens in reading view, and the builder's check says so.

## Narration

| Field | What it holds |
| --- | --- |
| `media` | The recording (MP3 or M4A). Absent while it is still to be recorded. |
| `script` | The exact words spoken, paragraphs separated by a blank line. It is also the transcript, under "Slide text". |
| `sayAs` | How to say it, for narration made by a speech service. Never shown. |
| `captions` | A captions media item: a WebVTT file, or cues kept in the course. |
| `captionsChecked` | The author listened and checked the captions against the recording. |
| `note` | What a transcript reader should know that is not speech, such as music. |

The script is split into sentences (`splitSentences`). `captionsFromScript` makes cues from a script and the
recording's length, spread by characters, two lines of at most 42 characters. `sentenceStarts` finds when each
sentence starts, from the captions when they are there. An object with `cue: n` appears when sentence n starts, while
the narration plays in slide view; paused, never played, or in reading view, every object shows.

Narration never plays until the learner chooses it: "Begin with narration" on the start slide, Play, or the setting
"Play narration when each slide opens".

## Media

| Field | What it holds |
| --- | --- |
| `id`, `kind` | `picture`, `audio`, `video`, `captions` or `document`. |
| `src` | `/path` (a file the application serves) or `bucket:<sha256>.<ext>` (an uploaded file). Captions kept as cues need none. |
| `type`, `bytes` | The file's type, such as `audio/mpeg`, and its size. |
| `width`, `height`, `seconds` | Pictures' and videos' size; recordings' length. |
| `alt`, `decorative` | A picture's description, which every use starts from, or that it is decorative. |
| `transcript` | Audio or video used outside narration: its words, one entry for each paragraph. |
| `captions` | A video's captions. |
| `title`, `credit` | A document's title ("Planning sheet"), and a credit line. |
| `cues` | Captions kept in the course: `start`, `end`, `text`. |

The learner's copy carries every captions file as cues, so captions work when a web copy is opened from a folder,
where browsers refuse to load caption files.

## Reading order and accessibility

Reading order is the one order in which the keyboard, screen readers, reading view and "Slide text" meet a slide's
objects. The player puts objects in the page in that order, so tab order and visual order stay matched.

- The automatic order runs top to bottom, then left to right; tops within 24 units count as one row.
- A panel's objects come directly after the first button that opens it.
- Decorative pictures and shapes, and objects marked `"reading": "skip"`, are left out and hidden from screen readers.
- An author's own `readingOrder` must list every object that is read on the slide, including objects in panels,
  exactly once. The check names what is missing, extra or repeated.

Every slide has one `h1`; panels have `h2`. Every colour pair the look puts words on meets WCAG 2.1 AA, and a test
holds it to that.

## The rules the checks hold

Beyond the shape of each field, `checkSlideFile` refuses a course when:

- an id is used twice, does not fit the pattern (8 to 16 small letters and numbers, starting with a letter), or is one
  the player keeps for itself (`previous` and the built-in values);
- a box reaches outside the stage, or an object in a panel reaches outside its panel's area;
- a slide has more than one title object, or a title object sits in a panel;
- an action or condition names a panel, object, slide or value that is not there, or a value of the wrong type;
- a choose-one question has more than one choice that fits, or a sort item names a group the question does not have;
- a media item is missing, is the wrong kind for its use, or has no file; cues are kept by anything but captions;
- narration's captions are marked checked when there are none, or an object's cue is beyond the script's sentences or
  on a slide with no narration;
- two slides share a number, a number is not below `nextNumber`, or every slide is extra;
- a button is less than 66 units tall, or text is set below 24 units;
- a custom reading order is incomplete.

`tests/fixtures/slides/invalid/` holds one course for each rule, and `expected.json` the words each message holds.

## Versions

`format` is always `"slide-course"` and `version` is 1. When a later version changes the format in a way older files
do not fit, it raises `VERSION` in `schema.ts` and adds one step to `UPGRADES` in `migrate.ts`. Files are brought up
to date one step at a time when opened, then checked.

A field that may be left out does not raise the version: every older file still fits. `application` was added that
way. A file without it opens as it was, is for One DSD, and is written again as the very text it was. A file that
holds it is refused by a copy of the Slide builder made before the field was there, in the format's own words (`"application"
is not a field of the slide course format`), because every object in the format is strict. A course for One DSD
leaves the field out, so its file opens in every copy.

## The player

One page draws one slide at a time, from `window.SLIDE_COURSE` (the learner's copy: no author notes, no "say as"
words, every file's address the one the page can load). The same page and the same objects serve two views:

- **Slide view:** the 16:9 stage, as large as the window's height allows, up to 1920 CSS pixels wide.
- **Reading view:** one column, objects in reading order, text at least 16 pixels. It opens when the space is
  narrower than 854 pixels, when the learner chooses it, when text is set above 100% in Settings, or when a slide's
  words would not fit the stage.

Reading view keeps the look of the slide. Nothing has to be set for it, and nothing in a course file is about it:

- The slide's background, its title bar and the fields of colour under its words stay. Words that stood on a field
  stand on a band of that colour, from edge to edge of the column, and all words start at the left.
- A picture is shown whole, even where the slide trims it. One that reaches the slide's edge runs from edge to edge of
  the column; pictures less than 320 units wide share a row.
- A drawing (a shape with a `description` and no words) is drawn again at the column's width, on the field under it.
  One that runs from edge to edge of the slide runs from edge to edge of the column too. Its words are at least three
  quarters as large as the text around it, and at least 13.5 pixels. A label over an outline has clear ground around
  it, so no line runs into its letters. Where the drawing has no room for words that large, its description stands
  there instead, as a line of text. So write descriptions that can stand on their own.
- Ruled, numbered and marked rows keep their lines, numbers and marks. A thin line parts texts of one kind that follow
  each other, and quieter words stay close to the louder line they belong to.
- Decorative shapes and pictures that belong to no drawing are left out.
- A word is parted at the end of a line only where it is wider than the column, as a long one can be on a small phone
  with text at 200%.
- A button 110 units or more high is as wide as the words. Reveal cards, and the groups of a sort question, stand side
  by side where the column has room, and one under the other where it does not.

Around the slide: Contents (every slide, by section, with "Viewed"), Settings (text size, reading view, narration on
each slide, captions and their size, less motion), More (downloads and links, and the narration of every slide as
text), and Slide text (this slide's script). Previous, Next and Contents are always there and never disabled.

A file learners take away is saved under its title, with a hyphen for each space: "Equity Analysis Planning Sheet" is
saved as `Equity-Analysis-Planning-Sheet.docx`. In a package it is kept under that name too (`downloads/<name>`, in
plain letters and digits, with a number where two would be the same), because a browser that opens the course from a
folder saves a file under the name it has there. Every other file is at `media/<id>`. A browser that shows a PDF and
does not save it opens it in a tab of its own, so the course is never replaced.

The start slide shows the course's title, summary and time, offers to begin with or without narration, and, when there
is saved progress, "Welcome back. Continue at slide n, title." with "Continue" and "Start from the beginning". After the
last slide, the end page says the learner has reached the end, lists any main-path slides not yet opened, and offers
"Back to the last slide".

Narration: Play or Pause, Restart, a Position slider that is read as times, and the caption band under the slide.
"Show everything now" shows any timed object at once.

`SlidePlayer.drawSlide(container, slide, options)` draws one slide on its own into a container, for the slide
editor's preview; `SlidePlayer.newVisit(course)` gives it a fresh visit to draw against.

## Keeping progress

What is kept is small and says nothing about answers or values: the slide the learner is on, which slides they have
viewed, which buttons and cards show "Viewed", and where they stopped in recordings.

- **Web copy and the One DSD page:** this browser's storage, under `slides:<course id>`.
- **SCORM 1.2:** through `browser/course-copy/scorm.ts`, the same layer the lesson courses use, unchanged.
  `cmi.core.lesson_location` is the slide's id. `cmi.suspend_data` is `{"v":1,"seen":...,"marks":...,"places":...}`:
  `seen` is a bit list of viewed slides by permanent number, six to a character, always kept; `marks` and `places`
  are added only while the whole stays under 4,096 characters. A course of 600 slides needs about 120 characters.
- The course is **completed** once every slide on the main path has been viewed. Extra slides are not needed. No
  score, interactions or objectives are ever sent.
- In a learning system, the header has "Exit course"; leaving keeps the learner's place. When the package is opened
  outside a learning system, a notice says the learning system is not recording progress.

## Importing a script

`node scripts/slides/import-script.ts <lesson.json>... --out <course.slides.json> --report <report.md>` turns a
slide-by-slide script, in the shape the Equity Analysis Toolkit's slide version was written in, into a course:

- one section for each lesson, one slide for each script slide, in order;
- `narration` becomes the script, word for word, and `say_as` becomes `sayAs`;
- kinds take designs: `title` → Title, `content` → Title and text, `photo` → Text and picture (with a place for the
  picture), `summary` → Summary, `practice` → Practice; any other kind → Title and text, noted in the report;
- the short `on_screen` lines become the slide's words, leaving out the title and "Optional practice"; lines starting
  "1." become a numbered list;
- multiple choice becomes a question (the answer that fits is read from feedback starting "Right", "Correct", "Yes" or
  "Exactly", or from the script's note), sorting becomes a sort question, and flip cards become reveal cards;
- a recording named in `reuse_audio` is used when the file is in `public/`, with captions made from the script;
- every field with no place on a slide (`visual`, `note`, `source_blocks`, practice that cannot be placed, a recording
  not found, and anything else) is kept word for word in the slide's author note and listed in the report.

## Adding a kind of object

1. Describe it in `slideObject` in `lib/slides/schema.ts`, with `...common`, and add its name to `OBJECT_KINDS`. Add
   any rule that reaches across the course to `placeObject` in `checkCourse`.
2. Say whether it is read in `isReachable` (`lib/slides/reading-order.ts`).
3. Draw it in `fillObject` in `browser/slide-player/app.ts`, with its reading-view rules in
   `public/slide-player/style.css`. Put any words the player adds in `wording.ts`.
4. Add it to the example course (`tests/fixtures/slides/example.slides.json`) and add a course the checks refuse to
   `tests/fixtures/slides/invalid/`. The format test fails until the example uses every kind.
5. Run `npx tsc --noEmit`, `node scripts/browser/build.mjs --typecheck`, `npx vitest run tests/slides-*.test.ts` and
   `node scripts/slides/check-player.mjs`.
