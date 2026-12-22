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
| Tests | `tests/course-format.test.ts`, `tests/course-blocks.test.ts` |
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
  exported copies. Each layout stacks to one column on a narrow screen;
- `application`, which application the course is for: `dsd`, One DSD (the default, when it is left out), or `dhs`,
  One DHS. The preview and both packages follow it: the words in the header, and the public address that links to the
  application open (`APPLICATIONS` in `lib/courses/engine/packages.ts`). No other value is allowed.

## What a lesson holds

- `introduction` (optional): the recording at the top of the lesson, with its length and exact transcript. A spoken
  introduction is the author's choice for each lesson; the player shows one only where a lesson has it. The Equity
  Analysis Toolkit course has one in every lesson.
- `narration` (optional): the lesson's main points read aloud. Leave it out when the page's words have changed since
  the recording was made, so nobody hears words that differ from the page. Lessons 10 and 14 have none for that
  reason; their earlier recordings are still in `public/equity-toolkit-player/media/`.
- `blocks`: `text`, `image`, `statement`, `quote`, `note`, `numbered`, `bulleted`, `accordion`, `tabs`, `process`,
  `flashcards`, `twoColumn`, `scenario`, `check`, `sorting`, `continue`, `recording`, `downloads`, `credit`,
  `useAtWork`, `table`, `barChart`, `lineChart`, `wholePicture`, `pictureBeside`, `timeline`, `divider`,
  `conversation`.

## The blocks for this program's learning

Each of these is drawn by the same player in the application, the builder's preview, the web copy and the SCORM file.

| Kind | What it holds | How it is drawn |
| --- | --- | --- |
| `text` | `heading?`, `level?: 3`, `intro?`, `paragraphs` | A heading on its own is allowed (`paragraphs: []`); a text block needs a heading or a paragraph. `level: 3` draws a smaller heading (`<h3>`); the builder's check warns when one comes before any main heading in a lesson. |
| `numbered`, `bulleted` | `heading?`, `intro?`, `items` | `<ol>` or `<ul>`. |
| `statement` | `text`, `look?: "lines" \| "panel"` | The key message as a bar (no look), between two short lines, or on a panel. |
| `quote` | `text`, `who`, `role?`, `portrait?`, `look?: "panel"` | `role` is a second line under the name. A portrait is a square picture beside the name, with an empty description: the name says who it is. No quotation-mark picture is drawn. |
| `table` | `heading?`, `intro?`, `caption`, `columns` (1 to 6), `rows` (1 to 30, each as long as `columns`), `rowHeaders?: true` | `<table>` with `<caption>`, `<th scope="col">`, and `<th scope="row">` for the first cell of each row when `rowHeaders` is set. Where the lesson is narrow, or text is at 200%, each row stacks as "Column: value". |
| `barChart`, `lineChart` | `heading?`, `intro?`, `caption`, `unit?`, `values` (`label` up to 30 characters, `value`, `unit?`) | An SVG named by the caption, with every label and value written on it; a narrower drawing replaces it on a narrow screen. "Show the numbers as a table" (with `aria-expanded`) opens the same values as a table. The table is in the page, shut, so reading view and print show it. The format allows up to 40 values so a draft can hold them; the builder's check asks for 12 or fewer. |
| `wholePicture` | `photo`, `caption?`, `credit?` | `<figure>` with `<figcaption>`, never cropped. "Open the full picture" opens a `<dialog>` that Escape and Close shut, with focus back on the button. |
| `pictureBeside` | `heading?`, `paragraphs`, `photo`, `side?: "right"`, `caption?`, `credit?` | The words come first in the page; the picture sits on the left (or right). Where the lesson is narrow, or text is at 200%, the picture moves above the words. Has "Open the full picture" too. |
| `timeline` | `heading?`, `intro?`, `events` (`date`, `title`, `body`, `picture?`) | `<ol>`; a date a computer can read (2024, 2024-06, 2024-06-05, March 2024, March 5, 2024 or 5 March 2024) is a `<time datetime>`. Each title is a smaller heading. |
| `divider` | `part?`, `restart?: true` | A plain line, or with `part` a real heading "Part 2: …". Parts are numbered through the lesson; `restart` starts again at 1. |
| `downloads` | `heading?`, `items` (`title`, `type`, `href`, `pages?`, `bytes?`) | `type` is Word, PDF, Excel, PowerPoint or Plain text. The link names the title, the type and the length: pages where given, or else the size. |
| `conversation` | `heading?`, `intro?`, `steps` (`id`, `role`, `portrait?`, `says`, `choices`: 2 or 3, each `text`, `response`, and either `next` (a step's `id`) or `end` (a closing message)) | A practice conversation. A choice shows its response, then the next step or the closing message; focus moves to the new step's heading, and the path so far stays above it. "Start again" goes back to the first step. Nothing is scored and nothing is locked. |

The once-per-course photograph rule counts `image`, `wholePicture` and `pictureBeside`. A timeline's pictures and
portraits are not counted.

A portrait (`quote.portrait`, a conversation step's `portrait`) is either `{ cast: n }`, one of the application's
pictures in `public/equity-toolkit-player/images/C<n>.webp`, or a picture in a single size
`{ src, alt?, width, height }`. A picture in an event, or a whole picture, is a photograph in either form below.

## Adding a kind of block

Describe it in `lib/courses/schema.ts`, then draw it in the player's `renderBlock`. The type check fails until the
player draws every kind the format allows. For the builder, the same kind also needs: an entry in
`lib/courses/builder/kinds.ts` with a one-line description, a starter block in `starterBlock` (`draft.ts`), its
headings in `headingLevels` and any checks of its own (`checks.ts`), its pictures in `picturesOf` (`schema.ts`, which
`courseFiles()` and the checks read), a walk through it in `scripts/courses/check-packages.mjs`, a line in the table
above, and tests.

## Pictures and recordings

A photograph is named once, by `photo.base`; the player asks for the size that suits the screen
(`<base>-<width>.avif`, with WebP for older browsers). `photo.focus` keeps faces in view when a wide screen trims the
picture.

A photograph can also be one file in a single size: `{ src, alt, width, height, focus? }`, the same shape as a cover
with `src`. The player draws it as one picture, with `focus` as above. This is what an author's own photograph is in
the course builder: the builder turns it into one WebP up to 2,560 pixels wide, and keeps it inside the course under
`/course-media/in-file/<name>` (see [COURSE-BUILDER-REFERENCE.md](COURSE-BUILDER-REFERENCE.md)). A photograph in a single size is not made
again in other sizes, so `node scripts/courses/photos.ts` leaves it alone. Recordings, photographs and downloads for this course are in the repository beside the player, as its earlier
recordings are; nothing needs the media bucket.
