"""One screen on where the narration stands."""
import json, glob, os, time
A = '/tmp/claude-0/s/497655249612/scratchpad/ch-slides/audio'
plan = json.load(open(f'{A}/plan.json')); cut = set(json.load(open(f'{A}/cut.json'))['cut'])
g = {}
for k in plan['order']:
    c = plan['clips'][k]
    if k in cut: continue
    r = g.setdefault(c['group'], {'clips': 0, 'clips_done': 0, 'words': 0, 'words_done': 0})
    r['clips'] += 1; full = True
    for ch in c['chunks']:
        n = len(ch['text'].split()); r['words'] += n
        if os.path.exists(f"{A}/chunks/{ch['h']}.pick.json"): r['words_done'] += n
        else: full = False
    r['clips_done'] += full
now = time.time(); recent = [p for p in glob.glob(f'{A}/chunks/*-t[0-9].json') if now - os.path.getmtime(p) < 1800]
sound = sum(json.load(open(p))['seconds'] for p in recent); span = min(1800, now - min([os.path.getmtime(p) for p in recent], default=now)) or 1
rate = sum(len(json.load(open(p))['text'].split()) for p in recent if p.endswith('-t0.json')) / span          # new words a second
left = 0; line = []
for name, r in g.items():
    if r['words_done'] < r['words'] or name in ('core', 'all-staff'): line.append(f"{name} {r['clips_done']}/{r['clips']} clips, {r['words_done']}/{r['words']} words")
    left += r['words'] - r['words_done']
    if name == 'core': core_left = left
    if name == 'all-staff': both_left = left
print(time.strftime('%H:%M:%S'), '|', '; '.join(line[:3]), '| all words left', left)
eta = lambda w: time.strftime('%H:%M', time.localtime(now + w / rate)) if rate > 0 else '?'
picks = [json.load(open(p)) for p in glob.glob(f'{A}/chunks/*.pick.json')]
print(f"last 30 min: {len(recent)} takes, {sound:.0f}s of sound, {rate * 60:.0f} new words a minute | course done about {eta(core_left)}, all-staff about {eta(both_left)}, everything in {left / rate / 3600 if rate else 0:.1f} h"
      f" | picks {len(picks)}, not matching {sum(1 for p in picks if not p['match'])}, needed retakes {sum(1 for p in picks if p['takes'] > 1)}")
