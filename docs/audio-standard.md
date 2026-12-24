# Course audio standard

The program owner's standard for every course (2026-12-24): a public-radio feel, with music at the opening, a short
cue at the start of each main part, and music at the close; warm conversational narration; no music under the teaching.
Music supports the learning and never competes with it. Not overboard: a few cues in a course, no more.

## Shape of a course

| Moment | Music | Length |
| --- | --- | --- |
| Opening | The course theme fades in, then falls away as the voice starts | 5–8 seconds before the voice |
| Welcome | Narration begins as the music fades out | Gone within a few seconds |
| Teaching | No music | — |
| A new main part | A short cue from the same theme, just before the part's first words | 2–4 seconds |
| Close | The theme returns quietly under the closing words, rises when they end, and fades | 5–8 seconds |

Cues mark the start of a main part only: never every slide, never an action step, a question or a story. A course
has a few of them (a leadership style course has three).

**No music buttons** (program owner, 2026-12-24): learners never press a button to start the music. One click on
Begin starts the course, and from then on each slide's audio, music included, plays by itself when the slide opens.

**Storytelling, not statistics** (program owner, 2026-12-24): the narration tells a story that humanizes the people and
the work. It never recites figures, percentages or source citations ("the population of such and such is…"). The
figures stay on the page under Learn more and in the full brief, for anyone who wants to go deeper.

## The course themes

The program owner chose two themes (2026-12-24), both by Kevin MacLeod under Creative Commons Attribution 4.0:

- **The default theme** (bright piano and guitar) frames every course: the community briefs, the trainings, the
  leadership courses, the race and racism courses, the African American and Black Minnesotans course and any new
  course.
- **The second theme** (calmer, lower) stays with the DHS Equity Analysis Toolkit alone, which keeps the music it has.

No other music is used in any course (program owner's final decision, 2026-12-24).

A course names its theme once and never switches inside a course, so each kind of cue keeps one meaning for the
learner. No music ever comes before or under a painful story.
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
  speaking (the opening, a cue, the closing chord), the captions show [Music].
- Learners can pause or stop all sound (WCAG 1.4.2). Where the player allows it, music has its own on/off control,
  separate from the voice.

## Narrative openings

A lesson can open with one short line that ties the idea to everyday life, for example: "Think about the last time you
had an idea but weren't sure whether to share it. What made you hesitate?" It carries no music of its own. These lines are read in the course's own voice.
