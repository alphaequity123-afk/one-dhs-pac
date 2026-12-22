#!/usr/bin/env python3
"""Builds the Cultural Humility slide course (the slide builder's own format) from the training data.

Reads:  src/ch-dsd.json (the training as it is today), build/photos.json (pictures made so far),
        audio/manifest.json (narration clips made or cut so far), docs/manifest.json (documents built so far).
Writes: build/course.slides.json, build/clips.json (every narration clip and its words), build/storyboard.json.
"""
import json, math, os, re, sys
import common as c
from common import nid, text_height, pick_size, STYLE_LABEL, LEVEL, FAMILY, SHORT

ROOT = c.ROOT
D, PATCHED = c.patched_source()
SITE_AUDIO = '/audio/cultural-humility'
SITE_IMAGES = '/images/cultural-humility'
SITE_DOCS = '/documents/cultural-humility'

def load(path, default):
    try: return json.load(open(path))
    except FileNotFoundError: return default
PHOTOS = load(f'{ROOT}/build/photos.json', {})
AUDIO = load(f'{ROOT}/audio/manifest.json', {})
DOCS = load(f'{ROOT}/docs/manifest.json', {})

media = []          # the course's media list
clips = {}          # clip key -> {script, group, where}
story = []          # storyboard rows
slides_by_key = {}
_number = [0]

# ----------------------------------------------------------------------------------------------------------------
# Small builders
def P(text, style='body', **run):
    return {'style': style, 'runs': [{'text': text, **run}]}
def PR(runs, style='body'):
    return {'style': style, 'runs': runs}
def box(x, y, w, h): return {'x': int(x), 'y': int(y), 'w': int(w), 'h': int(h)}

def title_obj(key, b=None):
    return {'kind': 'title', 'id': nid(f'{key}:title'), 'name': 'Title', 'box': b or box(0, 0, 1280, 136), 'role': 'title'}
def text_obj(key, name, b, paragraphs, size=None, role=None, align=None):
    o = {'kind': 'text', 'id': nid(f'{key}:text:{name}'), 'name': name[:80], 'box': b}
    if role: o['role'] = role
    o['paragraphs'] = paragraphs
    if size: o['size'] = size
    if align: o['align'] = align
    return o
def button_obj(key, name, b, label, style, actions):
    assert len(label) <= 80, label
    assert b['h'] >= 66
    return {'kind': 'button', 'id': nid(f'{key}:button:{name}'), 'name': name[:80], 'box': b, 'label': label, 'style': style, 'when': [{'then': actions}]}
def go(slide_key): return {'do': 'go-to', 'slide': slide_key if slide_key in ('next', 'previous') else nid(f'slide:{slide_key}')}

def picture_media(photo_key):
    ph = PHOTOS.get(photo_key)
    if not ph: return None
    mid = nid(f'media:photo:{photo_key}')
    if not any(m['id'] == mid for m in media):
        media.append({'id': mid, 'kind': 'picture', 'src': ph['src'], 'type': ph.get('type', 'image/webp'), 'bytes': ph['bytes'],
                      'width': ph['width'], 'height': ph['height'], 'alt': ph['alt']})
    return mid
def picture_obj(key, photo_key, b, focus=None):
    mid = picture_media(photo_key)
    if not mid: return None
    o = {'kind': 'picture', 'id': nid(f'{key}:picture'), 'name': 'Photograph', 'box': b, 'role': 'picture', 'media': mid, 'fit': 'fill'}
    f = focus or PHOTOS[photo_key].get('focus')
    if f: o['focus'] = f
    return o

def narration(clip, script, group, where):
    """A narration: the exact words, and the recording and captions once the clip is made."""
    script = script.strip()
    assert clip not in clips, clip
    clips[clip] = {'script': script, 'group': group, 'where': where}
    n = {}
    a = AUDIO.get(clip)
    if a and a.get('script') == script:
        mid = nid(f'media:audio:{clip}')
        media.append({'id': mid, 'kind': 'audio', 'src': f"{SITE_AUDIO}/{a['file']}", 'type': 'audio/mpeg', 'bytes': a['bytes'], 'seconds': a['seconds']})
        n['media'] = mid
    n['script'] = script
    if a and a.get('script') == script and a.get('cues'):
        cid = nid(f'media:captions:{clip}')
        vtt = 'WEBVTT\n\n' + '\n\n'.join(f"{x['start']} --> {x['end']}\n{x['text']}" for x in a['cues']) + '\n'
        media.append({'id': cid, 'kind': 'captions', 'type': 'text/vtt', 'bytes': len(vtt.encode()), 'title': f'Captions: {where}'[:120], 'cues': a['cues']})
        n['captions'] = cid
        if a.get('checked'): n['captionsChecked'] = True
    return n

def slide(key, title, design, background, objects, narr, panels=None, extra=False, note=None, kind=''):
    assert len(title) <= 120
    _number[0] += 1
    s = {'id': nid(f'slide:{key}'), 'number': _number[0], 'title': title, 'design': design, 'background': background}
    if extra: s['extra'] = True
    s['objects'] = [o for o in objects if o]
    s['panels'] = panels or []
    if narr: s['narration'] = narr
    if note: s['authorNote'] = note
    slides_by_key[key] = s
    story.append({'key': key, 'kind': kind, 'slide': s})
    return s

BAR = box(0, 0, 1280, 136)
TOP = 160

def fit_text(paragraphs, w, h, sizes=(32, 30, 28, 26, 24), what=''):
    s = pick_size(paragraphs, w, h * 0.95, sizes)   # leave room: other browsers may break a line sooner
    if s is None:
        print(f'  DOES NOT FIT at 24: {what} (needs {text_height(paragraphs, w, 24):.0f} of {h})', file=sys.stderr)
        s = 24
    return s

def content_slide(key, title, paragraphs, narr, photo=None, design=None, background='white', extra=False, note=None, kind='content', sizes=(32, 30, 28, 26, 24), more=None):
    """Title bar, words on the left and a photograph on the right; words across the slide when there is no photograph."""
    pic = picture_obj(key, photo, box(576, 136, 704, 584)) if photo else None
    if pic:
        b = box(56, TOP, 488, 536)
        size = fit_text(paragraphs, b['w'], b['h'], sizes, key)
        objs = [title_obj(key), text_obj(key, 'Words', b, paragraphs, size, 'body'), pic]
        design = design or 'text-and-picture'
    else:
        b = box(80, TOP, 1120, 536 if not more else 440)
        size = fit_text(paragraphs, b['w'], b['h'], sizes, key)
        objs = [title_obj(key), text_obj(key, 'Words', b, paragraphs, size, 'body')]
        design = design or 'title-and-text'
    return slide(key, title, design, background, objs + (more or []), narr, extra=extra, note=note, kind=kind)

# Panels: a panel covers the stage; its words sit under its heading, its one button at the bottom right, and the
# player's own "Play narration for this part" at the bottom left.
# A panel stays below the title bar (0 to 136): the player sets aside whatever a panel covers, and the slide's heading must stay available.
PANEL = box(16, 140, 1248, 572)
PANEL_HEAD, PANEL_GAP, PANEL_FOOT = 92, 12, 14
PANEL_TEXT = box(44, 0, 1192, PANEL['h'] - PANEL_HEAD - PANEL_GAP - 68 - PANEL_FOOT)
def panel_button(key, name, label, actions, w=None):
    w = w or min(640, max(260, int(c.text_w(label, 28, True) + 110)))
    return button_obj(key, name, box(1264 - 28 - w, 628, w, 68), label, 'primary', actions)
def panel(key, name, heading, paragraphs, button, narr):
    # The panel covers the whole space under the title bar, so no half lines of the slide show around it; short words get larger type.
    size = fit_text(paragraphs, PANEL_TEXT['w'], PANEL_TEXT['h'], (32, 30, 28, 26, 24), key)
    y, h = PANEL['y'], PANEL['h']
    button = dict(button); button['box'] = box(button['box']['x'], y + h - 68 - PANEL_FOOT, button['box']['w'], 68)
    p = {'id': nid(f'panel:{key}'), 'name': name[:80], 'kind': 'panel', 'heading': heading, 'area': dict(PANEL),
         'objects': [text_obj(f'panel:{key}', 'Words', box(PANEL_TEXT['x'], y + PANEL_HEAD, PANEL_TEXT['w'], PANEL_TEXT['h']), paragraphs, size), button]}
    if narr: p['narration'] = narr
    return p

LETTERS = 'ABCDEFGH'
def choice_slide(key, title, prompt, options, narr, extra, note, kind, design='title-and-text'):
    """A question with lettered choices. `options`: [{letter, text, panels:[...]}], each with a "Choose" button that opens its first panel."""
    prompt_p = [P(prompt, strong=True)]
    best = None
    for psize in (32, 30, 28):
        ph = math.ceil(text_height(prompt_p, 1152, psize)) + 6
        for csize in (28, 26, 24):
            rows = [max(68, math.ceil(text_height([PR([{'text': f"{o['letter']}. ", 'strong': True}, {'text': o['text']}])], 928, csize)) + 8) for o in options]
            total = 152 + ph + 16 + sum(rows) + 12 * (len(rows) - 1)
            if total <= 704:
                best = (psize, ph, csize, rows); break
        if best: break
    if not best:
        print(f'  DOES NOT FIT: {key} choices', file=sys.stderr)
        psize, csize = 28, 24
        ph = math.ceil(text_height(prompt_p, 1152, psize)) + 6
        rows = [max(68, math.ceil(text_height([PR([{'text': f"{o['letter']}. ", 'strong': True}, {'text': o['text']}])], 928, csize)) + 8) for o in options]
        best = (psize, ph, csize, rows)
    psize, ph, csize, rows = best
    # spread the rows down the slide when there is room
    used = 152 + ph + 16 + sum(rows) + 12 * (len(rows) - 1)
    gap = 12 + min(16, (704 - used) // max(1, len(rows)))
    objs = [title_obj(key), text_obj(key, 'Question', box(64, 152, 1152, ph), prompt_p, psize)]
    panels = []
    y = 152 + ph + 16
    for o, rh in zip(options, rows):
        L = o['letter']
        objs.append(text_obj(key, f'Choice {L}', box(64, y, 928, rh), [PR([{'text': f'{L}. ', 'strong': True}, {'text': o['text']}])], csize))
        objs.append(button_obj(key, f'Choose {L}', box(1016, y, 200, 68), f'Choose {L}', 'primary', [{'do': 'show-panel', 'panel': o['panels'][0]['id']}]))
        panels += o['panels']
        y += rh + gap
    return slide(key, title, design, 'white', objs, narr, panels=panels, extra=extra, note=note, kind=kind)

# ----------------------------------------------------------------------------------------------------------------
# The course
sections = []
def section(key, title, slides): sections.append({'id': nid(f'section:{key}'), 'title': title, 'slides': slides})

# --- Start ---
start = []
k = 'title'
pic = picture_obj(k, 'title', box(640, 0, 640, 720))
objs = [text_obj(k, 'Program', box(64, 96, 544, 48), [P('People, Access and Culture', strong=True)], 28),
        title_obj(k, box(64, 150, 544, 236)),
        text_obj(k, 'Subtitle', box(64, 420, 544, 220), [P(D['subtitle'])], 'large' if False else 30, 'subtitle'), pic]
start.append(slide(k, D['title'], 'title', 'navy', objs,
    narration('title', f"{D['title']}. {D['subtitle']}.", 'core', 'Title slide'), kind='title',
    note='Source: title and subtitle. The label "People, Access and Culture" is the label each scene carries on the page today.'))

sent = re.split(r'(?<=[.!?])\s+', D['summary'])
k = 'about'
start.append(content_slide(k, 'About this course', [
        P(sent[0]),
        P('Ongoing self-examination', 'list'), P('Attention to unequal influence', 'list'), P('Partnership that gives people a real choice', 'list'),
        P(f"About {D['minutes']} minutes, in six parts, with practice for your role"),
    ], narration('about', D['summary'] + f"\n\nThe course has six parts and takes about {D['minutes']} minutes.", 'core', 'About this course'),
    photo='about', kind='content', note='Source: summary (spoken in full, word for word) and the page line "about 52 minutes".'))

k = 'objectives'
start.append(content_slide(k, 'What you will practice', [P(o, 'list') for o in D['objectives']],
    narration('objectives', 'Here is what you will practice.\n\n' + '\n\n'.join(D['objectives']), 'core', 'What you will practice'),
    kind='content', sizes=(28, 26, 24), note='Source: objectives, shown and spoken in full.'))

sims = D['simulations']
def practice_len(sim): return 2 + 2 * len(sim['decisions']) + 2
END_SLIDE = 5 + sum(len(seg['scenes']) + 2 for seg in D['segments']) + 1 + practice_len(sims[0]) + 3
TOTAL_SLIDES = END_SLIDE + 1 + sum(practice_len(x) for x in sims[1:])
k = 'how'
start.append(content_slide(k, 'How this course works', [
        P('Select Next to move on, or Previous to go back.', 'list'),
        P('Play narration reads each slide aloud. Captions show the words.', 'list'),
        P('Slide text gives you the full words of any slide.', 'list'),
        P('Contents and the course menu take you to any part.', 'list'),
        P('The questions and the practice for your role are optional.', 'list'),
        P(f'The course ends at slide {END_SLIDE}. Slides {END_SLIDE + 1} to {TOTAL_SLIDES} hold optional practice for other roles.', 'list'),
    ], narration('how', 'Here is how this course works. Select Next to move on, and Previous to go back. Every slide has narration. '
        'Select Play narration to hear it, and Captions to read along. Slide text gives you the full words of any slide. '
        'Contents, and the course menu on the next slide, take you to any part at any time. '
        'The questions in each part, and the practice for your role near the end, are optional. You can try every choice, as often as you like. '
        f'The slide counter counts every slide, including optional practice for other roles. The course itself ends at slide {END_SLIDE}.',
        'core', 'How this course works'), kind='content', sizes=(30, 28, 26, 24), note='New words: how to use the slide course.'))

parts = D['segments']
def mins(m): return str(m).rstrip('0').rstrip('.') if isinstance(m, float) else str(m)
k = 'menu'
menu_objs = [title_obj(k)]
y = 156
for n, seg in enumerate(parts):
    menu_objs.append(button_obj(k, f'Part {n + 1}', box(64, y, 1152, 68), f"{n + 1}. {seg['title']} (about {mins(seg['minutes'])} minutes)", 'primary', [go(f"scene:{seg['scenes'][0]['id']}")]))
    y += 76
for i, (name, label, target) in enumerate([('Practice', 'Practice for your role', 'chooser'), ('Action plan', 'Your action plan', 'action-plan'), ('Sources', 'Sources and guides', 'sources')]):
    menu_objs.append(button_obj(k, name, box(64 + i * 388, 624, 376, 68), label, 'secondary', [go(target)]))
start.append(slide(k, 'Course menu', 'title-and-text', 'white', menu_objs,
    narration('menu', 'This is the course menu. Choose any part to go straight to it, or select Next to begin with part one. '
              'The menu also opens the practice for your role, your action plan, and the sources and guides.', 'core', 'Course menu'), kind='menu',
    note='New words: the menu. Part titles and minutes are from the training ("About N minutes").'))
section('start', 'Start', start)

# --- The six parts ---
def scene_title(sc):
    m = re.search(r'Dark blue title: (.+?)\. The points appear', sc['visual'])
    return m.group(1)
HOST1 = {'welcome-open', 'welcome-entrance', 'welcome-research', 'welcome-path', 'is-ongoing', 'is-competence', 'assume-observation', 'assume-learned',
         'assume-self-critique', 'assume-meaning-preference', 'assume-rewrite', 'practice-disclosure', 'wrong-will-happen', 'wrong-correction',
         'wrong-sideways', 'wrong-downstream', 'wrong-formal', 'wrong-comfort', 'closing'}

def scene_slide(sc, where, key=None, title=None):
    key = key or f"scene:{sc['id']}"
    title = title or scene_title(sc)
    voice = 'the woman who reads 19 of the 34 scenes' if sc['id'] in HOST1 else 'the man who reads 15 of the 34 scenes'
    return content_slide(key, title, [P(line, 'list') for line in sc['on_screen']],
        narration(f"scene-{sc['id']}", sc['narration'], 'core', where), photo=f"scene-{sc['id']}", kind='scene',
        note=f"Source: scene {sc['id']}. On-screen lines and narration are word for word. In the recording on the page today this scene is read by {voice}.")

for n, seg in enumerate(parts):
    sl = []
    for sc in seg['scenes']:
        t = 'Welcome to Cultural Humility' if sc['id'] == 'welcome-open' else None
        sl.append(scene_slide(sc, f"Part {n + 1}, {scene_title(sc)}", title=t))
    # the check: any answer opens coaching, never a mark (as on the page today)
    chk = seg['check']
    k = f'check:{n + 1}'
    opts = []
    shown = c.stable_shuffle(chk['options'], chk['prompt'])
    for i, o in enumerate(shown):
        L = LETTERS[i]
        pk = f'{k}:{o["id"]}'
        paras = [PR([{'text': 'You chose: ', 'strong': True}, {'text': o['text']}])] + [P(f['text']) for f in o['feedback']]
        btn = panel_button(f'panel:{pk}', 'Continue', 'Continue', [go('next')])
        opts.append({'letter': L, 'text': o['text'], 'panels': [panel(pk, f'Choice {L}', f'Choice {L}', paras, btn,
            narration(f"check-{n + 1}-{o['id']}", '\n\n'.join(f['text'] for f in o['feedback']), 'core', f"Part {n + 1} check, choice {L}"))]})
    script = chk['prompt'] + '\n\n' + '\n\n'.join(f"{o['letter']}. {o['text']}" for o in opts)
    sl.append(choice_slide(k, f"Check: {seg['title']}", chk['prompt'], opts, narration(f'check-{n + 1}', script, 'core', f'Part {n + 1} check'),
        extra=False, note=f"Source: the check for part {n + 1}. Choices are in the order the page shows them today. Any answer opens its coaching; nothing is marked.", kind='check', design='practice'))
    k = f'reflect:{n + 1}'
    sl.append(content_slide(k, f"Reflect: {seg['title']}", [P(r, 'list') for r in seg['reflection']],
        narration(f'reflect-{n + 1}', 'Reflect.\n\n' + '\n\n'.join(seg['reflection']), 'core', f'Part {n + 1} reflection'),
        design='summary', background='light', kind='reflect', sizes=(32, 30, 28), note=f'Source: the reflection prompts for part {n + 1}.'))
    section(f'part{n + 1}', f"{n + 1}. {seg['title']}", sl)

# --- Practice ---
def chooser(key, title, lines, narr, extra):
    objs = [title_obj(key), text_obj(key, 'Words', box(64, 152, 1152, 84), lines, 28)]
    for i, s in enumerate(sims):
        col, row = i % 2, i // 2
        objs.append(button_obj(key, SHORT[s['version']], box(64 + col * 592, 244 + row * 76, 560, 68), SHORT[s['version']], 'primary' if s['version'] == 'all-staff' else 'secondary',
                               [go(f"sim:{s['version']}:role")]))
    return slide(key, title, 'title-and-text', 'white', objs, narr, extra=extra, kind='chooser',
                 note='The line on screen is the line above the versions on the page today. Each button opens that role\'s practice.')

CHOOSE_LINE = 'Choose a version connected to your responsibilities, or explore how the same ideas apply in another role. The all-staff version provides a shared starting point.'
section('practice', 'Practice for your role', [chooser('chooser', 'Practice for your role', [P(CHOOSE_LINE)],
    narration('chooser', 'This is the workplace simulation: practice for your role. ' + CHOOSE_LINE +
              ' In each decision, choose a response to see what happens, then read the coaching. The practice is optional. Select Next for the all-staff version.',
              'core', 'Practice for your role'), extra=False)])

def decision_order(sim):
    by = {d['id']: d for d in sim['decisions']}
    order, cur = [], sim['start']
    while cur and cur != 'end' and cur not in order:
        order.append(cur)
        nexts = []
        for ch in by[cur]['choices']:
            if ch['next'] not in nexts: nexts.append(ch['next'])
        recs = [t for t in nexts if t != 'end' and by[t].get('recovery')]
        for r in recs:
            if r not in order: order.append(r)
        mains = [t for t in nexts if t != 'end' and not by[t].get('recovery')]
        for r in recs:
            for ch in by[r]['choices']:
                if ch['next'] != 'end' and not by[ch['next']].get('recovery') and ch['next'] not in mains: mains.append(ch['next'])
        assert len(mains) <= 1, (sim['version'], cur, mains)
        cur = mains[0] if mains else None
    assert set(order) == set(by), (sim['version'], order)
    return [by[i] for i in order]

def practice(sim, group):
    v = sim['version']; short = SHORT[v]
    sl = []
    order = decision_order(sim)
    names = {}
    m = r = 0
    for d in order:
        if d.get('recovery'): r += 1; names[d['id']] = (f'adjust your approach {r}', f'adjust your approach {r}, decision')
        else: m += 1; names[d['id']] = (f'situation {m}', f'decision {m}')
    def target(next_id): return f'sim:{v}:practiced' if next_id == 'end' else f'sim:{v}:{next_id}:setup'
    def target_label(next_id): return 'See what you practiced' if next_id == 'end' else f'Continue: {names[next_id][0]}'

    k = f'sim:{v}:role'
    cast = '; '.join(x['label'] for x in sim['cast'])
    sl.append(content_slide(k, f"{short} practice: {sim['title']}"[:120], [
            P(f"{LEVEL[sim['level']]} · {FAMILY[v]}", strong=True),
            PR([{'text': 'Your role. ', 'strong': True}, {'text': sim['learner_role']}]),
        ], narration(f'sim-{v}-role', 'Your role.\n\n' + sim['learner_role'], group, f'{short} practice, your role'),
        photo=f'role-{v}', extra=True, kind='practice-role', sizes=(28, 26, 24),
        note=f"Source: simulation {v}: level, version title and learner role."))
    k = f'sim:{v}:background'
    sl.append(content_slide(k, f'{short} practice: background', [P(sim['background']), PR([{'text': 'In this example: ', 'strong': True}, {'text': cast}])],
        narration(f'sim-{v}-background', sim['background'], group, f'{short} practice, background'), extra=True, kind='practice-background', sizes=(30, 28, 26, 24),
        note=f'Source: simulation {v}, background, word for word, and the people in the example (the labels under the standing figures on the page today; the figures are gone).'))
    for d in order:
        sname, dname = names[d['id']]
        k = f"sim:{v}:{d['id']}:setup"
        paras = ([P('An opportunity to adjust your approach', strong=True)] if d.get('recovery') else []) + [P(d['setup'])]
        sl.append(content_slide(k, f'{short} practice: {sname}', paras,
            narration(f"sim-{v}-{d['id']}-setup", d['setup'], group, f'{short} practice, {sname}'), extra=True, kind='practice-situation', sizes=(30, 28, 26, 24),
            note=f"Source: simulation {v}, decision {d['id']}, setup, word for word."))
        k = f"sim:{v}:{d['id']}:decision"
        opts = []
        for i, ch in enumerate(c.stable_shuffle(d['choices'], d['id'])):
            L = LETTERS[i]
            pk = f"{v}:{d['id']}:{ch['id']}"
            def coach_paras_of(items):
                out = []
                for f in items: out.append(PR([{'text': STYLE_LABEL.get(f['style'], 'Coaching') + '. ', 'strong': True}, {'text': f['text']}]))
                return out
            spoken_coaching = lambda items: '\n\n'.join(f"{STYLE_LABEL.get(f['style'], 'Coaching')}. {f['text']}" for f in items)
            items = ch['feedback']
            onward = panel_button(f'panel:{pk}:coach', 'Continue', target_label(ch['next']), [go(target(ch['next']))])
            fits = pick_size(coach_paras_of(items), PANEL_TEXT['w'], PANEL_TEXT['h'] * 0.95, (28, 26, 24)) is not None
            coach2 = None
            if not fits:
                half = (len(items) + 1) // 2
                coach2 = panel(pk + ':coach2', f'Choice {L}: more coaching', f'Choice {L}: more coaching', coach_paras_of(items[half:]), onward,
                    narration(f"sim-{v}-{d['id']}-{ch['id']}-coaching-2", spoken_coaching(items[half:]), group, f'{short} practice, {dname}, choice {L}, more coaching'))
                onward = panel_button(f'panel:{pk}:coach:more', 'More coaching', f'More coaching for choice {L}', [{'do': 'show-panel', 'panel': coach2['id']}])
                items = items[:half]
            coach = panel(pk + ':coach', f'Choice {L}: coaching', f'Choice {L}: coaching', coach_paras_of(items), onward,
                narration(f"sim-{v}-{d['id']}-{ch['id']}-coaching", spoken_coaching(items), group, f'{short} practice, {dname}, choice {L}, coaching'))
            wh = panel(pk + ':wh', f'Choice {L}: what happens', f'Choice {L}: what happens',
                [PR([{'text': 'You chose: ', 'strong': True}, {'text': ch['text']}]), P(ch['consequence'])],
                panel_button(f'panel:{pk}:wh', 'See the coaching', f'See the coaching for choice {L}', [{'do': 'show-panel', 'panel': coach['id']}]),
                narration(f"sim-{v}-{d['id']}-{ch['id']}-happens", ch['consequence'], group, f'{short} practice, {dname}, choice {L}, what happens'))
            opts.append({'letter': L, 'text': ch['text'], 'panels': [wh, coach] + ([coach2] if coach2 else [])})
        sl.append(choice_slide(k, f'{short} practice: {dname}', d['prompt'], opts,
            narration(f"sim-{v}-{d['id']}-prompt", d['prompt'], group, f'{short} practice, {dname}'), extra=True,
            note=f"Source: simulation {v}, decision {d['id']}: prompt, choices (in the order the page shows them today), what happens and coaching, word for word.", kind='practice-decision'))
    k = f'sim:{v}:practiced'
    sl.append(content_slide(k, f'{short} practice: what you practiced', [P(x, 'list') for x in sim['practiced']],
        narration(f'sim-{v}-practiced', 'What you practiced.\n\n' + '\n\n'.join(sim['practiced']), group, f'{short} practice, what you practiced'),
        extra=True, kind='practice-practiced', sizes=(30, 28, 26, 24), note=f'Source: simulation {v}, practiced.'))
    k = f'sim:{v}:week'
    first = f"sim:{v}:{order[0]['id']}:setup"
    more = [button_obj(k, 'See another path', box(80, 620, 340, 68), 'See another path', 'secondary', [go(first)]),
            button_obj(k, 'Choose another role', box(440, 620, 360, 68), 'Choose another role', 'secondary', [go('chooser')]),
            button_obj(k, 'Action plan', box(820, 620, 380, 68), 'Go to your action plan', 'primary', [go('action-plan')])]
    sl.append(content_slide(k, f'{short} practice: apply this in your work', [P(x, 'list') for x in sim['this_week']],
        narration(f'sim-{v}-week', 'Apply this in your work.\n\n' + '\n\n'.join(sim['this_week']), group, f'{short} practice, apply this in your work'),
        design='summary', background='light', extra=True, kind='practice-week', sizes=(30, 28, 26, 24), more=more,
        note=f'Source: simulation {v}, this week ("Apply this in your work" on the page today), and the page\'s "See another path".'))
    return sl

section('practice-all-staff', 'Practice: All staff', practice(sims[0], 'all-staff'))

# --- Action plan, closing, sources ---
end = []
end.append(content_slide('action-plan', 'Your action plan', [P(a, 'list') for a in D['action_plan']],
    narration('action-plan', 'Your action plan.\n\n' + '\n\n'.join(D['action_plan']), 'core', 'Your action plan'), kind='action-plan', sizes=(28, 26, 24),
    note='Source: action plan, shown and spoken in full.'))
end.append(scene_slide(D['closing'], 'Closing', key='closing'))
FIT = 'Learning takes hold when you try one idea on a real piece of work and notice what changes.'
src_paras = [P('Each title opens the reading in a new tab.')]
for s in D['sources']:
    src_paras.append(PR([{'text': s['title'], 'href': f"/r/{s['slug']}"}], 'list'))
src_paras += [PR([{'text': 'Where this fits. ', 'strong': True}, {'text': FIT + ' '}, {'text': 'How this connects to Learning and Development', 'href': '/learn/equity-toolkit/goals#equity-goal-4'}]),
              P('The facilitator guide and the full transcript are under More, in Downloads and links.')]
end.append(content_slide('sources', 'Sources and guides', src_paras,
    narration('sources', 'This course draws on seven readings, listed on this slide. Each title opens the reading in a new tab. '
              'Where this fits: ' + FIT + ' The facilitator guide and the full transcript are under More, in Downloads and links. '
              'This is the end of the course. The slides that follow hold the practice for other roles.', 'core', 'Sources and guides'),
    kind='sources', sizes=(28, 26, 24), note='Source: the Sources list and the "Where this fits" line on the page today. New words: where the guides are, and that the course ends here.'))
section('end', 'Action plan and closing', end)

# --- Practice for other roles ---
section('more-practice', 'More practice', [chooser('chooser2', 'Practice for another role', [P('The same ideas, in the work of another role. Choose a role to begin.')],
    narration('chooser2', 'Choose another role to practice the same ideas in a different setting.', 'core', 'Practice for another role'), extra=True)])
for s in sims[1:]:
    section(f"practice-{s['version']}", f"Practice: {FAMILY[s['version']]}", practice(s, s['version']))

# --- Documents ---
downloads = []
for key, title in (('facilitator-guide', 'Facilitator guide'), ('transcript', 'Full transcript, with every role\'s practice')):
    doc = DOCS.get(key)
    if not doc: continue
    mid = nid(f'media:doc:{key}')
    media.append({'id': mid, 'kind': 'document', 'src': f"{SITE_DOCS}/{doc['file']}", 'type': doc['type'], 'bytes': doc['bytes'], 'title': title})
    downloads.append({'id': nid(f'download:{key}'), 'title': title, 'media': mid})

course = {
    'id': nid('course:cultural-humility'), 'slug': 'cultural-humility', 'title': D['title'],
    'summary': ' '.join(sent[:2]),
    'minutes': D['minutes'], 'language': 'en',
    'look': 'dhs-1', 'resume': 'offer', 'nextNumber': _number[0] + 1, 'values': [], 'sections': sections, 'downloads': downloads, 'media': media,
}
cover = picture_media('title')
if cover: course['cover'] = {'media': cover}
# the course's field order as the format writes it
ordered = {}
for f in ('id', 'slug', 'title', 'summary', 'minutes', 'language', 'cover', 'look', 'resume', 'nextNumber', 'values', 'sections', 'downloads', 'media'):
    if f in course: ordered[f] = course[f]
assert len(ordered['summary']) <= 300, len(ordered['summary'])
out = {'format': 'slide-course', 'version': 1, 'course': ordered}
os.makedirs(f'{ROOT}/build', exist_ok=True)
json.dump(out, open(f'{ROOT}/build/course.slides.json', 'w'), indent=1, ensure_ascii=False)
json.dump(clips, open(f'{ROOT}/build/clips.json', 'w'), indent=1, ensure_ascii=False)
json.dump([{'key': r['key'], 'kind': r['kind'], 'id': r['slide']['id'], 'number': r['slide']['number']} for r in story], open(f'{ROOT}/build/storyboard.json', 'w'), indent=1)

n_slides = sum(len(s['slides']) for s in sections)
n_main = sum(1 for s in sections for x in s['slides'] if not x.get('extra'))
n_panels = sum(len(x['panels']) for s in sections for x in s['slides'])
words = sum(len(v['script'].split()) for v in clips.values())
by_group = {}
for v in clips.values(): by_group.setdefault(v['group'], [0, 0]); by_group[v['group']][0] += 1; by_group[v['group']][1] += len(v['script'].split())
assert slides_by_key['sources']['number'] == END_SLIDE and n_slides == TOTAL_SLIDES, (slides_by_key['sources']['number'], END_SLIDE, n_slides, TOTAL_SLIDES)
print(f'slides {n_slides} (main path {n_main}), panels {n_panels}, narration clips {len(clips)}, words {words}')
print('clips by group:', by_group)
print('pictures placed:', sum(1 for m in media if m['kind'] == 'picture'), 'audio:', sum(1 for m in media if m['kind'] == 'audio'), 'documents:', len(downloads))
missing = sorted({f'scene-{sc["id"]}' for seg in parts for sc in seg['scenes']} | {'scene-closing', 'title', 'about'} | {f'role-{s["version"]}' for s in sims} - set(PHOTOS))
print('photographs still to make:', len([m for m in missing if m not in PHOTOS]))
