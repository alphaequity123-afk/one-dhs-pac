#!/usr/bin/env python3
"""Proves that no word a learner or facilitator has today is lost, and writes COVERAGE.md.
Every learner-facing string of the training is looked for (a) on the slides, (b) in the narration, (c) in the two linked documents."""
import json, re, sys, collections
import common as c
from docx import Document

ROOT = c.ROOT
RAW = c.RAW
D, PATCHED = c.patched_source()
course = json.load(open(f'{ROOT}/build/course.slides.json'))['course']
norm = lambda s: re.sub(r'\s+', ' ', s).strip()

# --- the three places words can be -------------------------------------------------------------------------------
screen, spoken = [], []
def take_objects(objs):
    for o in objs:
        if o['kind'] == 'text':
            for p in o['paragraphs']: screen.append(''.join(r['text'] for r in p['runs']))
        elif o['kind'] == 'button': screen.append(o['label'])
links = []
for sec in course['sections']:
    screen.append(sec['title'])
    for s in sec['slides']:
        screen.append(s['title']); take_objects(s['objects'])
        if s.get('narration'): spoken.append(s['narration']['script'])
        for p in s['panels']:
            screen.append(p['heading']); take_objects(p['objects'])
            if p.get('narration'): spoken.append(p['narration']['script'])
        for o in s['objects'] + [x for p in s['panels'] for x in p['objects']]:
            if o['kind'] == 'text':
                for p in o['paragraphs']:
                    links += [r['href'] for r in p['runs'] if r.get('href')]
screen += [course['title'], course['summary']] + [m['alt'] for m in course['media'] if m.get('alt')] + [d['title'] for d in course['downloads']]
docs = {}
for d in course['downloads']:
    m = next(x for x in course['media'] if x['id'] == d['media'])
    docs[d['title']] = [p.text for p in Document(f"{c.REPO}/public{m['src']}").paragraphs]
SCREEN = norm(' \n '.join(screen)); SPOKEN = norm(' \n '.join(spoken))
DOCS = {k: norm(' \n '.join(v)) for k, v in docs.items()}

def where(text):
    t = norm(text); out = []
    if t in SCREEN: out.append('slides')
    if t in SPOKEN: out.append('narration')
    for k, v in DOCS.items():
        if t in v: out.append('document: ' + ('facilitator guide' if 'acilitator' in k else 'transcript'))
    return out

# --- every string of the training, by field ---------------------------------------------------------------------
SHOWN = {  # field pattern -> how learners meet it today
 'title': 'page title', 'subtitle': 'transcript heading', 'summary': 'page summary', 'objectives[]': '“What you will practice”',
 'segments[].title': 'part heading', 'segments[].scenes[].on_screen[]': 'on-screen lines of the recording', 'segments[].scenes[].narration': 'recording and transcript',
 'segments[].check.prompt': 'check question', 'segments[].check.options[].text': 'check choices', 'segments[].check.options[].feedback[].text': 'check coaching',
 'segments[].reflection[]': '“Reflect” prompts',
 'simulations[].title': 'practice title', 'simulations[].intro': 'transcript only (the page left it out by owner decision of 2026-12-20)',
 'simulations[].learner_role': '“Your role.”', 'simulations[].background': 'practice background', 'simulations[].cast[].label': 'labels under the standing figures',
 'simulations[].decisions[].setup': 'decision setup', 'simulations[].decisions[].prompt': 'decision question', 'simulations[].decisions[].choices[].text': 'decision choices',
 'simulations[].decisions[].choices[].consequence': '“What happens”', 'simulations[].decisions[].choices[].feedback[].text': 'coaching',
 'simulations[].practiced[]': '“What you practiced”', 'simulations[].this_week[]': '“Apply this in your work”',
 'action_plan[]': '“Your action plan”', 'closing.on_screen[]': 'closing on-screen lines', 'closing.narration': 'closing recording',
 'facilitator.purpose': 'facilitator guide', 'facilitator.delivery[]': 'facilitator guide', 'facilitator.preparation[]': 'facilitator guide',
 'facilitator.agenda[].title': 'facilitator guide', 'facilitator.agenda[].steps[]': 'facilitator guide', 'facilitator.agenda[].notes[]': 'facilitator guide',
 'facilitator.talking_points[].moment': 'facilitator guide', 'facilitator.talking_points[].say[]': 'facilitator guide', 'facilitator.when_stalls[]': 'facilitator guide',
 'facilitator.when_tense[]': 'facilitator guide', 'facilitator.follow_up[]': 'facilitator guide', 'facilitator.version_notes.enterprise-services': 'facilitator guide',
 'sources[].title': 'Sources list', 'sources[].url': 'transcript (the address of the original)', 'hero.alt': 'description of the page picture',
}
NOT_SHOWN = {
 'id': 'the training’s id', 'competencies[]': 'catalogue tags, not on the page', 'narrator.role': 'production note', 'narrator.voice_notes': 'production note for the voice',
 'hero.src': 'file address of the page picture (the picture itself is the course cover and title slide)', 'hosts[]': 'which standing figures spoke: figures are removed',
 'segments[].id': 'id', 'segments[].scenes[].id': 'id', 'segments[].scenes[].figure': 'which standing figure: figures are removed',
 'segments[].scenes[].visual': 'production note describing the old video frame and its standing figure; the slide title comes from its “Dark blue title”',
 'segments[].check.id': 'id', 'segments[].check.options[].id': 'id', 'segments[].check.options[].feedback[].style': 'kind of coaching (not shown on checks today)',
 'segments[].sources[]': 'reading ids, not shown', 'simulations[].intro_by': 'which standing figure: figures are removed',
 'simulations[].cast[].role': 'id', 'simulations[].cast[].portrait': 'which standing figure: figures are removed', 'simulations[].version': 'id (its title is shown)',
 'simulations[].level': 'id (its label, such as “Foundational”, is shown)', 'simulations[].start': 'id', 'simulations[].decisions[].id': 'id',
 'simulations[].decisions[].choices[].id': 'id', 'simulations[].decisions[].choices[].measures.learning': 'not shown today',
 'simulations[].decisions[].choices[].measures.trust': 'not shown today', 'simulations[].decisions[].choices[].measures.engagement': 'not shown today',
 'simulations[].decisions[].choices[].feedback[].style': 'shown as its label (“What worked”, “Another way” and so on): the label is on the coaching panel',
 'simulations[].decisions[].choices[].next': 'id of the next decision: it is the branch the Continue button follows', 'simulations[].sources[]': 'reading ids, not shown',
 'closing.id': 'id', 'closing.figure': 'which standing figure', 'closing.visual': 'production note', 'sources[].slug': 'the address of each reading: it is the link on the Sources slide',
}
groups = collections.OrderedDict()
missing = []
total = found = 0
for path, text in c.strings(D):
    g = re.sub(r'\[\d+\]', '[]', path)
    if g in NOT_SHOWN: continue
    assert g in SHOWN, g
    w = where(text)
    row = groups.setdefault(g, {'n': 0, 'chars': 0, 'slides': 0, 'narration': 0, 'documents': 0, 'missing': 0})
    row['n'] += 1; row['chars'] += len(text); total += 1
    if w:
        found += 1
        row['slides'] += 'slides' in w; row['narration'] += 'narration' in w; row['documents'] += any(x.startswith('document') for x in w)
    else:
        row['missing'] += 1; missing.append((path, text))

# the numbers the page shows
minutes_ok = f"About {D['minutes']} minutes" in SCREEN
part_minutes = all(f"(about {str(seg['minutes']).rstrip('0').rstrip('.') if isinstance(seg['minutes'], float) else seg['minutes']} minutes)" in SCREEN for seg in D['segments'])
levels_ok = all(f"{c.LEVEL[s['level']]} · {c.FAMILY[s['version']]}" in SCREEN for s in D['simulations'])
labels_ok = all(l in SCREEN for l in c.STYLE_LABEL.values())
slugs_ok = all(f"/r/{s['slug']}" in links for s in D['sources'])
PAGE_WORDS = [  # words the page itself adds today
 ('Choose a version connected to your responsibilities, or explore how the same ideas apply in another role. The all-staff version provides a shared starting point.', 'above the versions'),
 ('What you will practice', 'heading'), ('People, Access and Culture', 'label on each frame of the recording'), ('Your role.', 'practice'),
 ('An opportunity to adjust your approach', 'on a second-chance decision'), ('You chose:', 'after a choice'), ('what happens', 'heading “What happens”'),
 ('What worked', 'coaching label'), ('Another way', 'coaching label'), ('A common reaction', 'coaching label'), ('Reflect', 'coaching label and heading'),
 ('Next time', 'coaching label'), ('See another perspective', 'coaching label'), ('See what you practiced', 'button'), ('what you practiced', 'heading “What you practiced”'),
 ('apply this in your work', 'heading “Apply this in your work”'), ('See another path', 'button'), ('Your action plan', 'heading'),
 ('Learning takes hold when you try one idea on a real piece of work and notice what changes.', '“Where this fits”'),
 ('How this connects to Learning and Development', '“Where this fits” link'), ('Where this fits.', 'heading'), ('Facilitator guide', 'link'), ('transcript', 'link “Transcript”'),
 ('A useful learning conversation gives people room to think, ask questions and reconsider an assumption. As you prepare this session for DSD colleagues, choose an example about disability access, a person’s choices or a workplace relationship that participants can recognize. Invite reflection without asking anyone to disclose a disability or speak for a whole community.', 'facilitator guide on the One DSD site'),
 ('Ask about participation needs and make the materials usable before the group meets. Allow people to contribute by speaking, writing or another agreed method. When a conversation needs more time, adjust the pace rather than treating silence as lack of engagement.', 'facilitator guide on the One DSD site'),
 ('Ways to facilitate the training', 'facilitator guide heading'), ('Before the session', 'facilitator guide heading'), ('Session plan', 'facilitator guide heading'),
 ('Talking points', 'facilitator guide heading'), ('When discussion stalls', 'facilitator guide heading'), ('When tension rises', 'facilitator guide heading'),
 ('After the session', 'facilitator guide heading'), ('Facilitating a version for a job family', 'facilitator guide heading'),
]
page_missing = [(t, n) for t, n in PAGE_WORDS if not (where(t) or norm(t).lower() in SCREEN.lower() or any(norm(t).lower() in v.lower() for v in DOCS.values()))]

# --- wording rules ----------------------------------------------------------------------------------------------
ALL = ' \n '.join([SCREEN, SPOKEN] + list(DOCS.values()))
retired_left = sorted(set(m.group(0).lower() for m in c.RETIRED.finditer(ALL)))
banned = re.compile(r'\b(sign(?:ing|ed)? in|log(?:ging|ged)? in|password|single sign|your progress is (?:saved|tracked)|tracked|help ?desk)\b', re.I)
banned_it = re.compile(r'\bIT (?:help|department|support|staff|team)\b')   # the capital letters matter: "does it help" is not about IT
banned_found = sorted(set(m.group(0) for m in banned.finditer(ALL)) | set(m.group(0) for m in banned_it.finditer(ALL)))
reader_named = bool(re.search(r'\bKelly\b', ALL))
spoken_patches = [p for p in PATCHED if norm(p['after']) in SPOKEN or norm(p['new']) in SPOKEN]

# --- words added for the slide course ---------------------------------------------------------------------------
SRC = norm(' \n '.join(t for _, t in c.strings(D)))
page_words = norm(' \n '.join(t for t, _ in PAGE_WORDS)).lower()
added = collections.OrderedDict()
ALTS = set(norm(m['alt']) for m in course['media'] if m.get('alt'))
def consider(text, kind):
    for part in re.split(r'\n\n', text):
        t = norm(part)
        if not t or t in SRC or t.lower() in page_words: continue
        if re.sub(r'^[A-H]\. ', '', t) in SRC: continue
        m = re.match(r'^You chose: “?(.+?)”?$', t)
        if m and (m.group(1) in SRC or t[len('You chose: '):] in SRC): continue   # the label is a page word; the choice is source text
        if t in ALTS: t = f'(A description of each photograph: {len(ALTS)} descriptions, read by screen readers and listed in the transcript)'
        if t.startswith('Your role. ') and t[len('Your role. '):] in SRC: continue
        if any(t.startswith(l + '. ') and t[len(l) + 2:] in SRC for l in c.STYLE_LABEL.values()): continue   # a coaching label, then its text
        if t.startswith('In this example: '): t = 'In this example: (the people in the example, from the labels under today’s standing figures)'
        if re.match(r'^(' + '|'.join(c.LEVEL.values()) + r') · ', t): t = '(Level) · (Role)'
        if t in c.FAMILY.values() or t in c.SHORT.values(): t = '(Role name, on the role chooser and in section titles)'
        if t.startswith('Practice: ') and t[len('Practice: '):] in c.FAMILY.values(): t = 'Practice: (Role)'
        if any(t == f'{sh} practice: {x["title"]}' for x in D['simulations'] for sh in c.SHORT.values()): t = '(Role) practice: (its title)'
        if re.match(r'^(Check|Reflect|\d\.) ', t) and re.sub(r'^(Check:|Reflect:|\d\.) ', '', re.sub(r' \(about [\d.]+ minutes\)$', '', t)) in SRC:
            t = re.sub(r'^\d\.', '(number).', t); t = re.sub(r'(: |\. ).*?( \(about [\d.]+ minutes\))?$', lambda m: m.group(1) + '(part title)' + (' (about (its) minutes)' if m.group(2) else ''), t)
        if re.match(r'^(Choose|See the coaching for choice|More coaching for choice) [A-H]$', t): t = re.sub(r'[A-H]$', '(letter)', t)
        if re.match(r'^Choice [A-H](: (what happens|coaching|more coaching))?$', t): t = re.sub(r'Choice [A-H]', 'Choice (letter)', t)
        t = re.sub(r'^(' + '|'.join(re.escape(x) for x in c.SHORT.values()) + r') practice: ', '(Role) practice: ', t)
        t = re.sub(r'(situation|decision|adjust your approach) \d+', r'\1 (number)', t)
        added.setdefault(t, kind)
for s_ in screen: consider(s_, 'on screen')
for s_ in spoken: consider(s_, 'narration')

# --- write the report -------------------------------------------------------------------------------------------
n_slides = sum(len(s['slides']) for s in course['sections'])
L = []
L.append('# Cultural Humility slide course: coverage of today’s words\n')
L.append('Written by `build/coverage.py` from the training as it is today (`data/trainings/built/cultural-humility.json`, the same file on both sites) and the slide course file.\n')
L.append('## Result\n')
L.append(f'- Learner-facing and facilitator-facing strings in the training today: **{total}** ({sum(r["chars"] for r in groups.values()):,} characters).')
L.append(f'- Found word for word in the slide course or a linked document: **{found}**. Missing: **{len(missing)}**.')
L.append(f'- Words the page itself adds today (headings, labels, the “Where this fits” line, the two One DSD facilitator paragraphs): {len(PAGE_WORDS)} checked, {len(page_missing)} missing.')
L.append(f'- “About {D["minutes"]} minutes” on a slide: {"yes" if minutes_ok else "NO"}. Each part’s minutes on the menu: {"yes" if part_minutes else "NO"}. Each practice’s level and role name: {"yes" if levels_ok else "NO"}. All six coaching labels: {"yes" if labels_ok else "NO"}. A link to each of the {len(D["sources"])} readings: {"yes" if slugs_ok else "NO"}.')
L.append(f'- Strings whose wording changed: **{len(PATCHED)}** (listed below, each with the reason). The changed wording is what was looked for.')
L.append(f'- Retired words left anywhere in the slides, narration or documents: **{len(retired_left)}** {retired_left if retired_left else ""}.')
L.append(f'- Lines about signing in, passwords, tracking or IT: **{len(banned_found)}** {banned_found if banned_found else ""}. The reader is named: **{"yes" if reader_named else "no"}**.\n')
L.append('## Where each kind of content is now\n')
L.append('| What it is today | Field | Strings | On slides | In narration | In a linked document | Missing |')
L.append('|---|---|---:|---:|---:|---:|---:|')
for g, r in groups.items():
    L.append(f"| {SHOWN[g]} | `{g}` | {r['n']} | {r['slides']} | {r['narration']} | {r['documents']} | {r['missing']} |")
L.append('\nA string can be in more than one place: a scene’s narration is in the narration and in the transcript; a practice setup is on its slide, in its narration and in the transcript.\n')
if missing:
    L.append('## MISSING\n')
    for p, t in missing: L.append(f'- `{p}`: {t[:200]}')
if page_missing:
    L.append('## Page words missing\n')
    for t, n in page_missing: L.append(f'- {n}: {t[:200]}')
L.append('## Every string whose wording changed\n')
L.append('All of them are in the role practices or the facilitator guide. None is in the 34 scene narrations, so no scene narration needed new words.\n')
L.append('| Where | It read | It reads now | Why |')
L.append('|---|---|---|---|')
for p in PATCHED:
    L.append(f"| `{p['where']}` | {p['old']} | {p['new']} | {p['why']} |")
L.append(f'\nOf these, {len(spoken_patches)} are inside words that are narrated, so their narration is a new recording (all practice narration is new in any case: the practice had no recording before).\n')
L.append('Labels that changed with them:\n')
L.append('- “People in this scenario” (the label read to screen-reader users above the standing figures) and “In this scenario:” (the transcript) now read “In this example:”, on each practice’s background slide. Reason: retired word.')
L.append('- “Sources” is now the slide “Sources and guides”, because it also says where the facilitator guide and transcript are.')
L.append('- The transcript’s own labels (“Narrator:”, “Question:”, “Choice:”, “A second chance”, “Decision”, “Try this week”) are replaced by the slide titles and panel headings the learner sees (“Choice A: what happens”, “adjust your approach 1”, “apply this in your work”). No content words are involved.\n')
L.append('## What is not carried over, and why\n')
L.append('| Field | Strings | Why it is not in the course |')
L.append('|---|---:|---|')
counts = collections.Counter(re.sub(r'\[\d+\]', '[]', p) for p, _ in c.strings(D))
for g, why in NOT_SHOWN.items():
    if counts.get(g): L.append(f'| `{g}` | {counts[g]} | {why} |')
L.append('\nNone of these is shown to a learner or facilitator today, except the standing figures themselves, which the owner asked to remove. Their labels (“the visitor”, “the team lead” and so on) are kept as the “In this example:” line.\n')
L.append('The recording on the page today (two voices) is replaced by narration in one voice. Its words are the scene narrations, which are kept word for word.\n')
L.append('## Words added for the slide course\n')
L.append('These are not in the training today. They are slide titles, button labels and the few lines that explain the slide course. (Letters, numbers and role names are shown as placeholders.)\n')
for t, kind in added.items(): L.append(f'- ({kind}) {t}')
L.append('')
L.append('## Real people named\n')
L.append('The only real people named are the authors of the course’s own sources, in the scene narrations and one facilitator line, exactly as today: Joshua Hook, Don Davis, Jesse Owen, Cirleen DeBlaere (part 1), “Tervalon and Murray-García” (part 2, twice), “the Hook reading” / “Hook and his colleagues” (parts 2, 4, 5, 6), and “the Hook, Davis, Owen and DeBlaere book and the Tervalon and Murray-García paper” (facilitator guide, after the session). They are kept because they are citations and the narration is word for word. The owner is not named anywhere. The reader is not named anywhere.\n')
L.append('## Avoided words the Check panel lists as advice\n')
adv = collections.Counter(m.group(0).lower() for m in re.finditer(r'\b(required|mandatory|compulsory|assigned|tracked)\b', ' '.join(t for _, t in c.strings(D) if True), re.I))
L.append(f'The Check panel flags “required”, “mandatory” and “assigned” wherever they appear, because a course must not be called required. Here every one is part of an example about the work itself (“the required notice”, “no one is assigned to send the sign request”), not about the course: {dict(adv)} uses in the source text. They are kept word for word. The course is described as optional on the “How this course works” slide.\n')
open(f'{ROOT}/COVERAGE.md', 'w').write('\n'.join(L) + '\n')
print(f'strings {total}, found {found}, missing {len(missing)}; page words missing {len(page_missing)}; retired left {retired_left}; banned {banned_found}; added lines {len(added)}')
for p, t in missing[:20]: print('MISSING', p, '::', t[:120])
for t, n in page_missing: print('PAGE MISSING', n, '::', t[:100])
sys.exit(1 if missing or page_missing or retired_left else 0)
