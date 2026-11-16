"""Create draft caption cues from recorded word timestamps, never a speaking-rate estimate.

The returned review flags are mandatory inputs to release review, not approvals.
"""
import difflib
import html
import re
import textwrap
import unicodedata


def normalized(text):
    text = unicodedata.normalize('NFKD', text.lower().replace('’', "'"))
    return re.findall(r"[a-z0-9]+(?:'[a-z0-9]+)?", ''.join(c for c in text if not unicodedata.combining(c)))


def align_words(text, observed, duration):
    expected = []
    spans = []
    for match in re.finditer(r'\S+', text):
        for token in normalized(match.group()):
            expected.append(token)
            spans.append((match.start(), match.end()))
    actual, times = [], []
    previous = 0.0
    for word in observed:
        start, end = float(word['start']), float(word['end'])
        if not 0 <= start <= end <= duration + .1 or start < previous - .03:
            raise ValueError('Invalid or nonmonotonic recorded word timing')
        previous = start
        tokens = normalized(word['word'])
        for i, token in enumerate(tokens):
            actual.append(token)
            step = (end-start) / len(tokens)
            times.append((start + i*step, start + (i+1)*step))
    if not expected or not actual:
        raise ValueError('Narration and recorded words must both be present')
    aligned = [None] * len(expected)
    flags = []
    operations = difflib.SequenceMatcher(None, expected, actual, autojunk=False).get_opcodes()
    for op, i, j, k, l in operations:
        if op == 'equal':
            aligned[i:j] = times[k:l]
            continue
        flags.append({'operation':op, 'expected':' '.join(expected[i:j]), 'heard':' '.join(actual[k:l]), 'expectedRange':[i,j]})
        if j == i:
            continue
        # Bound an unmatched word by adjacent observed speech. Flag it for review.
        start = times[k][0] if l > k else (times[k-1][1] if k else 0.0)
        end = times[l-1][1] if l > k else (times[k][0] if k < len(times) else duration)
        if end < start:
            raise ValueError('Unmatched words have inverted timing bounds')
        for n in range(j-i):
            aligned[i+n] = (start+(end-start)*n/(j-i), start+(end-start)*(n+1)/(j-i))
    return [{'text':text[a:b], 'sourceStart':a, 'sourceEnd':b, 'start':t[0], 'end':t[1]}
            for (a,b),t in zip(spans,aligned)], flags


def caption_cues(text, words, max_chars=84):
    # Keep punctuation and spelling from the reviewed narration; do not substitute ASR guesses.
    combined = []
    for word in words:
        if combined and word['sourceStart'] == combined[-1]['sourceStart']:
            combined[-1]['end'] = word['end']
            continue
        combined.append(dict(word))
    groups, group = [], []
    for word in combined:
        proposed = text[group[0]['sourceStart']:word['sourceEnd']] if group else word['text']
        if group and (len(proposed) > max_chars or word['end'] - group[0]['start'] > 6):
            groups.append(group); group = []
        group.append(dict(word))
        if re.search(r'[.!?][”\"\']?$', word['text']):
            groups.append(group); group=[]
    if group: groups.append(group)
    cues=[]
    for group in groups:
        start,end=group[0]['start'],group[-1]['end']
        if end <= start:
            raise ValueError('Caption has no recorded duration; review alignment')
        value=text[group[0]['sourceStart']:group[-1]['sourceEnd']]
        lines=textwrap.wrap(value,width=42,break_long_words=False,break_on_hyphens=False)
        if len(lines)>2:
            # Balance two lines around the nearest word boundary.
            spaces=[m.start() for m in re.finditer(' ',value)]
            cut=min(spaces,key=lambda p:abs(p-len(value)/2))
            lines=[value[:cut],value[cut+1:]]
        cues.append({'start':start,'end':end,'text':'\n'.join(lines)})
    return cues


def stamp(seconds):
    ms=round(seconds*1000)
    return f'{ms//3600000:02}:{ms//60000%60:02}:{ms//1000%60:02}.{ms%1000:03}'


def vtt(cues):
    out=['WEBVTT','']
    previous=0.0
    for i,cue in enumerate(cues,1):
        if cue['start'] < previous-.03 or cue['end']<=cue['start']:
            raise ValueError('Captions overlap or have nonpositive duration')
        previous=cue['end']
        out.extend([str(i),f"{stamp(cue['start'])} --> {stamp(cue['end'])}",html.escape(cue['text'], quote=False),''])
    return '\n'.join(out)
