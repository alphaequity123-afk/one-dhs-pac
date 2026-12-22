#!/usr/bin/env python3
"""Turns the narration scripts (build/clips.json) into the list of pieces to record: audio/plan.json.
A piece is a group of whole sentences of at most 26 words, as in the Kelly route (voice-work/gen_kelly.py)."""
import hashlib, json, re, collections
ROOT = '/tmp/claude-0/s/497655249612/scratchpad/ch-slides'
clips = json.load(open(f'{ROOT}/build/clips.json'))
ORDER = ['core', 'all-staff', 'admin-support', 'data-research', 'eligibility-public', 'enterprise-services', 'executive', 'finance-contracts',
         'licensing-integrity', 'managers', 'policy-program', 'supervisors']
def pieces(text):
    """Sentence groups of at most 26 words. A very short opening (a label such as "A." or "Reflect.") stays with what follows."""
    out, cur = [], []
    for s in re.split(r'(?<=[.!?”])\s+(?=[“A-Z0-9])', text.strip()):
        w = s.split()
        if cur and len(cur) + len(w) > 26 and len(cur) > 3: out.append(' '.join(cur)); cur = []
        cur += w
    if cur: out.append(' '.join(cur))
    return out
plan = {'order': [], 'clips': {}}
for g in ORDER:
    for key, v in clips.items():
        if v['group'] != g: continue
        paras = [p.strip() for p in re.split(r'\n+', v['script']) if p.strip()]
        merged = []
        for p in paras:                      # a label of a few words is spoken with the paragraph it introduces
            if merged and len(merged[-1].split()) <= 4: merged[-1] = merged[-1] + ' ' + p
            else: merged.append(p)
        chunks = []
        for n, p in enumerate(merged):
            ps = pieces(p)
            for i, t in enumerate(ps):
                chunks.append({'h': hashlib.sha1(t.encode()).hexdigest()[:16], 'text': t, 'pause': 0.30 if i < len(ps) - 1 else 0.55})
        plan['clips'][key] = {'group': g, 'where': v['where'], 'script': v['script'], 'chunks': chunks}
        plan['order'].append(key)
json.dump(plan, open(f'{ROOT}/audio/plan.json', 'w'), indent=1, ensure_ascii=False)
allc = [c for k in plan['order'] for c in plan['clips'][k]['chunks']]
by = collections.OrderedDict()
for k in plan['order']:
    g = plan['clips'][k]['group']; r = by.setdefault(g, [0, 0, 0]); r[0] += 1; r[1] += len(plan['clips'][k]['chunks']); r[2] += sum(len(c['text'].split()) for c in plan['clips'][k]['chunks'])
print('clips', len(plan['order']), 'pieces', len(allc), 'unique', len({c['h'] for c in allc}), 'words', sum(len(c['text'].split()) for c in allc))
print('longest piece', max(len(c['text'].split()) for c in allc), 'words; pieces over 40 words:', sum(1 for c in allc if len(c['text'].split()) > 40), '; pieces of 3 words or fewer:', [c['text'] for c in allc if len(c['text'].split()) <= 3][:20])
for g, r in by.items(): print(f'  {g:22s} clips {r[0]:3d} pieces {r[1]:4d} words {r[2]:5d}')
# the words of the pieces, joined, must be the words of the script
for k in plan['order']:
    a = ' '.join(c['text'] for c in plan['clips'][k]['chunks']).split(); b = plan['clips'][k]['script'].split()
    assert a == b, k
print('every script is covered by its pieces, word for word')
