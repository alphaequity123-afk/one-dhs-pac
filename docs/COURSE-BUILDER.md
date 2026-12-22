# Course builder

Where a course is written: `/learn/course-builder`. It is a first version. Nothing links to it yet.

A course is the format in `docs/COURSE-FORMAT.md` (`lib/courses/schema.ts`). The builder edits that format and adds
nothing to it.

| Part | Where |
| --- | --- |
| The page | `app/learn/course-builder/page.tsx`, `builder.css` |
| The screens | `components/course-builder/` (`builder.tsx`, `outline.tsx`, `lesson-editor.tsx`, `fields.tsx`) |
| The working copy and every change an author can make | `lib/courses/builder/draft.ts` |
| The block library: each kind's name and the parts an author writes | `lib/courses/builder/kinds.ts` |
| The checks list | `lib/courses/builder/checks.ts` |
| Block backgrounds: colours, the style the player is given, and reading a course file | `lib/courses/builder/look.ts` |
| The preview page | `lib/courses/builder/preview.ts`, `app/learn/course-builder/preview/route.ts` |
| Pictures and recordings to choose from | `lib/courses/builder/media.ts` |
| Tests | `tests/course-builder.test.ts` |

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
{ "format": "course-builder", "version": 1, "course": { }, "look": { "backgrounds": { "<lesson id>": ["white", "navy"] } } }
```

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

## Where drafts are kept

In the browser, a moment after each change, under `course-builder-draft-v1`. Download the course file to keep a copy
or to move it to another computer. Where drafts live later is the owner's decision.
