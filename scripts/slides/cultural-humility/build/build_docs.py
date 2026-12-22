#!/usr/bin/env python3
"""Builds the two Word documents the course links to: the facilitator guide and the full transcript.
The transcript is written from the course file itself, so it holds the words of the slides and the narration exactly.
Run after gen.py; then run gen.py again so the course lists the documents with their sizes."""
import json, os, re, sys
import common as c
from docx import Document
from docx.shared import Pt, RGBColor
from docx.enum.text import WD_BREAK

ROOT = c.ROOT
OUT = f'{c.REPO}/public/documents/cultural-humility'
os.makedirs(OUT, exist_ok=True); os.makedirs(f'{ROOT}/docs', exist_ok=True)
D, _ = c.patched_source()
course = json.load(open(f'{ROOT}/build/course.slides.json'))['course']
NAVY = RGBColor(0x00, 0x38, 0x65)

def new_doc(title, subject):
    doc = Document()
    doc.core_properties.title = title
    doc.core_properties.subject = subject
    doc.core_properties.author = 'People, Access and Culture'
    doc.core_properties.language = 'en-US'
    st = doc.styles['Normal']; st.font.name = 'Arial'; st.font.size = Pt(12)
    for name, size in (('Title', 26), ('Heading 1', 20), ('Heading 2', 16), ('Heading 3', 13)):
        h = doc.styles[name]; h.font.name = 'Arial'; h.font.size = Pt(size); h.font.bold = True; h.font.color.rgb = NAVY
    return doc

def para(doc, text, style=None, bold_lead=None, italic=False):
    p = doc.add_paragraph(style=style)
    if bold_lead:
        r = p.add_run(bold_lead); r.bold = True
    r = p.add_run(text); r.italic = italic
    return p

# ---------------------------------------------------------------------------------------------------------------
# Facilitator guide: the guide page as it is today, in the same order, under the same headings.
DSD_1 = ('A useful learning conversation gives people room to think, ask questions and reconsider an assumption. As you prepare this session for DSD colleagues, '
         'choose an example about disability access, a person’s choices or a workplace relationship that participants can recognize. '
         'Invite reflection without asking anyone to disclose a disability or speak for a whole community.')
DSD_2 = ('Ask about participation needs and make the materials usable before the group meets. Allow people to contribute by speaking, writing or another agreed method. '
         'When a conversation needs more time, adjust the pace rather than treating silence as lack of engagement.')
GUIDE_NOTE = ('This guide goes with the Cultural Humility slide course. In the slide course, each segment is a part, and the simulation is the practice for your role. '
              'Each part ends with its check and its reflection prompts. To play a part for a group, open its first slide from the course menu and begin with narration.')
def facilitator_guide():
    f = D['facilitator']
    doc = new_doc('Cultural Humility: facilitator guide', 'Facilitator guide and talking points for running the Cultural Humility course with a team')
    doc.add_paragraph('Cultural Humility: facilitator guide', style='Title')
    para(doc, GUIDE_NOTE)
    doc.add_heading('Facilitator guide', 1)
    para(doc, f['purpose'])
    doc.add_heading('For sessions with DSD colleagues', 2)
    para(doc, DSD_1); para(doc, DSD_2)
    doc.add_heading('Ways to facilitate the training', 1)
    for x in f['delivery']: para(doc, x, 'List Bullet')
    doc.add_heading('Before the session', 1)
    for x in f['preparation']: para(doc, x, 'List Bullet')
    doc.add_heading('Session plan', 1)
    for a in f['agenda']:
        doc.add_heading(f"{a['title']} ({a['minutes']} minutes)", 2)
        for x in a['steps']: para(doc, x, 'List Bullet')
        for x in a['notes']: para(doc, x)
    doc.add_heading('Talking points', 1)
    for t in f['talking_points']:
        doc.add_heading(t['moment'], 2)
        for x in t['say']: para(doc, f'“{x}”')
    doc.add_heading('When discussion stalls', 1)
    for x in f['when_stalls']: para(doc, x, 'List Bullet')
    doc.add_heading('When tension rises', 1)
    for x in f['when_tense']: para(doc, x, 'List Bullet')
    doc.add_heading('After the session', 1)
    for x in f['follow_up']: para(doc, x, 'List Bullet')
    if f['version_notes']:
        doc.add_heading('Facilitating a version for a job family', 1)
        for v, note in f['version_notes'].items():
            doc.add_heading(c.FAMILY.get(v, v), 2); para(doc, note)
    path = f'{OUT}/facilitator-guide.docx'; doc.save(path); return path

# ---------------------------------------------------------------------------------------------------------------
# Full transcript, from the course file.
norm = lambda s: re.sub(r'\s+', ' ', s).strip()
def runs_text(p): return ''.join(r['text'] for r in p['runs'])
def unit_words(objects):
    """The words of a slide or panel, in reading order (top to bottom, then left to right): [(kind, text)]."""
    out = []
    for o in sorted(objects, key=lambda o: (o['box']['y'] // 24, o['box']['x'])):
        if o['kind'] == 'text':
            for p in o['paragraphs']:
                t = runs_text(p)
                links = [r['href'] for r in p['runs'] if r.get('href')]
                out.append(('text', t + (f" ({'; '.join(links)})" if links else ''), t))
        elif o['kind'] == 'button': out.append(('button', o['label'], o['label']))
        elif o['kind'] == 'picture':
            m = next(x for x in course['media'] if x['id'] == o['media'])
            if m.get('alt'): out.append(('picture', m['alt'], m['alt']))
    return out

def write_unit(doc, objects, narration, what):
    words = unit_words(objects)
    script = narration['script'] if narration else ''
    script_n = norm(script)
    spoken = [norm(x) for x in script.split('\n\n') if x.strip()]
    screen_all = norm(' '.join(w[2] for w in words if w[0] == 'text'))
    extra = [s for s in spoken if not (s in screen_all or re.sub(r'^[A-H]\. ', '', s) in screen_all)]
    lead_in = bool(extra) and all(len(s.split()) <= 8 for s in extra)   # a short spoken label, such as "Reflect."
    all_spoken_shown = bool(spoken) and (not extra or lead_in)
    def show(kind, text, plain):
        if kind == 'button': para(doc, text, bold_lead='Button: ')
        elif kind == 'picture': para(doc, text, bold_lead='Photograph: ')
        elif not script or norm(plain) in script_n: para(doc, text)
        else: para(doc, text, bold_lead='On screen only: ')
    if all_spoken_shown or not script:
        for s in (extra if lead_in else []): para(doc, s, bold_lead='Narration only: ')
        for w in words: show(*w)
    else:
        para(doc, '', bold_lead=f'On the {what}')
        for kind, text, plain in words:
            if kind == 'button': para(doc, text, bold_lead='Button: ')
            elif kind == 'picture': para(doc, text, bold_lead='Photograph: ')
            else: para(doc, text)
        para(doc, '', bold_lead='Narration')
        for s in script.split('\n\n'):
            if s.strip(): para(doc, s.strip())

def transcript():
    doc = new_doc('Cultural Humility: full transcript', 'Every word of the Cultural Humility slide course: the words on each slide and the narration')
    doc.add_paragraph('Cultural Humility: full transcript', style='Title')
    para(doc, D['subtitle'])
    para(doc, 'This document holds every word of the slide course, in order: the words on each slide, the narration, and the practice for all eleven roles. '
              'Words are both shown and spoken unless they are marked “On screen only”. Where the narration says more than the slide shows, '
              'the slide’s words come first and the narration follows in full.')
    sims = {s['version']: s for s in D['simulations']}
    for sec in course['sections']:
        doc.add_heading(sec['title'], 1)
        m = re.match(r'Practice: (.+)$', sec['title'])
        if m:
            v = next(k for k, t in c.FAMILY.items() if t == m.group(1))
            doc.add_heading('About this practice', 2)
            para(doc, sims[v]['intro'])
        for s in sec['slides']:
            doc.add_heading(f"Slide {s['number']}. {s['title']}", 2)
            write_unit(doc, [o for o in s['objects'] if o['kind'] != 'title'], s.get('narration'), 'slide')
            for p in s['panels']:
                doc.add_heading(p['heading'], 3)
                write_unit(doc, p['objects'], p.get('narration'), 'panel')
    doc.add_heading('Sources', 1)
    for s in D['sources']:
        para(doc, s['title'] + (f" ({s['url']})" if s.get('url') else ''), 'List Bullet')
    path = f'{OUT}/transcript.docx'; doc.save(path); return path

import datetime, zipfile, io
FIXED = datetime.datetime(2026, 12, 22)
def settle(path):
    """The same words give the same file: fixed dates inside the document and in its zip entries."""
    doc = Document(path); cp = doc.core_properties; cp.created = FIXED; cp.modified = FIXED; cp.last_modified_by = 'People, Access and Culture'; cp.revision = 1
    buf = io.BytesIO(); doc.save(buf); buf.seek(0)
    with zipfile.ZipFile(buf) as src, zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as out:
        for name in src.namelist():
            info = zipfile.ZipInfo(name, date_time=(2026, 12, 22, 0, 0, 0)); info.compress_type = zipfile.ZIP_DEFLATED; info.external_attr = 0o644 << 16
            out.writestr(info, src.read(name))
manifest = {}
for key, fn in (('facilitator-guide', facilitator_guide), ('transcript', transcript)):
    path = fn(); settle(path)
    manifest[key] = {'file': os.path.basename(path), 'type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'bytes': os.path.getsize(path)}
    words = sum(len(p.text.split()) for p in Document(path).paragraphs)
    print(key, manifest[key]['bytes'], 'bytes,', words, 'words')
json.dump(manifest, open(f'{ROOT}/docs/manifest.json', 'w'), indent=1)
