# Storyline decks from a course plan

Builds what Articulate Storyline 360 needs for one course, from `courses/<course>/plan.py`.

1. `python3 -I courses/<course>/plan.py` writes `plan.json` (slides, layers, questions, brief, card, links).
2. `python3 -I build_pptx.py courses/<course> <out>.pptx` writes the PowerPoint deck and `<out>.index.json`.
   Google Sans Flex (in `fonts/`) must be installed; every text box is sized to its measured text and
   `FIT` lines report anything that does not fit. Layers sit on their own slides after their base slide.
3. `python3 -I extras.py courses/<course> <package> <out>.index.json` writes the practice questions
   (Articulate import format), the full brief PDF, the commitment card and the build sheet.
4. `<voice venv>/python -I audio.py courses/<course> <wav folder> <music folder> <package>` turns the recorded
   narration into one MP3 and one captions file per slide, with the course's theme (plan `"music"`, see `themes.py`)
   placed by the audio standard (`docs/audio-standard.md`): the opening, a short cue at the start of each main part,
   and the close; no music under the teaching. The music folder holds the theme's recordings.
5. `leadership_export.py <wav folder> <repo root>` does the same for the leadership courses' recordings.

`speech.py` turns written text into what is read aloud (short forms, ranges, sources) and back for captions.
