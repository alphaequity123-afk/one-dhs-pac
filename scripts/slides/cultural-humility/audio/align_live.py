#!/usr/bin/env python3
"""Finds each scene's narration in the captions of the recording on the page today, word for word, and writes the times."""
import json, re, sys
sys.path.insert(0, '/tmp/claude-0/s/497655249612/scratchpad/ch-slides/build')
import common as c
ROOT = c.ROOT
D, _ = c.patched_source()
def words(t): return re.findall(r"[a-z0-9']+", t.lower().replace('’', "'").replace('‘', "'"))
def cues(path):
    out = []
    for block in open(path).read().split('\n\n'):
        lines = [l for l in block.strip().split('\n') if l]
        for i, l in enumerate(lines):
            m = re.match(r'(\d+):(\d+):([\d.]+) --> (\d+):(\d+):([\d.]+)', l)
            if m:
                g = m.groups(); st = int(g[0]) * 3600 + int(g[1]) * 60 + float(g[2]); en = int(g[3]) * 3600 + int(g[4]) * 60 + float(g[5])
                out.append({'start': st, 'end': en, 'text': ' '.join(lines[i + 1:])})
    return out
HOST1 = set('welcome-open welcome-entrance welcome-research welcome-path is-ongoing is-competence assume-observation assume-learned assume-self-critique assume-meaning-preference assume-rewrite practice-disclosure wrong-will-happen wrong-correction wrong-sideways wrong-downstream wrong-formal wrong-comfort closing'.split())
scenes = [(sc['id'], sc['narration']) for seg in D['segments'] for sc in seg['scenes']] + [(D['closing']['id'], D['closing']['narration'])]
out = {}
for part in ('v3', 'v4'):
    cs = cues(f'{ROOT}/live/{part}/captions.vtt')
    stream = []   # (word, cue index)
    for i, cu in enumerate(cs):
        for w in words(cu['text']): stream.append((w, i))
    flat = [w for w, _ in stream]
    for sid, narr in scenes:
        ws = words(narr)
        for k in range(len(flat) - len(ws) + 1):
            if flat[k] == ws[0] and flat[k:k + len(ws)] == ws:
                first, last = stream[k][1], stream[k + len(ws) - 1][1]
                # the scene must begin and end on cue edges, or the times are not exact
                clean_start = k == 0 or stream[k - 1][1] != first
                clean_end = k + len(ws) == len(flat) or stream[k + len(ws)][1] != last
                prev_end = cs[first - 1]['end'] if first else 0.0
                next_start = cs[last + 1]['start'] if last + 1 < len(cs) else None
                out[sid] = {'part': part, 'start': cs[first]['start'], 'end': cs[last]['end'], 'gap_before': round(cs[first]['start'] - prev_end, 3),
                            'gap_after': None if next_start is None else round(next_start - cs[last]['end'], 3), 'cues': [first, last], 'clean': clean_start and clean_end,
                            'words': len(ws), 'host': 'host1' if sid in HOST1 else 'host2',
                            'captions': [{'start': round(x['start'] - cs[first]['start'], 3), 'end': round(x['end'] - cs[first]['start'], 3), 'text': x['text']} for x in cs[first:last + 1]]}
                break
missing = [sid for sid, _ in scenes if sid not in out]
json.dump(out, open(f'{ROOT}/audio/live-align.json', 'w'), indent=1)
print('scenes', len(scenes), 'found word for word', len(out), 'missing', missing)
for sid, v in out.items(): print(f"{sid:28s} {v['part']} {v['start']:8.2f}-{v['end']:8.2f} {v['words']:4d}w gap {v['gap_before']:.2f}/{v['gap_after']} clean {v['clean']} {v['host']}")
