# Kelly's readings as recordings

Owner rule, December 20, 2026: Kelly reads trainings and every read-aloud outside Ask and the cultural briefs
(`lib/voice-areas.ts`). Owner, December 21, 2026: the readings are to work for the reader without depending on a
voice service.

## What the reader gets

The leadership development modules (24) and the racism and anti-racism lessons (12) each have a **Listen** control
above the core teaching. It plays a finished recording of that teaching in Kelly's voice. The recording is a file in
the application (`public/audio/kelly-readings/<id>.mp3`), so it plays wherever the application runs.

## Why recordings

Kelly's live voice runs on a separate voice service. That service accepts requests only from the public sites'
Google identity, so an application hosted anywhere else (Railway) was refused, and the control could only say
"Reading unavailable." A recording has no such dependency.

## How a recording is matched to the page

`data/kelly-readings.json` holds, for each reading, the SHA-256 of the exact text that was recorded.
`lib/kelly-readings.ts` offers the recording only when the page's text has the same fingerprint. If the teaching is
edited, the page stops offering the old recording and asks Kelly's live voice instead; if she cannot be reached, it
says so and the text stays on the page. A recording of different words is never played, and no other voice is used.

`tests/kelly-readings.test.ts` fails when a module or lesson has no recording of its current words, so an edit to the
teaching shows up as a failing test until the reading is recorded again.

## How the recordings were made

- Engine: Qwen3-TTS 0.6B base, the engine the program's voices use, with the sampling settings of Kelly's live
  service (top-k 20, top-p 0.8, temperature 0.7, repetition penalty 1.05).
- Voice: Kelly's voice as a speaker identity, taken from her opening passage in the approved program introduction
  recording (`docs/retired-media/kelly-introduction/lesson.mp4`, 0:00.9 to 0:38.5). Her approved reference file is
  not in this repository (it is stored encrypted in the original application's repository). The passage used matches
  the woman's voice in the equity policy and toolkit podcast, whom the owner confirmed as Kelly, at 0.992 on the
  engine's speaker measure (the same measure puts John and the program owner at 0.94 against her).
- Check: every sentence group was measured against that identity and kept only at 0.93 or above, the bar her live
  service applies. The lowest score of each reading is recorded as `voiceMatch` in the manifest. Speaking rate was
  also bounded, to catch dropped or repeated words.
- Export: mono MP3, 80 kbit/s, loudness normalised to -18 LUFS.

## Checks on the recordings as shipped (2026-12-21)

- **Voice.** All 36 MP3 files were measured against Kelly's reference from the equity policy and toolkit podcast (a
  different recording from the one used to make them), John's live voice and the program owner's voice. All 36 are
  closest to Kelly: 0.986 to 0.991. The nearest other voice reached 0.938; the smallest margin was 0.049.
- **Words.** Each recording was transcribed (Whisper small.en) and compared word by word with the text on the page.
  30 of 36 match exactly. The other six differ only where the recogniser cannot tell sounds apart: "whose" / "who's",
  "tradeoffs" / "trade offs", "dissent" / "descent", "promised change" / "promise change", "experiences a" /
  "experience as", and, after the end of one recording, a sentence the recogniser invented in the silence (a second
  pass over the last 12 seconds hears only the real words). Four readings first showed a possible slip; each was
  recorded again and the new take matches exactly.
- **Totals.** 26.2 minutes of audio, 16 MB.

To record again after an edit: render the changed text the same way, export it, and replace that reading's entry in
`data/kelly-readings.json`.

## The Equity Analysis Toolkit course (2026-12-22)

The 14 lesson narrations of the course at `/learn/equity-toolkit` came with the owner's player
(`public/equity-toolkit-player/media/lesson-N-narration.mp3`). They are in Kelly's voice: each measures 0.988 to 0.993
against her identity on the engine's speaker measure, and 0.94 at most against the program owner's voice.

On 2026-12-22 the owner changed two wordings in the course: "equity director" became "equity professional" and
"division director" became "senior manager". All 44 recordings of the course (14 narrations and 30 spoken lines of
the team example) were transcribed. One says a changed word: lesson 10's narration says "equity director" three
times. No recording says "division director".

Lesson 10's narration was recorded again so that it says its transcript word for word:

- The three sentences with a changed word were recorded again by the route above (same engine, same settings, Kelly's
  identity), several takes of each. A take was kept only if its transcription was exactly the sentence, its voice
  measured 0.93 or more, and it had no long pause inside. Of those, the take nearest the pace of the sentence it
  replaces was used: 0.989, 0.994 and 0.992 against her identity.
- Those three sentences were set into the original recording in place of the earlier ones, each at the level of the
  sentence it replaces. The five sentences whose words did not change, every pause, the lead-in and the tail are the
  original recording.
- Export as the other narrations: 48 kHz mono MP3, 96 kbit/s. The encoder lowers the level by 0.45 dB at this bit
  rate; that was undone before encoding, so the sentences that stayed are at their earlier level.

Checks on the file as shipped:

- **Words.** Each of the eight sentences, transcribed on its own (Whisper small.en), is exactly its sentence in the
  transcript. So are two overlapping halves of the file. One pass over the whole file hears "Find out how" for "Write
  how" where two of the recogniser's 30-second windows meet; the same pass over the earlier recording heard "Despite
  how" there. That sentence was not recorded again, and on its own it is heard exactly.
- **Voice.** 0.990 against Kelly's identity (the earlier file: 0.989), 0.998 against the narrations of lessons 9 and
  11. The three new sentences, measured in the shipped file: 0.981, 0.987, 0.982. The nearest other voice: 0.928.
- **Loudness and length.** -17.5 LUFS (the earlier file: -17.6; the other 13 narrations run from -17.8 to -19.7).
  32.8 seconds (the earlier file: 32.0), the pauses between sentences within 0.04 seconds of the earlier ones.

How the words and the recording are kept together: `scripts/toolkit/import-player.mjs` applies the two wordings when
the player is imported and puts lesson 10's recording back; it holds the fingerprint of that recording and of the
words it says, and stops if either is different. `tests/toolkit-course-wording.test.ts` holds, for each of the 14
lessons, the fingerprint of the transcript and of the recording that says it, and fails if one changes without the
other, or if either earlier wording appears in the course again. To change a narrated sentence: record it again the
same way, check it by transcription, then replace the pair in the test and the entry in the import script.

## What still uses Kelly's live voice

Nothing on these pages while the words match. The live route (`/api/ask/speak`, voice `kelly`) remains as the path
used when a recording cannot be loaded or the words have changed.
