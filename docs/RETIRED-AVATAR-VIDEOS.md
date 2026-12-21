# Retired avatar videos

Owner decision, December 20, 2026: the videos that present the program owner, Gary Banks, as an avatar are no
longer shown anywhere in One DSD or One DHS. Only the avatar video is retired. His voice recordings stay and remain
the standard.

Nothing was deleted. The recordings, captions, transcripts and manifests listed here are kept where they were, and
the owner may repurpose the recordings as audio-only introductions. Nothing has been converted to audio yet.

`tests/retired-avatar-videos.test.ts` fails the build if a page shows one of these videos again.

## What was retired

### 1. One DSD welcome video

| | |
|---|---|
| Shows | The avatar seated at a conference table, speaking to camera, for the whole recording. The page labelled it "This is an avatar". |
| Duration | 7 minutes 33 seconds (453.4 seconds), 167,057,391 bytes |
| Recording | Media storage key `one-dsd-welcome/v1/video.mp4` (Google bucket named by `GOOGLE_DSD_WELCOME_BUCKET` or `GOOGLE_MEDIA_BUCKET`). The file is not in this repository. `/media/one-dsd-welcome/v1/` no longer serves the video, poster, captions, transcript or chapters (`lib/media/bucket.ts`); an audio-only `audio.mp3`, if one is exported there, may be served, because the transcript does not say the owner's name. |
| Captions | `public/captions/one-dsd-welcome.vtt` (One DSD branch) |
| Transcript | `data/one-dsd-welcome-transcript.json` (One DSD branch) |
| Title card | `docs/retired-media/program-walkthrough-dsd/title-card.png` (One DSD branch; moved out of `public/` on 2026-12-20 because it prints the owner's name), shown for two seconds before the video. The upscaled poster that the image map once used is kept beside it as `poster.upscaled-4k.webp`. The video, poster, captions, transcript and chapters under `/media/program-walkthrough-dsd/` are no longer served (`lib/media/bucket.ts`); the audio stays available |
| Was used on | One DSD Home (`/?full=1`, `components/dsd-welcome-video.tsx`) and the compact One DSD Home (`/`, `lib/essentials/render.ts`), with a "Transcript" control; listed in the compact pages' "Watch and listen" menu |
| Now | Both Home pages show the approved team photograph, as One DHS Home does. The transcript is not shown on a page; it is kept in the file above. |

### 2. One DSD program walkthrough ("Take the tour")

| | |
|---|---|
| Shows | A title card, then ten chapter slides with the avatar standing beside the chapter's points ("Presented by Gary Banks"). |
| Duration | 4 minutes 16 seconds (255.8 seconds), 103,968,876 bytes, ten chapters |
| Recording | Media storage keys `program-walkthrough-dsd/v1/video.mp4`, `audio.mp3`, `poster.png`, `captions.vtt`, `transcript.txt` and `chapters.json`, served under `/media/program-walkthrough-dsd/v1/`. The files are not in this repository. An audio-only file already exists at `audio.mp3`. |
| Captions | `/media/program-walkthrough-dsd/v1/captions.vtt` (media storage) |
| Transcript | `data/program-walkthrough-dsd.json` holds every chapter's spoken words (`narration`), points, links and start time; `/media/program-walkthrough-dsd/v1/transcript.txt` is the plain-text copy in media storage |
| Was used on | `/walkthrough` on One DSD (`components/program-walkthrough.tsx`), linked from Home ("Take the tour"), How to use One DSD, onboarding, the Day 1 handout and the compact pages' menus |
| Now | `/walkthrough` is "A tour of One DSD": the same ten chapters to read, with each chapter's points, its words unchanged and its links. Links to it say "Read the tour". One DHS never had this page. |

### 3. "Who Gets a Say?" clip in the Equity in practice case

| | |
|---|---|
| Shows | The avatar speaking to camera, then a letter and an empty chair. The page captioned it "Gary Banks · Digital twin". |
| Duration | 16 seconds |
| Recording | It was embedded inside `public/dsd-equity-practice.html`. It is now kept as `docs/retired-media/equity-in-practice-intro/clip.webm`, with its still `poster.jpg`. |
| Captions | `docs/retired-media/equity-in-practice-intro/captions.vtt` |
| Transcript | The spoken words are on the page itself, as a quotation on the first screen of `/dsd-equity-practice.html` |
| Was used on | The first screen of the One DSD practice case `/dsd-equity-practice.html`, linked from `/program-introduction` ("Join Gary Banks for a short introduction") |
| Now | The first screen quotes the clip's words. The link on `/program-introduction` no longer promises an introduction by video. |

### 4. Program introduction video player (no recording was ever made)

`/program-introduction` had a video player prepared for a to-camera recording of the twelve segments
(`components/program-introduction-player.tsx`), and a note that a narrated version would appear there. No recording
exists (`data/program-introduction.json` has `"media": null`). The player and the note were removed; the page is the
complete written introduction. The recording script stays in `docs/PROGRAM-INTRODUCTION-SCRIPT.md` and
`docs/PROGRAM-INTRODUCTION-NARRATION.txt`.

## Videos checked and kept

Frames from each of these were looked at on December 20, 2026. None shows the owner or his avatar.

| Video | Where it is used | What it shows |
|---|---|---|
| `public/brief-video/*.mp4` (12 per application) | Compact pages ("Guided examples") | Slides of cards and example forms with captions; no person |
| `public/guide-videos/*.mp4` (13 demonstrations, `one-dhs-workflows.mp4`, `one-dsd-workflows.mp4`) | How to use One DHS (`/user-guide`) | Screen recordings and slides with the approved learning-guide figures |
| `docs/retired-media/kelly-introduction/lesson.mp4` (was `public/videos/introduction/`) | Retired on 2026-12-20 and no longer served; see that folder's README | The approved colleague figures (Kelly, John and others) |
| `public/videos/people-access-culture-hero*.mp4` | `components/hero-motion.tsx` | The team photograph in motion |
| `/media/assertive-communication/v1` and `v3`, `/media/cultural-humility/v3` and `v4`, `/media/psychological-safety/v3` and `v4` | Training courses (`/trainings/...`) | Slides with the approved colleague figures |
| `/media/cultural-humility-intro-*/v1`, `/media/psychological-safety-intro-*/v1` (22 role introductions) | Training simulations | One approved colleague figure per job family |
| `/learning/equity-everyday-decisions/01` to `08` `lesson.mp4` | Equity in everyday decisions | Slides and photographs of fictional staff |
| `/videos/equity-outcome-map/...`, `/videos/equity-in-practice/...`, `/videos/equity-toolkit-worked-example/...` | People, Access and Culture in Practice; Equity Analysis Toolkit practice | Slides, photographs and screen recordings |
