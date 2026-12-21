# Retired: the Kelly-led program introduction video

Owner decision, December 20, 2026: "for right now, I don't want Kelly as an independent … still image and talk …
that to me is like bloat because we don't have to reintroduce the program two and three times over."

These files were served from `public/videos/introduction/` and are kept here unchanged, so nothing serves them:

| File | What it is |
|---|---|
| `lesson.mp4` | An 8-minute slide video that Kelly opens and closes ("I am Kelly, and some colleagues will walk you through it") |
| `captions.vtt` | Its captions |
| `transcript.txt` | Its transcript |
| `poster.jpg` | Its still |

No page showed the video: its two components (`components/introduction-video.tsx` and
`components/introduction-player.tsx`) were unused and were removed with the move. The entries for these files were
taken out of the release inventory (`scripts/essentials/original-media.json`) at the same time, because they are no
longer part of the served build.

`tests/kelly-introductions.test.ts` fails if a page, a compact page or the knowledge base points to
`/videos/introduction/` again.

Kelly stays a character in scenarios, lessons and podcasts.
