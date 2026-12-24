# Course audio standard

The program owner's standard for every course (2026-12-24): a public-radio feel, with short music at the start, at
turning points and at the close, warm conversational narration, and no music under the teaching. Music supports the
learning and never competes with it.

## Shape of a course

| Moment | Music | Length |
| --- | --- | --- |
| Opening | The course theme fades in, then falls away as the voice starts | 5–8 seconds before the voice |
| Welcome | Narration begins as the music fades out | Gone within a few seconds |
| Teaching | No music | — |
| New lesson | A short cue from the same theme, fading under a one-line story or question | 2–4 seconds |
| Reflection ("what would you do?") | A softer cue | 2–3 seconds |
| Next step or commitment | A lighter, forward cue | 2–3 seconds |
| Close | The theme returns quietly under the closing words, rises when they end, and fades | 5–8 seconds |

Cues mark turning points only, never every slide. Moments vary in tempo and energy, not in style.

## The course themes

The program owner chose two themes (2026-12-24), both by Kevin MacLeod under Creative Commons Attribution 4.0:

- **The default theme** (bright piano and guitar) frames every course: the community briefs, the trainings, the
  leadership courses, the race and racism courses and any new course. The composer's own slower version of the same
  piece carries the story openings and the moments to think.
- **The second theme** (calmer, lower) stays with the DHS Equity Analysis Toolkit alone, which keeps the music it has.

Any other music in a course, such as a short cue between parts, is used only under a licence that allows it in courses
shared with staff (Creative Commons Attribution 4.0 or public domain), and is credited by artist only.

A course names its theme once and never switches inside a course, so each kind of cue keeps one meaning for the
learner. The race and racism courses keep cues between parts only: no music before or under a painful story.
`scripts/storyline/themes.py` holds both themes, the bars each cue uses (measured downbeats, used in turn so a learner
rarely hears the same bar twice) and each song's own closing chord.

**Credit the artist only, never a song title** (program owner, 2026-12-24): "Music by Kevin MacLeod (incompetech.com).
Licensed under Creative Commons: By Attribution 4.0, creativecommons.org/licenses/by/4.0." The licence asks for the
creator, the licence and a link, which this gives.

## Levels

- Wherever music and voice overlap, the music is at least 20 dB under the voice (W3C). Narration is set to -18 LUFS.
- Every change of level is gradual: no sudden starts, stops or jumps.

## Access

- Everything said is in the captions and the transcript; nothing depends on the music. While music plays with no one
  speaking (the opening, a cue, a moment to think, the closing chord), the captions show [Music].
- Learners can pause or stop all sound (WCAG 1.4.2). Where the player allows it, music has its own on/off control,
  separate from the voice.

## Narrative openings

A lesson can open with one short line that ties the idea to everyday life, for example: "Think about the last time you
had an idea but weren't sure whether to share it. What made you hesitate?" The music fades under it, and the lesson
goes on without music. These lines are read in the course's own voice.
