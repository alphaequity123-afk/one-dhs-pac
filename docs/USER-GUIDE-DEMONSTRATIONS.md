# User Guide demonstrations

The owner authorized brief, step-by-step demonstrations on November 16, 2026, and selected the existing Geffen read-aloud voice. Use the eight individual figures from `public/images/learning-guides/C1.png` through `C8.png`, rotating figures between steps. Do not substitute the full hero scene as an opening. Preserve the approved One DHS banner, logo and navigation in recordings.

The guide includes eleven pathway demonstrations and one Ask demonstration. Each has a narrated MP4, on-screen instructions, an optional English caption track, a poster and downloadable written steps. Playback is user-initiated. The walkthroughs skip study time and do not imply that a learner completed a course or received approval to act.

The recordings follow real browser interactions on the published application. The Ask example uses fictional team-participation questions and actual returned answers. Narration comes from the existing Geffen service using the locked approved profile; no replacement voice is used. The figures illustrate the steps without assigning a fixed job or personal identity to an appearance.

`data/guide-demonstrations.json` supplies the User Guide. `data/media/guide-demonstrations-release.json` binds the script and companion files to their reviewed hashes. The media build gate rejects missing, mismatched or substituted files. Update a video's narration, captions, transcript and release together when changing its steps.

Validation for this release includes all 35 family/pathway browser journeys, all 47 role search aliases, 70 live Ask responses after the completion fix, video decoding and audio-stream checks, caption timing, transcript checks and responsive guide playback checks. Synthetic audit evidence is retained in the task's workflow-receipts folder; it is not employee activity data.
