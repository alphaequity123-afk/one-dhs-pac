# Slide courses: publishing without a server, and the slide course file

This is the part of the slide builder's packaging that needs no website and no desktop application: code that takes a
course and a way to read its files and gives back files to write. Slide Builder on a person's own computer calls it;
so can a page or a script. The website's own packaging is unchanged and still makes its downloads the way it did.

| Part | Where |
| --- | --- |
| Publishing: the check, the slide numbers, the three files | `lib/slides/publish.ts` |
| The slide course file: its parts, and writing one | `lib/slides/course-file.ts` |
| Opening a slide course file from someone else | `lib/slides/open-course-file.ts` |
| Packing a course written for the website (`npm run course:pack`) | `scripts/courses/pack.ts` |
| The zip writer (`zip`, `zipAsync`, `zipStream`, `inPieces`) | `scripts/courses/package/zip.ts` |
| The strict zip reader (`openZip`) | `scripts/courses/package/unzip.ts`; Node's inflate for it in `node-tools.ts` |
| The two packages as lists of files | `scripts/courses/package/slides.ts` (`slidePackages`, `slidePackageSources`) |
| Tests | `tests/slides-desktop-publish.test.ts`, `tests/slides-course-file.test.ts`, `tests/slides-course-file-never-throws.test.ts`, `tests/slides-course-pack.test.ts`, `tests/slides-package-limits.test.ts`, `tests/slides-zip-stream.test.ts`, `tests/course-unzip.test.ts`; hostile zips are made by `tests/zip-raw.ts`, and the tests read files through `tests/slides-course-reader.ts` |

All three modules under `lib/slides/` here load with nothing from Node, so they run in a page as well as in a
process: `tests/slides-desktop-publish.test.ts` follows every file each one loads.

**Show every sentence as text.** The sentences these functions give back for a person (a refusal, a problem, a note)
quote the course and its files, which can come from someone else. They are cleared of control characters, marks that
turn the direction of text, characters that cannot be seen and piles of accents, and cut short (`tidy` in
`lib/slides/course-file.ts`), but they can still hold `<` and `&`. Put them on a page as text, never as markup.

## Publishing

`publishSlideCourse` does what the website does in three places (the versions handler, the store, the downloads), in
one call with nothing of the website in it:

1. It runs the check. Anything marked "stops publishing" stops it, in the check's own words, and no file is read.
2. It keeps each slide's number from the versions published before, so a learner's saved place stays with its slide.
3. It gives the version's text, to be kept first, and then the files, each made only when its bytes are asked for:
   the web copy, the TrainLink file (SCORM 1.2) and the course file.

Whoever calls it hands over the course, the earlier versions, the version number, `read` (the bytes of one of the
course's files), `applicationFiles` (the list of the application's own files a course may name), `fixed` (the bytes
of one of the player's own files, by its address in `SLIDE_KIT`), and the compression to use. Nothing is fetched and
nothing needs Node.

- **A course's paths are only names.** A course can come from someone else and can name any path at all, such as
  `/../../Documents/letter.pdf`. `read` is asked only for the course's own files (`bucket:<sha256>.<ending>`) and for
  paths in `applicationFiles`. A course that names any other path is not published: the result is
  `{ stage: "files", outside: [...] }` and nothing is read. A path must also be plain (`plainPath`): `/folder/name.ext`
  in letters, numbers, dots, hyphens, underscores, `@`, `+` and `~`, with no `..`, backslash, drive letter, `%`, `//`,
  part that starts or ends with a dot, or name Windows keeps for a device. With no list, a course may name only files
  that were added to it. The reader an application gives should still keep to its own folders, as `readMediaFile` in
  `lib/slides/media-files.ts` does; that is the one reader in the repository, and the tests use it.
- **Earlier versions.** Each is handed over as it was kept, or as the text it was kept as. When one cannot be read,
  publishing stops with `{ stage: "earlier" }`: without every earlier version a slide could be given a number another
  slide had. The version number is a whole number from 1 to 100,000 (`MOST_VERSIONS`) above the count of earlier
  versions; anything else throws a `RangeError`.

- **The same bytes.** With Node's compression, the web copy and the TrainLink file are byte for byte what the website's
  download and `npm run course:export` give for the same course and version. `tests/slides-desktop-publish.test.ts`
  compares all three. In a page the compression is the browser's own, so the zips hold the same files with different
  packed bytes.
- **One file at a time.** Every file is read once to be checked, then read again when a zip reaches it. A file read
  again must have the length and CRC-32 of its first reading, or the zip stops with a sentence and what was written
  must be discarded. Each zip is handed over in pieces of 4 MB (`PIECE_BYTES`).
- **The author's own files** are named by their SHA-256 (`bucket:<sha256>.<ending>`). Each is checked against its name
  at the first reading. A file that is not there, or is not the file its name says, stops publishing and is listed.
- **The application.** Both packages carry the header of the application the course names in its own `application`
  field ([SLIDE-FORMAT.md](SLIDE-FORMAT.md)), and their links open at that application's address: One DSD,
  Disability Services Division, when the course names none, or One DHS, People, Access and Culture. The caller may
  say otherwise with `application: "dsd"` or `"dhs"`; that changes the two packages and nothing else, and the kept
  version and the course file still hold the course's own word. The packager does the same: `slidePackages` and
  `slidePackageSources` follow the course unless they are given a `site`. The two applications, with their words and
  addresses, are in `lib/slides/applications.ts`.

`packageVersion` gives the two packages of a version that was already kept, without the check. `courseFile` gives the
course file alone; a course need not pass the check to be kept that way.

## The slide course file

One zip a person can keep, send and open on another computer, named `<short name>.slide-course.zip`:

```
course.slides.json            the course, in the slide course format, written by fileText
media/<sha256>.<ending>       each file the author added, once, kept as it is and not packed
```

The endings are the forms the Slide builder keeps an added file in: `webp`, `jpg`, `png`, `avif`, `mp3`, `m4a`, `vtt`,
`pdf`, `docx`, `xlsx`, `pptx`. Files the application already has (a `/path` in the course) are not in it. Unzipped, it
is what the command line takes, and gives the same packages:

```
npm run course:export -- course.slides.json --media media
```

A course file that is written must open again. The writer applies the opener's rules, from the same functions in
`lib/slides/course-file.ts`, to the course and to each of its files before it says a course file was made. So the
course file is left out of a publish, with notes that say why, when:

- the course names an added file of a kind a course file cannot hold (video, for now);
- an added file is empty, is not the kind of file its name's ending says, is larger than its kind may be (picture
  15 MB, recording 60 MB, captions 1 MB, document 25 MB), or is used by the course as another kind or type than it is;
- there are more than 4,095 added files, or more than 2,048 MB of them together;
- the course's text is over 8 MB, or the course holds more than a course file's room (`COURSE_ROOM`, below).

The two packages are still made. The course's text is packed, unless it is so even that it would pack to less than a
two-hundredth of itself; the reader refuses a file that grows back by more than 200 times, so such a text is kept as
it is. A course whose short name is one Windows keeps for a device (`nul`, `con`) is named
`course-<short name>.slide-course.zip`.

### Packing a course written for the website

A course written for the website names its files by where the website keeps them, such as
`/equity-toolkit-player/photos/lesson-01-2560.webp`. A person's own computer has none of those files, so the course has
to arrive there with them inside it. This command makes that course file:

```
npm run course:pack -- <course>.slides.json <public folder> <name>.slide-course.zip
```

For example:

```
npm run course:pack -- docs/slide-courses/clear-team-check-ins.slides.json public dist/courses/clear-team-check-ins.slide-course.zip
```

Each `/path` in the course's media list is read from the public folder and becomes the course's own file, named
`bucket:<sha256>.<ending>`, with the size it has. The cover, pictures, narration, captions and downloads all name items
in that list, so all of them follow. The command prints where the course file is, its size, and how many slides and
files it found when it opened it again. The same course and files give the same bytes every time.

These stay as they are:

- every word, and every slide's number;
- captions kept as words in the course, which have no file;
- links in the text: one that starts with `/` still opens a page or a file on the website;
- the player's own files (`SLIDE_KIT`), which every copy of the application has.

The command stops, gives each reason in a sentence, and writes nothing, when:

- a path leads outside the public folder, by `..` or by a link in it;
- a file is not there, is not what its name's ending says, or breaks another of the rules above;
- the course names a file that was added to it (`bucket:`), which a public folder does not have;
- the course file does not open again with `openCourseFile`.

A course file already at that name is then left as it was.

### Opening one from someone else

`openCourseFile(source, tools, { applicationFiles, limits })` refuses by default. It reads and checks every file
before it hands anything back, and it never uses a name from the zip or the course as a path: each media file comes
back under `<sha256>.<ending>`, and the SHA-256 is worked out from the bytes. Every refusal is one sentence that
starts "This course file cannot be opened." It does not throw for anything a file holds, or when the bytes cannot be
read.

It refuses everything the zip reader refuses (below), and also:

- a zip with no `course.slides.json`, or with anything that is not the course or a `media/<sha256>.<ending>` file
  with a listed ending;
- a media file that is packed rather than kept as it is, so no small file can swell when it is written out;
- a course over 8 MB (before it is unpacked) or a course that is not text;
- a course that holds more than a course does. This is looked at before the format is checked, one value at a time,
  so a small file made to keep the check busy for minutes or to fill the memory is turned away in milliseconds;
- a course that does not fit the slide course format; up to eight problems are listed in the format's own words, and
  then how many more there are;
- a course that names a path that is not plain or is not in `applicationFiles`, the list of the application's own
  files. With no list, a course may name only the files the course file holds;
- a course that names an added file that is not in the zip, or a zip that holds a file the course does not name;
- a media file whose SHA-256 is not the one in its name, whose first bytes are not the kind its ending says, that is
  empty, that is over its kind's limit (picture 15 MB, recording 60 MB, captions 1 MB, document 25 MB), or that the
  course uses as another kind or type than it is.

| A course's room (`COURSE_ROOM`) | Value |
| --- | --- |
| The course's text | 8 MB |
| One piece of text | 100,000 characters |
| One list, or the fields of one part | 10,000 |
| Values in all (words, numbers, lists, settings) | 300,000 |
| Lists inside lists | 40 deep |

A course of 1,000 full slides is about 3 MB of text and 150,000 values. The heaviest courses tried inside this room
(lists of 10,000 wrong items, 100,000-character scripts made of list numbers and short forms, 10,000 objects on a
slide) took the check under one second and about 230 MB.

The text given back (`text`) is the course's text as a course file is written, made from the course that was checked,
not the text the file held. Each file is checked again every time it is read after opening, in case the file on disk
has changed. A `ByteSource` that fails gives a refusal; one that never answers is not timed out here, so whoever gives
the source decides how long to wait.

### A course on its own

`openCourseText(source, { applicationFiles, limits })` opens the course without a zip around it: the text of
`course.slides.json`, which the slide builder also saves as `<short name>.slides.json`. The course is held to the same
rules, in the same sentences, with one difference: a file it names need not be there, as such a file holds only the
words and the layout. The answer lists each file the course names that is not in `applicationFiles` (`missing`), so
that whoever opens it can say so. An added file is named by its bytes, so once the same file is added to the course
again it is the one the course already names. A path that is not plain is still refused.

### In Slide Builder

`desktop/slides/main/course-file.ts` opens a course file of either kind and adds it to the courses folder as a new
course: under its own id when no course there has it, listed or deleted, and under a new one otherwise. The file is
read in the main process. The files it holds are written first and the course last, so a stop part-way never leaves a
course without its files. A course may name the player's own kit files (`SLIDE_KIT`) and no other path.

`"Slide Builder.exe" --add-course-file <file> <result folder>` does the same with nothing shown, so a course can be in
someone's list before they first open the program (`desktop/slides/main/add-course-file.ts`). It is run as that
person: the course goes into the courses folder their own settings name, or `Documents\Slide Builder`.

- `<result folder>/add-course-file.json` says what happened: `{ "added": true, "title", "id", "notes" }`, or
  `{ "added": false, "problem" }` with the reason in a sentence. The folder is made if it is not there. Until the
  end, that file says the program did not finish, so a result from an earlier time is never read as this one's.
- The program ends with code 0 when the course was added, 1 when it was not, and 2, with no result, when no file or no
  folder is named or the folder cannot be written in. PowerShell does not wait for a program of this kind unless it
  is asked to: `Start-Process -Wait -PassThru`, then `ExitCode`.
- While Slide Builder is open the course is not added, and the open window is left as it is. Someone who starts the
  program in the moment a course is being added gets no window, and has to start it again.
- A file that is added twice is there twice, as it is when a person opens it twice.

`desktop/slides/main/publish.ts` publishes a course as it is kept, and saves one of a version's packages, or the
course as a course file, where the person chooses. All of it runs in the main process, with Node's compression, so the
packages are the website's byte for byte. It keeps to this order:

1. The course kept now must be the one the page has. A course kept again from somewhere else is not published unseen.
2. The check, the versions published before, every file the course names, and the room on the disk. Whatever stops the
   course here, nothing has been kept or written.
3. The version is kept in the course's own folder.
4. The three files are written, a piece at a time, beside the places they go in `Published/<course name>/`. They take
   those places only when all three are whole. If they cannot be written, the version is still kept, what was in the
   folder stays, and the person is told which files are missing and what to do.

Files that earlier versions left in that folder under another short name are not taken away; the person is told of
them. A sentence that names one of the course's own files says the title the person knows it by, or the kind of file
and the slide it is on, in place of the SHA-256 the course has for it (`desktop/slides/main/words.ts`).

## The zip reader's limits

`openZip` opens the plain kind of zip that `zip.ts` writes and refuses everything else before a single file is
unpacked. The limits are in `UNZIP_LIMITS`; a caller can lower them.

| Limit | Value |
| --- | --- |
| Files in one zip | 4,096 |
| One file, unpacked | 64 MB |
| All files together, unpacked | 2,048 MB |
| Growth on unpacking | 200 times |
| A name | 240 bytes |
| The zip itself | under 4 GB; a zip64 file is always refused |

Refused whatever the limits: bytes before the first file, between files, or after the end record (a comment counts);
a split zip; a list of files that disagrees with a file's own header in any field, or that lists one file's bytes
twice; a name with a backslash, a leading slash, a drive letter, `..`, a trailing dot or space, a Windows device name,
or anything but letters, numbers, dots, hyphens and underscores; a folder entry; two files with one name, or names that
differ only by capital letters, or folders that do; a name that is both a file and a folder; a locked file; any method
but stored and deflate; a file written without its sizes in front; extra fields and notes; links, devices, files
marked to run as another user and anything but an ordinary file; a packed file said to be larger packed than a file of
its size can be (more than an eighth larger). A file's unpacked size and checksum are checked when it is read, and the
inflate stops at the listed size. No more of the list of files is read than names of the length allowed could fill.

The bytes come through a `ByteSource` (a length, and any run of bytes), so a large zip is read from disk a piece at a
time. In Node, hand it `NODE_UNZIP` from `scripts/courses/package/node-tools.ts`.

## The zip writer that takes one file at a time

`zipStream(files, tools)` takes a list of files, or anything that hands files over as it goes, and gives the zip in
parts. A file's bytes may be a function, called only when the writer reaches that file. For the same files it gives
exactly the bytes `zip` and `zipAsync` give (`tests/slides-zip-stream.test.ts`, over the packages of both slide courses
in the repository and of the Equity Analysis Toolkit course). `inPieces` regroups the parts into pieces of one size.
A package is still at most 4 GB.

A file may say whether it is stored or deflated (`stored`). Without it the name decides, as before, so every package
that was made before keeps its bytes.

A file that is not handed over as bytes (text, a list of numbers, nothing) is refused in a sentence, as is one file of
4 GB or more. When a writer stops part way, what was written is not a whole zip and must be discarded: some zip
programs will open such a piece without a warning.

The writer takes a few names its own reader refuses: a name Windows keeps for a device, a part that ends in a dot,
a name over 240 bytes, and a name used as both a file and a folder. The packager never makes such names. The writer's
rule is left as it is because the website's packages are checked by it too.

## Memory: what was measured

Measured in Node 22 on a machine with 16 GB, with stand-in recordings (bytes that do not pack, as a recording's do
not), the largest 60 MB, which is the most one recording may be. "Peak" is the most memory the process held at any
moment (its resident set). The process held about 100 MB before publishing began.

| Course | How | Peak |
| --- | --- | --- |
| 400 MB of recordings, on disk, every zip written to disk | one file at a time | 390 to 462 MB over nine runs |
| The same course | every file held, each zip held whole (today's way) | 1,303 MB |
| 200 MB, largest file 60 MB | one file at a time | 340 to 384 MB |
| 400 MB, largest file 20 MB | one file at a time | 271 to 297 MB |
| 400 MB, largest file 5 MB | one file at a time | 158 to 185 MB |
| 1,200 MB, made in memory, zips counted and not kept | one file at a time | 478 MB |
| 2,000 MB, the same way | one file at a time | 452 and 462 MB |
| 3,900 MB, the same way (the course file left out, with its note) | one file at a time | 482 MB |

- The peak follows the largest file, not the size of the course. It is several times the largest file because Node
  frees a large file's memory a little after the code lets go of it; with the collector run before each read, the
  file bytes held at once never passed 120 MB.
- The 400 MB zips written to disk were each read back whole by `unzip -t` with no errors, and the 419 MB course file
  was opened by `openCourseFile` and every file read again (peak 361 MB).
- **Tested ceiling:** 3,900 MB of added files for the two packages (each zip just under its 4 GB limit) and 2,000 MB
  for the course file (its limit is 2,048 MB), in files of up to 60 MB.
- Slide Builder's own publishing (`desktop/slides/main/publish.ts`), run in Node on a course with four recordings of
  50 MB: 2.8 seconds for the version and its three files (700 MB written), a peak of 268 MB, and never more than 38
  milliseconds at a time in which the program could not answer its window. Not measured inside the program itself.

## Checking the packages

`scripts/slides/check-packages.mjs` exports a course itself and takes both packages through a browser. The packages
`lib/slides/publish.ts` makes are the same bytes as the export's, which the tests prove. To take a ready zip from the
desktop application through the same check, the script needs a way to be handed zips instead of exporting; it has
none yet.
