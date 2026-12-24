"""Turn a course's recorded WAVs into one MP3 and one captions file (.vtt) per slide.

Usage: <voice venv>/python -I audio.py <course folder> <wav folder> <music mp3> <package folder> [slide ids...]
The voice is exported as approved before: atempo 0.90, loudnorm I=-18 TP=-1.5 LRA=11, 44.1 kHz mono 80 kbps.
The first slide opens with a few seconds of music that fades away under the welcome; the last slide closes with it. Files go to
<package>/Narration/<scene>/<slide title>.mp3 and .vtt.
"""
import json, os, re, subprocess, sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from speech import caption  # noqa: E402

def slug(t):  # the same names as the build sheet (extras.py)
    t = t.replace("’", "").replace("'", "").replace("&", "and")
    return re.sub(r"[^a-z0-9]+", "-", t.lower()).strip("-")[:60].rstrip("-")


def scene_folder(name):
    return name.replace("’", "'")


RATE, TEMPO = 44100, 0.90


def decode(path, af=None, start=0.0, seconds=None):
    cmd = ["ffmpeg", "-v", "error", "-ss", str(start), "-i", path]
    if seconds: cmd += ["-t", str(seconds)]
    if af: cmd += ["-af", af]
    cmd += ["-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"]
    return np.frombuffer(subprocess.run(cmd, check=True, capture_output=True).stdout, dtype=np.float32).copy()


def encode(samples, out, fade_in=True):
    os.makedirs(os.path.dirname(out), exist_ok=True)
    af = "alimiter=limit=0.89:level=disabled" + (",afade=t=in:d=0.05" if fade_in else "")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-af", af,
                    "-ar", str(RATE), "-ac", "1", "-b:a", "80k", out], input=samples.astype(np.float32).tobytes(), check=True)


def db(x): return 10 ** (x / 20)


def envelope(points, n):
    t = np.arange(n) / RATE
    times, levels = zip(*points)
    return db(np.interp(t, times, levels))


def music_bed(music, start, seconds):
    m = decode(music, start=start, seconds=seconds + 1)[: int(seconds * RATE)]
    if len(m) < int(seconds * RATE): m = np.pad(m, (0, int(seconds * RATE) - len(m)))
    rms = np.sqrt(np.mean(m[m != 0] ** 2)) if m.any() else 1
    return m * (db(-20) / rms)


def mix(voice, kind, music):
    """
    The course's sound follows the program's audio standard (program owner, 2026-12-24): a short musical opening, the
    voice coming in as the music fades away, no music under the teaching, and the theme returning at the close. Where
    music and voice overlap, the music sits 20 dB or more under the voice (W3C), and every change in level is gradual.
    Levels are in dB against the bed's own level (-20 dBFS RMS); the narration is set to -18 LUFS.
    """
    v = len(voice) / RATE
    if kind == "cover":
        # About six seconds of music, falling under the voice as it starts and gone within a few seconds after.
        lead = 6.0; total = lead + v + 0.6
        env = [(0, -30), (1.5, -3), (4.5, -3), (lead, -25), (lead + 4.0, -25), (lead + 7.0, -60), (total, -60)]
        bed = music_bed(music, 0, total)
    else:
        # The theme comes back quietly under the closing words, rises when they end, and fades over about seven seconds.
        lead = 1.0; end = lead + v; total = end + 7.5
        env = [(0, -60), (lead, -25), (end + 0.3, -25), (end + 1.8, -3), (end + 3.8, -3), (end + 7.3, -60), (total, -60)]
        bed = music_bed(music, 30, total)
    n = int(total * RATE)
    out = bed[:n] * envelope(env, n)
    out[int(lead * RATE): int(lead * RATE) + len(voice)] += voice
    return out, lead


def stamp(t):
    h, rem = divmod(t, 3600); m, s = divmod(rem, 60)
    return f"{int(h):02d}:{int(m):02d}:{s:06.3f}"


def cues(chunks, lead):
    """Captions of up to two short lines, timed by words within each recorded chunk."""
    out = []
    for ch in chunks:
        words = caption(ch["text"]).split()
        start = lead + ch["start"] / TEMPO
        per = 1 / ch["wps"] / TEMPO
        i = 0
        while i < len(words):
            j, length = i, 0
            while j < len(words) and (j == i or length + len(words[j]) + 1 <= 80) and j - i < 16:
                length += len(words[j]) + 1; j += 1
            if len(words) - j <= 3: j = len(words)  # no stranded last words
            out.append((start + i * per, start + j * per, " ".join(words[i:j])))
            i = j
    return out


def lines(text):
    if len(text) <= 42: return text
    words, best = text.split(), None
    for k in range(1, len(words)):
        a, b = " ".join(words[:k]), " ".join(words[k:])
        score = max(len(a), len(b))
        if best is None or score < best[0]: best = (score, a + "\n" + b)
    return best[1]


def main():
    course_dir, wav, music, pack = sys.argv[1:5]
    only = set(sys.argv[5:])
    plan = json.load(open(os.path.join(course_dir, "plan.json")))
    slides = [s for s in plan["slides"] if s["kind"] != "question"]
    first, last = slides[0]["id"], slides[-1]["id"]
    done = missing = 0
    for s in slides:
        if only and s["id"] not in only: continue
        name = f"aa__{s['id']}" if not plan.get("voice_prefix") else f"{plan['voice_prefix']}__{s['id']}"
        src = os.path.join(wav, name + ".wav")
        if not os.path.exists(src):
            missing += 1; continue
        log = json.load(open(os.path.join(wav, name + ".log.json")))
        voice = decode(src, af=f"atempo={TEMPO},loudnorm=I=-18:TP=-1.5:LRA=11")
        kind = "cover" if s["id"] == first else "closing" if s["id"] == last else None
        samples, lead = mix(voice, kind, music) if kind else (voice, 0.0)
        base = os.path.join(pack, "Narration", scene_folder(s["scene"]), slug(s["title"]))
        encode(samples, base + ".mp3", fade_in=not kind)
        vtt = ["WEBVTT", ""]
        for a, b, t in cues(log["chunks"], lead):
            vtt += [f"{stamp(a)} --> {stamp(min(b, len(samples) / RATE))}", lines(t), ""]
        open(base + ".vtt", "w", encoding="utf-8").write("\n".join(vtt))
        done += 1
    print(f"{done} slides exported, {missing} not recorded yet")


if __name__ == "__main__":
    main()
