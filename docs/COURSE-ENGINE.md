# The course engine

A course is written once, as data. The course engine makes three things from it:

| What | Where it is used |
| --- | --- |
| The page in the application | One DSD, such as `/learn/equity-toolkit` |
| A web copy, `<course>-web.zip` | Anywhere: unzip it and double-click `index.html`, or put the folder on any website |
| A SCORM 1.2 file, `<course>-scorm12.zip` | TrainLink, or another learning system |

All three use the same player, so a change to the player or to a lesson reaches all of them.

One DHS's Equity Analysis Toolkit page keeps the player as One DHS's release has it. The One DSD course (spoken
introductions, full-width photographs, the planning sheet) changed the shared player, so One DHS is served its own copy
of the files that changed: `public/equity-toolkit-player-dhs/` and `browser/equity-toolkit-player-dhs/`
(`app/learn/equity-toolkit/route.ts`). `tests/equity-toolkit-dhs.test.ts` checks the copy against the release, file by
file. A change meant for One DHS's player is made there.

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

A course file from the builder (version 2) can also hold the author's own photographs, recordings and documents, in
`media`. The course names each as `/course-media/in-file/<name>`, and both packages hold it at that place:
`course-media/in-file/<name>`. The export stops, and says which, when the course names an own file the course file does
not hold, a file of a kind a course cannot hold, or a file that is not in `public/`.

A course file from the builder also holds block backgrounds. They come through to both packages: the page loads
`course-copy/look.js`, which gives the player the backgrounds, and `course-copy/look.css`, their style. The builder's
preview gives the player the same two things, so the course looks the same in all three. A course with no colored
block is exported exactly as a course on its own.

To take the exported course in a browser from start to finish, and check it for accessibility:

```
node scripts/courses/check-packages.mjs equity-analysis-toolkit
```

For a course file from the builder, give the same `<name>`. Packages published from Course Builder are
checked the same way: put them in `dist/courses/` as `<name>-web.zip` and `<name>-scorm12.zip` first. This needs
Playwright, axe-core and `unzip`; the top of the script says how to point to them. It opens the SCORM file with a
small stand-in for a learning system. **That is not TrainLink.** Try each new package on a TrainLink test course
before people use it.

## Publish from the course builder

Course Builder's Publish dialog makes the same two packages on the author's computer and writes them, with the course
file, into one folder ([COURSE-BUILDER.md](COURSE-BUILDER.md) says what each file is for). Both places check a course the same way
(`schemaFor` in `lib/courses/schema.ts`): the Equity Analysis Toolkit course with its worksheets and the table that ties
the analysis tool to its lessons, any other course on its own. Both also keep a link in the Toolkit course to its own
page in the application inside the package, as the course overview (`homeFor`). So the Toolkit course opened in the
builder publishes the same packages as `npm run course:export -- equity-analysis-toolkit`, file for file and byte for
byte, but for one thing: the builder names packages after the course's title, so its `index.html` names the course
`dhs-equity-analysis-toolkit`. There is one packaging code for both places,
`lib/courses/engine/packages.ts`. It needs no Node: whoever calls it hands over the course, its look, the bytes of each
file the course names, and the fixed files every package holds (`KIT`).

| Where | Reads the files from | Zips with |
| --- | --- | --- |
| `npm run course:export` (`scripts/courses/export.ts`) | This repository: `public/`, and the scripts compiled from `browser/` | Node's deflate |
| Publish, in the builder (`lib/courses/builder/publish.ts`) | Course Builder's own copy of the same files, by fetching each address from itself; own files from the courses folder | The browser engine's `CompressionStream` |

Both use `scripts/courses/package/zip.ts`, which takes bytes (`Uint8Array`) and the deflate and CRC-32 to use. For the
same course, the two places make packages that hold the same files, byte for byte (`tests/course-builder-files.test.ts`
holds this for the Equity Analysis Toolkit course). The fixed files a package holds beside the player are kept where
the application serves them: `public/course-copy/copy.css` and the SCORM 1.2 definitions in
`public/course-copy/scorm12/`.

Every package carries the header of the application its course is for: One DSD, Disability Services Division (what a
course is for when it does not say), or One DHS, People, Access and Culture (`application` in
[COURSE-FORMAT.md](COURSE-FORMAT.md)). Links in the package to that application open its public address.

## Slide courses: the second kind of course

The Slide builder (`/manage/slide-builder`, [SLIDE-BUILDER.md](SLIDE-BUILDER.md)) makes a second kind of course: slides
in the slide format ([SLIDE-FORMAT.md](SLIDE-FORMAT.md)), played by the slide player (`browser/slide-player/`) in slide
view or reading view. It is packaged by the same engine, into the same two zips:

```
npm run course:export -- path/to/<file>.slides.json [--media <folder>]...
npm run course:export -- store:<course id>             the newest published version in the course store
npm run course:export -- store:<course id>@<version>   one published version
```

Both zips are written to `dist/courses/` and named after the course's short name: `<short name>-web.zip` and
`<short name>-scorm12.zip`. The course's files are read from each `--media` folder, then `public/`, then the media
bucket (`MEDIA_BUCKET_*`), where an upload is kept as `platform/<sha256>.<ending>`; the export stops, and lists them,
when any is missing. `store:` reads `platform_course_versions` and needs `DATABASE_URL`.

What a slide package shares with a lesson course's, and what is its own:

| Shared | Its own |
| --- | --- |
| `scripts/courses/package/zip.ts` (fixed dates, fixed order: the same course gives the same bytes) | `scripts/courses/package/slides.ts`: the page, the learner's copy of the course and the file list |
| The SCORM 1.2 layer (`browser/course-copy/scorm.ts`) and its manifest and XSDs | The slide player and its scripts (`SLIDE_KIT`) |
| The header of the application the course is for (One DSD when the course names none) | Media at `media/<id>.<ending>`, captions inside the page |

- The manifest's identifier is `course-<course id>`. The course id never changes, so a learning system keeps a person's
  record when a course is published again with slides added, moved or retitled.
- The author's notes on each slide are left out of both packages.
- The page in the application is `/learn/course/<short name>` on One DSD, for the version the owner chooses to show
  ([SLIDE-BUILDER.md](SLIDE-BUILDER.md), "Publish").
- The Slide builder's Publish dialog downloads the same two zips for each published version
  (`lib/slides/server/packages.ts`), built on the server by the same code: byte for byte what the export writes for that
  version, every time.

What the SCORM file of a slide course does:

- The first launch marks the course incomplete. Viewing every slide on the main path marks it completed; slides marked
  extra are not needed. It sends no score, no interactions and no objectives. Practice questions are never scored.
- It keeps the place (the slide's id), the slides viewed and the place in each recording, in under 4,096 characters,
  and offers to continue at that slide next time. A completed course stays completed.
- **Exit course** saves and ends the visit. With no learning system, the course works as a web copy and keeps the place
  in the browser.

To take both packages in a browser from start to finish:

```
node scripts/slides/check-packages.mjs [<file>.slides.json] [--media <folder>]
```

With no course named, it uses the example course in `tests/fixtures/slides/`. It exports the course twice and checks the
bytes match, validates `imsmanifest.xml` against the three XSDs with `xmllint`, looks for author notes in every file,
walks the web copy by keyboard over http and from a file, walks the SCORM file by keyboard in the stand-in learning
system (incomplete at launch, **Exit course** and resume, completed, still completed on a later visit, no score,
interaction or objective calls, the kept data under 4,096 characters), runs axe on every slide of both at 1440 and 390
pixels, and checks there is no sideways scrolling at 320 and 640. `scripts/slides/check-player.mjs` takes the slide
player itself through every kind of object, practice question and narration.

## Add a course from a course file

A course written in the builder can become one of the application's courses:

```
npm run course:add -- path/to/<name>.course.json
```

It writes `data/courses/<name>.json`, puts the course's own files in `public/course-media/<name>/` and changes their
addresses to match, and writes the block backgrounds, if any, to `data/courses/<name>.look.json`, which the export reads
beside the course. It stops, and changes nothing, when `data/courses/<name>.json` or its look is already there, when a
different file of the same name is already in `public/course-media/<name>/`, or when the name is `in-file` or `to-add`.
Then export it with `npm run course:export -- <name>`.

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
| The packages, for the exporter and the builder | `lib/courses/engine/packages.ts`, `scripts/courses/package/zip.ts`; in the builder, `lib/courses/builder/publish.ts` |
| Adding a course from a course file | `scripts/courses/add.ts` |
| Own files in a course file | `lib/courses/builder/in-file.ts` |
| Block backgrounds and reading a builder's course file | `lib/courses/builder/look.ts` |
| SCORM 1.2 and saving | `browser/course-copy/scorm.ts`, `browser/course-copy/copy.ts` |
| Player | `browser/equity-toolkit-player/app.ts` |
| Tests | `tests/course-export.test.ts`, `tests/course-scorm.test.ts`, `tests/course-copy.test.ts`, `tests/course-look.test.ts`, `tests/course-builder-files.test.ts`; the player run in a stand-in page: `tests/course-player-page.ts` |
| Slide courses: packages, the page and the learner's copy | `scripts/courses/package/slides.ts`; in the application, `lib/slides/server/packages.ts` and `lib/slides/server/served.ts` |
| Slide courses: tests and checks | `tests/slides-package.test.ts`, `scripts/slides/check-packages.mjs`, `scripts/slides/check-player.mjs` |
| Slide courses: publishing without a server, the slide course file, the zip reader | `lib/slides/publish.ts`, `lib/slides/course-file.ts`, `lib/slides/open-course-file.ts`, `scripts/courses/package/unzip.ts`; see [SLIDE-COURSE-FILE.md](SLIDE-COURSE-FILE.md) |

## Writing a course

Lesson courses are written in Course Builder, an application of its own on the author's computer
([COURSE-BUILDER.md](COURSE-BUILDER.md) for the person who uses it, [COURSE-BUILDER-REFERENCE.md](COURSE-BUILDER-REFERENCE.md)
for each of its parts, [COURSE-BUILDER-DESKTOP.md](COURSE-BUILDER-DESKTOP.md) for the application around it). Neither
website has a page for writing lesson courses. It keeps several courses, their versions and their own files as files in a
folder, saves each as a course file, and publishes both packages; the export takes the course file as it is (above).

Slide courses are written in the Slide builder ([SLIDE-BUILDER.md](SLIDE-BUILDER.md)). It is still a page of the
website, `/manage/slide-builder`; its screens ask a host for everything outside themselves (`lib/slides/host.ts`), so
that Course Builder can hold them as well.

What is built:

- Courses, sections, lessons and 28 kinds of block, each with a button for every change, Undo and Redo, and
  nothing that needs dragging.
- The author's own photographs, recordings and documents, kept inside the course file, never on a server.
- Your courses, versions, copies, notes for authors and a copy for review.
- The checks, the preview, and Publish: the web copy, the TrainLink file and the course file, written into one folder.
- Keeping work safe: kept a moment after each change and before the window closes, each file written whole or not at
  all; a course file that opens again even when some of its files were not kept.

What is left, and why:

- **Trying each package in TrainLink.** The stand-in learning system in `check-packages.mjs` is not TrainLink, and
  TrainLink's largest accepted upload is not known.
- **The owner's choices below.** Each changes what authors see, so none is made here.
  - Size limits for files kept inside a course: proposed 20 MB per file and a note when a course passes 200 MB.
  - The second line of the One DHS header in packages. It reads "People, Access and Culture", as the One DHS site's
    own header does (`APPLICATIONS` in `lib/courses/engine/packages.ts`).
  - A look for a course that is for neither application: its header words, logo, public address, and what its link
    back to "the application" says. Nothing is built for it.
  - When a SCORM course reports completed: when every lesson is finished (now), or whether authors may choose "most
    lessons".
  - How review works, and whether a reviewer's name is shown on their notes.
  - Whether courses made in the builder get their own page in One DSD or One DHS, or are offered only as web copies
    and TrainLink files. `npm run course:add` brings a course file into the repository, but no page plays an added
    course yet ([COURSE-BUILDER-DESKTOP.md](COURSE-BUILDER-DESKTOP.md)).
  - Cover layouts, block background colors beyond white, light blue and navy, the next kinds of block, courses in other
    languages, and whether drafting help or generated speech is wanted at all (either would need an outside service).
  - A name for the builder and the engine. The plain label "Course builder" is kept.
