# The course format

One format describes a course: its lessons, and the blocks each lesson is built from. The DHS Equity Analysis Toolkit
course (`/learn/equity-toolkit`) is the first course kept in it. One DHS shows it; One DSD shows the Rise copy of the
same course (see "The Rise copy on One DSD" below).

| Part | Where |
| --- | --- |
| The format: every field and every kind of block | `lib/courses/schema.ts` |
| A course's words, questions and media addresses | `data/courses/<course>.json` |
| Check a course and write the script its player loads | `node scripts/courses/build.ts` (`--check` only checks) |
| Make the web sizes of the photographs | `node scripts/courses/photos.ts` |
| The player | `browser/equity-toolkit-player/app.ts`, `public/equity-toolkit-player/style.css` |
| Tests | `tests/course-format.test.ts` |

## Editing the course

Change `data/courses/equity-analysis-toolkit.json`, then run `node scripts/courses/build.ts`. It stops with the
lesson and block at fault if something does not fit the format: an unknown field, a missing transcript, a question
without one answer that fits, a photograph used twice. Never edit `public/equity-toolkit-player/course-data.js`; the
tests stop when it does not match the JSON.

## What a lesson holds

- `introduction`: the recording at the top of the lesson, with its length and exact transcript.
- `narration` (optional): the lesson's main points read aloud. Leave it out when the page's words have changed since
  the recording was made, so nobody hears words that differ from the page. Lessons 10 and 14 have none for that
  reason; their earlier recordings are still in `public/equity-toolkit-player/media/`.
- `blocks`: `text`, `image`, `statement`, `quote`, `note`, `numbered`, `accordion`, `tabs`, `process`, `flashcards`,
  `twoColumn`, `scenario`, `check`, `sorting`, `continue`, `recording`, `downloads`, `credit`, `useAtWork`.

## Adding a kind of block

Describe it in `lib/courses/schema.ts`, then draw it in the player's `renderBlock`. The type check fails until the
player draws every kind the format allows.

## Pictures and recordings

A photograph is named once, by `photo.base`; the player asks for the size that suits the screen
(`<base>-<width>.avif`, with WebP for older browsers). `photo.focus` keeps faces in view when a wide screen trims the
picture. Recordings, photographs and downloads for this course are in the repository beside the player, as its earlier
recordings are; nothing needs the media bucket.

## Color

Color follows the kind of block, from `public/equity-toolkit-player/style.css`, so a lesson needs no styling of its own.
Key messages (`statement`, `quote`) are full-width navy bands with white text. Activities (`tabs`, `process`,
`sorting`, `scenario`, `check`) sit on full-width light blue. Flip cards are navy with white text.

## The Rise copy on One DSD

One DSD shows the course as it was finished in Articulate Rise 360: the same fourteen lessons, the same blocks in the
same order, the same words, questions, feedback, photographs and recordings, and the Rise look (the DHS header, navy
lesson titles with a green bar, navy key messages and flip cards, light blue activities). One DHS keeps the course
above, unchanged. The page is the same address and the same player, so the analysis tool and the cultural briefs sit
beside the course, and each lesson ends with a link to the step of the tool it teaches.

| Part | Where |
| --- | --- |
| The format of the copy: every kind of Rise block | `lib/courses/rise.ts` |
| The copy's words, questions and media addresses | `data/courses/equity-analysis-toolkit-rise.json` |
| The Rise course's own text export, kept to compare against | `data/courses/equity-analysis-toolkit-rise-export.txt` |
| The script the page loads (written by `node scripts/courses/build.ts`) | `public/equity-toolkit-player/course-data-rise.js` |
| How the copy is drawn, and its look | `browser/equity-toolkit-player/rise.ts`, `public/equity-toolkit-player/rise.css` |
| Where One DSD gets it | `app/learn/equity-toolkit/route.ts` |
| Tests | `tests/rise-course.test.ts` |

Nothing in the copy is locked. Questions, sorting activities and flip cards are practice: nothing is scored, nothing
has to be finished, and Rise's one Continue button (lesson 14) is kept in the record but not drawn. Rise's icons are
words. Where Rise asks you to drag a card, the copy offers a button for each pile, so it works from the keyboard. The
recordings keep the narration scripts as their transcripts (Rise made its own from the sound).

To change the copy, edit the JSON and run `node scripts/courses/build.ts`. `tests/rise-course.test.ts` compares it
with the Rise export block for block, so a change made in Rise needs the export replaced as well.

The authoring tool's own Web download of the course is a different thing. It is served as files at
`/equity-analysis-toolkit`, in no menu, and nothing in it is edited here: `docs/EQUITY-ANALYSIS-TOOLKIT-WEB-COPY.md`.
