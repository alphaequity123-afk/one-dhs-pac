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

The name is the course's file in `data/courses/`, without `.json`. Both zips are written to `dist/courses/`, which is
not kept in git. The course is checked first: if something is missing or does not fit the format, the export stops and
says what and where.

To take the exported course in a browser from start to finish, and check it for accessibility:

```
node scripts/courses/check-packages.mjs equity-analysis-toolkit
```

This needs Playwright, axe-core and `unzip`; the top of the script says how to point to them. It opens the SCORM file
with a small stand-in for a learning system. **That is not TrainLink.** Try each new package on a TrainLink test course
before people use it.

## Add a course

1. Write `data/courses/<course>.json` in the course format ([COURSE-FORMAT.md](COURSE-FORMAT.md)). Use small letters,
   numbers and hyphens in the file's name. Give every lesson an `id` and never change it afterwards: it is how a
   learning system knows which lessons a person finished.
2. Put its recordings, photographs and downloads in a folder under `public/`.
3. Export it. Nothing else needs to change.

To show the course in the application as well, add it to `COURSES` in `scripts/courses/build.ts` and give it a page.

## What the SCORM file does

- The first launch marks the course incomplete. Finishing every lesson marks it completed. It sends no score.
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
| SCORM 1.2 and saving | `browser/course-copy/scorm.ts`, `browser/course-copy/copy.ts` |
| Player | `browser/equity-toolkit-player/app.ts` |
| Tests | `tests/course-export.test.ts`, `tests/course-scorm.test.ts`, `tests/course-copy.test.ts` |

## Proposal: the screens for writing a course

Not built. What an author would see, in order:

1. **Courses.** A list of courses, each with its state: draft, in review or published. Start a new one or copy one.
2. **About the course.** Title, summary, what people will learn, and the cover picture with its description.
3. **Outline.** Sections and lessons. Add, rename and reorder them.
4. **Lesson.** The lesson as learners see it. Add a block from a short list, such as text, photograph, flip cards,
   steps, sorting or question, and type in place. Upload a recording and its transcript together.
5. **Check.** A list of what still needs attention, such as a missing transcript or picture description. Each item
   opens the place to fix it.
6. **Review.** A link for a reviewer to read the course and leave comments beside each block.
7. **Publish.** Show it in the application, download the web copy, or download the SCORM file.

Needed from the owner before this starts:

- A name for the engine, and the look of these screens.
- Who may write a course, who reviews it and who may publish it.
- Whether every course needs a spoken introduction. The format requires one for each lesson today.
- Whether each course carries the One DSD header, or some carry One DHS.
- The first course to write with it.
