"""How two texts are compared word for word: the script and what a speech recogniser heard."""
import difflib, json, os, re, unicodedata
HERE = os.path.dirname(os.path.abspath(__file__))
def equivalents():
    """Spellings the recogniser may choose for the same sounds (audio/equiv.json: [pattern, replacement] pairs)."""
    p = f'{HERE}/equiv.json'
    return json.load(open(p)) if os.path.exists(p) else []
def tokens(t, eq=None):
    t = ''.join(c for c in unicodedata.normalize('NFKD', t) if not unicodedata.combining(c))     # García and Garcia are the same word
    t = t.lower().replace('’', "'").replace('‘', "'")
    t = re.sub(r'[“”"]', ' ', t)
    t = re.sub(r'[-–—/]', ' ', t)
    t = re.sub(r"[^a-z0-9' ]", ' ', t)
    t = re.sub(r"(?<![a-z0-9])'+|'+(?![a-z0-9])", ' ', t)     # quote marks, not apostrophes inside a word
    t = ' ' + ' '.join(t.split()) + ' '
    for pat, rep in (eq if eq is not None else equivalents()): t = re.sub(pat, rep, t)
    return t.split()
def diffs(script, heard, eq=None):
    a, b = tokens(script, eq), tokens(heard, eq)
    out = []
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if op == 'equal': continue
        # "ask someone" and "asks someone" are the same sounds: a final s cannot be told from the s that starts the next word
        if op == 'replace' and i2 - i1 == 1 and j2 - j1 == 1 and i2 < len(a) and a[i2].startswith('s') and (b[j1] == a[i1] + 's' or a[i1] == b[j1] + 's'): continue
        out.append({'script': ' '.join(a[i1:i2]), 'heard': ' '.join(b[j1:j2])})
    return out
