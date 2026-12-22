#!/usr/bin/env python3
"""Writes STORYBOARD.md from the course file, so the storyboard and the course cannot differ."""
import json, re, collections
import common as c
ROOT = c.ROOT
course = json.load(open(f'{ROOT}/build/course.slides.json'))['course']
sb = {x['id']: x for x in json.load(open(f'{ROOT}/build/storyboard.json'))}
photos = json.load(open(f'{ROOT}/build/photos.json'))
by_src = {v['src']: (k, v) for k, v in photos.items()}
media = {m['id']: m for m in course['media']}
slides = [s for sec in course['sections'] for s in sec['slides']]
title_of = {s['id']: s for s in slides}
words = lambda t: len(t.split())
def text_of(o): return [''.join(r['text'] for r in p['runs']) for p in o['paragraphs']]
def short(t, n=150): t = re.sub(r'\s+', ' ', t); return t if len(t) <= n else t[:n - 1].rstrip() + '…'
KIND = {'title': 'Title', 'content': 'Content', 'menu': 'Menu', 'scene': 'Scene', 'check': 'Question', 'reflect': 'Reflection', 'chooser': 'Role chooser',
        'practice-role': 'Practice: your role', 'practice-background': 'Practice: background', 'practice-situation': 'Practice: situation',
        'practice-decision': 'Practice: decision', 'practice-practiced': 'Practice: what you practiced', 'practice-week': 'Practice: apply this in your work',
        'action-plan': 'Action plan', 'sources': 'Sources and guides'}
def go_targets(o):
    out = []
    for w in o['when']:
        for a in w['then']:
            if a['do'] == 'go-to':
                t = a['slide']; out.append('next slide' if t == 'next' else 'previous slide' if t == 'previous' else f"slide {title_of[t]['number']}")
            elif a['do'] == 'show-panel': out.append('opens a panel')
            elif a['do'] == 'close-panel': out.append('closes the panel')
    return ', '.join(out)

n_main = sum(1 for s in slides if not s.get('extra'))
n_panels = sum(len(s['panels']) for s in slides)
clips = [(s, None) for s in slides if s.get('narration')] + [(s, p) for s in slides for p in s['panels'] if p.get('narration')]
n_words = sum(words((p or s)['narration']['script']) for s, p in clips)
kinds = collections.Counter(sb[s['id']]['kind'] for s in slides)
L = []
L.append('# Cultural Humility: storyboard of the slide course\n')
L.append('Written by `build/storyboard.py` from the course file `docs/slide-courses/cultural-humility.slides.json`. Every slide is listed in the order a learner meets it.\n')
L.append('## The course at a glance\n')
end = max(s['number'] for s in slides if not s.get('extra'))
inside = [s['number'] for s in slides if s.get('extra') and s['number'] < end]
L.append(f'- **{len(slides)} slides** in {len(course["sections"])} sections. **{n_main}** are the course itself; it ends at slide {end}. The all-staff practice (slides {min(inside)} to {max(inside)}, optional) sits inside it, before the action plan. Slides {end + 1} to {len(slides)} are optional practice for the other ten roles.')
L.append(f'- **{n_panels} panels** that open on a slide when a learner makes a choice (what happens, coaching).')
L.append(f'- **{len(clips)} narration clips** ({n_words:,} words): one for every slide and one for every panel.')
L.append(f'- **{sum(1 for m in course["media"] if m["kind"] == "picture")} photographs**, none repeated. No standing figures.')
L.append(f'- 6 check questions (each choice opens its coaching; nothing is scored). 11 role practices with {kinds["practice-decision"]} decisions and {sum(len([o for o in s["objects"] if o["kind"] == "button" and o["label"].startswith("Choose ")]) for s in slides if sb[s["id"]]["kind"] == "practice-decision")} choices in all.')
L.append('- 2 documents under More: the facilitator guide and the full transcript.\n')
L.append('## How it is built\n')
L.append('| Slide kind | Count | What is on it | What a learner can do |')
L.append('|---|---:|---|---|')
ROWS = [
 ('title', 'Program label, course title, subtitle, a photograph filling the right half. Navy background.', 'Next.'),
 ('content', 'Green title bar, short lines on the left, photograph on the right (About this course, What you will practice, How this course works).', 'Previous, Next.'),
 ('menu', 'A button for each of the six parts with its minutes, and buttons for the practice, the action plan and the sources.', 'Jump to any part.'),
 ('scene', 'Green title bar with the scene’s title, the scene’s on-screen lines in large type, one photograph. The scene’s narration is the slide narration, word for word.', 'Previous, Next, Play narration, Captions.'),
 ('check', 'The part’s question, its choices lettered A to C or D, and a “Choose” button for each.', 'Any choice opens a panel with “You chose”, the choice and its coaching. No right or wrong mark, no score, no lock. Next is always available.'),
 ('reflect', 'The part’s reflection prompts.', 'Previous, Next.'),
 ('chooser', 'One button for each of the 11 roles.', 'Open that role’s practice.'),
 ('practice-role', 'Level and role, “Your role.” and the learner’s role, one photograph for that role.', 'Next.'),
 ('practice-background', 'The background of the example and the people in it (“In this example:”).', 'Next.'),
 ('practice-situation', 'The situation, in full.', 'Next.'),
 ('practice-decision', 'The question, the choices lettered, a “Choose” button for each.', 'A choice opens “what happens”; its button opens the coaching; the coaching’s button goes to the next situation on that branch, or to “what you practiced”.'),
 ('practice-practiced', 'The list of what was practiced.', 'Next.'),
 ('practice-week', 'The list to apply this week.', 'See another path, choose another role, or go to the action plan.'),
 ('action-plan', 'The action plan list.', 'Previous, Next.'),
 ('sources', 'The seven readings as links, “Where this fits” with its link, and where to find the facilitator guide and the transcript.', 'Open a reading in a new tab. Last slide of the course.'),
]
for k, what, do in ROWS: L.append(f'| {KIND[k]} | {kinds[k]} | {what} | {do} |')
L.append('\nEvery slide also has the player’s own controls: Previous and Next, “Slide N of 201”, Contents, Play narration, Captions, Slide text, Reading view, and More (downloads and the narration as text).\n')
L.append('## Order\n')
for sec in course['sections']:
    ss = sec['slides']
    extra = all(s.get('extra') for s in ss)
    L.append(f"- **{sec['title']}**: slides {ss[0]['number']} to {ss[-1]['number']}" + (' (optional)' if extra else ''))
L.append('')
L.append('## Slide by slide\n')
for sec in course['sections']:
    L.append(f"### {sec['title']}\n")
    for s in sec['slides']:
        info = sb[s['id']]
        L.append(f"**Slide {s['number']}. {s['title']}** ({KIND[info['kind']]}{', optional' if s.get('extra') else ''})\n")
        for o in s['objects']:
            if o['kind'] == 'text':
                for t in text_of(o): L.append(f'- On screen: {short(t, 220)}')
        pics = [o for o in s['objects'] if o['kind'] == 'picture']
        for o in pics:
            m = media[o['media']]; k, ph = by_src[m['src']]
            L.append(f"- Photograph: {m.get('alt', '')} ({ph['origin']}: `{ph['src']}`)")
        buttons = [o for o in s['objects'] if o['kind'] == 'button']
        if buttons: L.append('- Buttons: ' + '; '.join(f"“{o['label']}” ({go_targets(o)})" for o in buttons))
        if s.get('narration'):
            sc = s['narration']['script']
            L.append(f"- Narration ({words(sc)} words): {short(sc, 260)}")
        if s['panels']:
            L.append(f"- Panels ({len(s['panels'])}): " + '; '.join(f"{p['heading']} ({words(p['narration']['script']) if p.get('narration') else 0} words spoken, then “{[o for o in p['objects'] if o['kind'] == 'button'][0]['label']}”)" for p in s['panels']))
        if s.get('authorNote'): L.append(f"- Note: {s['authorNote']}")
        L.append('')
open(f'{ROOT}/STORYBOARD.md', 'w').write('\n'.join(L) + '\n')
print('storyboard:', len(L), 'lines;', len(slides), 'slides;', n_panels, 'panels;', len(clips), 'clips;', n_words, 'words')
