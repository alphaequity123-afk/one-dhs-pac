"""Rebuild the One DSD book club handouts from data/amplify/bookshelf.json with python-docx."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json, sys
from docx import Document
from docx.oxml import OxmlElement as element
from docx.oxml.ns import qn
from docx.shared import Pt, Inches, RGBColor
from docx.opc.constants import RELATIONSHIP_TYPE as RT

root = Path(__file__).resolve().parents[2]
source = Path(sys.argv[1]) if len(sys.argv) > 1 else root / 'data/amplify/bookshelf.json'
out = Path(sys.argv[2]) if len(sys.argv) > 2 else root / 'public/amplify-books'
out.mkdir(parents=True, exist_ok=True)
books = json.loads(source.read_text(encoding='utf-8-sig'))
navy, green, ink = '003865', '225B47', '1B3445'

def link(p, url, label):
    a = element('w:hyperlink')
    a.set(qn('r:id'),p.part.relate_to(url,RT.HYPERLINK,is_external=True))
    run = p.add_run(label)
    run.font.color.rgb=RGBColor.from_string('005793')
    run.underline=True
    a.append(run._r)
    p._p.append(a)

def line(doc, text, style='Normal', before=None, after=None, size=None, color=ink, bold=False):
    p=doc.add_paragraph(style=style)
    r=p.add_run(text)
    if size: r.font.size=Pt(size)
    if bold: r.bold=True
    r.font.color.rgb=RGBColor.from_string(color)
    if before is not None: p.paragraph_format.space_before=Pt(before)
    if after is not None: p.paragraph_format.space_after=Pt(after)
    return p

def heading(d,s):
    return line(d,s,'Heading 2',before=10,after=4,size=15,color=navy,bold=True)

def page_title(d,s,section):
    line(d,section.upper(),size=10,color=green,bold=True,after=5)
    line(d,s,'Heading 1',before=0,after=4,size=23,color=navy,bold=True)

def make(b):
    d=Document()
    sec=d.sections[0]
    sec.page_width=Inches(8.5)
    sec.page_height=Inches(11)
    sec.top_margin=sec.bottom_margin=Inches(.88)
    sec.left_margin=sec.right_margin=Inches(1)
    sec.header_distance=sec.footer_distance=Inches(.43)
    props=d.core_properties
    props.author='One DSD People, Access and Culture'
    props.last_modified_by='One DSD'
    props.title=b['title']+' book club guide'
    props.subject='Facilitator plan and discussion sheet for Amplify Equity'
    props.language='en-US'
    props.comments=''
    for name in ('Normal','Title','Heading 1','Heading 2','List Number','Header','Footer'):
        st=d.styles[name]
        st.font.name='Calibri'
        st.font.size=Pt(12)
        st.font.color.rgb=RGBColor.from_string(ink)
        st.paragraph_format.space_after=Pt(5)
        st.paragraph_format.line_spacing=1.1
        for border in st.element.xpath('./w:pPr/w:pBdr/w:bottom'):
            border.set(qn('w:val'),'nil')
        rp=st.element.get_or_add_rPr()
        for f in rp.xpath('./w:rFonts'):
            for k in ('asciiTheme','hAnsiTheme','eastAsiaTheme','cstheme'):
                f.attrib.pop(qn('w:'+k),None)
        lang=element('w:lang')
        lang.set(qn('w:val'),'en-US')
        rp.append(lang)
    h=sec.header.paragraphs[0]
    mark=h.add_run('One DSD     /     Amplify Equity')
    mark.font.size=Pt(10)
    mark.bold=True
    mark.font.color.rgb=RGBColor.from_string(navy)
    f=sec.footer.paragraphs[0]
    f.add_run('Book club     /     '+b['title']).font.size=Pt(10)
    pos=element('w:ptab')
    for k,v in [('alignment','right'),('relativeTo','margin'),('leader','none')]:
        pos.set(qn('w:'+k),v)
    f.add_run()._r.append(pos)
    field=element('w:fldSimple')
    field.set(qn('w:instr'),'PAGE')
    f._p.append(field)
    page_title(d,b['title'],'Facilitator guide for a 30-minute gathering')
    line(d,b['by'],color=green,bold=True)
    line(d,b['why'])
    heading(d,'Choose a short reading')
    line(d,b['read']+' You can also use the fictional situation on the next page.')
    link(d.add_paragraph(),b['source'],'Book details from the publisher')
    heading(d,'An invitation you can adapt')
    line(d,'Join us for a conversation about '+b['title']+' on [day and time] at [room or link]. '+b['invitation'])
    line(d,'Reading or audio link [add here]. You can join even if you haven’t read it. For a different format or help joining, contact [host].')
    heading(d,'How to spend the half hour')
    for minute,task in [
        ('5 min','Welcome everyone. Offer speaking, writing or listening. Ask people to leave out names and private details.'),
        ('7 min','Read or listen to a short passage or the situation on page two. Give everyone a quiet moment to think.'),
        ('10 min','Choose a question from page two. Invite a second perspective.'),
        ('5 min','Try the activity together or keep talking about the reading.'),
        ('3 min','Thank the group. Agree on whether to share anything, the words to use and who can hear them. It’s fine to finish here.')]:
        p=d.add_paragraph()
        r=p.add_run(minute+'    ')
        r.bold=True
        r.font.color.rgb=RGBColor.from_string(green)
        p.add_run(task)
    heading(d,'A note for the host')
    line(d,b['tip'])
    # The second sheet is designed for circulation without the host's notes.
    d.add_page_break()
    page_title(d,b['title'],'Discussion sheet for colleagues')
    line(d,b['by'],color=green,bold=True)
    line(d,b['hook'],size=16,color=navy,bold=True,before=7)
    line(d,'You can start with the reading or use the example below. Speak, write or simply listen. You can pass on any question.')
    heading(d,'A fictional situation at work')
    line(d,b['scene'])
    heading(d,'Choose a question together')
    for question in b['questions']:
        line(d,question,style='List Number',after=7)
    heading(d,'Something to try')
    line(d,b['tryIt'])
    heading(d,'How would you know it helped?')
    line(d,b['check'])
    heading(d,'A thought to take with you')
    line(d,'What would you like to remember or ask someone in another section?')
    line(d,'[Add a note here if you like.]',color=green)
    return d

with ZipFile(out/'amplify-book-club.zip','w',compression=ZIP_DEFLATED) as bundle:
    for b in books:
        file=out/(b['id']+'.docx')
        make(b).save(file)
        bundle.write(file,file.name)
print('Built',len(books),'guides and one collection.')
