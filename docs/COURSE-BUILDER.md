# Course builder

Where a course is written: `/learn/course-builder`. It is a first version. Nothing links to it yet.

A course is the format in `docs/COURSE-FORMAT.md` (`lib/courses/schema.ts`). The builder edits that format and adds
nothing to it.

| Part | Where |
| --- | --- |
| The page | `app/learn/course-builder/page.tsx`, `builder.css` |
| The screens | `components/course-builder/` (`builder.tsx`, `courses.tsx` for Your courses and versions, `dialogs.tsx`, `outline.tsx`, `lesson-editor.tsx`, `fields.tsx`) |
| Your courses and their versions, kept in this browser | `lib/courses/builder/store.ts` |
| The working copy and every change an author can make | `lib/courses/builder/draft.ts` |
| The block library: each kind's name and the parts an author writes | `lib/courses/builder/kinds.ts` |
| The checks list | `lib/courses/builder/checks.ts` |
| Block backgrounds: colours, the style the player is given, and reading a course file | `lib/courses/builder/look.ts` |
| The preview page | `lib/courses/builder/preview.ts`, `app/learn/course-builder/preview/route.ts` |
| Pictures and recordings to choose from | `lib/courses/builder/media.ts` |
| Tests | `tests/course-builder.test.ts`, `tests/course-store.test.ts`, `tests/course-builder-courses.test.ts` |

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
{ "format": "course-builder", "version": 1, "id": "course-…", "course": { }, "look": { "backgrounds": { "<lesson id>": ["white", "navy"] } } }
```

`id` says which course in Your courses the file belongs to, so opening it again can tell it is the same course. A file
without one, or a course on its own, opens as a new course. The file's name comes from the course title
(`meeting-a-new-colleague.course.json`).

`course` is a course in the format, exactly as `data/courses/*.json` holds one, with its short title and cover
photograph. `look` holds what the format has no place for: a background for each block of a lesson (`white`, `blue`
for #D3E5F3, `navy` for #003865), listed only for lessons that use one. The builder also opens a course on its own,
without the wrapper. Course files saved before the format had a cover kept the cover in `look`; opening one moves it
into the course.

## From the course file to the web copy and the SCORM file

The course export ([COURSE-ENGINE.md](COURSE-ENGINE.md)) takes the course file as it is:

```
npm run course:export -- path/to/<name>.course.json
```

It checks the course against the format and the backgrounds against its lessons, and writes `<name>-web.zip` and
`<name>-scorm12.zip`. The player draws the backgrounds itself when a page gives it the look (`window.COURSE_LOOK`),
with `backgroundCss()` from `look.ts` as their style. The preview gives the player the look in the same way, so a
course has the same backgrounds and cover in the preview, the web copy and the SCORM file. A course with no coloured
block is exported exactly as a course on its own.

## Files that are not in the application yet

The builder keeps nothing on the server, so it cannot take in a photograph, a recording or a document. An author
chooses from the files the application already serves. A new lesson's spoken introduction, and a new photograph,
recording or download block, start with an address under `/course-media/to-add/`; the checks list names each one,
a copy of a photograph block waits for a photograph of its own,
and the length of a recording that is still to be made is estimated from its words.

## The preview

The preview is the application's own player (`public/equity-toolkit-player/`), with its page, style and script as
they are, given the course being written and its look. The player draws the cover, the short title and the block
backgrounds. Around it the preview page says in the window's title that it is a preview, leaves out the links to the
application's other parts, and keeps the player's progress in memory so a preview never changes a person's own place
in the published course. The player moves focus to itself when
it draws; the preview page holds that back until somebody uses it, so it never interrupts an author who is typing.

The same page measures contrast: for a lesson with a coloured block, the builder draws it off screen, opens
everything a block can hide, and reports any words below 4.5 to 1 (3 to 1 for large words).

## Your courses

The builder opens at Your courses: every course kept in this browser, the one changed last first. Each has a heading,
its number of lessons, when it last changed, and "Changed since you last downloaded the course file" when that is so.
Its buttons are Open, Download the course file, Make a copy, Versions and Delete; each one names the course for a
screen reader.

There are three ways to add a course, and none takes another course's place:

- **Start a new course** with a title.
- **Open a course file.** The file is added as a course. When its `id` is one a kept course has, the author chooses
  "Keep both" (the file becomes a new course) or "Replace the kept one" (the kept course is kept as a version first).
- **Open the Equity Analysis Toolkit course.** A copy is added. The course in `data/courses/` stays as it is.

**Make a copy** asks for the copy's title, "<title> (copy)" to begin with. The copy has its own `id` and file name and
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

Versions are also kept automatically: before a restore, before "Replace the kept one", and the first time a course
changes each day (the course as it was before that day's changes). Up to 20 automatic versions are kept for each
course, the oldest going first; versions with a name stay until they are deleted. A restore keeps the course as it
was as a version first, and "Undo the restore" brings that back.

## The change marker

"Changed since you last downloaded the course file" shows beside Download the course file while a course is open, in
the Publish dialog, and on Your courses. Downloading the course file keeps a fingerprint of the file (SHA-256 of its
text, or a shorter fingerprint where the page has no secure context); the marker shows while the course's file would
differ from that. A course that was never downloaded shows no marker.

## Where courses are kept

In this browser only (`lib/courses/builder/store.ts`), a moment after each change and when the page is left. Nothing
is sent anywhere. Download the course file to keep a copy or to move a course to another computer.

| Where the page runs | What is kept |
| --- | --- |
| A browser with IndexedDB | Every course and its versions, in the `course-builder` store (`courses` and `versions`). |
| A browser that refuses it (some private windows) | One course, under `course-builder-draft-v1` in local storage. Starting or opening another course asks before it takes that one's place; versions last while the page stays open. |
| A shared device (`useWorkspaceStorage`) | Nothing between visits. The page says so. |

A draft kept by the first version of the builder, under `course-builder-draft-v1`, is moved into Your courses on the
first visit, and the key is removed only once the course is kept. When the browser refuses a write for want of room,
or has less than a tenth of its room left, the builder says so: download the course file, then delete versions or
courses no longer needed.
