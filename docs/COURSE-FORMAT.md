# The course format

One format describes a course: its lessons, and the blocks each lesson is built from. The DHS Equity Analysis Toolkit
course on One DSD (`/learn/equity-toolkit`) is the first course kept in it.

| Part | Where |
| --- | --- |
| The format: every field and every kind of block | `lib/courses/schema.ts` |
| A course's words, questions and media addresses | `data/courses/<course>.json` |
| Check a course and write the script its player loads | `node scripts/courses/build.ts` (`--check` only checks) |
| Make the web sizes of the photographs | `node scripts/courses/photos.ts` |
| The player | `browser/equity-toolkit-player/app.ts` (the cultural briefs beside it: `brief-pages.ts`), `public/equity-toolkit-player/style.css` |
| Tests | `tests/course-format.test.ts` |
| Make a web copy and a SCORM file from a course | [COURSE-ENGINE.md](COURSE-ENGINE.md) |

## Editing the course

Change `data/courses/equity-analysis-toolkit.json`, then run `node scripts/courses/build.ts`. It stops with the
lesson and block at fault if something does not fit the format: an unknown field, a missing transcript, a question
without one answer that fits, a photograph used twice. Never edit `public/equity-toolkit-player/course-data.js`; the
tests stop when it does not match the JSON.

## What a course holds

`title`, `summary`, `description`, `outcomes`, `sources`, `sections` and `lessons`. Optional:

- `shortTitle`, shown on the cover and beside the lessons;
- `cover`, the picture on the first page: one file (`src`, `alt`, `width`, `height`, and `focus` if wanted), or a
  photograph in several sizes as an image block holds one (`base`, `alt`, `width`, `height` and `focus`), which is
  what the course builder chooses from the program's photographs;
- `coverLayout`, how the first page shows that picture: `beside` the title (the default, when it is left out), `above`
  it across the top, or `none`, with no picture. A course laid out with `none` carries no cover picture in its
  exported copies. Each layout stacks to one column on a narrow screen.

## What a lesson holds

- `introduction` (optional): the recording at the top of the lesson, with its length and exact transcript. A spoken
  introduction is the author's choice for each lesson; the player shows one only where a lesson has it. The Equity
  Analysis Toolkit course has one in every lesson.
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
picture.

A photograph can also be one file in a single size: `{ src, alt, width, height, focus? }`, the same shape as a cover
with `src`. The player draws it as one picture, with `focus` as above. This is what an author's own photograph is in
the course builder: the builder turns it into one WebP up to 2,560 pixels wide, and keeps it inside the course under
`/course-media/in-file/<name>` (see [COURSE-BUILDER.md](COURSE-BUILDER.md)). A photograph in a single size is not made
again in other sizes, so `node scripts/courses/photos.ts` leaves it alone. Recordings, photographs and downloads for this course are in the repository beside the player, as its earlier
recordings are; nothing needs the media bucket.
