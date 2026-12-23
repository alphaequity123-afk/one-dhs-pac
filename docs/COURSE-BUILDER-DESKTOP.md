# Course Builder, the desktop application

Course Builder is an application of its own for a person's computer. It is not a page of One DSD or One DHS. A person
writes a course in it and publishes three files: a web copy, a TrainLink file (SCORM 1.2) and the course file. Those
files can go into One DSD, One DHS or any other place that takes them.

It works with no internet connection and makes no network request at all. It has no account, no update check and
keeps no record of use. Nothing about learners is kept anywhere: the courses it makes are voluntary, with no scores,
no locks and no gates.

This is the engineering note: the application around the builder. The guide for a person who uses Course Builder,
with how it is installed, updated and removed, is [COURSE-BUILDER.md](COURSE-BUILDER.md). What the builder does for an
author, screen by screen (lessons, blocks, checks, the preview, versions, notes), is in
[COURSE-BUILDER-REFERENCE.md](COURSE-BUILDER-REFERENCE.md).

| Part | Where |
| --- | --- |
| The application's own code | `desktop/` (its own `package.json`; Electron 45.8.2, pinned) |
| Main process: window, menu, session rules, starting once | `desktop/main/main.ts` |
| Serving the pages from the application's own scheme | `desktop/main/scheme.ts` |
| The bridge, main side: every call, checked | `desktop/main/bridge.ts`, `desktop/main/validate.ts` |
| The courses folder on disk | `desktop/main/store.ts`, `desktop/main/atomic.ts`, `desktop/main/names.ts` |
| Moving the courses folder | `desktop/main/move.ts` |
| Window size, text size and the folder's place | `desktop/main/settings.ts` |
| The bridge's names and types, shared by both sides | `desktop/shared/bridge.ts` |
| Preload: the only thing a page is given | `desktop/preload/preload.ts` |
| Page side: the store and the host the builder uses | `desktop/renderer/host.ts`, `desktop/renderer/index.tsx` |
| Page side: whatever the Tab key lands on is shown whole | `desktop/renderer/in-sight.ts` |
| The application's check of itself (`--self-check`) | `desktop/main/self-check.ts`, `desktop/renderer/self-check.ts`, `desktop/shared/self-check.ts`, with `desktop/main/zip-read.ts` and `desktop/main/net-record.ts` |
| Installing and removing on Windows | `desktop/windows/install-course-builder.ps1`, `desktop/windows/uninstall-course-builder.ps1` |
| Making the Windows delivery | `desktop/scripts/package.mjs` |
| What the builder asks of the place it runs in | `lib/courses/builder/host.ts` |
| Where courses are kept, and About | `components/course-builder/application.tsx` |
| Building, starting, tests | `desktop/scripts/` |
| Tests | `desktop/tests/unit/`, `desktop/tests/e2e/` |

## Build, start, test

The application's tools are installed in `desktop/` and nowhere else. The websites' install and build never see them.

```
npm ci                       # the repository's own tools, as always
npm ci --prefix desktop      # Electron, esbuild, Playwright and axe-core, for the desktop application only
npm run desktop:build        # writes desktop/dist/
npm run desktop:start        # opens the application from desktop/dist/
npm run desktop:typecheck
npm run desktop:test         # unit tests, then the end-to-end run in the real application
npm run desktop:package      # builds, then writes the Windows delivery into desktop/out/
```

`desktop/dist/` is what an installed copy runs from. It holds `main.cjs`, `preload.cjs`, `package.json`, `icon.png`,
`icon.ico`, `dictionaries/` and `app/`, the pages. `app/` is the whole of what a page can load: `index.html`,
`builder.js`, `builder.css`, `self-check.html`, `self-check.js`, `preview.html` with `preview-before.js`,
`preview-after.js` and `preview.css`, `media.json`, `toolkit-course.json`,
and the course player's fixed files (`equity-toolkit-player/`, `equity-toolkit-additions/`, `course-copy/` and the
Toolkit course's own media). Nothing in `dist/` or `out/` is kept in git.

Only what the application reads is copied in. `desktop/scripts/build.mjs` works out the list: the files every package
holds (`KIT`), each photograph, recording, portrait and document `media.json` offers, and every file the Toolkit course
names. The build stops if one of them is missing. The websites' other pages and their media are left out, which is
what keeps `dist/` to 189 files and about 32 MB. The end-to-end run fails if a page asks the application for a file
that is not there.

`dist/package.json` is written by the build and holds five things: the name, `productName` (Course Builder, which
names the data folder), the version, `main`, and `electronVersion`, the one Electron this copy was built for and
tested on.

The end-to-end run (`desktop/tests/e2e/journey.ts`) starts the real application with Playwright's Electron support.
On Linux with no screen it runs under `xvfb-run`. As root, which is how a container runs, Chromium's own sandbox
cannot start, so the run passes `--no-sandbox` for that run only; the application itself never does. `SHOTS=/folder`
keeps a picture of each screen, and `KEEP=/folder` keeps the three files the run published.

Each step of the run has four minutes, and the few that draw every lesson of a long course, publish it or take it
through the package checker say how much longer they have. A step that takes longer fails and says what the application was doing (its
window, its page's address, whether the page still answers), and the run then closes the application by its process
id if it will not close by itself. This is there because one run, on a computer with no graphics card, stopped
answering in the middle of the larger-text step and would otherwise have waited forever. The cause was not found, and
it did not happen again in the runs that followed.

## One builder, not a copy

The screens are the same components (`components/course-builder/`) and the same code (`lib/courses/`) as before,
bundled by esbuild into static files. There is no Next.js server inside the application.

The builder never asks where it is running. `CourseBuilder` is given a `host` (`BuilderHost` in
`lib/courses/builder/host.ts`): how to open the store, save a file, choose a publish folder, read the player's fixed
files, show the courses folder, plan a move, and listen for the menu. The desktop page makes that host from the bridge
(`desktopHost` in `desktop/renderer/host.ts`) and hands it over. So the builder's code has no test for "desktop" in it,
and nothing in `lib/courses/` or `components/` imports from `desktop/`.

The store the builder uses is the `CourseStore` interface it always used (`lib/courses/builder/store.ts`). The desktop
page gives it one that keeps files in a folder (`folderStore`), and the unit tests run one set of expectations against
both that and the memory store, version pruning included.

## How pages are served

Pages come from the application's own scheme, `course-builder://app/`, registered as standard and secure before the
application is ready. A secure origin is what makes `crypto.subtle`, `blob:` addresses and `CompressionStream` work,
which the builder uses for fingerprints, for the author's own files and for zipping.

`respond()` in `desktop/main/scheme.ts` answers every request:

- Only `GET` and `HEAD`, and only the host `app`.
- The path is refused if it spells a slash, a backslash, a dot or a percent sign in percent form, or holds a hidden
  name, a name ending in a dot or a space, or a character Windows forbids.
- The file is found under `desktop/dist/app` and its real path, links followed, must still be inside that folder.
- `/kept/<course>/<file>` reads an author's own file from the courses folder, by the same rules. Only the kinds of
  file a course can hold are served (a photograph, a recording, a PDF, a Word, Excel or PowerPoint file, plain text),
  each as its own type. A page or a script that someone put among a course's files is not served at all.
- `/chosen/<token>` reads, once, the course file a person just chose in the system's Open window.
- Every answer carries a Content-Security-Policy, `X-Content-Type-Options: nosniff` and no caching.

There are three policies (`PAGE_POLICY`, `PREVIEW_POLICY` and `FILE_POLICY` in `desktop/main/scheme.ts`):

- **The builder's page** may load scripts and styles only from the application itself, with no script written into
  the page and no `eval`; pictures and sound from the application, `blob:` and `data:`; and may connect only to the
  application.
- **The preview page** (`preview.html`) is the course player. Everything it runs is a file of the application: the
  player's own script and style, and the two scripts and one style the builder adds for the preview
  (`preview-before.js`, `preview-after.js` and `preview.css`, written by the build from
  `lib/courses/builder/preview.ts`). Its policy is `script-src 'self'; style-src 'self'`: no script or style written
  into the page, no handler written on a tag, no `eval`, and `connect-src 'none'`. The one allowance is
  `style-src-attr 'unsafe-inline'`, because the player sets a style on single tags where a photograph is cropped. So
  words an author typed, or a course file someone else sent, cannot run as script in the preview. The course is
  handed to the preview by the builder's page, and only the parts of it the course format describes are handed over
  (`forPreview` in `lib/courses/builder/draft.ts`).
- **A file kept with a course, and a course file that was chosen**, are only ever data: `default-src 'none'; sandbox`.
  If one were opened as a page it could run nothing, load nothing, and would have no origin of its own.

A further step was weighed and not taken: drawing the preview in a frame with the `sandbox` attribute and no origin,
talking to the builder only by messages. The preview shows the author's own photographs and recordings by `blob:`
addresses the builder's page makes, and a frame with no origin cannot read those. It would need the files to be
handed over another way. With no script written into the page able to run, the frame of the same origin was kept.

## The session's rules

Set in `desktop/main/main.ts`, and checked by the end-to-end run in the real window:

- Context isolation on, the renderer sandbox on, no Node integration in any page, frame or worker, web security on,
  no `<webview>`.
- Every request that is not the application's own scheme, `blob:`, `data:` or the developer tools is cancelled before
  it starts. The window's own developer tools are off in a packaged copy (`devTools: !app.isPackaged`); see "The
  Electron program is left as it ships" below for what that does not cover.
- The window stays on the builder's page, and a frame inside it may show only the preview or a file the page itself
  made (`blob:`): `mayShow` in `desktop/main/scheme.ts`, asked on `will-navigate` and `will-frame-navigate`. No
  address under `/kept/` or `/chosen/` can be opened as a page, in the window or in a frame. A link to somewhere else
  opens in the person's own browser, and only when its address is `http` or `https`. No new window opens.
- Permissions are refused, except reading and writing the clipboard on the application's own pages. Downloads by the
  browser engine are refused: files are written through the bridge. A download link in the preview therefore saves
  nothing; the preview and the builder's status line both say that it works in the published course.
- Spell check uses the US English dictionary shipped in `desktop/assets/dictionaries/`, placed in the application's
  data folder before start, so the engine never fetches one. The file's name is tied to the Chromium version: see the
  README beside it when Electron is updated.
- Background networking, component updates and reporting are turned off on the command line. There is no automatic
  update and no telemetry.
- The browser engine asks the network for nothing of its own either. Three settings in `desktop/main/main.ts` see to
  that; the first two are read before the engine starts.
  - `no-proxy-server`: no proxy is looked for or used. Windows tells every program to "detect proxy settings
    automatically" unless a person has turned that off, and an engine left to that goes looking as soon as it starts:
    it asks the network's address service for a proxy script, then looks up the name `wpad`. With the switch the
    engine connects directly, whatever the computer's settings or another switch say. Electron applies it to the
    engine's own part and to every session.
  - `host-resolver-rules` set to `MAP * ^NOTFOUND`: no name is looked up. Every name is answered "not found" before
    the engine's resolver or the computer's is asked, so nothing in the engine and nothing a page holds can send a
    name to the network. The application's own address needs no lookup.
  - `app.configureHostResolver({ secureDnsMode: "off", enableBuiltInResolver: false })`, once the application is
    ready: names are never looked up over a secure channel to a public name service, nor by the engine's own resolver.
    The rule above already answers every name; this holds the engine's settings to the same. In Electron 45.8.2 the
    first is already off when the engine starts; the second was found on, in the Linux build, when it was measured.

  `^NOTFOUND` is the word Chromium 156 reads (`net/dns/mapped_host_resolver.cc`). A word the engine does not know is
  taken as a name to send every lookup to, so the end-to-end run proves that a name is not looked up; that step is
  the one to watch when Electron is updated.
- A second start does not open the folder twice: it ends, and the first window comes to the front.

## The bridge

The preload exposes one object, `window.courseBuilderDesktop`, and only to the application's own top page. It holds
functions and nothing else: each sends one named call to the main process and returns its answer.

| Calls | What they do |
| --- | --- |
| `list`, `get`, `put`, `remove` | Courses |
| `listVersions`, `putVersion`, `removeVersion` | A course's kept versions |
| `listFiles`, `putFile`, `removeFile` | An author's own photographs, recordings and documents |
| `room`, `opened` | Room left on the disk; what was tidied when the folder was opened |
| `unread`, `copies`, `keepCopy` | Files in the courses folder that could not be read just now; other copies of a course found beside it, and keeping one as a version |
| `trouble`, `startEmpty`, `useUsual`, `useLast` | Why the courses folder was not opened, and the ways on the person can choose |
| `asidePut`, `asideList`, `asideClear` | A copy of a course that could not be kept, set aside in the application's own data |
| `chooseSave`, `choosePublish` | The system's Save window, or the publish folder; each gives back a grant |
| `writeBegin`, `writeChunk`, `writeEnd`, `writeCancel` | Writing one file into a grant, in pieces |
| `publishedId` | Which course the files in a publish folder belong to, so another course's files are not replaced unasked |
| `where`, `openFolder`, `planMove`, `move` | The courses folder: show it, plan a move, do it, or use a folder that already holds courses |
| `about`, `closeReady`, `closeHeld` | Name and version; "the open course is kept, the window may close"; "it is not kept, keep the window open" |

In the main process every call is accepted only from the window's own top frame at the application's origin, and every
argument is checked in `desktop/main/validate.ts` before anything is done: course ids, version times, file names,
sizes, and the shape of a course record. A request that does not pass is refused in one plain sentence.

A page never names a path. To write outside the courses folder it must hold a grant, a random token the main process
made when the person chose a place in a system window. A grant names one file or one folder, and a write into a folder
grant is checked again to stay inside it. So file writes are confined to the courses folder or to a place the person
just chose.

Errors cross the bridge as plain sentences. A page never sees a path it did not already have or a message from the
operating system. A full disk reaches the builder as the same "no room" message it has always shown.

## The courses folder

By default it is `Course Builder` inside the person's Documents folder. Its place is kept in `settings.json` in the
application's data folder, with the window's size and the text size, and with the folder that was last opened
(`lastFolder`), so a folder that has gone missing is noticed. That file is written like every file here, whole or
not at all. The application waits for a change to it to be written before it ends (the window's place is written as
the window closes), and a start removes an unfinished `settings.json.<twelve letters and digits>.tmp` that an earlier
run left in the data folder, and no other file there (`desktop/main/settings.ts`).

```
Course Builder/
  Courses/
    <course id>/
      course.json            the course as last kept
      versions/<time>.json   each kept version
      files/<name>           the author's own photographs, recordings and documents
      about/<name>.json      what is known about each of those files
      published.json         where the course was last published
  Published/
    <course name>/           the three published files, unless another folder was chosen
```

They are ordinary files. A person can back the folder up, or look inside it, with nothing but the file manager.

### Why a crash cannot lose a course

Every write goes to a new temporary file beside the real one (`<name>.<12 characters>.tmp`), is flushed to the disk, and
is then renamed over the real file (`writeAtomic` in `desktop/main/atomic.ts`). The rename either happens or does not.
A disk that takes only part of what it is handed is handed the rest until all of it is written, and before the rename
the temporary file's size is read back and must be what was written: a file that is short never takes the place of
the last good copy, and the save is refused.
So after a crash or a power cut the real file is the last good copy, whole, and at worst a temporary file is left
over. On the next start, temporary files more than ten minutes old are cleared away and the application says so.

The end-to-end run stops the real application with SIGKILL twenty times while it is saving (typing, a photograph, a
version), at the moment a temporary file appears or at a moment chosen by chance, and reads the disk itself after
each: `course.json` is a whole course, every file kept with the course has its bytes and its description, and every
version reads. A photograph placed and kept between two stops is still in the course after the stops that follow. The
half-made files the stops leave are cleared away at a later start, and the course is then exactly as it was.

Deleting a course writes a marker (`removing`), takes `course.json` away, then removes the folder. On the next start a
delete that was cut short is finished only when the course itself is already gone and the folder holds nothing but
the store's own files. A marker beside a course that still reads is a delete that did not happen: the marker is taken
off and the course stays. Keeping the course or a version takes the marker off too.

Documents is often inside OneDrive, which holds a file for a moment while it copies it. A write, rename or delete
that is refused for that reason is tried again a few times with a short wait (`polite`), and if it still cannot be
done the person is told to wait a moment and try again. Nothing is half-written in the meantime.

Changes to one course are made one at a time, in order, so two saves of the same course cannot cross. When the kept
versions are thinned to make room, the version just written is never one of those removed, whatever the computer's
clock says.

### A save that fails is never shown as kept

Keeping the open course answers whether it was kept (`keepNow` in `components/course-builder/builder.tsx`), and
nothing that puts the working copy away goes ahead on a keep that failed.

- The line under the title says "The changes to this course are not kept yet", with the reason, as an alert. It
  never says "Draft kept" for a write that did not happen.
- The application tries again every fifteen seconds for as long as the course is open.
- **Close this course**, starting another course and opening a course file all stop, and say why. The course stays
  open, and the keyboard is put on **Download the course file**.
- At once, a copy of the course as it is now is set aside in the application's own data folder, away from the courses
  folder: `Courses not kept\<course id>.json` (`asidePut`). It is cleared when the course is kept after all.
- Closing the window or quitting asks first (`leave`). The main process sends `closing` and closes the window only
  when the page answers `closeReady`; the page answers `closeHeld` when the course is not kept, and the window stays.
  The question offers **Stay in Course Builder** (where the keyboard starts), **Try to keep it again**, and
  **Close Course Builder**, which is worded **Close and lose the changes** if the copy could not be set aside either.
  A page that does not answer at all does not hold the window for ever: it has eight seconds in which no call of its
  own is at work, and a file being written is never cut short by that wait.
- At the next start a copy that was set aside is offered back at the top of Your courses: put it back (the course as
  it was kept before becomes a version), save it as a course file, or remove it.

### When the courses folder is not there

The folder is looked at before anything is made in it (`lookAt` in `desktop/main/bridge.ts`). It is made new only
when it never existed, or when the person says so. Otherwise the courses screen shows what happened and the ways on,
and no call that reads or writes courses is answered until one is chosen:

| What was found | What the person is offered |
| --- | --- |
| The folder used last time is not there (a drive not connected, a folder renamed or still syncing) | Look again; choose the folder the courses are in; start with an empty folder there |
| The usual folder is new and empty, and the folder used last time still holds courses (Windows moved Documents, for example into or out of OneDrive) | Keep using the folder used last time; choose a folder; start empty |
| The folder cannot be opened | Try again; choose a folder |
| The folder is inside the folder Course Builder is installed in | Choose a folder (courses are never kept there: an update replaces that folder) |
| A move into the folder did not finish | Keep using the folder the courses were being moved from; choose a folder |

A course whose file cannot be read just now, for example one OneDrive keeps online only while the computer is
offline, is left exactly as it is and named above the list of courses with the reason and **Try again**. It is never
shown as missing or empty, and nothing is written over it. The same holds for a version, and for a list that could
not be read at all. A second copy of a course's file that a sync program left beside it (a "conflicted copy") is
found, named, and can be kept as a version.

### Names that are safe on Windows

Course folders are named by the course's id, which is letters, numbers and hyphens. Published folders and files are
named from the course's title by `safeName` (`desktop/main/names.ts`): characters Windows forbids are taken out, a
trailing dot or space is removed, a device name such as CON or LPT1 is changed, and the name is cut to a length that
leaves room. Two names that differ only in capitals are treated as the same name. A folder a person chooses is refused,
in a sentence, when files inside it would have a path longer than other programs on Windows can open.

### Moving the folder

**Where courses are kept** shows the folder and offers to open it or to move the courses. Nothing moves until the
person has chosen a folder in the system's window, read what will happen, and pressed **Move the courses there**. Each
file is copied, then compared with the original by SHA-256; only when every file has passed does the application
switch to the new folder and remove the old copies. If the chosen folder already holds courses, the application offers
to use that folder and moves nothing.

A move writes a small file first, `Move not finished.txt`, in the folder it is moving into: where the courses are
coming from, and then the name of each file as it is copied. A file that was already in the chosen folder is never
copied over and never listed. If anything fails, only the files on that list are removed, and the courses stay where
they were. If the application is stopped part-way, the next start finds the file: the courses are still whole in the
folder they came from, and the person is told so and goes on from there. Choosing that folder again offers to clear
the listed copies and move again.

The folder chosen is refused, in a sentence, when it is inside the courses folder, holds it, or is the same folder
reached another way. Links are followed first (`realpath`), so a link or a junction that leads back into the courses
folder is seen for what it is. The folder Course Builder is installed in, and any folder inside it, is refused as a
place for courses.

## Opening, saving and publishing

**Open a course file** and **Download the course file** use the system's Open and Save windows.

**Publish** writes three files into `Published/<course name>/` in the courses folder, or into a folder chosen with
**Choose another folder**, and says what each is for:

- `<name>-web.zip`, the web copy: unzip it and open `index.html`, or put its files on any web server.
- `<name>-scorm12.zip`, the TrainLink file (SCORM 1.2): add it to a learning system as it is.
- `<name>.course.json`, the course file: what opens in Course Builder again, with everything in the course. The
  Publish window says plainly that One DSD or One DHS cannot show a course from this file as a page yet (see
  "Bringing a course into a website").

**Open the folder** shows them in the file manager.

The three files are named from the course's title, with accented letters folded to plain ones; a title with no plain
letter or number in it uses the course's id. A publish folder remembers which course its files belong to
(`published.json`). When the folder that would be written to holds another course's files under the same name, the
application asks before anything is replaced.

### Where the player's fixed files come from

A package needs the course player's own files: its page, style, script, font and logo. On the website the builder
fetched them from the application it was part of. Here `desktop/scripts/build.mjs` copies the same files from
`public/` into `desktop/dist/app/`, and the builder fetches them from `course-builder://app/` through the same
function (`fromApplication` in `lib/courses/builder/publish.ts`). The packages are then made by the same code as
`npm run course:export` (`lib/courses/engine/packages.ts`). The end-to-end run publishes a course, makes the packages
again on the command line from the published course file, and compares every file inside them, byte for byte; it does
the same for the Equity Analysis Toolkit course.

## Which application a course is for

A course says which application it is for in its details: One DSD, which is what a course is when it does not say, or
One DHS (`application` in [COURSE-FORMAT.md](COURSE-FORMAT.md)). The preview and both packages follow it: the words in
the header and the public address that links to the application open (`APPLICATIONS` in
`lib/courses/engine/packages.ts`). There is no third look.

## Bringing a course into a website

What it takes today:

1. Publish in Course Builder. Keep the course file, `<name>.course.json`.
2. In a copy of this repository, run `npm run course:add -- path/to/<name>.course.json`. It checks the course and
   writes `data/courses/<name>.json` and the course's own files under `public/course-media/<name>/`; a course with
   block backgrounds also gets `data/courses/<name>.look.json`. Nothing is overwritten.
3. Build and release the website as usual. It then serves the course's own files at `/course-media/<name>/`.

That is as far as it goes. A run of exactly this, with a course written and published by the end-to-end test, showed:

- **One DSD** (`PAC_UNIT=dsd`). The course file is accepted, the build succeeds, and the course's photograph and
  recording are served, byte for byte. No page shows the course: a page plays a course only when the course is listed
  in `COURSES` in `scripts/courses/build.ts` and has a page of its own under `app/`, and today only the Equity
  Analysis Toolkit course does. The website's player itself can play the course: handed the course's data in place of
  the Toolkit's, it drew both lessons, the photograph, the recording (which played) and the question with its
  feedback, with no error.
- **One DHS** (`PAC_UNIT=dhs`). The same repository and the same step, so the course is accepted and its files are
  served there too, and again no page shows it. One DHS keeps its own copy of the player as its release has it
  (`public/equity-toolkit-player-dhs/`), and that copy cannot play a course made in Course Builder: it expects every
  lesson to carry the Toolkit's spoken clips and stops at once without them. A page for such a course on One DHS
  would have to use the shared player, as the published packages do.

So a course gets into a website today only with work in the code. What is missing for a person to do it alone is in
the websites, not in Course Builder: a page that plays any added course by its name, on the shared player, and a way
to add a course file to a website without a build.

The published packages need none of that. The web copy, unzipped onto any web server or opened from a folder, is the
whole course, with the header of the application it is for. The TrainLink file goes into a learning system as it is.

## A small screen and larger text

The smallest screen the application is meant for is 1280 by 720. At 200% text that leaves a page 640 wide and about
345 high. Three things keep it usable by keyboard there:

- When the screen changes, the keyboard is put at the start of the new screen and the start is brought into sight
  (`focusSoon` in `components/course-builder/context.tsx`). Without that, a lesson opened from far down the list of
  lessons showed its middle, because part of the tall screen was already showing and the browser engine saw no need
  to move.
- Whatever the Tab key lands on is shown whole (`desktop/renderer/in-sight.ts`). Left to itself the engine brings only
  the text cursor into sight, which left the lower lines of a field of several lines under the window's edge.
- The page keeps a little room around what it brings into sight (`scroll-padding-block` in
  `desktop/renderer/desktop.css`, `scroll-margin-block` in `components/course-builder/builder.css`).

The end-to-end run sets the window to 1280 by 720 and the text to 200%, then checks on every screen that nothing runs
off the side or is cut off, that each screen opens at its start, and that each of 60 controls in a lesson is in sight
when the Tab key lands on it.

## The menu and the keyboard

| Menu | Commands |
| --- | --- |
| File | New course (Ctrl+N), Open a course file (Ctrl+O), Open the courses folder, Where courses are kept, Quit (Ctrl+Q) |
| Edit | Undo, Redo, Cut, Copy, Paste, Delete, Select all |
| View | Larger text (Ctrl and plus), Smaller text (Ctrl and minus), Actual size (Ctrl+0), Full screen |
| Help | About Course Builder |

Each menu opens with Alt and its first letter, and each command in File, View and Help has a letter of its own. The
text size is remembered, and so are the window's size and place. Quitting with a course open keeps it first, and
asks before closing when it could not be kept (see "A save that fails is never shown as kept"). A command from the
menu that cannot be done, such as a course file that cannot be read, says so on the page in a plain line.

## The check of itself

`"Course Builder.exe" --self-check <folder>` is how an installed copy is shown to work without touching a person's
courses or their screen. `--self-check=<folder>` is read the same way.

- The folder is made if it is not there. The application keeps its courses in `<folder>/courses` and its own data in
  `<folder>/user-data` for that run only (`app.setPath("userData")`, set before the single-instance lock, so a check
  can run while Course Builder is open and neither notices the other). A folder that already holds a run is refused:
  nothing is ever deleted from it.
- The window is made and never shown. The system's Open and Save windows are replaced by ones that refuse, and no menu
  is set.
- The window loads `self-check.html`, and the main process calls the function that page registers. The page uses what
  the screens use: the bridge, `desktopHost`, the folder store, and the builder's own functions (`newCourse`, `apply`,
  `keepCourse`, `keepVersion`, `restoreVersion`, `prepare` for the photograph, `checks`, `readyToPublish` and
  `publishInto`). `publishInto` (`lib/courses/builder/publish.ts`) is the function the Publish dialog calls, so the
  check and the dialog cannot drift apart.
- The page's steps: open the courses folder; create and keep a course; add a lesson with a text block; add a
  photograph, from a small picture built into the check, as the author's own file; add a knowledge check; pass every
  check that stops publishing; keep a version; change the course; restore the version; publish; close the course,
  open it again from disk with a new store, and compare.
- The main process then looks at the disk for itself (`checkOnDisk`): the web copy is a zip that holds `index.html`;
  the TrainLink file holds `imsmanifest.xml` and the page it starts; the course in the courses folder is the course in
  the published course file, photograph bytes included; no temporary file is left.
- The network: every request the session refused is counted, and the engine's own network record (`netLog`, kept in
  `<folder>/network-record.json` from before the page loads) must hold no request, no search for a proxy, no name
  looked up and no connection. `desktop/main/net-record.ts` says which entries count: every entry whose name, or the
  name of what made it, is that of a request, a search for a proxy, a lookup, a socket or a connection. One entry is
  read by what it holds: the engine's note of the proxy settings it was given (`PROXY_CONFIG_CHANGED`). Nothing is
  sent when that note is written, so it does not count when the settings say to connect directly, and it counts when
  they say anything else. One entry from one source is not counted at all: `NETWORK_QUALITY_CHANGED` from
  `NETWORK_QUALITY_ESTIMATOR`, the engine's own estimate of how good the computer's connection is. It is written when
  the system says what kind of connection the computer has, which Windows does a moment after the engine starts, from
  a table of usual figures for that kind; the estimator makes no request, opens no socket and sends nothing to
  measure with (`net/nqe/network_quality_estimator.cc` in Chromium 156). The same entry from anything else, and any
  other entry of the estimator's, still counts. Both kinds of entry that are not counted are named in the step's
  reason as seen and not counted, whether the step passes or not. When the step fails, its reason gives the number
  of entries, the first ten, and the addresses they name. An entry is not a request: one search for a proxy writes
  dozens.

`<folder>/self-check.json` is written last, whole or not at all:

```json
{ "check": "Course Builder self-check", "passed": true, "application": "Course Builder", "version": "0.1.0",
  "electron": "45.8.2", "chromium": "…", "node": "…", "platform": "win32", "arch": "x64", "system": "…", "packaged": true,
  "started": "…", "milliseconds": 1427, "outboundRequests": 0, "windowShown": false, "folder": "…",
  "steps": [{ "step": "A course is created and kept", "result": "pass", "reason": "…" }] }
```

The application ends with code 0 only when every step passed, the network was not used or asked and no window was
shown (`outboundRequests` is the count the network step gives, and must be 0); with 1
when a step failed; with 2 when `--self-check` was given no folder. The whole check has four minutes.

### Slide Builder's

`"Slide Builder.exe" --self-check <folder>` is the same check of the other program, by the same code: the same folder,
report, codes, four minutes, count of network use and hidden window. The report's first line reads
`"check": "Slide Builder self-check"`. What is Slide Builder's own:

- Its page (`desktop/slides/renderer/self-check.ts`) writes a slide course of three slides, with a picture of the
  author's own and a practice question, keeps a version, restores it, publishes, and opens the course again.
- Its look at the disk (`desktop/slides/main/self-check.ts`) asks that the web copy hold `index.html` and the player's
  code; that the TrainLink file hold `imsmanifest.xml` and the page it starts; that both hold the picture, byte for
  byte; that the course file hold the course and each of its files under the SHA-256 of its bytes; that the course as
  it is kept, version 1 of it and the course file be one course; that no temporary file, and no course part-way
  through being written or removed, be left.
- It then opens the course file as a person would, with the program's own code, and asks that the same course come
  out. That copy goes into a folder of its own under `<folder>/user-data`, not among the check's courses.

`desktop/tests/e2e/slides-main.ts` runs it in the real program, beside an open copy and again from the delivery
unpacked as the installer unpacks it.

## The Windows delivery

`npm run desktop:package` writes five files into `desktop/out/`:

| File | What it is |
| --- | --- |
| `course-builder-app-<version>.zip` | The payload: `desktop/dist/` as a zip, to be unpacked as `resources\app`. 189 files, about 30 MB. |
| `course-builder-app-<version>.zip.sha256` | Its SHA-256, for a check that the payload is not damaged. |
| `install-course-builder.ps1` | Installs or updates. |
| `uninstall-course-builder.ps1` | Removes. |
| `INSTALL.txt` | The steps in plain words, with this payload's SHA-256 in the install line. |

The payload is written by the repository's own zip writer (`scripts/courses/package/zip.ts`) with one fixed date, so
the same files give the same bytes and the same SHA-256. The scripts and `INSTALL.txt` are written with Windows line
endings. `npm run desktop:package -- <folder>` writes into another folder, which must be new or empty.

Electron is not in the delivery. The installer names one release, `electron-v45.8.2-win32-x64.zip`, with its SHA-256
(`995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3`, from that release's own `SHASUMS256.txt`), and
downloads it with `curl.exe` from `https://github.com/electron/electron/releases/download/v45.8.2/`. The package
script refuses to make a delivery when the installer's version is not the one in `desktop/package.json`, and the
installer refuses a payload whose `electronVersion` is not its own. **When Electron is updated, change three things
together:** the version in `desktop/package.json`, the version and SHA-256 in the installer, and the dictionary
(`desktop/assets/dictionaries/README.md`).

### What the installer does

`install-course-builder.ps1 -Payload <zip> -PayloadSha256 <hex> [-InstallTo <folder>] [-Runtime <zip>] [-NoShortcuts]`.
It is plain ASCII and uses nothing newer than Windows PowerShell 5.1. It needs no administrator rights.

1. It stops, changing nothing, if a program named Course Builder is running. It also stops, changing nothing, when
   the install folder is the folder courses are kept in (`Documents\Course Builder`) or inside it, or when the install
   folder holds a folder named `Courses` or `Published`: it names those folders and says to move them first. It never
   moves, reads or removes them itself.
2. It checks the payload before anything is written or downloaded: its SHA-256 against `-PayloadSha256`; that it is a
   whole zip; that no name in it points outside the folder it is unpacked into; that it holds the application's
   starting files. A payload is not installed without a SHA-256 given on the command line: the `.sha256` file beside
   the payload arrives with it, so it can show damage and nothing more. `-PayloadNotChecked` is for a payload built
   on the same computer; with it the installer says in so many words that the payload was not checked against a
   SHA-256 of the person's own, and prints the payload's SHA-256.
3. It gets the runtime: the copy kept from last time, or the file given with `-Runtime`, or a download. Whichever it
   is, its SHA-256 must be the one written in the installer. The file is kept in `<install folder> runtime`, so an
   update needs no download.
4. It unpacks the runtime and the payload into a new folder beside the install folder
   (`<install folder> new <8 characters>`), renames `electron.exe` to `Course Builder.exe`, removes the runtime's own
   stand-in application (`resources\default_app.asar`), puts the payload in `resources\app`, and checks the result.
5. Only then does it swap: the installed copy is renamed aside, the new one is renamed into place, and the old one is
   removed. A rename either happens or does not, so at every moment there is one whole copy. If the second rename
   fails, the first is undone. A run that is cut short between the two is put right by the next run, which puts the
   earlier copy back before it does anything else and says that it did. `INSTALL.txt` tells the person the same: if
   an install was interrupted, run the install line again.
6. It makes two shortcuts named Course Builder, on the Desktop and in the Start menu, with the application's `.ico`.
   It asks Windows where both folders are (`[Environment]::GetFolderPath`), because the Desktop is often inside
   OneDrive. A shortcut of that name that opens something else is left alone.

It writes only to the install folder, to folders beside it whose names begin with the install folder's name
(`… runtime`, `… new …`, `… old …`), and to the two shortcuts. It replaces or clears away a folder only when the folder
carries a small file the installer itself left there (`course-builder-install.json` in an install,
`course-builder-installing.txt` in one being built). A folder an earlier install left behind is left exactly as it is
when it holds a folder named `Courses` or `Published`. It never reads or writes the courses folder. The default
install folder is `Programs\Course Builder` under the person's local application data folder, which is not inside
OneDrive.

`uninstall-course-builder.ps1 [-InstallTo <folder>]` removes the install folder (only when it carries the installer's
file), the kept runtime, folders an install left unfinished, and the two shortcuts when they open that copy. It stops,
removing nothing, when the install folder holds a folder named `Courses` or `Published`. It leaves the courses folder
and the application's data folder (`%APPDATA%\Course Builder`) alone and says so; when that folder holds a copy of a
course that could not be kept (`Courses not kept`), it says that too.

### The Electron program is left as it ships

The installed program is Electron's own program file under another name, and the application is a plain folder,
`resources\app`, that the person's own account can write.

- Being named `Course Builder.exe` and not `electron.exe` is what makes Electron treat the copy as packaged
  (`app.isPackaged`), so the window's developer tools cannot be opened in an installed copy.
- That is not the same as "no debugger can attach". Electron's fuses are left at their defaults: `runAsNode`,
  `nodeOptions` and `nodeCliInspect` are on, `onlyLoadAppFromAsar` and `embeddedAsarIntegrityValidation` are off. So a
  program already running as the same person can start `Course Builder.exe` as plain Node (`ELECTRON_RUN_AS_NODE`),
  hand it Node options (`NODE_OPTIONS`), or start it with `--inspect` and attach to the main process; and nothing
  checks the files in `resources\app` before they are loaded.
- None of that can be reached from a page, from a course file, or from the network. It matters only to a program that
  already runs as that person, which could change the files in `resources\app` just as well.

**Decision:** the defaults are accepted for this delivery. Turning the three fuses off means changing bytes inside the
program file during the install, by a script that cannot be tried on Windows here, and it would not stop a program
that can already write to the install folder. It is worth doing together with the things that would make it mean
something: the application in an `app.asar` with integrity checking, and a signed program. Those are listed under
"Not in this application".

### What was tested, and how

Nearly all of the testing was done with no Windows computer. What stands in for one:

- **The scripts, as text** (`desktop/tests/unit/windows-scripts.test.ts`, always): plain ASCII; no `&&`, `||`, `?:`,
  `??` or `?.`; the pinned Electron is the one in `desktop/package.json`; TLS 1.2 is set; every path is given with
  `-LiteralPath`; nothing asks for administrator rights or runs text as code.
- **The scripts, run** (the same file, when PowerShell 7 is at hand: `PWSH=/path/to/pwsh`, or `pwsh` on the PATH;
  skipped otherwise). Both parse with no errors, and the parser finds no operator newer than 5.1. Then, against a
  small stand-in for the Electron zip and with every path holding spaces: a first install, an update from the kept
  runtime, a removal, the default install folder, ten refusals that each leave the installed copy byte for byte as
  it was (wrong SHA-256, missing file, a payload that is not Course Builder or is for another Electron, half a zip, a
  zip that names `..\outside.txt`, the wrong runtime), a payload given with no SHA-256 (refused, and what
  `-PayloadNotChecked` says), a folder that holds something else, an install folder and a left-behind folder that
  hold courses (refused or left alone, every course file byte for byte as it was, by both scripts), an install into
  the courses folder (refused), an install cut short and put right with the words that say so, a shortcut that cannot
  be made, the removal naming a course that is waiting in `Courses not kept`, and both scripts refusing while a
  program named Course Builder runs. Things beside the install folder that are not Course Builder's are compared
  before and after, and never change.
- **The real files, once by hand on Linux with PowerShell 7.4**: the installer as it is, with the real
  `electron-v45.8.2-win32-x64.zip` and the real payload, installed, removed, and installed again with the download
  done by Linux `curl` under the name `curl.exe`.
- **The payload as an installed copy** (the end-to-end run, on Linux): the delivery is made, the payload zip is
  unpacked into `resources/app` under this computer's Electron renamed to `Course Builder`, and that copy's
  `--self-check` must pass with `packaged` true. So a file missing from the zip fails here.

**Tried on a Windows 11 computer** (Windows 10.0.26300, Electron 45.8.2, Documents inside OneDrive), twice.

The first time, with the delivery as it was before the three network settings in "The session's rules" were added:

- The install by script works: it ended with code 0 in 9 seconds.
- The installed copy starts.
- `--self-check` from the installed copy ran with `packaged` true, and 17 of its 18 steps passed. Documents inside
  OneDrive was not involved: the check uses its own folder.
- The step that did not pass was "Nothing was sent or fetched over the network". The engine's record held 54 entries
  of one search for a proxy and named three addresses. Windows had told the engine to detect a proxy, so it asked the
  network's address service for a proxy script (`WPAD_DHCP_WIN_FETCH`) and, when that gave none, looked up the name
  `wpad`. The other two addresses belong to that lookup: before a lookup the engine points a socket at a public IPv6
  address to learn whether the computer can reach IPv6 at all, which sends nothing, and the third is the computer's
  own end of that socket. No address of a page or a file was named. The three settings were added because of this
  run, and the end-to-end run now makes the same search happen on Linux and fails without them.

The second time, with the three settings:

- The install script as it is now, over the copy already installed: code 0 in 10 seconds, both shortcuts kept, the
  courses as they were. With Course Builder open, the script refused and changed nothing.
- `--self-check`: 17 of 18 again, and the search for a proxy was gone: no search, no lookup, no socket. The engine's
  record held one entry, `NETWORK_QUALITY_CHANGED` from `NETWORK_QUALITY_ESTIMATOR`, the engine's own estimate of the
  connection, which sends nothing. That entry is now named in the step's reason and not counted (see "The check of
  itself").
- An ordinary start: the window showed in 1.2 seconds with the title Course Builder, the first page drew as it
  should, `Documents\Course Builder\Courses` was made inside OneDrive, and closing the window ended every process.
- `%APPDATA%\Course Builder` held `settings.json.414e8ea1807d.tmp` beside `settings.json`, and two more starts did
  not remove it. The window's place is written as the window closes, and the application could end before that
  write was done. It now waits for the write before it ends, and a start removes any such file an earlier run left.

What none of that reaches, and must be seen on a Windows computer:

- `--self-check` from an installed copy as the application is now: all 18 steps, with the estimate named in the
  network step's reason as seen and not counted.
- That an ordinary close leaves no `settings.json.….tmp` behind, and that the one already there is gone after a
  start.
- The uninstall script on Windows PowerShell 5.1 (the install script has run there; PowerShell 7 on Linux read and
  ran both), and a first install by the script as it is now.
- `curl.exe` as Windows ships it, on the person's own network.
- The two shortcuts: making them, their icon, removing them, and the Desktop inside OneDrive (an update kept both).
- A file held open by a running copy or by a virus checker when the folders are swapped.
- Course Builder itself on Windows, beyond starting, drawing its first page and making its courses folder: the menu
  and its Alt letters, the icon in the taskbar, spell check, the system's Open and Save windows, and writing and
  publishing a course in Documents inside OneDrive.
- Closing and quitting on Windows while a course cannot be kept, and while a large file is still being written.
- That the folder Course Builder is installed in is recognized from the real program's path (`app.getPath("exe")`),
  so it is refused as a place for courses.
- A courses folder on a drive that is unplugged, and a course file OneDrive keeps online only while the computer is
  offline: the tests stand in for both with a folder that is renamed and a file that cannot be read.
- Whether Windows shows a warning the first time the program is started.

## What the tests show

- Unit tests (`desktop/tests/unit/`): writing a file whole or not at all, starting again after a crash, safe names, two
  writers, the folder store against the memory store, the scheme's answers and its three policies, where a frame may
  go, every bridge call's checks, moving the folder (links, the program's own folder, a move stopped part-way),
  settings, the page's side of the bridge, the preload, the self-check's reading of the disk and the network record,
  and the Windows scripts. `kept-safely.test.ts` and `where-courses-are.test.ts` hold what must never happen to a
  person's work: a delete that was cut short taking a course with it, a file that cannot be read being shown as
  missing, a second copy being lost, a folder that has gone being made again empty, and a window closing on a course
  that is not kept.
- The builder's own rules for the same, in the repository's tests (`tests/course-builder-kept-safely.test.ts`): the
  version just written is never thinned away, file names from titles with no plain letters, a course file from a
  newer Course Builder is refused, what the preview is handed, and what the Publish window says the course file is
  for.
- Publishing, in the repository's own tests (`tests/course-builder-publish.test.ts`): `readyToPublish` and
  `publishInto`, the one path the Publish dialog and the self-check both take.
- The end-to-end run: a course written by keyboard alone with the author's own photograph and recording; a version
  kept and restored; a crash just after a save, with a half-written file beside the course; quitting and starting
  again; the preview at desktop and phone width; the preview refusing a script, a style and a handler written into
  its page; a file kept with a course refused as a page, in a frame and in the window; one replacement and one note
  for authors, by keyboard; publishing for One DSD and for One DHS; both packages taken from start to end by
  `scripts/courses/check-packages.mjs`, the TrainLink file in its stand-in learning system; the menu and its keys;
  moving the folder; every screen in a window of 1280 by 720 at 200% text; a second start; `--self-check` beside the
  open application, its packages through the package checker, and its refusals; the delivery, unpacked as an
  installed copy and checking itself; and axe (WCAG 2.1 A and AA) on every screen.
- The same run, in runs of the application with folders of their own: a courses folder that is not where it was; a
  course that cannot be kept, kept by the application's own next try once the disk takes files again, and otherwise
  followed through closing, quitting and the next start; a course whose file was cut short, named
  on the page beside the courses that read, and a second copy of a course kept as a version; the application stopped
  with SIGKILL twenty times in the middle of saving; and two courses that between them hold every one of the 28
  kinds of block (the Equity Analysis Toolkit course, and a sample course opened from a file), each lesson drawn in
  the preview at desktop and at phone width, then published and taken through the package checker.
- Nothing is asked of the network: the run reads the browser engine's own network record for every run it starts,
  and each must hold no request, no search for a proxy, no name looked up and no connection. Every run is also told
  on its command line to use a proxy that refuses and writes down what it is asked; the application uses no proxy, so
  that proxy must be asked for nothing.
  - One run is told to detect a proxy (`--proxy-auto-detect`, which is what Windows tells every program unless a
    person has turned it off) and is then asked which proxy an address would go through. The answer is none and the
    record holds no search; the self-check, told the same, passes. Without `no-proxy-server` this step fails with
    the entries the first run on Windows recorded: the note of settings that say to detect, the search, and the
    lookup of `wpad`.
  - One request made on purpose, outside the application's rules, proves that the record would have shown one. It is
    in the record; even so its name is not looked up, and the proxy is not asked. Without the name rule this step
    fails with the lookup in the record.
  - The record of a run that was stopped dead is not whole. It is read a line at a time: every whole entry is
    counted, and only a last entry that was cut off part-way is left out (`desktop/main/net-record.ts`).
  - The engine's estimate of the connection, the one entry the second run on Windows recorded, is not written on
    Linux, where nothing tells the engine what kind of connection the computer has. That it is named and not
    counted, and that the same entry from another source and every other entry of the estimator's still count, is
    shown by the unit tests of the record, on entries written as the engine writes them.

  Linux cannot give the engine its proxy settings the way Windows does, a moment after it has started, so the step
  above gives them at the start and makes the engine act on them. The settings that prevent the search are read
  before the engine starts, on any system.
- An unfinished settings file: a run starts with one already in its data folder, beside two files with other names.
  After the start the unfinished file is gone and the other two are as they were; after an ordinary close the folder
  holds no unfinished settings file and `settings.json` reads whole, with the window's place in it. Closing a window
  from another program in the middle of a write, as happened on Windows, is not something this run does.

## Not in this application

- An installer made with a packaging tool, a signed program, the application in an `app.asar` with integrity
  checking and Electron's fuses turned off, or an entry in Windows' list of installed programs. The two scripts above
  are the whole of installing and removing.
- A helper for learners that answers questions inside a course (an AI tutor). None is built here: there is no code
  for one in the application or in the courses it publishes, and no setting for one exists. It needs the owner's
  choices first: what it may answer from, which service would answer and who pays for it, and how that sits with an
  application that makes no network request and courses that keep nothing about learners.
- A preview drawn in a frame with no origin of its own (see "How pages are served").
- A look for a course that is for neither One DSD nor One DHS. That needs decisions first: the name and second line in
  the header, a logo, the public address its links open, and what the link back to "the application" should say.
