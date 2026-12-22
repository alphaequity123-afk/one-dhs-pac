# Course Builder, part by part

This is the reference for the builder itself: what each screen and each part does, and where its code is. It is for
whoever changes Course Builder.

- For a person who uses Course Builder (what it is, where courses are kept, publishing, installing, updating and
  removing it), read [COURSE-BUILDER.md](COURSE-BUILDER.md).
- For the application around the builder (the window, the files on disk, the bridge, the installer and the tests),
  read [COURSE-BUILDER-DESKTOP.md](COURSE-BUILDER-DESKTOP.md).

Course Builder is an application of its own on the author's computer. It is not a page of One DSD or One DHS: neither
website has a builder page, a preview address or a course data address. A course says which of the two applications
it is for, and what is published carries that application's header.

A course is the format in `docs/COURSE-FORMAT.md` (`lib/courses/schema.ts`). The builder edits that format and adds
nothing to it.

| Part | Where |
| --- | --- |
| The page | `desktop/renderer/index.tsx`, with `components/course-builder/builder.css` |
| The screens | `components/course-builder/` (`builder.tsx` with the Publish dialog, `courses.tsx` for Your courses and versions, `dialogs.tsx`, `outline.tsx`, `lesson-editor.tsx`, `fields.tsx`, `own-files.tsx` for Files and adding a file, `paste-box.tsx`, `find.tsx`, `notes.tsx`, `review.tsx` for a copy for review) |
| Your courses, their versions and their own files: what a store must do, with the stores kept in memory and in a browser | `lib/courses/builder/store.ts` |
| The same, kept as files in the courses folder | `desktop/main/store.ts`, reached through `desktop/renderer/host.ts` |
| What the builder asks of the application it runs in | `lib/courses/builder/host.ts` |
| Where courses are kept, and About | `components/course-builder/application.tsx` |
| Own files: names, kinds, reading a course file's files, a recording's length, a PDF's pages | `lib/courses/builder/in-file.ts` |
| Readying a file the author adds (a photograph made into WebP) | `lib/courses/builder/prepare.ts` |
| Publishing: the two packages, made in the application | `lib/courses/builder/publish.ts`, with `lib/courses/engine/packages.ts` |
| The working copy and every change an author can make | `lib/courses/builder/draft.ts` |
| Undo and Redo, each step named | `lib/courses/builder/history.ts` |
| Starting patterns for lessons and courses | `lib/courses/builder/patterns.ts` |
| Reading pasted text | `lib/courses/builder/paste.ts` |
| Find and replace | `lib/courses/builder/find.ts` |
| Notes for authors, and bringing in a returned copy's notes | `lib/courses/builder/notes.ts` |
| The block library: each kind's name, its one-line description, the parts an author writes, and Find a block | `lib/courses/builder/kinds.ts` |
| Tables: adding, moving and removing rows and columns, spreadsheet paste, reading an amount ("45%") | `lib/courses/builder/tables.ts` |
| Practice conversations: steps, where each choice goes, and the steps no choice reaches or that have no way out | `lib/courses/builder/conversation.ts` |
| The checks list | `lib/courses/builder/checks.ts` |
| Block backgrounds: colors, the style the player is given, and reading a course file | `lib/courses/builder/look.ts` |
| The preview page | `lib/courses/builder/preview.ts`, written to `preview.html` by `desktop/scripts/build.mjs` |
| Pictures and recordings to choose from | `lib/courses/builder/media.ts` |
| Tests | `tests/course-builder.test.ts`, `tests/course-store.test.ts`, `tests/course-builder-courses.test.ts`, `tests/course-builder-files.test.ts`, `tests/course-builder-writing.test.ts`, `tests/course-builder-screens.test.ts`, `tests/course-builder-fixes.test.ts`, `tests/course-builder-a11y.test.ts`, `tests/course-blocks.test.ts` (with the sample course in `tests/course-sample.ts`) |

## The course is always valid

Every change goes through `apply` in `draft.ts`. It makes the change on a copy and keeps it only when the course
still fits the format; otherwise nothing changes and the author is told why. New blocks and lessons arrive with
starter words, so they fit the format from the first moment. The checks list then reports a block that still has its
starter words.

A course that is opened is kept as written: fields in their order, and parts the builder does not edit carried
through (the Equity Analysis Toolkit course's worksheet questions). Opening that course and saving it gives back the
same course. The tests hold this.

## The course file

The builder saves and opens one file:

```json
{ "format": "course-builder", "version": 2, "id": "course-…", "course": { }, "look": { "backgrounds": { "<lesson id>": ["white", "navy"] } },
  "notes": { "<lesson id>": { "lesson": [ ], "blocks": [[ ], [{ "id": "note-…", "text": "Shorten this.", "by": "Sam", "time": 1800000000000 }]] } },
  "review": { "of": "course-…", "name": "Sam" },
  "media": { "team-meeting-fed53ccf.webp": { "type": "image/webp", "name": "Team meeting.jpg", "data": "<base64>" } } }
```

`id` says which course in Your courses the file belongs to, so opening it again can tell it is the same course. A file
without one, or a course on its own, opens as a new course. The file's name comes from the course title
(`meeting-a-new-colleague.course.json`).

`course` is a course in the format, exactly as `data/courses/*.json` holds one, with its short title and cover
photograph. `look` holds what the format has no place for: a background for each block of a lesson (`white`, `blue`
for #D3E5F3, `navy` for #003865), listed only for lessons that use one. The builder also opens a course on its own,
without the wrapper. Course files saved before the format had a cover kept the cover in `look`; opening one moves it
into the course.

`notes` holds the notes for authors, beside the course and never inside it: for each lesson that has any, the notes
on the lesson and a list for each block by its place. `review` is there only in a copy for review (below). Neither
reaches the web copy or the TrainLink file. A file without them, or with a note the builder cannot read, opens with
the notes it can read.

`media` holds the author's own files that the course uses, each by its name in the course, with its kind (`type`),
the name it had on the author's computer (`name`) and its bytes in base64 (`data`). The course names each one as
`/course-media/in-file/<name>`. A file nothing in the course uses is left out of the course file. A version 1 file has no
`media` and opens as before.

`absent` lists own files the course names that were not kept with the course when the file was saved (a file taken
out of the courses folder by hand, for example). The application says which; the file opens again, and the checks
list where each one is used, to add it again. Opening a file stops, with a plain message and nothing added, when the
course names a file the course file neither holds nor lists in `absent`, or when the file holds a kind of file a course
cannot hold.

The course file is written in parts, one for each file, and saved as one file, so a course with large files never has
to be one long piece of text in memory.

## The outline: sections and their lessons

The course details page shows the outline as one list: each section's name, with its lessons beneath it in order. A
section's lessons stay together, and the sections come in the order of the learner's menu. `apply` keeps that rule:
a change that would split a section's lessons, or leave a section without a lesson, is refused with the reason. A
course opened from a file that does not keep the rule opens as it is, and the checks list names each place that
breaks it ("Sections and their lessons") without changing anything. The Equity Analysis Toolkit course keeps it.

- **Lessons.** Each lesson has Open lesson, Move up, Move down, Duplicate and Delete, and a Move to list that names
  each place by position and the lesson before it ("Position 5, after “Who to ask”"). Moving a lesson past a
  section's name moves it into that section. Duplicate puts a copy just below, titled "… (copy)", with its blocks,
  backgrounds and notes; its photograph blocks wait for photographs of their own, and recordings still to make get
  addresses of their own. A lesson's own page can also move it into another section.
- **Adding.** "Add a lesson here" sits at the top and end of each section and between lessons; "Add a section here"
  sits between lessons, and the new section takes that lesson and the ones after it in its section. "Add a section at
  the end" asks for the new section's first lesson too.
- **Sections.** Each section can be renamed, moved up or down with its lessons, or removed; a removed section's
  lessons join the section before it (or after it, for the first).

Each of these is one step for Undo, and is announced with where the lesson or section is now.

## Starting patterns

Add a lesson can start blank or from a pattern. A pattern's new words are starter words: the checks list names each
one until it is replaced.

| Pattern | What it starts with |
| --- | --- |
| Opening | Text, what a person will be able to do after the lesson as a numbered list, and a key message |
| Worked example | A team example with a question, and a note |
| Practice | Two questions with feedback and a sorting activity: a person can try them or move on, and nothing is scored |
| Apply it at work | Text, numbered steps and a download; a link to the analysis tool only when the course already uses it |
| Closing | The course outcomes, a key message, and "Sources and further reading" made from the course's sources |

Your courses offers two course patterns under "Start from a pattern": "Short course: three lessons" (Opening, a lesson
to write, Closing) and "Practice course" (Opening, Worked example, Practice, Apply it at work, Closing).

## Pasting text

"Start a lesson from pasted text" (in Add a lesson) and "Paste text" (in Add a block) read text pasted from a document
or a web page: the formatting the clipboard carries when there is some, plain text otherwise. Headings, paragraphs
and lists are kept word for word. The author picks what to make: Text, Numbered list, Panels, Tabs, Steps, Flip cards
or Sorting cards, and sees what it will make before anything is added ("4 panels, each with a heading"). Pictures are
not brought in: each is listed, and Text leaves a photograph block waiting for it. The blocks arrive in one step.

In any list in the builder (outcomes, paragraphs, points, cards), pasting several lines into one item makes one item
for each line, in one step, and says so ("Made 4 points from the pasted lines").

## Find and replace

Find and replace searches the course details, section names, lesson titles, every block's words, transcripts and
photograph descriptions. It leaves file and link addresses alone, and the parts the builder carries through without
editing. Matches are grouped by lesson and block, each with the words around it, Go to (which opens the place and
selects the words), and Replace. Replace all is one step for Undo. Match case and Whole words narrow the search; the
number of matches is announced as it changes. After Replace, focus moves to the match that now has that number (or the
one before it), and after Replace all, to the Find field.

On a screen narrower than 900 pixels, the list of lessons beside the editor becomes a "Go to" list with an **Open**
button: choosing in the list changes nothing until Open is pressed, so the arrow keys move through it freely.

## Change to

A block whose parts carry over to another kind has a Change to list: Panels, Tabs and Steps between each other; Text,
Numbered list and Bulleted list; Key message, Quotation and Note; Picture, whole and Picture beside words; Bar chart
and Line chart. It lists only those kinds, and says before the change what will not carry over (a heading inside a
tab, a smaller heading size, who said a quotation, the words beside a picture) and what arrives with starter words.
Numbered list and Bulleted list change into each other with every point kept. The change is one step for Undo.

## The blocks for this program's learning

Add a block lists each kind under its group (Words; Pictures and sound; Tables, charts and timelines; Things to open;
Questions and activities; Moving on), each with a one-line description. With more than 25 kinds, **Find a block**
sits at the top: it narrows the list to the kinds whose name or description has the words typed (or, when none has,
to a group of that name), and says how many match ("2 kinds of block match “chart”."). What each kind holds and how
the player draws it is in [COURSE-FORMAT.md](COURSE-FORMAT.md).

- **Text** can be a heading on its own, and its heading can be the smaller size. The checks list warns when a smaller
  heading comes before any main heading in a lesson.
- **Key message** and **Quotation** have a Look: a bar, between lines, or on a panel. A quotation can have a second
  line under the name (a role) and a portrait: one of the program's portraits or the author's own picture.
- **Table**: a caption; column headings, each with Move left, Move right and Remove; rows, each with Move up, Move down
  and Remove; Add a column and Add a row. Every cell has a label ("Row 2, County"). Pasting cells copied from a
  spreadsheet into a cell fills the table from there, adding rows and columns as needed, in one step. "The first column names each row" is a box to tick, which makes those cells row headings. The checks name an empty heading or cell, and a table of one column (which
  reads better as a list).
- **Bar chart** and **Line chart**: a caption, an optional unit, and values, each with a label and an amount. An amount
  typed as "45%" or "$1,200" keeps its unit. The checks name more than 12 values, a value with no label, and values
  in different units.
- **Picture, whole** and **Picture beside words**: a photograph shown whole, never trimmed, so there is no part to keep
  in view; a caption and a credit. Both count in the rule that a photograph is used once in a course.
- **Timeline**: events with a date, a title, words and an optional picture, each with Move up and Move down. Pasting
  several lines into a title makes an event for each line.
- **Divider**: a plain line, or with a part name a heading "Part 2: …", numbered through the lesson; "Start numbering
  again" starts at Part 1.
- **Download**: Word, PDF, Excel, PowerPoint or plain text. Pages are asked for a Word document and counted for a PDF;
  for the others the link shows the file's size.
- **Practice conversation**: its steps as a list, each with who speaks, an optional portrait, what they say and two or
  three choices. Each choice has the response a person sees, and a list for what happens next: "Go to step 2: Program
  lead", or "End the conversation, with a closing message". Removing a step turns the choices that went to it into
  endings. The checks name a step no choice reaches, and steps whose choices only go round each other with no way to
  end. In the course a person can try every choice and start again; nothing is scored and nothing has to be done
  before moving on.

## Several blocks at once

"Select blocks" puts a labelled box on each block of the lesson ("Select block 3, Sorting"). The selected blocks can
then be moved to a place in the lesson or to the end of another lesson, given one background, duplicated, or deleted
(Delete asks first and says how many). A lesson keeps at least one block. Each is one step for Undo. A single block
also has "Move to another lesson".

## Undo, Redo and keyboard shortcuts

Each change is one step, named when it is undone or redone ("Undone: block 3, Sorting, deleted."), and focus moves to
the place that changed. Typing in one field is one step, not one for each letter.

| Keys | What they do |
| --- | --- |
| Ctrl+Z (Command+Z on a Mac) | Undo |
| Ctrl+Shift+Z (Command+Shift+Z), or Ctrl+Y | Redo |

The shortcuts work when focus is outside a text field. In a text field, the field's own undo works on the words
being typed. Every change has a button too, and nothing needs dragging.

## Notes for authors and a copy for review

Any lesson or block can have notes for authors: questions, things to check, ideas. They are kept in the course file
beside the course (`notes`, above), never inside it, so the web copy, the TrainLink file and the exporter never carry
them, and learners never see them. The Notes view lists open and resolved notes by lesson and block, each with Go to,
Resolve (or Reopen) and Remove; the toolbar shows how many are open.

"Download a copy for review" gives a course file marked for review (`review.of` names the course it copies). Opened in
the builder, it starts in review mode: the words are shown and cannot be edited, the preview and the checks work, and
notes can be added on any lesson or block, with an optional "Name shown on your notes". The reviewer downloads the
course file and sends it back.

"Bring in notes from a returned copy" adds the returned copy's notes to the course. A note finds its lesson by the
lesson's id, and its block by the block's place and words. A note whose block has changed is put on its lesson,
saying so ("This note was on block 3, which has changed."). Notes already in the course are not added twice. Bringing
notes in is one step for Undo. Only the notes are taken from the returned copy, so it opens without the photographs
and recordings it names.

A new note can be up to 5,000 characters; a longer one is refused, saying how long it is. A note in a course file is
never left out for its length: a name or a "This note was on…" line longer than the builder writes is shortened.

## From the course file to the web copy and the SCORM file

The course export ([COURSE-ENGINE.md](COURSE-ENGINE.md)) takes the course file as it is:

```
npm run course:export -- path/to/<name>.course.json
```

It checks the course against the format and the backgrounds against its lessons, and writes `<name>-web.zip` and
`<name>-scorm12.zip`, with the author's own files inside both. The builder's Publish dialog (below) makes the same two
files in the application, from the same code; for the same course they hold the same files, byte for byte.

The player draws the backgrounds itself when a page gives it the look (`window.COURSE_LOOK`), with `backgroundCss()`
from `look.ts` as their style. The preview gives the player the look in the same way, so a course has the same
backgrounds and cover in the preview, the web copy and the SCORM file. A course with no colored block is exported
exactly as a course on its own.

## Your own photographs, recordings and files

An author can use the photographs, recordings and documents that come with Course Builder, or add their own. Each is
kept with the course, in the courses folder, and goes inside the course file and both packages. Nothing is sent
anywhere.

- **Add your own photograph** (a Photograph block, and the course's cover photograph): JPEG, PNG or WebP. The
  application makes it into one WebP picture, at most 2,560 pixels wide, and keeps that. A photograph is placed only with a description: a dialog asks "Write a description of the photograph for
  people who cannot see it." and places it once there are words. The course keeps it as a single-size picture
  (`{ src, alt, width, height, focus? }`, see [COURSE-FORMAT.md](COURSE-FORMAT.md)), which the player draws as one
  `<img>`.
- **Add your own recording** (a Recording block, a spoken introduction, the main points read aloud): MP3 or M4A. Its
  length is read from the file, and the first transcript paragraph is opened for its words.
- **Add your own file** (a Download block): Word, PDF, Excel, PowerPoint or plain text. A PDF's pages are counted; for
  a Word document the builder asks for the number of pages; for the others the link shows the file's size. The title
  starts as the file's name, without its ending.
- **Add your own picture** (a portrait in a Quotation or a practice conversation): the same as a photograph, made into
  one WebP picture. A quotation's portrait needs no description, because the name beside it says who it is.

A file may be up to 20 MB. Once a course's own files come to more than 200 MB, the builder says that the course file
and the packages will be large. A file that would take them past 300 MB is not added, and the builder says why: past
that, the course file may be too large to save and open again. Each file's name in the course is made from its own name and the start of a fingerprint
of its bytes (`team-meeting-fed53ccf.webp`), so a changed file is a new name. Each button has its own visible label,
and what happened is said in the status line.

Photographs, recordings and files that are already kept with the course can be chosen again in any block that takes
that kind: own photographs are listed above the program photographs, own recordings in the list of recordings, and own
documents in their own list.

The checks list looks at own files as at any other:

- a photograph with no description, a description under 12 characters, one that is the file's name, or one that
  starts "Image of", "Picture of" or "Photo of";
- a transcript that looks short for its recording ("The transcript looks short for a 3-minute recording");
- a download whose title is still the file's name;
- a file kept with the course that nothing uses ("Remove unused files", in Files, takes them away).

A new lesson's spoken introduction, and a new photograph, recording or download block, start with an address under
`/course-media/to-add/`; the checks list names each one, a copy of a photograph block waits for a photograph of its
own, and the length of a recording that is still to be made is estimated from its words. An address that is still to
be added, or an own file that is not kept with the course, stops publishing until it is put right.

## Files

The Files view lists, in three parts:

- **In this course**: every file kept with the course, with a small picture of it, its kind and size, and where it is
  used. Each place has **Go to**. Each file has **Replace** (a new file takes its place everywhere it is used; the
  descriptions and transcripts stay, to be checked) and, when nothing uses it, **Remove**. **Remove unused files**
  removes every file nothing uses, after a question. A file that Undo or Redo can bring back into the course, or that
  a kept version uses, is not offered for removal, and the view says why. A cover set to show no photograph keeps its
  photograph for when it is shown again, so that file is in use.
- **Program photographs**: the photographs that come with Course Builder, and where this course uses them.
- **From your other courses**: files kept with the author's other courses. **Use in this course** keeps a copy with
  this course, to choose in a block.

Every button names its file for a screen reader ("Replace Team meeting.jpg", "Use in this course: Cover.png"). The
view works by keyboard alone, and says what happened in its status line.

## Publish

Publish opens with the checks. Anything that stops publishing (an address still to be added, a file that does
not come with Course Builder, an own file not kept with the course, lesson ids a learning system cannot keep) is listed first, each
with **Go to**; the other checks are counted, with **Open the checks**. The dialog says how completion works:
"Completed when a person has finished every lesson. No score is sent." and "In TrainLink, set the course to be
complete when its status is completed, with no mastery score."

The course is checked as `npm run course:export` checks it: the Equity Analysis Toolkit course with its worksheets and
the table that ties the analysis tool to its lessons, any other course on its own. A course that carries a part no
package can hold stops publishing, and the check says to make a copy, which leaves that part out. As on the command
line, a link in the Toolkit course to its own page in the application opens the course overview inside the package
(`homeFor` in `lib/courses/schema.ts`).

It has three buttons: **Publish**, **Choose another folder** and **Download the course file**. Publish waits, with
the reason shown, while something stops publishing or while the packages are being made. Publishing reads the player's
files from the application itself, adds the course and its own files, zips them (`lib/courses/builder/publish.ts`,
using the same code as `npm run course:export`), and writes three files into one folder: `<name>-web.zip`,
`<name>-scorm12.zip` and `<name>.course.json`. The folder is `Published`, then the course's name, inside the courses
folder; Choose another folder asks for one in the system's own window. The dialog then lists the three files, each
with its size and what it is for, and **Open the folder** shows them in the file manager. Both packages carry the
header of the application the course is for: One DSD, Disability Services Division, or One DHS, People, Access and
Culture. The web copy opens by unzipping it and double-clicking `index.html`. When a package cannot be made or a file
cannot be written, the dialog says so in a sentence and what to try next, never in the system's own words.

## The preview

The preview is the application's own player (`public/equity-toolkit-player/`), with its page, style and script as they
are, given the course being written and its look. The author's own files are given to it from the courses folder, as `blob:`
addresses, so the preview shows them before anything is published. The player draws the cover, the short title and the
block backgrounds. Around it the preview page says in the window's title that it is a preview, leaves out the links to
the application's other parts, and keeps the player's progress in memory so a preview never changes a person's own
place in the published course. The player moves focus to itself when it draws; the preview page holds that back until
somebody uses it, so it never interrupts an author who is typing.

The same page measures contrast: for a lesson with a colored block, the builder draws it off screen, opens
everything a block can hide, and reports any words below 4.5 to 1 (3 to 1 for large words).

## Your courses

The builder opens at Your courses: every course kept in the courses folder, the one changed last first. Each has a heading,
its number of lessons, when it last changed, and "Changed since you last downloaded the course file" when that is so.
Its buttons are Open, Download the course file, Make a copy, Versions and Delete; each one names the course for a
screen reader.

There are three ways to add a course, and none takes another course's place:

- **Start a new course** with a title.
- **Open a course file.** The file is added as a course. When its `id` is one a kept course has, the author chooses
  "Keep both" (the file becomes a new course) or "Replace the kept one" (the kept course is kept as a version first).
- **Open the Equity Analysis Toolkit course.** A copy of the course that comes with the application is added. The
  course in `data/courses/` stays as it is.

**Make a copy** asks for the copy's title, "<title> (copy)" to begin with. A title that cannot be used is said in the
dialog, beside the field. The copy has its own `id` and file name and
keeps the lessons, their ids and their backgrounds. It leaves out the parts the builder does not edit (for the Toolkit
course: the full analysis worksheet, the adapted scan worksheet, and the table that ties each step of the analysis
tool to a lesson) and says which it left out. **Delete** asks first, naming the course and how many versions go with
it. **Close this course** goes back to Your courses and keeps everything, without a question.

Every question is a `<dialog>` named by its heading that gives focus back to the button that opened it. What happens
is said in the status line; while a panel is open, in the panel's own status line, since the rest of the page is set
aside.

## Versions

A version is a course as it was at one time. Each course's Versions panel can keep one now, with a name or without,
and lists each kept version: its name (or "Kept automatically" and why), the date and time, and its lessons and
blocks. Each version can be restored, downloaded as a course file, or deleted.

Versions are also kept automatically: before a restore, before "Replace the kept one", the first time a course
changes each day (the course as it was before that day's changes), and when the kept course was changed from
somewhere else while it was open. Up to 20 automatic versions are kept for each course, the oldest
going first, never the one being restored; versions with a name stay until they are deleted. A restore keeps the
course as it was as a version first, and "Undo the restore" brings that back.

## The change marker

"Changed since you last downloaded the course file" shows beside Download the course file while a course is open, in
the Publish dialog, and on Your courses. Downloading the course file keeps a fingerprint of the file (SHA-256 of its
text, or a shorter fingerprint where the page has no secure context); the marker shows while the course's file would
differ from that. A course that was never downloaded shows no marker.

## Where courses are kept

As ordinary files in a folder on the author's computer: `Course Builder` inside Documents, unless the author moves it
([COURSE-BUILDER-DESKTOP.md](COURSE-BUILDER-DESKTOP.md) has the layout and why a crash cannot lose a course). A course
is kept a moment after each change, when it is closed, and before the window closes. Nothing is sent anywhere.

An author's own files are kept beside the course rather than inside it, so a change to the words does not rewrite
them; they are copied with Make a copy, removed with the course, and written into the course file when it is
downloaded or published. Download the course file to keep a copy or to move a course to another computer.

The bottom of Your courses shows the folder, with **Open the courses folder** and **Where courses are kept**, which
can move the courses to another place. It asks first, says what it will do, and says what it did.

When the disk refuses a write for want of room, or has little room left, the builder says so: make room on the disk,
or delete versions or courses no longer needed.

`lib/courses/builder/store.ts` still holds the stores that keep courses in memory and in a browser (IndexedDB, or one
course in local storage). The application does not use the browser ones; they stay tested, and the folder store is
held to the same expectations as the memory store.
