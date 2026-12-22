#!/usr/bin/env python3
"""Puts each narration clip together from its recorded pieces (or from its cut of the recording on the page today),
sets its loudness to about -16 LUFS, writes it as an MP3 into the application, and writes its captions.
Writes audio/manifest.json (what the course generator reads) and NARRATION-QC.md.

A clip is put together only when every one of its pieces has been listened to and picked."""
import collections, difflib, glob, json, os, re, statistics, subprocess, sys, wave
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import words as W
ROOT = '/tmp/claude-0/s/497655249612/scratchpad/ch-slides'; A = f'{ROOT}/audio'
OUT = '/home/user/ch-slides/public/audio/cultural-humility'
TARGET = -16.0; RATE = 24000
os.makedirs(OUT, exist_ok=True); os.makedirs(f'{A}/tmp', exist_ok=True)
plan = json.load(open(f'{A}/plan.json'))
cut = set(json.load(open(f'{A}/cut.json'))['cut']) if os.path.exists(f'{A}/cut.json') else set()
state_path = f'{A}/assembled.json'
state = json.load(open(state_path)) if os.path.exists(state_path) else {}

def read_wav(path):
    with wave.open(path) as f:
        assert f.getsampwidth() == 2 and f.getnchannels() == 1, path
        return np.frombuffer(f.readframes(f.getnframes()), dtype='<i2').astype(np.float32) / 32768, f.getframerate()
def write_wav(path, w, rate):
    with wave.open(path, 'wb') as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(rate); f.writeframes((np.clip(w, -1, 1) * 32767).astype('<i2').tobytes())
def loudness(path):
    """Integrated loudness (LUFS) and true peak (dBTP), by ffmpeg's EBU R 128 meter."""
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    tail = r[r.rfind('Summary:'):]
    i = re.search(r'I:\s+(-?[\d.]+|-inf) LUFS', tail); p = re.search(r'Peak:\s+(-?[\d.]+|-inf) dBFS', tail)
    return (float(i.group(1)) if i and i.group(1) != '-inf' else None), (float(p.group(1)) if p and p.group(1) != '-inf' else None)
def trim(w, rate, keep=0.06):
    """Removes silence at both ends of a piece, keeping a short edge, so the pauses between pieces are the ones set here."""
    level = np.abs(w); loud = np.where(level > 0.01)[0]
    if not len(loud): return w, 0.0
    a = max(0, loud[0] - int(keep * rate)); b = min(len(w), loud[-1] + int(keep * rate))
    return w[a:b], a / rate

def sub(word): return W.tokens(word, eq=[])
def word_times(text, heard_words, duration):
    """A start and end time for every word of the script, from the listener's word times."""
    script_words = text.split()
    s_tok, s_ix = [], []
    for i, w in enumerate(script_words):
        for t in sub(w) or ['']: s_tok.append(t); s_ix.append(i)
    h_tok, h_time = [], []
    for w, st, en in heard_words:
        for t in sub(w): h_tok.append(t); h_time.append((st, en))
    times = [None] * len(script_words)
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, s_tok, h_tok, autojunk=False).get_opcodes():
        if op != 'equal': continue
        for k in range(i2 - i1):
            st, en = h_time[j1 + k]; i = s_ix[i1 + k]
            times[i] = (st, en) if times[i] is None else (min(times[i][0], st), max(times[i][1], en))
    # words the listener did not line up: spread evenly between their neighbours
    known = [i for i, t in enumerate(times) if t]
    if not known: return [(duration * i / len(script_words), duration * (i + 1) / len(script_words)) for i in range(len(script_words))]
    for i in range(len(times)):
        if times[i]: continue
        before = max([k for k in known if k < i], default=None); after = min([k for k in known if k > i], default=None)
        lo = times[before][1] if before is not None else 0.0; hi = times[after][0] if after is not None else duration
        span = [k for k in range((before if before is not None else -1) + 1, after if after is not None else len(times))]
        pos = span.index(i); step = (hi - lo) / len(span)
        times[i] = (lo + pos * step, lo + (pos + 1) * step)
    return times
def cues_of(words, limit=84):
    """Caption cues of at most `limit` characters, breaking after punctuation where there is some. words: [(text, start, end)]."""
    out, cur = [], []
    def flush(upto=None):
        nonlocal cur
        take = cur if upto is None else cur[:upto]
        if take: out.append({'start': round(take[0][1], 2), 'end': round(take[-1][2], 2), 'text': ' '.join(w[0] for w in take)})
        cur = [] if upto is None else cur[upto:]
    for w in words:
        if cur and len(' '.join(x[0] for x in cur)) + 1 + len(w[0]) > limit:
            best = None
            for k in range(len(cur), max(0, len(cur) - 7), -1):       # a break after punctuation, not too early
                if re.search(r'[,;:.?!”]$', cur[k - 1][0]) and len(' '.join(x[0] for x in cur[:k])) >= limit * 0.45: best = k; break
            flush(best)
        cur.append(w)
        if re.search(r'[.?!]”?$', w[0]) and len(' '.join(x[0] for x in cur)) >= limit * 0.6: flush()
    flush()
    for i, c in enumerate(out):                                       # a cue stays up until the next one, or a little after its last word
        nxt = out[i + 1]['start'] if i + 1 < len(out) else None
        c['end'] = round(min(nxt, c['end'] + 0.9) if nxt is not None else c['end'] + 0.4, 2)
        if c['end'] <= c['start']: c['end'] = round(c['start'] + 0.3, 2)
    return out

def build(key):
    clip = plan['clips'][key]; name = re.sub(r'[^a-z0-9-]+', '-', key.lower()).strip('-')
    if key in cut:
        meta_path = f'{A}/cut/{key}.json'
        if not os.path.exists(meta_path): return None
        meta = json.load(open(meta_path)); w, rate = read_wav(f'{A}/cut/{key}.wav')
        d = W.diffs(clip['script'], meta['heard'])               # compared again here, so a rule added later applies to every clip alike
        cues = meta['cues']; info = {'source': 'cut', 'match': not d, 'diffs': d, 'voice': None, 'takes': 0, 'pieces': 0, 'second': 0, 'from': f"{meta['part']} {meta['from']:.2f}-{meta['to']:.2f}s"}
    else:
        picks = []
        for ch in clip['chunks']:
            p = f"{A}/chunks/{ch['h']}.pick.json"
            if not os.path.exists(p): return None
            picks.append(json.load(open(p)))
        parts, timed, t = [np.zeros(int(0.15 * RATE), dtype=np.float32)], [], 0.15
        voices, diffs, takes, second = [], [], 0, 0
        for ch, pick in zip(clip['chunks'], picks):
            base = f"{A}/chunks/{ch['h']}-t{pick['take']}"
            w, rate = read_wav(base + '.wav'); assert rate == RATE, rate
            meta = json.load(open(base + '.json')); asr = json.load(open(base + '.asr.json'))
            w, shift = trim(w, rate)
            wt = word_times(ch['text'], [(x[0], x[1] - shift, x[2] - shift) for x in asr['words']], len(w) / rate)
            if wt: wt[0] = (0.0, wt[0][1])          # a piece is trimmed to where its speech starts, so its first word starts with it
            for word, (st, en) in zip(ch['text'].split(), wt): timed.append((word, t + max(0, st), t + max(0.05, en)))
            parts += [w, np.zeros(int(ch['pause'] * RATE), dtype=np.float32)]; t += len(w) / rate + ch['pause']
            voices.append(meta['voice']); takes = max(takes, pick['takes']); second += 'second hearing' in asr.get('listener', '')
            if not pick['match']: diffs += pick.get('diffs', [])
            if not meta['ok']: diffs.append({'script': ch['text'][:40], 'heard': f"voice measure {meta['voice']} or pace {meta['wps']} outside the bounds"})
        parts[-1] = np.zeros(int(0.35 * RATE), dtype=np.float32)
        w = np.concatenate(parts); rate = RATE
        cues = cues_of(timed)
        info = {'source': 'made', 'match': not diffs, 'diffs': diffs, 'voice': min(voices), 'takes': takes, 'pieces': len(picks), 'second': second}
    tmp = f'{A}/tmp/{name}.wav'; write_wav(tmp, w, rate)
    lufs, peak = loudness(tmp)
    return name, tmp, lufs, peak, len(w) / rate, cues, info

ready = {}
for key in plan['order']:
    sig = json.dumps([plan['clips'][key]['script'], [json.load(open(f"{A}/chunks/{c['h']}.pick.json"))['take'] if os.path.exists(f"{A}/chunks/{c['h']}.pick.json") else None for c in plan['clips'][key]['chunks']], key in cut])
    if key in state and state[key].get('sig') == sig and os.path.exists(f"{OUT}/{state[key]['file']}"): continue
    r = build(key)
    if r: ready[key] = (sig,) + r
# one gain for clips too short to measure: the middle gain of the others
gains = [TARGET - r[3] for r in ready.values() if r[3] is not None and r[5] >= 3] + [v['gain'] for v in state.values() if v.get('gain') is not None and v['seconds'] >= 3]
middle = statistics.median(gains) if gains else 0.0
for key, (sig, name, tmp, lufs, peak, seconds, cues, info) in ready.items():
    gain = TARGET - lufs if (lufs is not None and seconds >= 3) else middle
    if peak is not None and peak + gain > -1.0: limiter = ',alimiter=limit=0.89:attack=5:release=50:level=false'
    else: limiter = ''
    mp3 = f'{OUT}/{name}.mp3'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', f'volume={gain:.2f}dB{limiter}', '-ar', str(RATE), '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '48k', '-map_metadata', '-1', '-write_xing', '1', mp3], check=True)
    out_lufs, out_peak = loudness(mp3)
    if out_lufs is not None and seconds >= 3 and abs(TARGET - out_lufs) > 0.25:     # the limiter or the encoder moved it: set it again from what came out
        gain += TARGET - out_lufs
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', f'volume={gain:.2f}dB,alimiter=limit=0.89:attack=5:release=50:level=false', '-ar', str(RATE), '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '48k', '-map_metadata', '-1', '-write_xing', '1', mp3], check=True)
        out_lufs, out_peak = loudness(mp3)
    os.remove(tmp)
    dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp3], capture_output=True, text=True).stdout.strip())
    state[key] = {'sig': sig, 'file': f'{name}.mp3', 'bytes': os.path.getsize(mp3), 'seconds': round(dur, 2), 'gain': round(gain, 2), 'lufs': out_lufs, 'peak': out_peak,
                  'cues': cues, **info, 'group': plan['clips'][key]['group'], 'where': plan['clips'][key]['where'], 'words': len(plan['clips'][key]['script'].split())}
    print(f"{key}: {info['source']} {dur:.1f}s {out_lufs} LUFS match {info['match']}", flush=True)
json.dump(state, open(state_path, 'w'), indent=1, ensure_ascii=False)

# ---- what the course generator reads --------------------------------------------------------------------------------
manifest = {}
for key in plan['order']:
    s = state.get(key)
    if not s or s['sig'] != json.dumps([plan['clips'][key]['script'], [json.load(open(f"{A}/chunks/{c['h']}.pick.json"))['take'] if os.path.exists(f"{A}/chunks/{c['h']}.pick.json") else None for c in plan['clips'][key]['chunks']], key in cut]): continue
    manifest[key] = {'file': s['file'], 'bytes': s['bytes'], 'seconds': s['seconds'], 'script': plan['clips'][key]['script'], 'cues': s['cues'], 'checked': bool(s['match'])}
json.dump(manifest, open(f'{A}/manifest.json', 'w'), indent=1, ensure_ascii=False)

# ---- the record ------------------------------------------------------------------------------------------------------
done = [k for k in plan['order'] if k in manifest]
by = collections.OrderedDict()
for k in plan['order']:
    g = plan['clips'][k]['group']; r = by.setdefault(g, {'clips': 0, 'done': 0, 'cut': 0, 'made': 0, 'seconds': 0.0, 'match': 0, 'words': 0, 'words_done': 0})
    r['clips'] += 1; r['words'] += len(plan['clips'][k]['script'].split())
    if k in manifest:
        s = state[k]; r['done'] += 1; r[s['source']] += 1; r['seconds'] += s['seconds']; r['match'] += bool(s['match']); r['words_done'] += s['words']
tot = {f: sum(r[f] for r in by.values()) for f in ('clips', 'done', 'cut', 'made', 'seconds', 'match', 'words', 'words_done')}
lufs = [state[k]['lufs'] for k in done if state[k]['lufs'] is not None and state[k]['seconds'] >= 3]
short = [state[k]['lufs'] for k in done if state[k]['lufs'] is not None and state[k]['seconds'] < 3]
voices = [state[k]['voice'] for k in done if state[k]['voice'] is not None]
GROUP = {'core': 'The course: start, six parts, practice chooser, action plan, closing, sources', 'all-staff': 'Practice: All staff'}
L = ['# Cultural Humility slide course: narration record\n',
     'Written by `audio/assemble.py`. One row for every narration clip: a slide, or a panel that opens on a slide.\n',
     '## Result\n',
     f"- Narration clips in the course: **{tot['clips']}** ({tot['words']:,} words). Recorded so far: **{tot['done']}** ({tot['words_done']:,} words, {tot['seconds'] / 60:.1f} minutes). Not yet recorded: **{tot['clips'] - tot['done']}**.",
     f"- Of the recorded clips, **{tot['cut']}** were cut from the recording on the page today and **{tot['made']}** were made new, all in the same voice.",
     f"- Words match the script word for word (speech to text, then compared): **{tot['match']} of {tot['done']}**. Clips that differ are listed below with what was heard.",
     (f"- Loudness of clips of 3 seconds or more: {min(lufs):.1f} to {max(lufs):.1f} LUFS (target {TARGET:.0f}); median {statistics.median(lufs):.1f}." if lufs else '- Loudness: nothing recorded yet.'),
     (f"- Clips shorter than 3 seconds ({len(short)}) are too short for the loudness meter to be exact; they carry the same gain as the others and read {min(short):.1f} to {max(short):.1f} LUFS." if short else ''),
     (f"- Voice measure of the new clips against the reader's reference (the route keeps a piece at 0.93 or above): lowest {min(voices):.3f}, median {statistics.median(voices):.3f}." if voices else ''),
     '- Format: MP3, one channel, 24 kHz, 48 kbit/s. Captions are the script itself, timed from the listener’s word times; a clip is marked “captions checked” only when its words match.\n']
if os.path.exists(f'{A}/host-check.json'):
    hc = json.load(open(f'{A}/host-check.json')); cj = json.load(open(f'{A}/cut.json'))
    h1 = [x for v in hc.values() if v['host'] == 'host1' for x in v['scores']]; h2 = [x for v in hc.values() if v['host'] == 'host2' for x in v['scores']]
    L += ['## Whose voice is on the page today\n',
          'The recording on the page today has two speakers (repo record `data/media/releases/cultural-humility-v3-v4-provenance.json.gz`: “the two speakers in the user-selected program podcast recording”). '
          f"Twelve seconds from the middle of each scene were measured against the reader's reference with the engine's own speaker measure: every scene of the first speaker, every third scene of the second.\n",
          f"- First speaker (a woman, {len(h1)} scenes): {min(h1):.3f} to {max(h1):.3f}. Two of her scenes were also measured whole and by halves: 0.982 to 0.984.",
          f"- Second speaker (a man, {len(h2)} scenes measured): {min(h2):.3f} to {max(h2):.3f}.",
          f"- Rule used: the first speaker counts as the reader only at 0.96 or more on every piece and at least 0.02 clear of the second speaker (other approved voices reach 0.94 on this measure; the reader's own recordings read 0.986 to 0.991, per docs/KELLY-READINGS.md). Result: **{'the first speaker is the reader; her ' + str(len(cj['cut'])) + ' scenes were cut from the recording' if cj['host1_is_kelly'] else 'not established; every scene was made new'}**.\n"]
eq = json.load(open(f'{A}/equiv.json'))
pieces_all = sum(state[k].get('pieces', 0) for k in done); pieces_second = sum(state[k].get('second', 0) for k in done)
retaken = sum(1 for k in done if (state[k].get('takes') or 0) > 1)
L += ['## How the words were compared\n',
      'Every piece was transcribed by a speech recogniser (Whisper small.en) and compared with its script word by word, ignoring capitals, punctuation and accents. A piece whose words differed was recorded again, up to three takes, and the first take that matched was kept.\n',
      f"- Second hearing. The recogniser writes “here's” for a plainly spoken “here is” (in one piece the word lasts 0.7 seconds). A piece that differed was therefore heard a second time by the same recogniser after seven plain sentences in full forms, none of them from the course. Of {pieces_all} pieces in the recorded clips, {pieces_second} matched on the second hearing; takes that still differed were recorded again. A larger second recogniser (medium.en) was used for the cut scenes; it could not run beside the voice job within this machine's shared memory limit.",
      '- Same sounds. “ask someone” and “asks someone” cannot be told apart by ear or by the recogniser (a final s runs into the s that starts the next word), so that one pattern is not counted as a difference.',
      '- Spellings the recogniser may choose for the same sounds, counted as the same word: ' + '; '.join(f"“{b.strip()}” for “{a.strip()}”" for a, b in eq) + '. The two surnames are source authors named in the scenes.',
      f"- Clips where at least one piece needed more than one take: {retaken}.\n"]
if os.path.exists(f'{A}/cut.json') and json.load(open(f'{A}/cut.json')).get('remade'):
    L += ['## Scenes not cut although the reader already reads them\n'] + [f"- `{k}`: {why}" for k, why in json.load(open(f'{A}/cut.json'))['remade'].items()] + ['']
L += ['## By section\n', '| Section | Clips | Recorded | Cut | Made | Minutes | Words match |', '|---|---:|---:|---:|---:|---:|---:|']
for g, r in by.items():
    L.append(f"| {GROUP.get(g, 'Practice: ' + g)} | {r['clips']} | {r['done']} | {r['cut']} | {r['made']} | {r['seconds'] / 60:.1f} | {r['match']} of {r['done']} |")
L.append(f"| **All** | {tot['clips']} | {tot['done']} | {tot['cut']} | {tot['made']} | {tot['seconds'] / 60:.1f} | {tot['match']} of {tot['done']} |\n")
bad = [k for k in done if not state[k]['match']]
L.append('## Clips whose words differ from the script\n')
if not bad: L.append('None.\n')
for k in bad:
    L.append(f"- `{k}` ({state[k]['where']}): " + '; '.join(f"script “{d['script']}”, heard “{d['heard']}”" for d in state[k]['diffs']))
L.append('')
missing = [k for k in plan['order'] if k not in manifest]
L.append('## Not yet recorded\n')
if not missing: L.append('None.\n')
else:
    mg = collections.Counter(plan['clips'][k]['group'] for k in missing)
    for g, n in mg.items(): L.append(f"- {GROUP.get(g, 'Practice: ' + g)}: {n} clips")
    L.append('')
L += ['## Every clip\n', '| Clip | Where | Source | Seconds | LUFS | Voice | Takes | Words match |', '|---|---|---|---:|---:|---:|---:|---|']
for k in plan['order']:
    if k in manifest:
        s = state[k]
        L.append(f"| `{k}` | {s['where']} | {'cut (' + s['from'] + ')' if s['source'] == 'cut' else 'made'} | {s['seconds']:.1f} | {s['lufs'] if s['lufs'] is not None else ''} | {s['voice'] if s['voice'] is not None else 'measured above'} | {s['takes'] or ''} | {'yes' if s['match'] else 'NO'} |")
    else:
        L.append(f"| `{k}` | {plan['clips'][k]['where']} | not recorded | | | | | |")
open(f'{ROOT}/NARRATION-QC.md', 'w').write('\n'.join(x for x in L if x is not None) + '\n')
print(f"assembled now {len(ready)}; recorded {tot['done']} of {tot['clips']} clips, {tot['seconds'] / 60:.1f} min; match {tot['match']}; cut {tot['cut']}, made {tot['made']}")
