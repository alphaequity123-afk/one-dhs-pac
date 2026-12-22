# Slide courses: publishing without a server, and the slide course file

This is the part of the slide builder's packaging that needs no website and no desktop application: code that takes a
course and a way to read its files and gives back files to write. Course Builder on a person's own computer calls it;
so can a page or a script. The website's own packaging is unchanged and still makes its downloads the way it did.

| Part | Where |
| --- | --- |
| Publishing: the check, the slide numbers, the three files | `lib/slides/publish.ts` |
| The slide course file: its parts, and writing one | `lib/slides/course-file.ts` |
| Opening a slide course file from someone else | `lib/slides/open-course-file.ts` |
| The zip writer (`zip`, `zipAsync`, `zipStream`, `inPieces`) | `scripts/courses/package/zip.ts` |
| The strict zip reader (`openZip`) | `scripts/courses/package/unzip.ts`; Node's inflate for it in `node-tools.ts` |
| The two packages as lists of files | `scripts/courses/package/slides.ts` (`slidePackages`, `slidePackageSources`) |
| Tests | `tests/slides-desktop-publish.test.ts`, `tests/slides-course-file.test.ts`, `tests/slides-zip-stream.test.ts`, `tests/course-unzip.test.ts`; hostile zips are made by `tests/zip-raw.ts` |

## Publishing

`publishSlideCourse` does what the website does in three places (the versions handler, the store, the downloads), in
one call with nothing of the website in it:

1. It runs the check. Anything marked "stops publishing" stops it, in the check's own words, and no file is read.
2. It keeps each slide's number from the versions published before, so a learner's saved place stays with its slide.
3. It gives the version's text, to be kept first, and then the files, each made only when its bytes are asked for:
   the web copy, the TrainLink file (SCORM 1.2) and the course file.

Whoever calls it hands over the course, the earlier versions, the version number, `read` (the bytes of one of the
course's files), `fixed` (the bytes of one of the player's own files, by its address in `SLIDE_KIT`), and the
compression to use. Nothing is fetched and nothing needs Node.

- **The same bytes.** With Node's compression, the web copy and the TrainLink file are byte for byte what the website's
  download and `npm run course:export` give for the same course and version. `tests/slides-desktop-publish.test.ts`
  compares all three. In a page the compression is the browser's own, so the zips hold the same files with different
  packed bytes.
- **One file at a time.** Every file is read once to be checked, then read again when a zip reaches it. A file read
  again must have the length and CRC-32 of its first reading, or the zip stops with a sentence and what was written
  must be discarded. Each zip is handed over in pieces of 4 MB (`PIECE_BYTES`).
- **The author's own files** are named by their SHA-256 (`bucket:<sha256>.<ending>`). Each is checked against its name
  at the first reading. A file that is not there, or is not the file its name says, stops publishing and is listed.
- **The application.** `application: "dsd"` or `"dhs"` sets the words in the header and the address the package's
  links open. One DSD when nothing is said. A slide course does not say which application it is for: the slide format
  has no field for it, so the caller says.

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

A course file that is written must open again. So the course file is left out of a publish, with notes that say why,
when the course names an added file of a kind it cannot hold (video, for now), a file over 64 MB, more than 2,048 MB
of added files together, or more than 4,095 of them. The two packages are still made.

### Opening one from someone else

`openCourseFile` refuses by default. It reads and checks every file before it hands anything back, and it never uses
a name from the zip as a path: each media file comes back under `<sha256>.<ending>`, and the SHA-256 is worked out
from the bytes. Every refusal is one sentence that starts "This course file cannot be opened."

It refuses everything the zip reader refuses (below), and also:

- a zip with no `course.slides.json`, or with anything that is not the course or a `media/<sha256>.<ending>` file
  with a listed ending;
- a media file that is packed rather than kept as it is, so no small file can swell when it is written out;
- a course over 64 MB (before it is unpacked), a course that is not text, or one that does not fit the slide course
  format; up to eight problems are listed in the format's own words. Those words quote the course's titles and names,
  so each line is cleared of control characters and direction marks and cut to 240 characters before it is shown;
- a course that names an added file that is not in the zip, or a zip that holds a file the course does not name;
- a media file whose SHA-256 is not the one in its name, whose first bytes are not the kind its ending says, that is
  empty, that is over its kind's limit (picture 15 MB, recording 60 MB, captions 1 MB, document 25 MB), or that the
  course uses as another kind or type than it is.

Each file is checked again every time it is read after opening, in case the file on disk has changed.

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
differ only by capital letters; a name that is both a file and a folder; a locked file; any method but stored and
deflate; a file written without its sizes in front; extra fields and notes; links and anything but an ordinary file. A
file's unpacked size and checksum are checked when it is read, and the inflate stops at the listed size.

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

## Memory: what was measured

Measured in Node 22 on a machine with 16 GB, with stand-in recordings (bytes that do not pack, as a recording's do
not), the largest 60 MB, which is the most one recording may be. "Peak" is the most memory the process held at any
moment (its resident set). The process held about 100 MB before publishing began.

| Course | How | Peak |
| --- | --- | --- |
| 400 MB of recordings, on disk, every zip written to disk | one file at a time | 390 to 452 MB over five runs |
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
- Not measured: publishing inside the desktop application, where a page uses the browser's compression and the bytes
  cross to the main process to be written. That belongs with the wiring.

## Checking the packages

`scripts/slides/check-packages.mjs` exports a course itself and takes both packages through a browser. The packages
`lib/slides/publish.ts` makes are the same bytes as the export's, which the tests prove. To take a ready zip from the
desktop application through the same check, the script needs a way to be handed zips instead of exporting; it has
none yet.
