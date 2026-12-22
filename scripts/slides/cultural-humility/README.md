# How the Cultural Humility slide course was made

The course itself is `docs/slide-courses/cultural-humility.slides.json`, with its pictures in
`public/images/cultural-humility/` (and photographs already in the repo), its narration in
`public/audio/cultural-humility/` and its two documents in `public/documents/cultural-humility/`.
It opens in the Slide builder like any other course file (Open a course file) and can be edited there.

The files in this folder are the record of how that course file was written from the Cultural Humility
page (`lib/cultural-humility-lessons.ts` and the files it reads). They were run from a scratch folder,
not from here: each script names two folders at its top, `ROOT` (the scratch folder) and `REPO` (the
checkout). Set those two before running anything again.

## Order

1. `build/common.py` holds the shared parts: the source text with its wording changes (`patched_source`),
   the retired words, and the text measuring used to keep every text box inside its slide.
2. `photos/choose.py` and `photos/build_photos.py` choose and prepare the pictures (`build/photos.json`;
   `photos/ledger.md` lists the pictures made new).
3. `build/gen.py` writes the course file, the list of narration clips and the storyboard data. It reads
   `audio/manifest.json` when there is one and attaches each finished recording and its captions.
4. `build/build_docs.py` writes the facilitator guide and the transcript (Word files) from the course file.
5. `build/coverage.py` proves that every string a learner or facilitator has today is in the course or
   beside it, and lists every changed string (`docs/slide-courses/cultural-humility/COVERAGE.md`).
6. `build/storyboard.py` writes `STORYBOARD.md`.

## Narration

- `audio/plan.py` cuts every clip into short pieces (`plan.json`), in this order: the course itself, the
  all-staff practice, then the other ten roles.
- `audio/align_live.py` finds each scene in the captions of the recording on the page today
  (`live-align.json`). `audio/gen_clips.py` first measures that recording against the reader's reference
  (`host-check.json`, `cut.json`); `audio/cut_live.py` cuts the scenes the reader already reads.
- `audio/supervise.sh` keeps one voice job (`gen_clips.py`: the project's reading route in
  `docs/KELLY-READINGS.md`, several workers sharing one loaded model) and one listener (`verify_clips.py`:
  speech to text, word-for-word comparison by `words.py` and `equiv.json`, up to three takes) going. It
  starts the voice job only when the machine's shared memory limit has room. `touch audio/STOP` ends both
  cleanly; remove the file and start `supervise.sh` again to go on where it stopped. Recorded pieces are
  kept in `audio/chunks/` of the scratch folder; nothing is recorded twice.
- `audio/assemble.py` joins the pieces of each finished clip, sets it to -16 LUFS, writes the MP3 and its
  captions and the record `NARRATION-QC.md`. Run `build/gen.py` afterwards to attach the new clips.
- `audio/progress.py` prints where the narration stands.

## Checks

`build/check.mjs` (the builder's Check rules), `build/fitwalk.mjs` (every text box inside its slide or
panel), `build/walk.mjs` and `build/walk-all.sh` (every slide, button, panel and branch by mouse; keyboard
only; reading view; axe), `build/narration-check.mjs` (narration plays and captions show),
`build/builder-check.mjs` (loads the file into the Slide builder application on a throwaway database, opens
Check and Preview, publishes and downloads both packages), `build/export.mjs` (both packages with the One
DSD header and with the One DHS header), `build/shots.mjs` (pictures of chosen slides).
Playwright and axe-core are not part of the application; the scripts name where they were found.
