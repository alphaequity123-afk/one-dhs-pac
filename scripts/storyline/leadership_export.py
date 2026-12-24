"""Turn the recorded WAVs into the leadership course MP3s, with the program's audio standard and the leadership theme.

Usage: venv/bin/python -I export.py <wav folder> <repo root> [ids...]
Writes public/learning-media/leadership-courses/<course>/<key>.mp3 and data/leadership-courses/voice.json (merged).
The voice is exported as approved before: atempo 0.90, loudnorm I=-18 TP=-1.5 LRA=11, 44.1 kHz mono 80 kbps.
The music (docs/audio-standard.md, scripts/storyline/themes.py): Sunshine, the program's theme. Each course opens with
it and closes on its final chord; a short cue comes at the start of each main part only (a style course: the style, how
it bears on equity, and the next step; "Start here": why it matters, the styles, and the next step). The teaching has no
music under it.
"""
import hashlib, json, os, sys
import numpy as np

sys.path.insert(0, "/home/user/lead-courses/scripts/storyline")
from audio import decode, encode, opening, closing, before, piece, RATE, TEMPO  # noqa: E402
from themes import THEMES  # noqa: E402

WAV, ROOT = sys.argv[1], sys.argv[2]
ONLY = set(sys.argv[3:])
MUSIC_DIR = os.environ.get("MUSIC_DIR", "/tmp/claude-0/s/497655249612/scratchpad/music-dl/course")  # the theme MP3s
THEME = THEMES["sunshine"]
MIX = "audio-standard-2026-12-24-parts"  # part of each recording's fingerprint, so a change to the mix re-exports everything
INDEX = os.path.join(ROOT, "data/leadership-courses/voice.json")
ROLE = {"cover": "opening", "closing": "closing", "brief": "lesson", "advances": "lesson", "tomorrow": "lesson",
        "why": "lesson", "groups": "lesson"}
PART = {"brief": 0, "why": 0, "advances": 1, "groups": 1, "tomorrow": 2}  # each part's cue takes a different bar


def main():
    index = json.load(open(INDEX)) if os.path.exists(INDEX) else {}
    names = sorted(n[:-4] for n in os.listdir(WAV) if n.endswith(".wav") and "__" in n)
    courses = sorted({n.split("__", 1)[0] for n in names})
    done = 0
    for cid in names:
        if ONLY and cid not in ONLY: continue
        log = json.load(open(os.path.join(WAV, cid + ".log.json")))
        course, key = cid.split("__", 1)
        src = f"/learning-media/leadership-courses/{course}/{key}.mp3"
        target = os.path.join(ROOT, "public" + src)
        sha = hashlib.sha256((log["text"] + MIX).encode()).hexdigest()[:16]
        if index.get(f"{course}/{key}", {}).get("sha") == sha and os.path.exists(target): continue
        voice = decode(os.path.join(WAV, cid + ".wav"), af=f"atempo={TEMPO},loudnorm=I=-18:TP=-1.5:LRA=11")
        ch = log["chunks"]
        role = ROLE.get(key)
        turn = courses.index(course)  # each course starts its cues on a different bar of the theme
        v, shift, music = len(voice) / RATE, None, []
        if role == "opening":
            samples, lead = opening(voice, THEME, MUSIC_DIR); music = [(0.3, lead - 0.2)]
        elif role == "closing":
            samples, lead = closing(voice, THEME, MUSIC_DIR); music = [(lead + v + 0.4, len(samples) / RATE - 0.5)]
        elif role == "lesson":
            sp = THEME[role]; start = sp["starts"][(3 * turn + PART[key]) % len(sp["starts"])]
            samples, lead = before(voice, piece(MUSIC_DIR, THEME, sp, start, sp["bar"] / sp["tempo"], -4, 0.9))
            music = [(0.0, lead - 0.2)]
        else:
            samples, lead = voice, 0.0
        encode(samples, target, fade_in=role is None)
        chunks = []
        for c in ch:
            s0 = lead + c["start"] / TEMPO
            if shift and c["start"] / TEMPO >= shift[0] - 0.3: s0 += shift[1]
            chunks.append({"text": c["text"], "start": round(s0, 3), "end": round(s0 + len(c["text"].split()) / c["wps"] / TEMPO, 3)})
        index[f"{course}/{key}"] = {"src": src, "sha": sha, "seconds": round(len(samples) / RATE, 3), "chunks": chunks,
                                    "music": [[round(a, 3), round(b, 3)] for a, b in music if b - a >= 1.0]}
        done += 1
    json.dump(dict(sorted(index.items())), open(INDEX, "w"), indent=1)
    open(INDEX, "a").write("\n")
    print(f"{done} recordings exported; {len(index)} in the index.")


main()
