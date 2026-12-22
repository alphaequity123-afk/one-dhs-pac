# The Equity Analysis Toolkit course: its web copy on One DSD

`public/equity-analysis-toolkit/` holds the finished web copy of the course "DHS Equity Analysis Toolkit": the
authoring tool's (Rise 360) own Web download, given the DHS header and colours by the finishing step. The application
serves the folder as plain files and adds nothing to it. This is not the copy inside the Toolkit player at
`/learn/equity-toolkit`, which the program's own code draws (`docs/COURSE-FORMAT.md`, "The Rise copy on One DSD").

There is no sign-in and no score, nothing about the reader is sent anywhere, and the course asks no other site for
anything. It does not keep the reader's place: a reader who comes back starts at the cover. A lesson's own address
(the part after `#`) can be bookmarked or sent.

`data/courses/equity-analysis-toolkit-web-copy.json` lists every file with its size and SHA-256 fingerprint. The
installer writes it, and `tests/toolkit-web-copy.test.ts` fails when the folder and the list disagree.

**Do not edit a file in the folder.** It is the copy the owner approved, byte for byte. A correction is made in the
authoring tool or in the finishing step, and the copy is installed again.

## The address, on One DSD only

`/equity-analysis-toolkit` opens the course at `/equity-analysis-toolkit/index.html`. The rule is in
`lib/unit-redirects.ts` and is temporary, so no browser remembers it. A query string and the part after `#` are
carried along. An address with a trailing slash is first answered by the framework's own permanent redirect, which
takes the slash off. Until the copy is installed, or if the folder is ever absent, the address leads to "page not
found".

The course is in no menu, site map, search result, library record or Ask answer; staff open it from a link they are
sent. The tests hold this: only the redirect rules may name the address. Every file of the course is sent with the
"do not index" header and may not be framed by another site (`lib/security-headers.ts`). The redirect answers
themselves carry no such headers, like every redirect on the site.

**One DHS** is built from its own branch (`release/one-dhs-2027`), which holds neither the folder nor these rules, so
there the address is "page not found". This code carries rules for a One DHS build all the same, because `public/` is
shared by both builds: the address and every file under it open One DHS's own toolkit page, `/learn/equity-toolkit`
(a redirect is applied before a file in `public/` is served), and `proxy.ts` does the same for the address written
with percent signs (`%2D` for a hyphen), which a redirect does not recognize. The folder and its list must never
reach the One DHS branch without these rules and their tests.

## Replacing it after a new export

1. In the authoring tool, download the course as **Web** (not the package for a learning system).
2. Run the finishing step on that download (`course-finish/Finish-Course.ps1`, on the `articulate-packages` branch
   until that branch is merged). It writes `DHS-Equity-Analysis-Toolkit-Web.zip`, with everything under `content/`.
3. Install it: `node scripts/courses/install-web-copy.ts <the zip, or the folder it was unpacked into>`. The installer
   checks the whole copy first and changes nothing unless every check passes. Then it replaces the folder completely
   and writes the list. A run that installed the copy ends with a summary; a run that prints nothing installed nothing.
4. Run the tests (`npm test`), then commit the folder and the list together.

The installer refuses:

- a copy without `index.html` (with `<div id="app">`), `runtime-data.js`, `lib/`, `assets/` or `dhs/` (a copy without
  `dhs/` has not been through the finishing step), and a page that loads a file the copy does not hold;
- any path that would leave the folder, any link, a hidden name, an empty file, and any kind of file other than
  html, js, css, mp3, jpg, png, webp, docx, pdf, woff, woff2 and ttf;
- a file over 30 MiB (the hosting does not send it in one piece) and a copy over 100 MiB;
- a file under `lib/` that changed but kept a name made from its contents (see below);
- course words, a page or a Word download in which "director" follows "equity" or "division". The owner retired
  both titles from both applications on 2026-12-22. The tests read the PDF download for the same.

## What a browser keeps (`lib/static-cache.ts`)

| Files | Kept |
|---|---|
| `index.html`, `runtime-data.js`, `dhs/course.css`, `lib/sandbox/sandbox.html`, the `entry.js` files, the downloads | checked every time, so a corrected course is never mixed with old files |
| pictures and recordings in `assets/` and `dhs/` | 1 day, like the site's other pictures and recordings |
| fonts that keep their names: the header's in `dhs/`, the course's own (`lib/fonts/Lato2-Bold.woff`) | 30 days, like the site's other fonts |
| files under `lib/` whose name is a fingerprint of their contents (`lib/rise/069d6516.js`) | 1 year |

A changed file of the last kind has a new name, so the old one can be kept safely. If an export ever changes one and
keeps its name, the installer stops; shorten that rule before installing the copy. The installer's summary counts
each kind.

## Checks that read the folder

`tests/toolkit-web-copy.test.ts` compares the folder with the list, requires a fitting cache rule for each file and
searches for the two retired titles. `tests/no-owner-name.test.ts` searches every text file of the copy, and the
course's words unpacked from `runtime-data.js`. A finding is corrected in the authoring tool, never by leaving a file
out of a check.

## Taking it down

Delete `public/equity-analysis-toolkit/` and `data/courses/equity-analysis-toolkit-web-copy.json` together (only
that file: `data/courses/` also holds the Toolkit player's courses). That stops the course being served; the short
address then leads to "page not found" and the tests still pass. To remove every trace, these go together:

- `lib/unit-redirects.ts`: `TOOLKIT_WEB_COPY`, the One DSD rule, the One DHS rule and `inToolkitWebCopy` (or point
  the short address at the page that replaces the course), and the line in `proxy.ts` that calls `inToolkitWebCopy`;
- `lib/static-cache.ts`: `COURSE_HASHED_FILE`, `COURSE_NAMED_FONT` and the `equity-analysis-toolkit` parts of the
  rules, with the sentence about them in `docs/PERFORMANCE.md`;
- the folder's line in `.gitattributes`, the installer, and this note with its mention in `docs/COURSE-FORMAT.md`;
- the tests that pin all of this: `tests/toolkit-web-copy.test.ts`, and the course's lines in
  `tests/part-d-site-fixes.test.ts`, `tests/performance-delivery.test.ts` and `tests/no-owner-name.test.ts`.
