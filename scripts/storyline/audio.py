"""Turn a course's recorded WAVs into one MP3 and one captions file (.vtt) per slide.

Usage: <voice venv>/python -I audio.py <course folder> <wav folder> <music folder> <package folder> [slide ids...]
The voice is exported as approved before: atempo 0.90, loudnorm I=-18 TP=-1.5 LRA=11, 44.1 kHz mono 80 kbps.
The music follows the program's audio standard (docs/audio-standard.md) with the course's theme (plan "music",
themes.py). The music folder holds that theme's recordings. Files go to <package>/Narration/<scene>/<slide title>.mp3 and .vtt.
"""
import json, os, re, subprocess, sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from speech import caption  # noqa: E402
from themes import THEMES, DEFAULT  # noqa: E402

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


# The program's audio standard (program owner, 2026-12-24): a short musical opening that falls under the voice and fades
# away, no music under the teaching, short cues at turning points (a new lesson, a story opening, an action step), a
# moment of soft music to think after a story's opening question, and the theme again at the close, ending on the
# song's own closing chord. Where music and voice overlap the music sits 20 dB or more under the voice (W3C), and every
# change in level is gradual. Levels are in dB against -20 dBFS RMS; the narration is set to -18 LUFS.
STORY = re.compile(r"^(think (about|of|back)|imagine|picture|remember (a|the) time|consider a time)\b", re.I)


def piece(music_dir, theme, spec, start, seconds, level, fade, lowpass=None):
    """A stretch of the theme, at its own level, with a short fade in and a gentle fade out."""
    af = ([f"atempo={spec['tempo']}"] if spec.get("tempo", 1) != 1 else []) + ([f"lowpass=f={lowpass}"] if lowpass else [])
    m = decode(os.path.join(music_dir, theme["files"][spec["file"]]), af=",".join(af) or None, start=start, seconds=seconds + 0.5)
    m = m[: int(seconds * RATE)]
    m = m / (np.sqrt(np.mean(m ** 2)) + 1e-12) * db(-20 + level)
    k = int(0.03 * RATE); m[:k] *= np.linspace(0, 1, k)
    k = int(fade * RATE); m[len(m) - k:] *= np.linspace(1, 0, k) ** 2
    return m


def opening(voice, theme, music_dir):
    """About six seconds of the theme, falling under the voice as it starts and gone within a few seconds after."""
    v = len(voice) / RATE; lead = 6.0; total = lead + v + 0.6
    bed = music_bed(os.path.join(music_dir, theme["files"][theme["opening"]]), 0, total)
    env = [(0, -30), (1.5, -3), (4.5, -3), (lead, -25), (lead + 4.0, -25), (lead + 7.0, -60), (total, -60)]
    n = int(total * RATE); out = bed[:n] * envelope(env, n)
    out[int(lead * RATE): int(lead * RATE) + len(voice)] += voice
    return out, lead


def closing(voice, theme, music_dir):
    """The theme back quietly under the closing words, rising when they end into the song's own closing chord."""
    f = theme["final"]; lead = 1.0; end = lead + len(voice) / RATE; hit = end + 2.6; total = hit + f["ring"]
    m = decode(os.path.join(music_dir, theme["files"][f["file"]]), start=f["hit"] - hit, seconds=total)[: int(total * RATE)]
    m = m / (np.sqrt(np.mean(m[: int(hit * RATE)] ** 2)) + 1e-12) * db(-20)
    env = [(0, -60), (lead, -25), (end + 0.3, -25), (end + 1.8, -3), (hit + f["ring"] - 1.5, -3), (total, -60)]
    out = m * envelope(env, len(m))
    out[int(lead * RATE): int(lead * RATE) + len(voice)] += voice
    return out, lead


def before(voice, cue):
    """A cue, then the words."""
    return np.concatenate([cue, np.zeros(int(0.1 * RATE), dtype=np.float32), voice]), len(cue) / RATE + 0.1


def split_point(voice, approx):
    """The middle of the silence between two recorded paragraphs, nearest to approx seconds."""
    z = np.abs(voice) < 1e-6; best, i = None, 0
    while i < len(z):
        if z[i]:
            j = i
            while j < len(z) and z[j]: j += 1
            if j - i > 0.05 * RATE and (best is None or abs(j / RATE - approx) < abs(best[1] / RATE - approx)): best = (i, j)
            i = j
        else: i += 1
    return (best[0] + best[1]) // 2 if best and abs(best[1] / RATE - approx) < 1.5 else int(approx * RATE)


def story(voice, cut, cue, think):
    """The cue tucks under the opening question, then soft music while the learner thinks, then the rest."""
    first, rest = voice[:cut], voice[cut:]
    lead_in = len(cue) - int(0.9 * RATE); seg = np.zeros(lead_in + len(first), dtype=np.float32)
    tail = np.zeros(len(seg), dtype=np.float32); tail[: len(cue)] = cue; t = lead_in / RATE
    seg += tail * envelope([(0, 0), (t - 0.25, 0), (t + 0.05, -22), (t + 0.9, -40), (t + 1.0, -90)], len(seg))
    seg[lead_in:] += first
    pause = [np.zeros(int(0.4 * RATE), dtype=np.float32), think, np.zeros(int(0.3 * RATE), dtype=np.float32)]
    inserted = sum(len(x) for x in pause) / RATE
    return np.concatenate([seg] + pause + [rest]), t, (cut / RATE, inserted)


def stamp(t):
    h, rem = divmod(t, 3600); m, s = divmod(rem, 60)
    return f"{int(h):02d}:{int(m):02d}:{s:06.3f}"


def cues(chunks, lead, shift=None):
    """Captions of up to two short lines, timed by words within each recorded chunk. shift = (voice time, seconds):
    paragraphs from that point on start later by that many seconds (the moment to think inside a story slide)."""
    out = []
    for ch in chunks:
        words = caption(ch["text"]).split()
        start = lead + ch["start"] / TEMPO
        if shift and ch["start"] / TEMPO >= shift[0] - 0.3: start += shift[1]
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


def roles(plan, slides, wav):
    """What each slide's audio carries: the opening, the closing, a cue before it, a story opening, or the words alone."""
    heavy = plan.get("heavy", False)  # the race and racism courses: no music before or under a painful story
    out = {}
    for n, s in enumerate(slides):
        if n == 0: out[s["id"]] = "opening"
        elif n == len(slides) - 1: out[s["id"]] = "closing"
        elif s["kind"] == "section": out[s["id"]] = "lesson"
        elif s["kind"] in ("act", "form"): out[s["id"]] = "action"
        else:
            log = os.path.join(wav, voice_name(plan, s) + ".log.json")
            chunks = json.load(open(log))["chunks"] if os.path.exists(log) else []
            out[s["id"]] = "story" if (not heavy and len(chunks) > 1 and STORY.match(chunks[0]["text"].strip())) else None
    return out


def voice_name(plan, s):
    return f"{plan.get('voice_prefix', 'aa')}__{s['id']}"


def main():
    course_dir, wav, music_dir, pack = sys.argv[1:5]
    only = set(sys.argv[5:])
    plan = json.load(open(os.path.join(course_dir, "plan.json")))
    theme = THEMES[plan.get("music", DEFAULT)]
    slides = [s for s in plan["slides"] if s["kind"] != "question"]
    role = roles(plan, slides, wav)
    turn = {"lesson": 0, "action": 0, "story": 0}
    pick = {}
    for s in slides:  # each cue takes the next bar in its list, in slide order, whichever slides are exported now
        r = role[s["id"]]
        if r in turn:
            spec = theme[r]; pick[s["id"]] = spec["starts"][turn[r] % len(spec["starts"])]; turn[r] += 1
    done = missing = 0
    for s in slides:
        if only and s["id"] not in only: continue
        name = voice_name(plan, s)
        src = os.path.join(wav, name + ".wav")
        if not os.path.exists(src):
            missing += 1; continue
        log = json.load(open(os.path.join(wav, name + ".log.json")))
        voice = decode(src, af=f"atempo={TEMPO},loudnorm=I=-18:TP=-1.5:LRA=11")
        r, shift = role[s["id"]], None
        v = len(voice) / RATE
        if r == "opening":
            samples, lead = opening(voice, theme, music_dir); music = [(0.3, lead - 0.2)]
        elif r == "closing":
            samples, lead = closing(voice, theme, music_dir); music = [(lead + v + 0.4, len(samples) / RATE - 0.5)]
        elif r in ("lesson", "action"):
            spec = theme[r]
            samples, lead = before(voice, piece(music_dir, theme, spec, pick[s["id"]], spec["bar"] / spec["tempo"], -4, 0.9))
            music = [(0.0, lead - 0.2)]
        elif r == "story":
            spec, th = theme["story"], theme["think"]
            cue = piece(music_dir, theme, spec, pick[s["id"]], spec["bar"] / spec["tempo"] + 0.9, -4, 0.5)
            think = piece(music_dir, theme, th, th["start"], 7.0, -11, 2.5, lowpass=th["lowpass"])
            k = int(0.6 * RATE); think[:k] *= np.linspace(0, 1, k)
            cut = split_point(voice, log["chunks"][1]["start"] / TEMPO)
            samples, lead, shift = story(voice, cut, cue, think)
            music = [(0.0, lead - 0.2), (lead + cut / RATE + 0.4, lead + cut / RATE + 0.4 + len(think) / RATE)]
        else: samples, lead, music = voice, 0.0, []
        base = os.path.join(pack, "Narration", scene_folder(s["scene"]), slug(s["title"]))
        encode(samples, base + ".mp3", fade_in=r is None)
        vtt = ["WEBVTT", ""]
        # The music has a caption of its own while no one speaks, so a learner who cannot hear it knows it is there.
        said = [(a, min(b, len(samples) / RATE), lines(t)) for a, b, t in cues(log["chunks"], lead, shift)]
        for a, b, t in sorted(said + [(a, b, "[Music]") for a, b in music if b - a >= 1.0]):
            vtt += [f"{stamp(a)} --> {stamp(b)}", t, ""]
        open(base + ".vtt", "w", encoding="utf-8").write("\n".join(vtt))
        done += 1
        if r: print(f"  {s['id']}: {r}" + (f" (bar at {pick[s['id']]} s)" if s["id"] in pick else ""))
    print(f"{done} slides exported, {missing} not recorded yet")


if __name__ == "__main__":
    main()
