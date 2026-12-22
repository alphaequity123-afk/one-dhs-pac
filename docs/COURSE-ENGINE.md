# The course engine

A course is written once, as data. The course engine makes three things from it:

| What | Where it is used |
| --- | --- |
| The page in the application | One DSD, such as `/learn/equity-toolkit` |
| A web copy, `<course>-web.zip` | Anywhere: unzip it and double-click `index.html`, or put the folder on any website |
| A SCORM 1.2 file, `<course>-scorm12.zip` | TrainLink, or another learning system |

All three use the same player, so a change to the player or to a lesson reaches all of them.

## Export a course

```
npm run course:export -- equity-analysis-toolkit
```

The name is the course's file in `data/courses/`, without `.json`. A course written in the course builder is exported
from the file the builder saved:

```
npm run course:export -- path/to/<name>.course.json
```

Both zips are written to `dist/courses/`, which is not kept in git, named after the course (`<name>`). The course is
checked first: if something is missing or does not fit the format, the export stops and says what and where.

A course file from the builder also holds block backgrounds. They come through to both packages: the page loads
`course-copy/look.js`, which gives the player the backgrounds, and `course-copy/look.css`, their style. The builder's
preview gives the player the same two things, so the course looks the same in all three. A course with no coloured
block is exported exactly as a course on its own.

To take the exported course in a browser from start to finish, and check it for accessibility:

```
node scripts/courses/check-packages.mjs equity-analysis-toolkit
```

For a course file from the builder, give the same `<name>`. This needs Playwright, axe-core and `unzip`; the top of
the script says how to point to them. It opens the SCORM file
with a small stand-in for a learning system. **That is not TrainLink.** Try each new package on a TrainLink test course
before people use it.

## Add a course

1. Write `data/courses/<course>.json` in the course format ([COURSE-FORMAT.md](COURSE-FORMAT.md)). Use small letters,
   numbers and hyphens in the file's name. Give every lesson an `id` and never change it afterwards: it is how a
   learning system knows which lessons a person finished.
2. Put its recordings, photographs and downloads in a folder under `public/`.
3. Export it. Nothing else needs to change.

To show the course in the application as well, add it to `COURSES` in `scripts/courses/build.ts` and give it a page.

## When a lesson is finished

A lesson is finished once a person has viewed it: when the end of the lesson comes onto the screen (also at once,
for a lesson shorter than the screen), or when they move on with the button at its foot. Nothing in a lesson has to
be done first, and nothing is scored.

- The button at the foot of a lesson reads **Next lesson**, and **Back to the course overview** on the last lesson.
- **Mark lesson complete** at the top of a lesson stays as a mark a person can set or undo. A lesson they marked as
  not finished is not finished again by viewing it during the same visit; moving on with the button at its foot still
  finishes it. On a later visit, viewing it finishes it again.
- This is the same in the application, the web copy and the SCORM file (`browser/equity-toolkit-player/app.ts`).

## What the SCORM file does

- The first launch marks the course incomplete. Finishing every lesson, by viewing it, marks it completed. It sends
  no score.
- It keeps the current lesson, the finished lessons and the time spent, and opens at the same lesson next time. The
  place in each recording is kept while there is room.
- A completed course stays completed, whatever a person does on a later visit.
- **Exit course** saves and ends the visit. Closing the window does the same.
- If the learning system does not answer, a message says that progress is not being recorded. With no learning system,
  the course works as a web copy and keeps progress in the browser.
- Worksheet responses are too long for a learning system. They stay in the browser on that computer, apart for each
  learner.

In TrainLink, set the course to be complete when its status is completed, with no mastery score.

| Part | Where |
| --- | --- |
| Exporter | `scripts/courses/export.ts`, `scripts/courses/package/` |
| Block backgrounds and reading a builder's course file | `lib/courses/builder/look.ts` |
| SCORM 1.2 and saving | `browser/course-copy/scorm.ts`, `browser/course-copy/copy.ts` |
| Player | `browser/equity-toolkit-player/app.ts` |
| Tests | `tests/course-export.test.ts`, `tests/course-scorm.test.ts`, `tests/course-copy.test.ts`, `tests/course-look.test.ts`; the player run in a stand-in page: `tests/course-player-page.ts` |

## Writing a course

Courses are written in the course builder, `/learn/course-builder` ([COURSE-BUILDER.md](COURSE-BUILDER.md)). It keeps
several courses and their versions in the author's browser, and saves each as a course file; the export takes that file
as it is (above).

Still to decide:

- Who may write a course, who reviews it and who may publish it.
- Whether each course carries the One DSD header, or some carry One DHS.
