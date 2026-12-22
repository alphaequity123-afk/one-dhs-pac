# The Equity Analysis Toolkit course: its web copy on One DSD

## What it is

`public/equity-analysis-toolkit/` holds the finished web copy of the course "DHS Equity Analysis Toolkit". The course
is made in the authoring tool (Rise 360), downloaded from it as a Web package, and then given the DHS header and
colours by the finishing step. The application serves the folder as plain files. It adds nothing to the course and
reads nothing from it.

The course keeps the reader's place in the reader's own browser. There is no sign-in and no score, nothing about the
reader is sent anywhere, and the course asks no other site for anything.

`data/courses/equity-analysis-toolkit-web-copy.json` lists every file of the copy with its size and SHA-256
fingerprint. The installer writes it. `tests/toolkit-web-copy.test.ts` fails when the folder and the list disagree.

**Do not edit a file in the folder.** It is the copy the owner approved, byte for byte. A correction is made in the
authoring tool or in the finishing step, and the copy is installed again.

## The address

| | One DSD | One DHS |
|---|---|---|
| `/equity-analysis-toolkit` | opens the course at `/equity-analysis-toolkit/index.html` | opens One DHS's own toolkit page, `/learn/equity-toolkit` |
| any file under it | served | opens `/learn/equity-toolkit` |

Both rules are in `lib/unit-redirects.ts` and are temporary redirects, so no browser remembers them. A trailing
slash, a query string and a link to a place inside the course (the part after `#`) all arrive at the course.

The course is for One DSD only. `public/` is shared by both applications, so the files are in the One DHS build too,
but a redirect is applied before a file in `public/` is served, and none of them can be opened there. A redirect
reads an address as it is written, and the file server also reads one written with percent signs (`%2D` for a
hyphen), so on One DHS the front door (`proxy.ts`) sends those spellings to the toolkit page as well.

If the folder is ever absent, the short address on One DSD leads to the "page not found" page.

## In no menu

The course is in no menu, site map, search result, library record or Ask answer. Staff open it from a link they are
sent. `tests/toolkit-web-copy.test.ts` holds this: the address may be named only by the redirect rules. Like every
address of the application it is sent with the "do not index" header and may not be framed by another site
(`lib/security-headers.ts`).

## Replacing it after a new export

1. In the authoring tool, download the course as **Web** (not the package for a learning system).
2. Run the finishing step on that download. It adds the DHS header and colours and writes
   `DHS-Equity-Analysis-Toolkit-Web.zip`, with everything under one folder, `content/`. The finishing step is
   `course-finish/Finish-Course.ps1`, on the `articulate-packages` branch until that branch is merged.
3. Install it:

   ```
   node scripts/courses/install-web-copy.ts <path to DHS-Equity-Analysis-Toolkit-Web.zip>
   ```

   A folder the zip was unpacked into works too. The installer reads and checks the whole copy first and changes
   nothing unless every check passes. Then it replaces the folder completely, so no file of the earlier export stays,
   and writes the list.
4. Run the tests: `npm test`. The ones that read the copy are `tests/toolkit-web-copy.test.ts` and
   `tests/no-owner-name.test.ts`.
5. Commit the folder and the list together.

## What the installer refuses

- a copy without `index.html` (with `<div id="app">`), `runtime-data.js`, `lib/`, `assets/` or `dhs/`. A copy without
  `dhs/` has not been through the finishing step;
- a page that loads a file the copy does not hold, or loads one by an address outside the folder;
- any entry that would be written outside the folder, any link, and any kind of file other than html, js, css, mp3,
  jpg, png, webp, docx, pdf, woff, woff2 and ttf;
- a file over 30 MiB, which the hosting does not send in one piece;
- a file under `lib/` that changed but kept its name (see below).

## What a browser keeps (`lib/static-cache.ts`)

| Files | Kept |
|---|---|
| `index.html`, `runtime-data.js`, `dhs/course.css`, `lib/sandbox/sandbox.html`, the Word and PDF downloads | checked every time, so a corrected course is never mixed with old files |
| pictures and recordings in `assets/` and `dhs/` | 1 day, like the site's other pictures and recordings |
| the header's font in `dhs/` | 30 days, like the site's other fonts |
| files under `lib/` whose name is a fingerprint of their contents (`lib/rise/069d6516.js`) | 1 year |

The authoring tool names its own files under `lib/` after their contents, so a changed file has a new name and the
old one can be kept safely. If an export ever changes such a file and keeps its name, the installer stops and says
so; shorten that rule before installing the copy. The installer's summary says how many files under `lib/` are named
this way and how many are checked every time.

## Checks that read the folder

- `tests/no-owner-name.test.ts` reads the page, the header, the downloads and the course's words (unpacked from
  `runtime-data.js`). It leaves out the authoring tool's own scripts under `lib/`: they are the same for every
  course and cannot be corrected here. `tests/toolkit-web-copy.test.ts` searches those scripts for the owner's full
  name instead.
- `tests/kelly-introductions.test.ts` leaves out the same `lib/` folder and reads the rest.
- A finding in the course's own words or downloads is corrected in the authoring tool, never by leaving the file out
  of a check.

## Taking it down

Delete the folder and the list, and remove the two rules from `lib/unit-redirects.ts` or point them at the page that
replaces the course.
