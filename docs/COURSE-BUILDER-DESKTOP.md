# Course Builder, the desktop application

Course Builder is an application of its own for a person's computer. It is not a page of One DSD or One DHS. A person
writes a course in it and publishes three files: a web copy, a TrainLink file (SCORM 1.2) and the course file. Those
files can go into One DSD, One DHS or any other place that takes them.

It works with no internet connection and makes no network request at all. It has no account, no update check and
keeps no record of use. Nothing about learners is kept anywhere: the courses it makes are voluntary, with no scores,
no locks and no gates.

What the builder does for an author (lessons, blocks, checks, the preview, versions, notes) is in
[COURSE-BUILDER.md](COURSE-BUILDER.md). This note is about the application around it.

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
```

`desktop/dist/` holds `main.cjs`, `preload.cjs`, `icon.png`, `dictionaries/` and `app/`, the pages. `app/` is the whole
of what a page can load: `index.html`, `builder.js`, `builder.css`, `preview.html`, `media.json`,
`toolkit-course.json`, and the course player's fixed files (`equity-toolkit-player/`, `equity-toolkit-additions/`,
`course-copy/` and the Toolkit course's own media). Nothing in `dist/` is kept in git.

The end-to-end run (`desktop/tests/e2e/journey.ts`) starts the real application with Playwright's Electron support.
On Linux with no screen it runs under `xvfb-run`. As root, which is how a container runs, Chromium's own sandbox
cannot start, so the run passes `--no-sandbox` for that run only; the application itself never does. `SHOTS=/folder`
keeps a picture of each screen, and `KEEP=/folder` keeps the three files the run published.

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
- `/kept/<course>/<file>` reads an author's own file from the courses folder, by the same rules.
- `/chosen/<token>` reads, once, the course file a person just chose in the system's Open window.
- Every answer carries the Content-Security-Policy, `X-Content-Type-Options: nosniff` and no caching.

The builder's page may load scripts and styles only from the application itself, with no inline script and no `eval`;
pictures and sound from the application, `blob:` and `data:`; and may connect only to the application. The preview page
(`preview.html`) is the course player, whose page uses inline script and style, so its policy allows those and still
allows nothing from outside.

## The session's rules

Set in `desktop/main/main.ts`, and checked by the end-to-end run in the real window:

- Context isolation on, the renderer sandbox on, no Node integration in any page, frame or worker, web security on,
  no `<webview>`.
- Every request that is not the application's own scheme, `blob:`, `data:` or the developer tools is cancelled before
  it starts. Developer tools exist only in a build that is not packaged.
- The window cannot be navigated away. A link to somewhere else opens in the person's own browser, and only when its
  address is `http` or `https`. No new window opens.
- Permissions are refused, except reading and writing the clipboard on the application's own pages. Downloads by the
  browser engine are refused: files are written through the bridge.
- Spell check uses the US English dictionary shipped in `desktop/assets/dictionaries/`, placed in the application's
  data folder before start, so the engine never fetches one. The file's name is tied to the Chromium version: see the
  README beside it when Electron is updated.
- Background networking, component updates and reporting are turned off on the command line. There is no automatic
  update and no telemetry.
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
| `chooseSave`, `choosePublish` | The system's Save window, or the publish folder; each gives back a grant |
| `writeBegin`, `writeChunk`, `writeEnd`, `writeCancel` | Writing one file into a grant, in pieces |
| `where`, `openFolder`, `planMove`, `move` | The courses folder: show it, plan a move, do it |
| `about`, `closeReady` | Name and version; "the open course is kept, the window may close" |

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
application's data folder, with the window's size and the text size.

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
So after a crash or a power cut the real file is the last good copy, whole, and at worst a temporary file is left
over. On the next start, temporary files more than ten minutes old are cleared away and the application says so.

Deleting a course writes a marker first, then removes the folder; a delete cut short is finished on the next start.

Documents is often inside OneDrive, which holds a file for a moment while it copies it. A write, rename or delete
that is refused for that reason is tried again a few times with a short wait (`polite`), and if it still cannot be
done the person is told to wait a moment and try again. Nothing is half-written in the meantime.

Changes to one course are made one at a time, in order, so two saves of the same course cannot cross.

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
switch to the new folder and remove the old copies. If anything fails, what was copied is removed and the courses stay
where they were. If the chosen folder already holds courses, the application offers to use that folder and moves
nothing.

## Opening, saving and publishing

**Open a course file** and **Download the course file** use the system's Open and Save windows.

**Publish** writes three files into `Published/<course name>/` in the courses folder, or into a folder chosen with
**Choose another folder**, and says what each is for:

- `<name>-web.zip`, the web copy: unzip it and open `index.html`, or put its files on any web server.
- `<name>-scorm12.zip`, the TrainLink file (SCORM 1.2): add it to a learning system as it is.
- `<name>.course.json`, the course file: what One DSD or One DHS takes in, and what opens in Course Builder again.

**Open the folder** shows them in the file manager.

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

## The menu and the keyboard

| Menu | Commands |
| --- | --- |
| File | New course (Ctrl+N), Open a course file (Ctrl+O), Open the courses folder, Where courses are kept, Quit (Ctrl+Q) |
| Edit | Undo, Redo, Cut, Copy, Paste, Delete, Select all |
| View | Larger text (Ctrl and plus), Smaller text (Ctrl and minus), Actual size (Ctrl+0), Full screen |
| Help | About Course Builder |

Each menu opens with Alt and its first letter, and each command in File, View and Help has a letter of its own. The
text size is remembered, and so are the window's size and
place. Quitting with a course open keeps it first.

## What the tests show

- Unit tests (`desktop/tests/unit/`): writing a file whole or not at all, starting again after a crash, safe names, two
  writers, the folder store against the memory store, the scheme's answers, every bridge call's checks, moving the
  folder, settings, the page's side of the bridge, and the preload.
- The end-to-end run: a course written by keyboard alone with the author's own photograph and recording; a version
  kept and restored; a crash in the middle of a save; quitting and starting again; the preview at desktop and phone
  width; publishing for One DSD and for One DHS; both packages taken from start to end by
  `scripts/courses/check-packages.mjs`, the TrainLink file in its stand-in learning system; the menu and its keys;
  moving the folder; every screen at 200% text; a second start; and axe (WCAG 2.1 A and AA) on every screen.
- No request leaves: the run starts the application behind a proxy that refuses and counts everything, and reads the
  browser engine's own network record for each run. Both must show nothing. One request made on purpose, outside the
  application's rules, proves that the watch would have seen one.

## Not in this application

- An installer for Windows. The application is built and started from this repository; packaging it is separate work.
- A helper for learners that answers questions inside a course. None is built here and no setting for one exists.
- A look for a course that is for neither One DSD nor One DHS. That needs decisions first: the name and second line in
  the header, a logo, the public address its links open, and what the link back to "the application" should say.
