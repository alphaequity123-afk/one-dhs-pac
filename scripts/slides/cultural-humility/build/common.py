"""Shared pieces for the Cultural Humility slide course build: the source with wording rules applied, ids, text measuring."""
import json, hashlib, re, copy, os
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = '/tmp/claude-0/s/497655249612/scratchpad/ch-slides'
REPO = '/home/user/ch-slides'
RAW = json.load(open(f'{ROOT}/src/ch-dsd.json'))

# ---------------------------------------------------------------------------------------------------------------
# Wording rules. Each entry: where, the exact words there today, the words in the slide course, and why.
WHY_EX = 'Retired word: say "example", never "scenario" or "fictional".'
WHY_SM = 'Owner ruling: "senior manager", never "division director". The cast label and every later mention of the same person follow, so the reader meets one name for one person.'
PATCHES = [
    ('simulations[0].intro', 'In this scenario, a visitor', 'In this example, a visitor', WHY_EX),
    ('simulations[3].background', 'belong to this fictional case;', 'belong to this example case;', WHY_EX),
    ('simulations[3].decisions[1].setup', 'For this fictional case, the record', 'For this example case, the record', WHY_EX),
    ('simulations[3].decisions[2].choices[1].consequence', 'In the scenario, an interpreter', 'In the example, an interpreter', WHY_EX),
    ('simulations[3].decisions[4].choices[0].consequence', 'submission options for the fictional case.', 'submission options for the example case.', WHY_EX),
    ('simulations[4].background', 'The case facts and proposed outcome are fictional;', 'The case facts and proposed outcome are an example;', WHY_EX),
    ('simulations[4].decisions[2].setup', 'For this fictional decision exercise,', 'For this example decision exercise,', WHY_EX),
    ('simulations[4].decisions[2].choices[0].consequence', 'On this fictional record,', 'On this example record,', WHY_EX),
    ('simulations[6].background', 'A fictional DHS grant program', 'An example DHS grant program', WHY_EX),
    ('simulations[6].decisions[0].choices[1].consequence', 'that this fictional applicant does not', 'that this example applicant does not', WHY_EX),
    ('simulations[6].decisions[4].choices[2].consequence', 'in this fictional round,', 'in this example round,', WHY_EX),
    ('simulations[7].background', 'This fictional licensing review', 'This example licensing review', WHY_EX),
    ('simulations[7].decisions[0].choices[0].consequence', 'in twenty minutes in this scenario;', 'in twenty minutes in this example;', WHY_EX),
    ('simulations[7].decisions[0].choices[1].feedback[1].text', 'is a scenario event, not a service guarantee.', 'is an event in this example, not a service guarantee.', WHY_EX),
    ('simulations[8].intro', 'you examine a fictional notice requirement', 'you examine an example notice requirement', WHY_EX),
    ('simulations[8].background', 'In this fictional program, a new law', 'In this example program, a new law', WHY_EX),
    ('simulations[8].background', 'due to the division director in three weeks', 'due to your senior manager in three weeks', WHY_SM),
    ('simulations[8].cast[4].label', 'your director', 'your senior manager', WHY_SM),
    ('simulations[8].decisions[1].setup', 'In this fictional program, legal review', 'In this example program, legal review', WHY_EX),
    ('simulations[8].decisions[3].setup', 'Your director asks for an update', 'Your senior manager asks for an update', WHY_SM),
    ('simulations[8].decisions[3].prompt', 'What goes to your director?', 'What goes to your senior manager?', WHY_SM),
    ('simulations[8].decisions[3].choices[0].consequence', 'with findings due to the director in six weeks', 'with findings due to your senior manager in six weeks', WHY_SM),
    ('simulations[8].decisions[3].choices[0].feedback[2].text', 'In updates to your director, try three parts', 'In updates to your senior manager, try three parts', WHY_SM),
    ('simulations[8].decisions[3].choices[1].consequence', 'Your director shares the success claim upward', 'Your senior manager shares the success claim upward', WHY_SM),
    ('simulations[8].decisions[3].choices[2].consequence', 'Your director asks county relations', 'Your senior manager asks county relations', WHY_SM),
    ('simulations[8].decisions[3].choices[3].consequence', 'Your update to the director slips.', 'Your update to your senior manager slips.', WHY_SM),
    ('simulations[9].decisions[2].setup', 'a fictional system field recording', 'an example system field recording', WHY_EX),
    ('facilitator.purpose', 'focused on the fictional examples so', 'focused on the examples so', WHY_EX),
]

def _walk_to(obj, path):
    parts = re.findall(r'[^.\[\]]+|\[\d+\]', path)
    keys = [int(p[1:-1]) if p.startswith('[') else p for p in parts]
    for k in keys[:-1]: obj = obj[k]
    return obj, keys[-1]

def patched_source():
    d = copy.deepcopy(RAW)
    done = []
    for path, old, new, why in PATCHES:
        holder, key = _walk_to(d, path)
        before = holder[key]
        assert old in before, (path, old)
        assert before.count(old) == 1, (path, old)
        holder[key] = before.replace(old, new)
        done.append({'where': path, 'old': old, 'new': new, 'why': why, 'before': before, 'after': holder[key]})
    return d, done

RETIRED = re.compile(r'scenario|fictional|pilot|digital twin|equity director|division director', re.I)

def strings(o, path=''):
    if isinstance(o, dict):
        for k, v in o.items(): yield from strings(v, f'{path}.{k}' if path else k)
    elif isinstance(o, list):
        for i, v in enumerate(o): yield from strings(v, f'{path}[{i}]')
    elif isinstance(o, str): yield path, o

# ---------------------------------------------------------------------------------------------------------------
# Ids: 12 small letters and numbers, from a readable key, so a rebuild gives the same ids.
_seen = {}
def nid(key):
    n = int.from_bytes(hashlib.sha256(key.encode()).digest()[:9], 'big')
    s = ''
    while n: n, r = divmod(n, 36); s = '0123456789abcdefghijklmnopqrstuvwxyz'[r] + s
    out = 'c' + s[:11].rjust(11, '0')
    assert _seen.get(out, key) == key, f'id clash {key} {_seen[out]}'
    assert key not in _seen.values() or _seen.get(out) == key, f'key used twice: {key}'
    _seen[out] = key
    return out
def reset_ids(): _seen.clear()

# ---------------------------------------------------------------------------------------------------------------
# Text measuring with the player's own font (Google Sans Flex), regular and bold.
_FONT = f'{REPO}/public/equity-toolkit-player/sans.woff2'
_reg = TTFont(_FONT); _bold = instancer.instantiateVariableFont(TTFont(_FONT), {'wght': 700})
_W = {}
for name, font in (('r', _reg), ('b', _bold)):
    cmap = font.getBestCmap(); hmtx = font['hmtx']
    _W[name] = {chr(c): hmtx[g][0] / 2000 for c, g in cmap.items()}
def text_w(s, size, bold=False):
    table = _W['b' if bold else 'r']
    return sum(table.get(ch, 0.6) for ch in s) * size

LINE = 1.3
def para_lines(runs, width, size, bold_all=False):
    """Greedy word wrap, as a browser does it. Returns the number of lines."""
    words = []
    for run in runs:
        b = bold_all or bool(run.get('strong'))
        parts = re.split(r'( )', run['text'])
        for p in parts:
            if p == '': continue
            words.append((p, b))
    # join tokens into words (a word may span runs)
    lines, cur = 1, 0.0
    space = text_w(' ', size)
    pending = 0.0
    i = 0
    tokens = []
    buf = 0.0; have = False
    for p, b in words:
        if p == ' ':
            if have: tokens.append(buf); buf = 0.0; have = False
        else:
            buf += text_w(p, size, b); have = True
    if have: tokens.append(buf)
    cur = 0.0
    for w in tokens:
        if cur == 0: cur = w
        elif cur + space + w <= width: cur += space + w
        else: lines += 1; cur = w
    return lines

def text_height(paragraphs, width, size, safety=0.965):
    """The height the paragraphs take in a text object `width` units wide, at `size` units."""
    width = width * safety
    h = 0.0; i = 0; last_margin = 0.0
    while i < len(paragraphs):
        p = paragraphs[i]
        if p['style'] in ('list', 'numbered'):
            j = i
            while j < len(paragraphs) and paragraphs[j]['style'] == p['style']: j += 1
            for k in range(i, j):
                n = para_lines(paragraphs[k]['runs'], width - 1.3 * size, size)
                h += n * size * LINE + (0.25 * size if k < j - 1 else 0.25 * size)
            last_margin = 0.5 * size; h += last_margin
            i = j
        else:
            if p['style'] == 'heading': fs, lh, bold = 48, 1.2, True
            elif p['style'] == 'subheading': fs, lh, bold = 36, 1.2, True
            else: fs, lh, bold = size, LINE, False
            n = para_lines(p['runs'], width, fs, bold)
            last_margin = 0.5 * fs
            h += n * fs * lh + last_margin
            i += 1
    return h - last_margin

def pick_size(paragraphs, width, height, sizes=(28, 26, 24)):
    for s in sizes:
        if text_height(paragraphs, width, s) <= height: return s
    return None

# ---------------------------------------------------------------------------------------------------------------
def stable_shuffle(items, key):
    """lib/trainings/order.ts stableShuffle, so choices keep the order learners see today."""
    def imul(a, b): return ((a & 0xffffffff) * (b & 0xffffffff)) & 0xffffffff
    h = 2166136261
    for ch in key:
        h ^= ord(ch); h = imul(h, 16777619)
    s = (h & 0xffffffff) or 1
    out = list(items)
    for i in range(len(out) - 1, 0, -1):
        s = imul(s ^ (s >> 15), 2246822507)
        s = imul(s ^ (s >> 13), 3266489909)
        s = (s ^ (s >> 16)) & 0xffffffff
        j = s % (i + 1)
        out[i], out[j] = out[j], out[i]
    return out

STYLE_LABEL = {'affirm-extend': 'What worked', 'compare-coach': 'Another way', 'normalize-reframe': 'A common reaction',
               'reflective-prompt': 'Reflect', 'feed-forward': 'Next time', 'another-perspective': 'See another perspective'}
LEVEL = {'foundational': 'Foundational', 'intermediate': 'Intermediate', 'advanced': 'Advanced'}
FAMILY = {'all-staff': 'All staff', 'executive': 'Executive leadership', 'managers': 'Managers and directors', 'supervisors': 'Supervisors',
          'policy-program': 'Policy and program professionals', 'licensing-integrity': 'Licensing, investigations and program integrity',
          'eligibility-public': 'Eligibility and direct public service', 'data-research': 'Data, research and evaluation',
          'finance-contracts': 'Finance, contracts and grants', 'enterprise-services': 'Enterprise professional services',
          'admin-support': 'Administrative and technical support'}
# Short names for slide titles, so a title fits its bar.
SHORT = {'all-staff': 'All staff', 'executive': 'Executive leadership', 'managers': 'Managers', 'supervisors': 'Supervisors',
         'policy-program': 'Policy and program', 'licensing-integrity': 'Licensing and integrity',
         'eligibility-public': 'Eligibility and public service', 'data-research': 'Data and research',
         'finance-contracts': 'Finance and contracts', 'enterprise-services': 'Enterprise services', 'admin-support': 'Administrative support'}
