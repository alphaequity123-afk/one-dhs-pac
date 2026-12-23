#!/usr/bin/env python3
"""Turns a slide course (docs/SLIDE-FORMAT.md) into one editable PowerPoint file to import into Articulate Storyline.

    python3 scripts/slides/storyline-pptx.py <course.slides.json> <out.pptx> [--site dsd|dhs|https://...] [--public DIR]

The slide is 13.333 by 7.5 inches, which is the course's 1280 by 720 stage at 96 to the inch, so one stage unit is one
pixel in a Storyline story set to 1280 by 720. Positions, colours and sizes come from lib/slides/look.ts and
public/slide-player/style.css; change them there first. Everything is a native text box, shape, table or picture.

What has no place on a PowerPoint slide becomes slides of its own, right after the slide it belongs to:
  a panel            one slide, drawn where the panel opens, with a Back button
  a choice question  one feedback slide for each answer
  a sort             one slide with the answers in the table
  reveal cards       one slide with the cards turned over
  a button that depends on a value    one slide that lists its choices
Each slide's notes hold its narration script, then a "For Storyline" list of the layers and triggers to add.

Beside the file, <out>-captions/ gets one WebVTT file for each narrated slide. Needs python-pptx and Pillow, and an
Arial or Liberation Sans font file to measure words with.
"""
import argparse
import datetime
import html
import io
import json
import re
import shutil
import sys
from functools import lru_cache
from pathlib import Path

from lxml import etree
from PIL import Image, ImageDraw, ImageFont
from pptx import Presentation
from pptx.media import Video
from pptx.opc.constants import RELATIONSHIP_TYPE as RT

ROOT = Path(__file__).resolve().parents[2]
W, H = 1280, 720
EMU = 9525  # one stage unit: a pixel at 96 to the inch
FONT = "Arial"
SITES = {"dsd": "https://dsd.peopleaccessculture.com", "dhs": "https://dhs.peopleaccessculture.com"}

# lib/slides/look.ts
SWATCH = {"navy": "003865", "green": "3B6812", "blue": "005B90", "ink": "243F52", "light": "D3E5F3", "pale": "F3F8FB", "white": "FFFFFF", "line": "CFDEE8"}
DARK = {"navy", "green", "blue", "ink"}
NAVY, INK, WHITE, LIGHT, LIME, EDGE, LINK = "003865", "243F52", "FFFFFF", "D3E5F3", "A2DC51", "5F7F96", "005B90"
GROUND = {
    "white": dict(fill=WHITE, text=INK, heading=NAVY, link=LINK, rule="CFDEE8", mark=NAVY, number=NAVY, primary=(NAVY, WHITE, NAVY), secondary=(WHITE, LINK, EDGE)),
    "light": dict(fill=LIGHT, text=INK, heading=NAVY, link="00466F", rule="A0BBD1", mark=NAVY, number=NAVY, primary=(NAVY, WHITE, NAVY), secondary=(WHITE, LINK, EDGE)),
    "navy": dict(fill=NAVY, text=WHITE, heading=WHITE, link=WHITE, rule="527896", mark=LIME, number=WHITE, primary=(WHITE, NAVY, WHITE), secondary=(NAVY, WHITE, WHITE)),
}
TITLE_STYLE = {"title": "large", "opener": "band", "statement": "band", "blank": "hidden"}  # every other design: a navy bar
SIZES = {"body": 28, "large": 32}
STYLE_SIZE = {"heading": 48, "subheading": 36, "quote": 32}

NS = ('xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" '
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" '
      'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"')
P14 = "http://schemas.microsoft.com/office/powerpoint/2010/main"
Q = {k: "{%s}" % v for k, v in {"a": "http://schemas.openxmlformats.org/drawingml/2006/main", "p": "http://schemas.openxmlformats.org/presentationml/2006/main"}.items()}
DECORATIVE = ('<a:extLst><a:ext uri="{C183D7F6-B498-43B3-948B-1728B52AA6E4}"><adec:decorative '
              'xmlns:adec="http://schemas.microsoft.com/office/drawing/2017/decorative" val="1"/></a:ext></a:extLst>')
# Keeps a link in the colour its words have, in place of the theme's one link colour.
OWN_LINK_COLOUR = ('<a:extLst><a:ext uri="{A12FA001-AC4F-418D-AE19-62706E023703}"><ahyp:hlinkClr '
                   'xmlns:ahyp="http://schemas.microsoft.com/office/drawing/2018/hyperlinkcolor" val="tx"/></a:ext></a:extLst>')

esc = lambda text: html.escape(re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", str(text)), quote=True)
parse = lambda xml: etree.fromstring(re.sub(r"^<([\w:]+)", rf"<\1 {NS}", xml, count=1))
emu = lambda units: round(units * EMU)


# ---------------------------------------------------------------- measuring words

FONT_FILES = {
    (False, False): ("LiberationSans-Regular.ttf", "arial.ttf", "Arial.ttf"),
    (True, False): ("LiberationSans-Bold.ttf", "arialbd.ttf", "Arial Bold.ttf"),
    (False, True): ("LiberationSans-Italic.ttf", "ariali.ttf", "Arial Italic.ttf"),
    (True, True): ("LiberationSans-BoldItalic.ttf", "arialbi.ttf", "Arial Bold Italic.ttf"),
}


@lru_cache(None)
def font(bold, italic):
    for name in FONT_FILES[bold, italic]:
        try:
            return ImageFont.truetype(name, 200, layout_engine=ImageFont.Layout.BASIC)
        except OSError:
            pass
    sys.exit("Words are measured with Arial or Liberation Sans, and neither font file is on this computer.")


@lru_cache(None)
def word_width(word, bold, italic):
    return font(bold, italic).getlength(word) / 200


class Para:
    """One paragraph as it will be written: its runs, size in units, line height and the room after it."""

    def __init__(self, runs, size, colour, lh=1.3, after=0.5, bold=False, italic=False, bullet=None, indent=0.0, bullet_colour=None):
        self.runs, self.size, self.colour, self.lh, self.after = runs, size, colour, lh, after
        self.bold, self.italic, self.bullet, self.indent, self.bullet_colour = bold, italic, bullet, indent, bullet_colour

    def lines(self, width, scale=1.0, whole=False):
        """The width of each line when the words wrap at `width`; `whole` keeps words with a hyphen in one piece."""
        size = self.size * scale
        room = width - self.indent * size
        pieces = []
        for run in self.runs:
            bold, italic = self.bold or bool(run.get("strong")), self.italic or bool(run.get("em"))
            for piece in re.findall(r"\n|\u00a0|[^\s\-\u2014\u2013/]*[\-\u2014\u2013/]?|\s", run["text"]):
                if piece:
                    pieces.append((piece, word_width(piece, bold, italic) * size))
        lines, line, gap, word = [], 0.0, 0.0, 0.0
        # A word may be spread over runs, so widths gather until a space or a hyphen ends it.
        def end_word():
            nonlocal line, gap, word
            if not word:
                return
            if line and line + gap + word > room:
                lines.append(line)
                line = word
            else:
                line += gap + word
            gap = word = 0.0
        for piece, wide in pieces:
            if piece == "\n":
                end_word(); lines.append(line); line = gap = 0.0
            elif piece.isspace() and piece != "\u00a0":
                end_word(); gap += wide
            else:
                word += wide
                if piece[-1] in "-\u2014\u2013" and not whole:
                    end_word()
        end_word()
        lines.append(line)
        return lines

    def longest_word(self, scale=1.0):
        words = re.split(r"[\s\-\u2014\u2013/]+", "".join(run["text"] for run in self.runs))
        return max((word_width(word, self.bold, self.italic) for word in words), default=0) * self.size * scale + self.indent * self.size * scale

    def height(self, width, scale=1.0):
        return len(self.lines(width, scale)) * self.size * scale * self.lh


def block_height(paras, width, scale=1.0):
    return sum(p.height(width, scale) + (p.after * p.size * scale if i < len(paras) - 1 else 0) for i, p in enumerate(paras))


def fit(paras, width, height, least=0.5):
    """The largest scale, up to 1, at which the words fit. Arial is wider than the player's own letters."""
    scale = 1.0
    while scale > least and (block_height(paras, width, scale) > height + 0.5 or any(p.longest_word(scale) > width for p in paras)):
        scale = round(scale - 0.02, 2)
    return scale


def even(paras, width, scale=1.0):
    """How much narrower large words can be set so that no word is left almost alone on their last line."""
    if len(paras) != 1 or paras[0].size * scale < 36:
        return 0
    lines = paras[0].lines(width, scale)
    if len(lines) < 2 or lines[-1] > .4 * max(lines):
        return 0
    best = room = width
    while room - 8 > max(width * .5, paras[0].longest_word(scale) + 8) and len(paras[0].lines(room - 8, scale)) == len(lines):
        room -= 8
        if paras[0].lines(room, scale) == paras[0].lines(room, scale, True):
            best = room
    return max(0, width - best - 8)


def largest(sizes, make, width, height):
    """The first of `sizes` at which the words that `make` gives fit; below the last of them, whatever does."""
    for size in sizes:
        if fit(make(size), width, height) == 1.0:
            return make(size)
    paras = make(sizes[-1])
    scale = fit(paras, width, height)
    for para in paras:
        para.size *= scale
    return paras


words = lambda text, **more: [dict(text=text, **more)]


# ---------------------------------------------------------------- the deck

class Page:
    """One slide to be: what it is called, which slide it belongs to and how it is drawn."""

    def __init__(self, kind, title, draw, layout="bar", parent=None, narration=None):
        self.kind, self.title, self.draw, self.layout, self.parent, self.narration = kind, title, draw, layout, parent, narration
        self.todo, self.number, self.slide = [], 0, None


class Canvas:
    """Puts native objects on one slide. Each call adds to `parts`, and `finish` writes them in reading order."""

    def __init__(self, deck, page):
        self.deck, self.page, self.slide = deck, page, page.slide
        self.tree = self.slide.shapes._spTree
        self.title = self.slide.shapes.title._element
        self.last_id = 100
        self.parts = []  # (order, elements, box)
        self.now = None
        self.ground = GROUND["white"]

    def group(self, box, order):
        """What is added from here on belongs to one object of the course, read at `order`."""
        self.now = []
        self.parts.append((order, self.now, box))

    def next_id(self):
        self.last_id += 1
        return self.last_id

    def put(self, element):
        self.now.append(element)
        return element

    def relate(self, target, kind, external=False):
        return self.slide.part.relate_to(target, kind, is_external=external)

    def click(self, target):
        """The click action for a shape: another page of the deck, an address, or the slide seen last."""
        if target is None:
            return ""
        if isinstance(target, Page):
            return f'<a:hlinkClick r:id="{self.relate(target.slide.part, RT.SLIDE)}" action="ppaction://hlinksldjump"/>'
        if target == "previous":
            return '<a:hlinkClick r:id="" action="ppaction://hlinkshowjump?jump=lastslideviewed"/>'
        return f'<a:hlinkClick r:id="{self.relate(target, RT.HYPERLINK, True)}"/>'

    def background(self, name):
        self.ground = GROUND[name]
        self.slide._element.cSld.insert(0, parse(f'<p:bg><p:bgPr>{solid(self.ground["fill"])}<a:effectLst/></p:bgPr></p:bg>'))

    def body(self, paras, scale=1.0, insets=(0, 0, 0, 0), anchor="t", align="l", wrap=True):
        left, top, right, bottom = (emu(v) for v in insets)
        out = [f'<p:txBody><a:bodyPr wrap="{"square" if wrap else "none"}" lIns="{left}" tIns="{top}" rIns="{right}" bIns="{bottom}" rtlCol="0" anchor="{anchor}"><a:noAutofit/></a:bodyPr><a:lstStyle/>']
        return "".join(out) + self.paragraphs(paras, scale, align) + "</p:txBody>"

    def paragraphs(self, paras, scale=1.0, align="l"):
        out = []
        for i, para in enumerate(paras):
            size = para.size * scale
            indent = emu(para.indent * size)
            # A font's own line is 1.15 of its size, and PowerPoint counts line spacing from that.
            space = f'<a:lnSpc><a:spcPct val="{round(para.lh / 1.15 * 100) * 1000}"/></a:lnSpc><a:spcBef><a:spcPts val="0"/></a:spcBef>'
            space += f'<a:spcAft><a:spcPts val="{round(para.after * size * 75) if i < len(paras) - 1 else 0}"/></a:spcAft>'
            bullet = f'<a:buClr><a:srgbClr val="{para.bullet_colour or para.colour}"/></a:buClr>{para.bullet}' if para.bullet else "<a:buNone/>"
            out.append(f'<a:p><a:pPr marL="{indent}" indent="{-indent if para.bullet else 0}" algn="{align}">{space}{bullet}</a:pPr>')
            for run in para.runs:
                bold, italic = para.bold or run.get("strong"), para.italic or run.get("em")
                link, colour = "", run.get("colour", para.colour)
                if run.get("href"):
                    link = self.click(self.deck.address(run["href"])).replace("/>", f">{OWN_LINK_COLOUR}</a:hlinkClick>")
                    colour = run.get("link_colour", colour)
                attributes = f'lang="en-US" sz="{round(size * 75 / 10) * 10}" b="{int(bool(bold))}" i="{int(bool(italic))}"' + (' u="sng"' if link else "")
                out.append(f'<a:r><a:rPr {attributes} dirty="0">{solid(colour)}{FACE}{link}</a:rPr><a:t>{esc(run["text"])}</a:t></a:r>')
            out.append("</a:p>")
        return "".join(out)

    def shape(self, name, box, geometry="rect", adjust=None, fill=None, line=None, body=None, click=None, alt=None, text_box=False, decorative=False, title=False):
        x, y, w, h = box
        guides = "".join(f'<a:gd name="{key}" fmla="val {round(value)}"/>' for key, value in (adjust or {}).items())
        outline = "<a:ln><a:noFill/></a:ln>"
        if line:
            colour, width, *dash = line
            outline = f'<a:ln w="{emu(width)}">{solid(colour)}{"<a:prstDash val=%s/>" % chr(34).join(["", "dash", ""]) if dash and dash[0] else ""}<a:miter lim="800000"/></a:ln>'
        label = f' descr="{esc(alt)}"' if alt else ""
        inside = self.click(click) + (DECORATIVE if decorative else "")
        empty = '<p:txBody><a:bodyPr rtlCol="0" anchor="ctr"/><a:lstStyle/><a:p><a:endParaRPr lang="en-US"/></a:p></p:txBody>'
        kind = ('<p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="title"/></p:nvPr>' if title
                else f'<p:cNvSpPr{" txBox=%s1%s" % (chr(34), chr(34)) if text_box else ""}/><p:nvPr/>')
        return self.put(parse(
            f'<p:sp><p:nvSpPr><p:cNvPr id="{2 if title else self.next_id()}" name="{esc(name)}"{label}>{inside}</p:cNvPr>{kind}</p:nvSpPr>'
            f'<p:spPr><a:xfrm><a:off x="{emu(x)}" y="{emu(y)}"/><a:ext cx="{emu(w)}" cy="{emu(h)}"/></a:xfrm>'
            f'<a:prstGeom prst="{geometry}"><a:avLst>{guides}</a:avLst></a:prstGeom>{solid(fill) if fill else "<a:noFill/>"}{outline}</p:spPr>'
            f'{body or empty}</p:sp>'))

    def text(self, name, box, paras, anchor="t", align="l", insets=(0, 0, 0, 0), shrink=True):
        scale = fit(paras, box[2] - insets[0] - insets[2], box[3] - insets[1] - insets[3]) if shrink else 1.0
        self.deck.note_fit(self.page, name, scale)
        spare = even(paras, box[2] - insets[0] - insets[2], scale)
        left, top, right, bottom = insets
        insets = (left + spare / 2, top, right + spare / 2, bottom) if align == "ctr" else (left, top, right + spare, bottom)
        return self.shape(name, box, body=self.body(paras, scale, insets, anchor, align), text_box=True)

    def heading(self, box, paras, fill=None, insets=(0, 0, 0, 0), anchor="t", scale=1.0):
        """The slide's title placeholder, which Storyline takes the slide's name from."""
        self.shape("Title", box, fill=fill, body=self.body(paras, scale, insets, anchor), title=True)
        self.title.getparent().remove(self.title)
        self.title = self.now[-1]

    def button(self, name, box, label, colours, click=None, tall=False, size=28):
        fill, colour, edge = colours
        x, y, w, h = box
        pad = 40 if tall else 24 if len(label) > 24 or w < 160 else 32
        line = 1.15 if tall else 1.05
        paras = [Para(words(label), size, colour, line, bold=True)]
        scale = fit(paras, w - 2 * pad - 6, h - 14)
        self.deck.note_fit(self.page, name, scale)
        radius = 8 / min(w, h) if tall else 0.5
        pad = max(0, pad - .293 * radius * min(w, h))  # a rounded shape already keeps its words this far from its sides
        self.shape(name, inset(box, 1.5), "roundRect", {"adj": radius * 100000}, fill, (edge, 3),
                   self.body(paras, scale, (pad, 0, pad, 0), "ctr", "l" if tall else "ctr"), click)

    def picture(self, name, box, media, how, focus, alt):
        image, width, height = self.deck.picture(media)
        x, y, w, h = box
        fx, fy = (float(v.strip("% ")) / 100 for v in (focus or "50% 50%").split())
        crop = ""
        if how == "fill":
            scale = max(w / width, h / height)
            over_x, over_y = 1 - w / (width * scale), 1 - h / (height * scale)
            left, top = over_x * fx, over_y * fy
            crop = f'<a:srcRect l="{round(left * 1e5)}" t="{round(top * 1e5)}" r="{round((over_x - left) * 1e5)}" b="{round((over_y - top) * 1e5)}"/>'
        else:
            scale = min(w / width, h / height)
            x, y = x + (w - width * scale) * fx, y + (h - height * scale) * fy
            w, h = width * scale, height * scale
        part, rel = self.slide.part.get_or_add_image_part(io.BytesIO(image))
        self.put(parse(
            f'<p:pic><p:nvPicPr><p:cNvPr id="{self.next_id()}" name="{esc(name)}" descr="{esc(alt or "")}">{"" if alt else DECORATIVE}</p:cNvPr>'
            f'<p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="{rel}"/>{crop}<a:stretch><a:fillRect/></a:stretch></p:blipFill>'
            f'<p:spPr><a:xfrm><a:off x="{emu(x)}" y="{emu(y)}"/><a:ext cx="{emu(w)}" cy="{emu(h)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>'))

    def recording(self, media):
        """A recording as PowerPoint embeds one itself: a small picture just off the slide that starts with the slide."""
        path = self.deck.file(media)
        if not path:
            return
        part = self.slide.part._package.get_or_add_media_part(Video.from_blob(path.read_bytes(), media["type"], path.name))
        embed, link = self.relate(part, RT.MEDIA), self.relate(part, RT.AUDIO)
        _, icon = self.slide.part.get_or_add_image_part(io.BytesIO(speaker_icon()))
        me = self.next_id()
        self.group((W + 16, H - 72, 56, 56), 10_000)
        self.put(parse(
            f'<p:pic><p:nvPicPr><p:cNvPr id="{me}" name="Narration" descr="Narration recording"><a:hlinkClick r:id="" action="ppaction://media"/></p:cNvPr>'
            f'<p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr><a:audioFile r:link="{link}"/><p:extLst><p:ext uri="{{DAA4B4D4-6D71-4841-9C94-3DE7FCFB9230}}">'
            f'<p14:media xmlns:p14="{P14}" r:embed="{embed}"/></p:ext></p:extLst></p:nvPr></p:nvPicPr>'
            f'<p:blipFill><a:blip r:embed="{icon}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="{emu(W + 16)}" y="{emu(H - 72)}"/>'
            f'<a:ext cx="{emu(56)}" cy="{emu(56)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>'))
        timing = parse(TIMING.format(me=me, length=round(media.get("seconds", 1) * 1000)))
        old = self.slide._element.find(Q["p"] + "timing")
        if old is not None:  # a video on the slide has its own node, which joins these
            for n, video in enumerate(old.iter(Q["p"] + "video"), 8):
                video.find(f".//{Q['p']}cTn").set("id", str(n))
                timing.find(f".//{Q['p']}audio").addnext(video)
            self.slide._element.remove(old)
        self.slide._element.append(timing)

    def finish(self):
        """Writes the parts in reading order, never moving one behind something it lies on."""
        self.title.getparent() is not None and self.title.getparent().remove(self.title)
        waiting = list(enumerate(self.parts))
        while waiting:
            ready = [entry for i, entry in enumerate(waiting) if not any(meet(entry[1][2], under[1][2]) for under in waiting[:i])]
            pick = min(ready, key=lambda entry: (entry[1][0], entry[0]))
            waiting.remove(pick)
            for element in pick[1][1]:
                self.tree.append(element)


solid = lambda colour: f'<a:solidFill><a:srgbClr val="{colour}"/></a:solidFill>'
FACE = f'<a:latin typeface="{FONT}"/><a:cs typeface="{FONT}"/>'
inset = lambda box, by: (box[0] + by, box[1] + by, box[2] - 2 * by, box[3] - 2 * by)
meet = lambda a, b: a[0] < b[0] + b[2] and b[0] < a[0] + a[2] and a[1] < b[1] + b[3] and b[1] < a[1] + a[3]
place = lambda box: (box["x"], box["y"], box["w"], box["h"])

TIMING = (
    '<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>'
    '<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>'
    '<p:par><p:cTn id="3" fill="hold"><p:stCondLst><p:cond delay="indefinite"/><p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond></p:stCondLst><p:childTnLst>'
    '<p:par><p:cTn id="4" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>'
    '<p:par><p:cTn id="5" presetID="1" presetClass="mediacall" presetSubtype="0" fill="hold" nodeType="afterEffect"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>'
    '<p:cmd type="call" cmd="playFrom(0.0)"><p:cBhvr><p:cTn id="6" dur="{length}" fill="hold"/><p:tgtEl><p:spTgt spid="{me}"/></p:tgtEl></p:cBhvr></p:cmd>'
    '</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn>'
    '<p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>'
    '<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>'
    '<p:audio><p:cMediaNode vol="80000" showWhenStopped="0"><p:cTn id="7" fill="hold" display="0"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst>'
    '<p:endCondLst><p:cond evt="onStopAudio" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:endCondLst></p:cTn>'
    '<p:tgtEl><p:spTgt spid="{me}"/></p:tgtEl></p:cMediaNode></p:audio></p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>')


@lru_cache(None)
def speaker_icon():
    image = Image.new("RGBA", (112, 112), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    draw.ellipse((2, 2, 110, 110), fill="#" + NAVY)
    draw.polygon([(28, 46), (42, 46), (60, 30), (60, 82), (42, 66), (28, 66)], fill="white")
    draw.arc((52, 40, 76, 72), -55, 55, fill="white", width=5)
    draw.arc((48, 28, 90, 84), -55, 55, fill="white", width=5)
    out = io.BytesIO()
    image.save(out, "PNG")
    return out.getvalue()


# ---------------------------------------------------------------- reading order (lib/slides/reading-order.ts)

def reading_order(objects, media, chosen=None):
    def reached(o):
        if o.get("reading") == "skip":
            return False
        if o["kind"] == "shape":
            return bool(o.get("description") or o.get("paragraphs"))
        if o["kind"] == "picture":
            return not o.get("decorative") and bool(o.get("alt") or not media[o["media"]].get("decorative"))
        return True

    rows = []
    for o in sorted((o for o in objects if reached(o)), key=lambda o: (o["box"]["y"], o["box"]["x"])):
        if rows and o["box"]["y"] - rows[-1][0]["box"]["y"] <= 24:
            rows[-1].append(o)
        else:
            rows.append([o])
    order = [o["id"] for row in rows for o in sorted(row, key=lambda o: (o["box"]["x"], o["box"]["y"]))]
    if chosen:
        order.sort(key=lambda i: chosen.index(i) if i in chosen else len(chosen))
    return {i: n for n, i in enumerate(order)}  # what is not read is not in it


# ---------------------------------------------------------------- a course as a deck

class Deck:
    def __init__(self, course, public, site):
        self.course, self.public, self.site = course, public, site.rstrip("/")
        self.media = {m["id"]: m for m in course["media"]}
        self.values = {v["id"]: v for v in course["values"]}
        self.downloads = {d["id"]: d for d in course["downloads"]}
        self.pages, self.main, self.panels, self.sections = [], {}, {}, []
        self.pictures, self.missing, self.shrunk = {}, [], []

    # Files and addresses

    def file(self, media):
        src = media.get("src", "")
        path = self.public / src.lstrip("/")
        if src.startswith("/") and path.is_file():
            return path
        self.missing.append(src or media["id"])
        return None

    def address(self, src):
        return self.site + src if src.startswith("/") else src

    def picture(self, media):
        """A picture as PowerPoint and Storyline read it: JPEG, or PNG where it is see-through, at most 1920 across."""
        if media["id"] not in self.pictures:
            path = self.file(media)
            image = Image.open(path) if path else Image.new("RGB", (media.get("width", 1280), media.get("height", 720)), "#" + SWATCH["line"])
            clear = image.mode in ("RGBA", "LA", "P") and image.convert("RGBA").getextrema()[3][0] < 255
            image = image.convert("RGBA" if clear else "RGB")
            image.thumbnail((1920, 1920), Image.LANCZOS)
            out = io.BytesIO()
            image.save(out, "PNG", optimize=True) if clear else image.save(out, "JPEG", quality=84, optimize=True, progressive=False)
            self.pictures[media["id"]] = (out.getvalue(), *image.size)
        return self.pictures[media["id"]]

    def note_fit(self, page, name, scale):
        if scale < 1:
            self.shrunk.append((page, name, scale))

    # Planning: which slides there are

    def add(self, page):
        self.pages.append(page)
        return page

    def plan(self):
        for section in self.course["sections"]:
            start = len(self.pages)
            for slide in section["slides"]:
                self.plan_slide(slide)
            self.sections.append((section["title"], start, len(self.pages)))
        for number, page in enumerate(self.pages, 1):
            page.number = number
        self.order = [slide["id"] for section in self.course["sections"] for slide in section["slides"]]

    def plan_slide(self, slide):
        layout = "hidden" if not any(o["kind"] == "title" for o in slide["objects"]) else TITLE_STYLE.get(slide["design"], "bar")
        page = self.main[slide["id"]] = self.add(Page("slide", slide["title"], None, layout, narration=slide.get("narration")))
        page.extras = {}
        page.draw = lambda canvas: self.draw_slide(canvas, slide, page)
        for panel in slide["panels"]:
            self.panels[panel["id"]] = child = self.add(Page("panel", panel["heading"], None, "panel", page, panel.get("narration")))
            child.extras = {}
            child.name = panel["name"]
            child.draw = lambda canvas, panel=panel, child=child: self.draw_panel(canvas, slide, panel, page, child)
        for home, objects in [(page, slide["objects"])] + [(self.panels[p["id"]], p["objects"]) for p in slide["panels"]]:
            for o in objects:
                if o["kind"] == "question":
                    self.plan_question(slide, o, home)
                elif o["kind"] == "cards":
                    home.extras[o["id"]] = self.add(Page("backs", f'{slide["title"]} (cards turned over)', lambda canvas, o=o, home=home: self.draw_backs(canvas, slide, o, home), "bar", home))
                elif o["kind"] == "button" and any("onlyIf" in rule for rule in o["when"]):
                    home.extras[o["id"]] = self.add(Page("choices", o["label"], lambda canvas, o=o, home=home: self.draw_choices(canvas, slide, o, home), "bar", home))

    def plan_question(self, slide, o, home):
        question = o["question"]
        if question["type"] == "sort":
            home.extras[o["id"]] = [self.add(Page("answer", f'{slide["title"]} (the answer)', lambda canvas: self.draw_sort(canvas, slide, o, home, True), "bar", home))]
            return
        home.extras[o["id"]] = [
            self.add(Page("feedback", f'{slide["title"]} (answer\u00a0{n})', lambda canvas, choice=choice: self.draw_feedback(canvas, slide, o, choice, home), "bar", home))
            for n, choice in enumerate(question["choices"], 1)]

    def after(self, page):
        """The next slide of the course itself, past the panels and feedback that follow this one."""
        while page.parent:
            page = page.parent
        later = [p for p in self.pages[page.number:] if p.kind == "slide"]
        return later[0] if later else None

    # Drawing: titles

    def draw_title(self, canvas, slide, box, text, style, tag=False, own=True, reserve=0):
        """A title as its design shows it, with the short lime line under its words."""
        x, y, w, h = box
        right = 80 if x + w >= W else 48
        if tag or reserve:
            right = 360 if tag else reserve
        make = lambda size, lh=1.12: [Para(words(text), size, WHITE if style == "bar" else canvas.ground["heading"], lh, bold=True)]
        if style == "bar":
            pad = 80 if x < 80 else 0
            on_one_line = [s for s in range(48, 39, -2) if len(make(s)[0].lines(w - pad - right)) == 1]
            paras = largest(on_one_line or range(48, 33, -2), make, w - pad - right, h - 15 - 12)
            tall = block_height(paras, w - pad - right)
            top = max(4, (h - tall - 15) / 2)
            insets, fill, line = (pad, top, right, 0), NAVY, (x + pad, y + top + tall + 10)
        else:
            size = 64 if style == "large" else 48
            paras = largest(range(size, 35, -2), lambda s: make(s, 1.08 if style == "large" else 1.12), w, h - 23 if h > 90 else h)
            tall = block_height(paras, w)
            top = h - 23 - tall if style == "large" else 0
            insets, fill, line = (0, max(0, top), 0, 0), None, (x, y + max(0, top) + tall + 18)
        if own:
            canvas.heading(box, paras, fill, insets)
        else:
            canvas.shape("Title of the slide this opens from", box, fill=fill, body=canvas.body(paras, 1, insets), text_box=True)
        canvas.shape("Lime line", (*line, 160, 5), fill=LIME, decorative=True)
        if tag:
            canvas.shape("Optional practice", (W - 80 - 236, y + h / 2 - 23, 236, 46), "roundRect", {"adj": 50000}, None, (WHITE, 2),
                         canvas.body([Para(words("Optional practice"), 24, WHITE, 1.15, bold=True)], 1, (4, 0, 4, 0), "ctr", "ctr"))

    def practice_frame(self, canvas, slide, title, back=None):
        """The title bar and light ground that feedback, answers and turned cards share with their question."""
        canvas.background("light")
        bar = next((place(o["box"]) for o in slide["objects"] if o["kind"] == "title"), (0, 0, W, 112))
        if bar[0] or bar[1]:
            bar = (0, 0, W, 112)
        canvas.group(bar, -1)
        self.draw_title(canvas, slide, bar, title, "bar", tag=back is None, reserve=300)
        if back:
            canvas.group((W - 260, 0, 180, bar[3]), 5000)
            canvas.button("Back", (W - 80 - 160, (bar[3] - 66) / 2, 160, 66), "Back", GROUND["navy"]["secondary"], back, size=24)
        return bar

    # Drawing: slides and panels

    def draw_slide(self, canvas, slide, page):
        canvas.background(slide["background"])
        if page.layout == "hidden":
            canvas.group((0, -80, W, 60), -1)
            canvas.heading((0, -80, W, 60), [Para(words(slide["title"]), 32, NAVY, 1.15, bold=True)])
        self.draw_objects(canvas, slide["objects"], slide, page)
        after = self.after(page)
        if self.pages[page.number:] and self.pages[page.number] is not after:
            where = f'to slide {after.number}, "{after.title}"' if after else "off, because the course ends here"
            page.todo.append(f"Next button: set it {where}. The slides between are layers or feedback of this slide.")

    def draw_panel(self, canvas, slide, panel, page, child):
        canvas.background(slide["background"])
        x, y, w, h = place(panel["area"])
        bar = next((place(o["box"]) for o in slide["objects"] if o["kind"] == "title"), None)
        # A tall title bar would lie half under the panel here, so it ends where the panel starts.
        if bar and meet(bar, (x - 3, y - 6, w + 6, h + 6)):
            bar = (*bar[:3], y - 6 - bar[1])
        if bar and page.layout == "bar" and bar[3] >= 80:
            canvas.group(bar, -3)
            self.draw_title(canvas, slide, bar, slide["title"], "bar", own=False)
        canvas.ground = GROUND["white"]
        canvas.group((x, y, w, h), -2)
        canvas.shape("Panel", (x - 1.5, y - 1.5, w + 3, h + 3), "roundRect", {"adj": 8 / min(w, h) * 100000}, WHITE, (NAVY, 3), decorative=True)
        head = (x + 24, y + 16, w - 48 - 136, 74)
        canvas.group(head, -1)
        paras = largest(range(36, 23, -2), lambda size: [Para(words(panel["heading"]), size, NAVY, 1.15, bold=True)], head[2], head[3])
        canvas.heading(head, paras, anchor="ctr")
        self.draw_objects(canvas, panel["objects"], slide, child, panel["area"])
        canvas.group((x + w - 24 - 116, y + 20, 116, 66), 5000)
        canvas.button("Back", (x + w - 24 - 116, y + 20, 116, 66), "Back", GROUND["white"]["secondary"], page, size=24)
        child.todo.append(f'This slide is a layer of slide {page.number}, "{page.title}". To make it one, copy what is here onto a new layer of that slide and have Back hide the layer. If you keep it as a slide, turn off its Next and Previous buttons.')

    def draw_objects(self, canvas, objects, slide, page, area=None):
        order = reading_order(objects, self.media, slide.get("readingOrder"))
        for o in objects:
            box = place(o["box"])
            canvas.group(box, order.get(o["id"], -5 if o["kind"] == "shape" else -4))
            read = o["id"] in order
            if o["kind"] == "title":
                self.draw_title(canvas, slide, box, slide["title"], page.layout, tag=slide["design"] == "practice")
                canvas.parts[-1] = (-1, canvas.parts[-1][1], box)
            elif o["kind"] == "text":
                self.draw_words(canvas, o, box, objects, None, area)
            elif o["kind"] == "shape":
                self.draw_shape(canvas, o, box, objects, area, read)
            elif o["kind"] == "picture":
                media = self.media[o["media"]]
                alt = None if o.get("decorative") or not read else o.get("alt") or media.get("alt")
                canvas.picture(o["name"], box, media, o["fit"], o.get("focus"), alt)
            elif o["kind"] == "button":
                target = self.button_target(o, slide, page)
                tall = o["box"]["h"] >= 110
                canvas.button(o["name"], box, o["label"], canvas.ground[o["style"]], target, tall, min(52, max(40, box[3] * .2)) if tall else 28)
            elif o["kind"] == "question":
                self.draw_question(canvas, slide, o, page)
            elif o["kind"] == "cards":
                self.draw_cards(canvas, slide, o, page)
            elif o["kind"] == "video":
                self.draw_video(canvas, o, page)
            self.note_behaviour(o, page)

    def draw_video(self, canvas, o, page):
        media = self.media[o["media"]]
        path = self.file(media)
        if not path:
            return
        poster = io.BytesIO(self.picture(self.media[o["poster"]])[0]) if o.get("poster") else None
        x, y, w, h = (emu(v) for v in place(o["box"]))
        element = canvas.slide.shapes.add_movie(str(path), x, y, w, h, poster_frame_image=poster, mime_type=media["type"])._element
        element.nvPicPr.cNvPr.set("name", o["name"])
        element.nvPicPr.cNvPr.set("id", str(canvas.next_id()))
        for target in list(canvas.slide._element.iter(Q["p"] + "spTgt"))[-1:]:
            target.set("spid", str(canvas.last_id))
        canvas.put(element)
        if media.get("captions"):
            page.todo.append(f'Video "{o["name"]}": add its captions in Storyline, because captions inside a video are not brought in.')

    # Drawing: words

    def runs(self, paragraph, link_colour):
        out = []
        for run in paragraph["runs"]:
            run = dict(run, link_colour=link_colour)
            if run.get("value") in self.values:
                start = self.values[run["value"]]["start"]
                run["text"] = ("Yes" if start else "No") if isinstance(start, bool) else str(start) or " "
            out.append(run)
        return out

    def paras(self, canvas, o, fill=None):
        """The object's paragraphs with the sizes, colours and marks the player gives them."""
        size = SIZES.get(o.get("size", "body"), o.get("size"))
        ground = canvas.ground
        look = dict(ground)
        if fill:
            dark = fill in DARK
            look.update(text=WHITE if dark else INK, heading=WHITE if dark else NAVY, link=WHITE if dark else ground["link"] if ground["link"] != WHITE else LINK,
                        rule=blend(WHITE, SWATCH[fill], .32) if dark else blend(NAVY, SWATCH[fill], .24), mark=WHITE if dark else NAVY, number=WHITE if dark else NAVY)
        lh = 1.08 if size >= 72 else 1.2 if size >= 36 else 1.3
        colour = look["heading"] if size >= 36 else look["text"]
        out, number, first = [], 0, True
        for p in o["paragraphs"]:
            style, runs = p["style"], self.runs(p, look["link"])
            if style == "numbered":
                number = number + 1 if number else (o.get("start", 1) if first else 1)
                first = False
            else:
                number = 0
            if style in ("heading", "subheading"):
                out.append(Para(runs, STYLE_SIZE[style], look["text"] if fill else look["heading"], 1.2, bold=True))
            elif style == "quote":
                out.append(Para(runs, 32, colour, lh, italic=True, indent=.8))
            elif style == "list":
                if o.get("ruled"):
                    boxed = o.get("marks") == "box"
                    mark = '<a:buFont typeface="Wingdings"/><a:buChar char="%s"/>' % ("o" if boxed else "§")
                    out.append(Para(runs, size, colour, lh, bullet=mark, indent=1.65 if boxed else 1.06, bullet_colour=look["number"] if boxed else look["mark"]))
                else:
                    out.append(Para(runs, size, colour, lh, .25, bullet=f'<a:buFont typeface="{FONT}"/><a:buChar char="•"/>', indent=1.0))
            elif style == "numbered":
                big = '<a:buSzPct val="150000"/>' if o.get("ruled") else ""
                out.append(Para(runs, size, colour, lh, .25, bullet=f'{big}<a:buFont typeface="{FONT}"/><a:buAutoNum type="arabicPlain" startAt="{number}"/>' if big
                                else f'<a:buFont typeface="{FONT}"/><a:buAutoNum type="arabicPeriod" startAt="{number}"/>', indent=2.1 if big else 1.3, bullet_colour=look["number"]))
            else:
                out.append(Para(runs, size, colour, lh))
        return out, look

    def draw_words(self, canvas, o, box, around, fill, area, insets=(0, 0, 0, 0)):
        """Words in a box, or, for a ruled list, one text box for each row with a thin line between them."""
        paras, look = self.paras(canvas, o, fill)
        align = "ctr" if o.get("align") == "center" else "l"
        x, y, w, h = box[0] + insets[0], box[1] + insets[1], box[2] - insets[0] - insets[2], box[3] - insets[1] - insets[3]
        if not o.get("ruled") or len(paras) == 1:
            canvas.text(o["name"], (x, y, w, h), paras, "ctr" if o.get("ruled") or fill else "t", align)
            return
        level = any(p is not o and p.get("ruled") and p["box"]["y"] == o["box"]["y"] and p["box"]["h"] == o["box"]["h"] for p in around)
        scale = 1.0
        while scale > .5 and sum(p.height(w, scale) + 10 for p in paras) > h:
            scale = round(scale - .02, 2)
        canvas.deck.note_fit(canvas.page, o["name"], scale)
        need = [p.height(w, scale) + 2 for p in paras]
        spare = max(0, h - sum(need)) / len(need)
        rows = [h / len(need)] * len(need) if level and max(need) + .6 * paras[0].size * scale <= h / len(need) else [n + spare for n in need]
        top = y
        for i, (para, tall) in enumerate(zip(paras, rows)):
            if i:
                canvas.shape("Line between rows", (x, top - 1, w, 2), fill=look["rule"], decorative=True)
            pad = .6 * para.size * scale if level else 0
            canvas.shape(f'{o["name"]}, row {i + 1}', (x, top + 1, w, tall - 2), body=canvas.body([para], scale, (0, pad, 0, 0), "t" if level else "ctr", align), text_box=True)
            top += tall

    def draw_shape(self, canvas, o, box, around, area, read):
        x, y, w, h = box
        kind, fill, outline, stroke = o["shape"], o.get("fill"), o.get("outline"), o.get("stroke")
        small = min(w, h) < 96
        plain = canvas.ground["text"]
        geometry, adjust, colour, line = "rect", None, SWATCH.get(fill), None
        if kind == "line":
            colour = SWATCH.get(outline, plain)
            if o.get("dashed"):
                self.dashed_line(canvas, o, box, colour, read)
                return
        elif kind == "arrow":
            colour = SWATCH.get(fill) or (SWATCH.get(outline) if stroke else None) or plain
            way = o.get("direction", "right")
            along = way in ("left", "right")
            geometry = way + "Arrow"
            if stroke:
                head = stroke * 4.5
                box = (x, y + (h - head) / 2, w, head) if along else (x + (w - head) / 2, y, head, h)
                adjust = {"adj1": 100000 / 4.5, "adj2": 100000}
            else:
                adjust = {"adj1": 36000, "adj2": .32 * (w if along else h) / min(w, h) * 100000}
        else:
            if kind == "rounded":
                geometry, adjust = "roundRect", {"adj": min(28, min(w, h) / 2) / min(w, h) * 100000}
            elif kind == "circle":
                geometry = "ellipse"
            if outline:
                width = stroke or 4
                line = (SWATCH[outline], width, o.get("dashed"))
                box = inset(box, width / 2)
        alt = o.get("description") if read else None
        words_in = o.get("paragraphs")
        if not words_in:
            canvas.shape(o["name"], box, geometry, adjust, colour, line, alt=alt, decorative=not alt)
            return
        edge = stroke or 4
        left = right = 28 + edge
        top = 20 + edge
        if small:
            left = right = top = edge
        if not area and kind == "rectangle" and x <= 0:
            left = 76 + edge
            right = 76 + edge if x + w >= W else 48 + edge
        elif not area and kind == "rectangle" and x + w >= W:
            left, right = 48 + edge, 76 + edge
        if o.get("ruled") and len(words_in) > 1:
            canvas.shape(o["name"], box, geometry, adjust, colour, line, decorative=True)
            self.draw_words(canvas, o, (x, y, w, h), around, fill or None, area, (left, top, right, top))
            return
        # A round shape keeps its own words this far from its sides, before any margin is added.
        own = (.146 * w, .146 * h) if kind == "circle" else (.293 * min(28, min(w, h) / 2),) * 2 if kind == "rounded" else (0, 0)
        paras, _ = self.paras(canvas, o, fill)
        if small:
            for para in paras:
                para.lh = 1.0
        # A number in a small circle keeps its size: its words may use all of the shape.
        scale = fit(paras, w - 2 * edge if small else w - left - right, h * 1.2 if small else h - 2 * top)
        self.note_fit(canvas.page, o["name"], scale)
        align = "ctr" if o.get("align") == "center" or (small and o.get("align") != "start") else "l"
        canvas.shape(o["name"], box, geometry, adjust, colour, line,
                     canvas.body(paras, scale, (0, 0, 0, 0) if small else (max(0, left - own[0]), max(0, top - own[1]), max(0, right - own[0]) + (0 if align == "ctr" else even(paras, w - left - right, scale)), max(0, top - own[1])), "ctr", align, not small), alt=alt)

    def dashed_line(self, canvas, o, box, colour, read):
        x, y, w, h = box
        wide = w >= h
        start, size, thick = ((x, y + h / 2), (w, 0), h) if wide else ((x + w / 2, y), (0, h), w)
        alt = o.get("description") if read else None
        canvas.put(parse(
            f'<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="{canvas.next_id()}" name="{esc(o["name"])}" descr="{esc(alt or "")}">{"" if alt else DECORATIVE}</p:cNvPr><p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr>'
            f'<p:spPr><a:xfrm><a:off x="{emu(start[0])}" y="{emu(start[1])}"/><a:ext cx="{emu(size[0])}" cy="{emu(size[1])}"/></a:xfrm><a:prstGeom prst="line"><a:avLst/></a:prstGeom>'
            f'<a:ln w="{emu(thick)}">{solid(colour)}<a:prstDash val="dash"/></a:ln></p:spPr></p:cxnSp>'))

    # Buttons

    def go(self, action, page):
        """Where one action leads: a page, an address, "previous", or None when it leads nowhere."""
        if action["do"] == "show-panel":
            return self.panels[action["panel"]]
        if action["do"] == "go-to":
            return "previous" if action["slide"] == "previous" else self.after(page) if action["slide"] == "next" else self.main[action["slide"]]
        if action["do"] == "close-panel":
            return page.parent
        if action["do"] == "download":
            src = self.media[self.downloads[action["file"]]["media"]].get("src", "")
            return self.address(src) if src.startswith(("/", "https:")) else None
        return None

    def say(self, action, page, slide):
        """One action in words, for the notes."""
        do = action["do"]
        names = {o["id"]: o["name"] for o in slide["objects"] + [o for p in slide["panels"] for o in p["objects"]]}
        value = lambda: self.values[action["value"]]["name"]
        if do == "show-panel":
            target = self.panels[action["panel"]]
            return f'show layer "{target.name}" (slide {target.number})'
        if do == "go-to":
            target = self.go(action, page)
            return "jump to the slide the learner came from" if target == "previous" else f'jump to slide {target.number}, "{target.title}"' if target else "finish the course"
        if do == "download":
            entry = self.downloads[action["file"]]
            where = self.go(action, page)
            return f'open the file "{entry["title"]}"' + (f" ({where})" if where else ". Its address is not known here, so attach the file in Storyline")
        if do == "change-look":
            thing = next(o for o in slide["objects"] + [o for p in slide["panels"] for o in p["objects"]] if o["id"] == action["object"])
            state = next((k["name"] for k in thing.get("looks", []) if k["id"] == action["look"]), "Normal")
            return f'change the state of "{thing["name"]}" to "{state}"'
        return {"close-panel": lambda: "hide this layer", "show": lambda: f'show "{names[action["object"]]}"',
                "set-value": lambda: f'set variable "{value()}" to {self.value_words(action["to"])}', "add-to-value": lambda: f'add {action["amount"]} to variable "{value()}"',
                "switch-value": lambda: f'switch variable "{value()}" between True and False', "play-narration": lambda: "play the narration"}[do]()

    @staticmethod
    def value_words(value):
        return str(value) if isinstance(value, bool) else f'"{value}"' if isinstance(value, str) else str(value)

    def condition(self, only_if, slide):
        names = {o["id"]: o["name"] for o in slide["objects"] + [o for p in slide["panels"] for o in p["objects"]]}
        signs = {"equal": "is", "not-equal": "is not", "at-least": "is at least", "at-most": "is at most"}
        def one(test):
            if "value" in test:
                to = {True: "yes", False: "no"}[test["to"]] if isinstance(test["to"], bool) else test["to"]
                return f'"{self.values[test["value"]]["name"]}" {signs[test["is"]]} {to}'
            if "object" in test:
                return f'"{names[test["object"]]}" was selected'
            if "panel" in test:
                return f'"{self.panels[test["panel"]].title}" was opened'
            return f'"{self.main[test["slide"]].title}" was viewed'
        joined = " and " if "all" in only_if else " or "
        return re.sub(r'"([^"]*)"', "\u201c\\1\u201d", joined.join(one(test) for test in only_if.get("all") or only_if["any"]))

    def button_target(self, o, slide, page):
        for rule in o["when"]:
            when = f'if {self.condition(rule["onlyIf"], slide)}, ' if "onlyIf" in rule else ""
            other = "; otherwise " + ", then ".join(self.say(a, page, slide) for a in rule["otherwise"]) if rule.get("otherwise") else ""
            page.todo.append(f'Button "{o["label"]}": {when}{", then ".join(self.say(a, page, slide) for a in rule["then"])}{other}.')
        if o["id"] in page.extras:
            index = page.extras[o["id"]]
            page.todo.append(f'Button "{o["label"]}" now opens slide {index.number}, which lists its choices. With the variables above in place, that slide can go.')
            return index
        return next((target for rule in o["when"] for a in rule["then"] if (target := self.go(a, page)) is not None), None)

    def draw_choices(self, canvas, slide, o, home):
        """The choices of a button that depends on a value, each a button to where it leads."""
        canvas.background("light")
        canvas.group((0, 0, W, 112), -1)
        self.draw_title(canvas, slide, (0, 0, W, 112), o["label"], "bar", reserve=300)
        canvas.group((W - 240, 23, 160, 66), 5000)
        canvas.button("Back", (W - 240, 23, 160, 66), "Back", GROUND["navy"]["secondary"], home, size=24)
        objects = {e["id"]: e for e in slide["objects"] + [e for p in slide["panels"] for e in p["objects"]]}
        rows = []
        for rule in o["when"]:
            condition = "If " + self.condition(rule["onlyIf"], slide) if "onlyIf" in rule else "Every time"
            for when, actions in ((condition, rule["then"]), ("Otherwise", rule.get("otherwise"))):
                for action in actions or []:
                    shown = None
                    if action["do"] == "change-look":
                        thing = objects[action["object"]]
                        look = next((k for k in thing.get("looks", []) if k["id"] == action["look"]), thing)
                        shown = " ".join(r["text"] for p in look.get("paragraphs", []) for r in p["runs"]) or look.get("label") or look.get("alt")
                    rows.append((when, self.go(action, home), shown or self.say(action, home, slide)))
        canvas.group((80, 136, W - 160, 48), 0)
        canvas.text("What to do", (80, 136, W - 160, 48), [Para(words("Choose the line that fits." if any(row[1] for row in rows) else "Read the line that fits."), 32, INK, 1.3)])
        # Many choices that each open one panel, such as a role: the panels' names, as buttons in two columns.
        panels = {p["id"]: p["heading"] for p in slide["panels"]}
        names = [panels.get(next((a.get("panel") for a in rule["then"] if a["do"] == "show-panel"), None)) for rule in o["when"]]
        if len(rows) > 6 and len(names) == len(rows) and all(names):
            for i, (name, (_, target, _)) in enumerate(zip(names, rows)):
                box = (80 + (i % 2) * 572, 200 + i // 2 * 82, 548, 68)
                canvas.group(box, i + 1)
                canvas.button(f"Choice {i + 1}", box, name, GROUND["light"]["secondary"], target, size=26)
            return
        tall = min(130, (H - 200 - 24) / max(1, len(rows)))
        for i, (when, target, text) in enumerate(rows):
            box = (80, 200 + i * tall, W - 160, tall - 14)
            canvas.group(box, i + 1)
            make = lambda size: [Para(words(when, strong=True), size, NAVY, 1.2, .15), Para(words(text[0].upper() + text[1:]), size, INK, 1.2)]
            canvas.shape(f"Choice {i + 1}", inset(box, 1), "roundRect", {"adj": 8 / min(box[2:]) * 1e5}, WHITE, (EDGE, 2) if target else None,
                         canvas.body(largest(range(28, 17, -2), make, box[2] - 48, box[3] - 16), 1, (24, 6, 24, 6), "ctr"), target)

    def note_behaviour(self, o, page):
        if o.get("startHidden"):
            page.todo.append(f'"{o["name"]}" starts hidden: set its first state to Hidden.')
        if o.get("cue") and page.narration:
            starts = self.sentence_starts(page.narration)
            when = f' (about {starts[o["cue"] - 1]:.1f} seconds in)' if len(starts) >= o["cue"] else ""
            page.todo.append(f'"{o["name"]}" appears at sentence {o["cue"]} of the narration{when}: set its start on the timeline.')
        for look in o.get("looks", []):
            says = look.get("label") or " ".join(r["text"] for p in look.get("paragraphs", []) for r in p["runs"]) or look.get("alt") or "another picture"
            page.todo.append(f'"{o["name"]}" has a state "{look["name"]}": {says}')
        for p in o.get("paragraphs", []):
            for r in p["runs"]:
                if r.get("value"):
                    name = self.values.get(r["value"], {}).get("name", r["value"])
                    page.todo.append(f'"{o["name"]}" shows the variable "{name}": put a reference to it in place of "{r["text"]}".')

    def sentence_starts(self, narration):
        cues = self.media.get(narration.get("captions"), {}).get("cues") or []
        starts, fresh = [], True
        for cue in cues:
            if fresh:
                starts.append(cue["start"])
            fresh = bool(re.search(r"[.?!][\"'\u201d\u2019)\]]*\s*$", cue["text"]))
        return starts

    # Practice

    def question_frame(self, box):
        """The white card of a wide question, and the two columns on it."""
        x, y, w, h = box
        left, right = max(32, 80 - x), max(32, x + w - (W - 80))
        card = (x + left - 32, y + 12, w - left - right + 64, h - 24)
        return left, right, card

    def draw_question(self, canvas, slide, o, page):
        question = o["question"]
        box = x, y, w, h = place(o["box"])
        if question["type"] == "sort":
            self.draw_sort(canvas, slide, o, page, False)
            return
        choices, answers = question["choices"], page.extras[o["id"]]
        fits = [f'{n}' for n, c in enumerate(choices, 1) if c.get("fits")]
        kind = "Pick One" if question["type"] == "choose-one" else "Pick Many"
        page.todo.append(f'Question "{o["name"]}": Freeform, {kind}, is the closest Storyline question. ' + (f'Answer{"s" if len(fits) > 1 else ""} that fit{"" if len(fits) > 1 else "s"}: {", ".join(fits)}.' if fits else "No answer is marked as the one that fits."))
        page.todo.append(f"Each answer's feedback is on slides {answers[0].number} to {answers[-1].number}, and can become its feedback layer. The practice is optional and is not scored.")
        left, right, card = self.question_frame(box)
        canvas.shape("Question field", box, fill=LIGHT, decorative=True)
        canvas.shape("Card", card, fill=WHITE, decorative=True)
        wide = w >= 880
        how_many = len(fits) if question.get("sayHowMany") else 0
        make = lambda size: [Para(words(question["prompt"]), size, NAVY, 1.15, .4, bold=True)] + ([Para(words(f'Choose {["", "one", "two", "three"][how_many] if how_many < 4 else how_many}.'), 28, INK, 1.3)] if how_many else [])
        if wide:
            canvas.shape("Line", (card[0] + 382, card[1] + 24, 2, card[3] - 48), fill="6B7A86", decorative=True)
            ask, rows = (x + left, y + 36, 320, h - 36 - 120), (x + left + 384, y + 28, w - left - right - 384, h - 56)
            hint = (x + left, y + h - 104, 320, 76)
        else:
            ask = (x + left, y + 24, w - left - right, min(120, h * .25))
            rows, hint = (x + left, ask[1] + ask[3] + 8, w - left - right, h - ask[3] - 32 - 28), None
        canvas.text("Question", ask, largest((44, 40, 36, 32, 28, 26, 24), make, ask[2], ask[3]))
        gap = 10
        size = 30
        while True:
            paras = [[Para(words(c["text"]), size, INK, 1.25)] for c in choices]
            need = [block_height(p, rows[2] - 48) + 20 for p in paras]
            if sum(need) + gap * (len(need) - 1) <= rows[3] or size <= 14:
                break
            size -= 1
        spare = max(0, rows[3] - sum(need) - gap * (len(need) - 1)) / len(need)
        top = rows[1]
        for n, (choice, para, tall, answer) in enumerate(zip(choices, paras, need, answers), 1):
            row = (rows[0], top, rows[2], tall + spare)
            canvas.shape(f"Answer {n}", inset(row, 1), "roundRect", {"adj": 8 / min(row[2:]) * 1e5}, WHITE, (EDGE, 2), canvas.body(para, 1, (22, 6, 22, 6), "ctr"), answer)
            top += tall + spare + gap
        if hint:
            canvas.text("What to do", hint, [Para(words("Choose an answer to see its feedback."), 24, INK, 1.3)], "b")

    def draw_feedback(self, canvas, slide, o, choice, home):
        me = canvas.page
        question = o["question"]
        bar = self.practice_frame(canvas, slide, me.title)
        area = (0, bar[3], W, H - bar[3])
        left, right, card = self.question_frame(area)
        x, y, w, h = area
        canvas.group(card, -1)
        canvas.shape("Card", card, fill=WHITE, decorative=True)
        canvas.shape("Line", (card[0] + 382, card[1] + 24, 2, card[3] - 48), fill="6B7A86", decorative=True)
        any_fit = any(c.get("fits") for c in question["choices"])
        verdict = ("Fits" if choice.get("fits") else "Does not fit") if any_fit else "Your choice"
        canvas.group((x + left, y + 36, 320, h - 220), 0)
        canvas.text("Verdict", (x + left, y + 36, 320, h - 220), [Para(words(verdict), 44, NAVY, 1.15, .5, bold=True), Para(words(question["prompt"]), 28, INK, 1.3)])
        rows = (x + left + 384, y + 28, w - left - right - 384, h - 56)
        chosen = [Para(words(choice["text"]), 28, WHITE, 1.25)]
        said = lambda size: [Para(words(choice["feedback"]), size, INK, 1.3)]
        scale = fit(chosen, rows[2] - 48, rows[3] * .5 - 28)
        tall = block_height(chosen, rows[2] - 48, scale) + 32
        canvas.group((rows[0], rows[1], rows[2], tall), 1)
        canvas.shape("The answer you chose", (rows[0], rows[1], rows[2], tall), "roundRect", {"adj": 8 / min(rows[2], tall) * 1e5}, NAVY, None, canvas.body(chosen, scale, (24, 8, 24, 8), "ctr"))
        below = (rows[0], rows[1] + tall + 24, rows[2], rows[3] - tall - 24)
        canvas.group(below, 2)
        canvas.text("Feedback", below, largest((34, 32, 30, 28, 26, 24), said, below[2] - 4, below[3]))
        after = self.after(home)
        foot = y + h - 28 - 60
        canvas.group((x + left, foot - 76, 320, 60), 3)
        canvas.button("Try again", (x + left, foot - 76 if after else foot, 320, 60), "Choose again", GROUND["light"]["secondary"], home, size=26)
        if after:
            canvas.group((x + left, foot, 320, 60), 4)
            canvas.button("Continue", (x + left, foot, 320, 60), "Continue", GROUND["light"]["primary"], after, size=26)
        me.todo.append(f'This is the feedback for one answer of the question on slide {home.number}. It can become that answer\'s feedback layer. If you keep it as a slide, turn off its Next and Previous buttons.')

    def draw_sort(self, canvas, slide, o, page, solved):
        """A sort as a native table: a row for each statement, a column for each group."""
        question = o["question"]
        box = place(o["box"])
        if solved:
            bar = self.practice_frame(canvas, slide, canvas.page.title)
            box = (0, bar[3], W, H - bar[3])
            canvas.group(box, 0)
        x, y, w, h = box
        left, right = max(32, 80 - x), max(32, x + w - (W - 80))
        if not solved:
            canvas.shape("Question field", box, fill=LIGHT, decorative=True)
            belongs = "; ".join(f'"{i["text"]}" belongs in {next(g["name"] for g in question["groups"] if g["id"] == i["group"])}' for i in question["items"])
            page.todo.append(f'Question "{o["name"]}": Freeform, Drag and Drop, or a Matching question, is the closest in Storyline. {belongs}.')
            page.todo.append(f"The answers are on slide {page.extras[o['id']][0].number}, and can become a layer. The practice is optional and is not scored.")
        groups, items = question["groups"], question["items"]
        table = (x + left, y + 16, w - left - right, h - 16 - 100)
        head_tall = 80
        # A column is as wide as its group's longest word needs, and wide enough for "Belongs here".
        longest = max(word_width(word, True, False) for g in groups for word in g["name"].split()) * 24 + 20
        column = min(max(172, longest), table[2] * .56 / len(groups))
        first = table[2] - column * len(groups)
        ask = largest((36, 32, 28, 26, 24), lambda s: [Para(words(question["prompt"]), s, WHITE, 1.1, bold=True)], first - 44, head_tall - 8)
        heads = largest((24, 22, 20, 18), lambda s: [Para(words(max((g["name"] for g in groups), key=lambda n: word_width(n, True, False))), s, WHITE, 1.1, bold=True)], column - 12, head_tall - 8)[0].size
        size = 30
        while True:
            cells = [[Para(words(i["text"]), size, INK, 1.2, .15)] + ([Para(words(i["feedback"]), max(16, size - 4), INK, 1.2)] if solved and i.get("feedback") else []) for i in items]
            need = [block_height(c, first - 44) + 10 for c in cells]
            if head_tall + sum(need) <= table[3] or size <= 14:
                break
            size -= 1
        spare = max(0, table[3] - head_tall - sum(need)) / len(need)
        head = [ask] + [[Para(words(g["name"]), heads, WHITE, 1.1, bold=True)] for g in groups]
        rows = [(head_tall, head, NAVY)]
        for item, cell, tall in zip(items, cells, need):
            marks = []
            for g in groups:
                here = solved and g["id"] == item["group"]
                marks.append([Para(words("Belongs here" if here else "" if solved else "○"), 24 if here else 30, WHITE if here else NAVY, 1.1, bold=here)])
                for para in marks[-1]:
                    if here:
                        para.size *= fit([para], column - 12, 80)
                marks[-1][0].here = here
            rows.append((tall + spare, [cell] + marks, WHITE))
        self.draw_table(canvas, "Answers" if solved else "Sorting table", table, [first] + [column] * len(groups), rows)
        foot = (x + left, y + h - 28 - 60, 320, 60)
        target = page if solved else page.extras[o["id"]][0]
        canvas.group(foot, 3 if solved else canvas.parts[-1][0])
        canvas.button("Look again" if solved else "Show the answer", foot, "Look again" if solved else "Show the answer", GROUND["light"]["secondary" if solved else "primary"], target, size=26)
        after = self.after(page)
        if solved:
            if after:
                canvas.group((foot[0] + 344, foot[1], 240, 60), 4)
                canvas.button("Continue", (foot[0] + 344, foot[1], 240, 60), "Continue", GROUND["light"]["primary"], after, size=26)
            canvas.page.todo.append(f"This is the answer to the question on slide {page.number}, and can become a layer of it. If you keep it as a slide, turn off its Next and Previous buttons.")

    def draw_table(self, canvas, name, box, columns, rows):
        x, y, w, _ = box
        side = lambda tag, colour, width: f'<a:{tag} w="{emu(width)}">{solid(colour)}</a:{tag}>' if width else f'<a:{tag} w="0"><a:noFill/></a:{tag}>'
        out = []
        for r, (tall, cells, fill) in enumerate(rows):
            out.append(f'<a:tr h="{emu(tall)}">')
            for c, paras in enumerate(cells):
                here = getattr(paras[0], "here", False)
                lines = side("lnL", LIGHT, 0) + side("lnR", LIGHT, 0) + side("lnT", "A0BBD1", 2 if r > 1 else 0) + side("lnB", "A0BBD1", 2 if r and r < len(rows) - 1 else 0)
                pad = (24, 20) if c == 0 else (6, 6)
                out.append(f'<a:tc><a:txBody><a:bodyPr/><a:lstStyle/>{canvas.paragraphs(paras, 1, "l" if c == 0 else "ctr")}</a:txBody>'
                           f'<a:tcPr marL="{emu(pad[0])}" marR="{emu(pad[1])}" marT="{emu(3)}" marB="{emu(3)}" anchor="ctr">{lines}{solid(NAVY if here else fill)}</a:tcPr></a:tc>')
            out.append("</a:tr>")
        canvas.put(parse(
            f'<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="{canvas.next_id()}" name="{esc(name)}"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr>'
            f'<p:xfrm><a:off x="{emu(x)}" y="{emu(y)}"/><a:ext cx="{emu(w)}" cy="{emu(sum(r[0] for r in rows))}"/></p:xfrm>'
            f'<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr firstRow="1"/><a:tblGrid>{"".join(f"<a:gridCol w={chr(34)}{emu(c)}{chr(34)}/>" for c in columns)}</a:tblGrid>'
            f'{"".join(out)}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>'))

    def card_places(self, canvas, o):
        """Where each reveal card stands: up to four in a row, two rows for more (browser/slide-player/app.ts)."""
        x, y, w, h = place(o["box"])
        n = len(o["cards"])
        if x <= 0 and x + w >= W:
            x, y, w, h = 80, y + 28, W - 160, h - 68
        prompt = None
        if o.get("prompt"):
            paras = [Para(words(o["prompt"], strong=True), 28, canvas.ground["heading"], 1.3)]
            tall = block_height(paras, w)
            prompt = ((x, y, w, tall), paras)
            y, h = y + tall + 20, h - tall - 20
        most = min(max(1, int(w // 240)), -(-n // 2) if n > 4 else n)
        rows = -(-n // most)
        wide, tall = (w - 28 * (most - 1)) / most, (h - 28 * (rows - 1)) / rows
        return prompt, [(x + (i % most) * (wide + 28), y + (i // most) * (tall + 28), wide, tall) for i in range(n)]

    def draw_card_set(self, canvas, o, turned, target=None):
        prompt, places = self.card_places(canvas, o)
        if prompt and not turned:
            canvas.text("What to do", *prompt)
        navy = canvas.ground is GROUND["navy"]
        face, ink = (LIGHT, NAVY) if navy else (NAVY, WHITE)
        back = LIGHT if canvas.ground is GROUND["white"] else WHITE
        pad = 32 if places[0][3] >= 260 else 16
        room = (places[0][2] - 2 * pad, places[0][3] - (2 * pad if turned else pad + 52))
        if turned:
            make = lambda card, s: [Para(words(card["front"]), s, NAVY, 1.2, .4, bold=True), Para(words(card["back"]), s, NAVY, 1.3)]
            sizes = (34, 32, 30, 28, 26, 24, 22, 20, 18)
        else:
            make = lambda card, s: [Para(words(card["front"]), s, ink, 1.15, bold=True)]
            sizes = (48, 44, 40, 36, 32, 28, 26, 24)
        size = next((s for s in sizes if all(fit(make(card, s), *room) == 1 for card in o["cards"])), sizes[-1])
        for card, spot in zip(o["cards"], places):
            paras = make(card, size)
            scale = fit(paras, *room)
            self.note_fit(canvas.page, "card", scale)
            name = f'Card: {card["front"]}'[:80]
            if turned:
                canvas.shape(name + ", turned over", spot, fill=back, body=canvas.body(paras, scale, (pad, pad, pad, pad), "ctr"))
                canvas.shape("Lime edge", (spot[0], spot[1], spot[2], 8), fill=LIME, decorative=True)
            else:
                canvas.shape(name, spot, "foldedCorner", {"adj": 52 / min(spot[2:]) * 1e5}, face, None, canvas.body(paras, scale, (pad, pad, pad, 0), "ctr"), target)

    def draw_cards(self, canvas, slide, o, page):
        backs = page.extras[o["id"]]
        self.draw_card_set(canvas, o, False, backs)
        page.todo.append(f'Reveal cards "{o["name"]}": every card opens slide {backs.number}, where all of them are turned over, in the same places. To turn one card at a time, copy each turned card onto its own layer, or make it a state of the card.')

    def draw_backs(self, canvas, slide, o, home):
        ground = slide["background"]
        self.practice_frame(canvas, slide, canvas.page.title, home)
        canvas.slide._element.cSld.remove(canvas.slide._element.cSld[0])
        canvas.background(ground)
        canvas.group(place(o["box"]), 0)
        self.draw_card_set(canvas, o, True)
        canvas.page.todo.append(f"These are the backs of the cards on slide {home.number}. If you keep this as a slide, turn off its Next and Previous buttons.")

    # Writing the file

    def write(self, out):
        self.plan()
        deck = Presentation()
        dress(deck)
        layouts = {layout.name: layout for layout in deck.slide_layouts}
        for page in self.pages:
            page.slide = deck.slides.add_slide(layouts[LAYOUTS[page.layout]])
        for page in self.pages:
            canvas = Canvas(self, page)
            page.draw(canvas)
            recording = page.narration and page.narration.get("media")
            if recording:
                canvas.recording(self.media[recording])
            canvas.finish()
            notes = self.notes(page)
            if notes:
                page.slide.notes_slide.notes_text_frame.text = notes
        self.write_sections(deck)
        name_notes_master(deck)
        self.properties(deck)
        out.parent.mkdir(parents=True, exist_ok=True)
        deck.save(str(out))
        return self.write_captions(out)

    def notes(self, page):
        parts = []
        if page.narration:
            parts.append(page.narration["script"].strip())
            if page.narration.get("note"):
                parts.append(f'In the recording: {page.narration["note"]}')
            if not page.narration.get("media"):
                page.todo.append("No recording yet for this slide. The script is above.")
            elif self.cues_of(page):
                page.todo.append(f"Captions: add {self.caption_name(page)} from the captions folder to the narration.")
        if page is self.pages[0]:
            page.todo.insert(0, "Set the story size to 1280 by 720 before the import (Design, Story Size), so nothing moves and the text keeps its size.")
        todo = list(dict.fromkeys(page.todo))
        if todo:
            parts.append("For Storyline\n" + "\n".join(f"- {line}" for line in todo))
        return "\n\n".join(parts)

    def cues_of(self, page):
        captions = self.media.get((page.narration or {}).get("captions"), {})
        return captions if captions.get("cues") or captions.get("src") else None

    def caption_name(self, page):
        slug = re.sub(r"[^a-z0-9]+", "-", page.title.lower()).strip("-")[:48].rstrip("-")
        return f"slide-{page.number:03d}-{slug}.vtt"

    def write_captions(self, out):
        folder = out.with_name(out.stem + "-captions")
        if folder.exists():
            for old in folder.glob("slide-*.vtt"):
                old.unlink()
        count = 0
        for page in self.pages:
            captions = self.cues_of(page)
            if not captions or not page.narration.get("media"):
                continue
            folder.mkdir(exist_ok=True)
            target = folder / self.caption_name(page)
            if captions.get("cues"):
                blocks = [f'{stamp(c["start"])} --> {stamp(c["end"])}\n{html.escape(c["text"].strip(), quote=False)}' for c in captions["cues"]]
                target.write_text("WEBVTT\n\n" + "\n\n".join(blocks) + "\n", "utf-8")
            elif path := self.file(captions):
                shutil.copyfile(path, target)
            else:
                continue
            count += 1
        return folder if count else None, count

    def write_sections(self, deck):
        ids = [entry.get("id") for entry in deck.slides._sldIdLst]
        made = "".join(
            f'<p14:section name="{esc(title)}" id="{{{0:08X}-0000-4000-8000-{n:012X}}}"><p14:sldIdLst>{"".join(f"<p14:sldId id={chr(34)}{i}{chr(34)}/>" for i in ids[start:end])}</p14:sldIdLst></p14:section>'
            for n, (title, start, end) in enumerate(self.sections, 1))
        root = deck.part._element
        for old in root.findall(Q["p"] + "extLst"):
            root.remove(old)
        root.append(parse(f'<p:extLst><p:ext uri="{{521415D9-36F7-43E2-AB2F-B90AF26B5E84}}"><p14:sectionLst xmlns:p14="{P14}">{made}</p14:sectionLst></p:ext></p:extLst>'))

    def properties(self, deck):
        core = deck.core_properties
        core.title = self.course["title"]
        core.author = core.last_modified_by = core.comments = core.keywords = core.category = core.subject = ""
        core.language = "en-US"
        core.revision = 1
        core.created = core.modified = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None, microsecond=0)
        package = deck.part.package
        for rel_id, rel in list(package._rels.items()):
            if rel.reltype == RT.THUMBNAIL:
                package._rels.pop(rel_id)
            elif rel.reltype == RT.EXTENDED_PROPERTIES:
                rel.target_part._blob = (
                    b'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">'
                    b"<Application>Microsoft Office PowerPoint</Application><PresentationFormat>Widescreen</PresentationFormat><AppVersion>16.0000</AppVersion></Properties>")
        for rel_id, rel in list(deck.part.rels.items()):
            if rel.reltype == RT.PRINTER_SETTINGS:
                deck.part.rels.pop(rel_id)


def name_notes_master(deck):
    """python-pptx relates the notes master to the deck but leaves it out of the deck's own list."""
    root = deck.part._element
    if root.find(Q["p"] + "notesMasterIdLst") is None:
        rel = next((rel_id for rel_id, rel in deck.part.rels.items() if rel.reltype == RT.NOTES_MASTER), None)
        if rel:
            root.sldMasterIdLst.addnext(parse(f'<p:notesMasterIdLst><p:notesMasterId r:id="{rel}"/></p:notesMasterIdLst>'))


def stamp(seconds):
    ms = round(seconds * 1000)
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d}.{ms % 1000:03d}"


def blend(over, under, share):
    pick = lambda colour, i: int(colour[i:i + 2], 16)
    return "".join(f"{round(pick(over, i) * share + pick(under, i) * (1 - share)):02X}" for i in (0, 2, 4))


# ---------------------------------------------------------------- the theme, master and layouts

LAYOUTS = {"bar": "Title bar", "large": "Large title", "band": "Title on the slide", "panel": "Panel", "hidden": "Title above the slide"}
LAYOUT_TITLES = {  # box, colour, fill, ground, size
    "bar": ((0, 0, W, 112), WHITE, NAVY, "white", 48), "large": ((96, 176, 1088, 208), WHITE, None, "navy", 64),
    "band": ((80, 80, 1120, 84), WHITE, None, "navy", 48), "panel": ((40, 136, 1064, 74), NAVY, None, "white", 36), "hidden": ((0, -80, W, 60), NAVY, None, "white", 32),
}


def dress(deck):
    """The blank deck in the course's own size, colours and font, with only the layouts a course uses."""
    deck.slide_width, deck.slide_height = emu(W), emu(H)
    size = deck.part._element.find(Q["p"] + "sldSz")
    size.attrib.pop("type", None)
    master = deck.slide_master
    theme = master.part.part_related_by(RT.THEME)
    xml = etree.fromstring(theme.blob)
    xml.set("name", "Course")
    colours = xml.find(f".//{Q['a']}clrScheme")
    colours.set("name", "Course")
    chosen = dict(dk1=INK, lt1=WHITE, dk2=NAVY, lt2=LIGHT, accent1=NAVY, accent2=LINK, accent3="3B6812", accent4=LIME, accent5=EDGE, accent6="CFDEE8", hlink=LINK, folHlink=LINK)
    for entry in colours:
        entry[:] = [parse(f'<a:srgbClr val="{chosen[etree.QName(entry).localname]}"/>')]
    fonts = xml.find(f".//{Q['a']}fontScheme")
    fonts.set("name", "Course")
    for face in fonts.iter(Q["a"] + "latin"):
        face.set("typeface", FONT)
    etree.cleanup_namespaces(xml)
    theme._blob = etree.tostring(xml, xml_declaration=True, encoding="UTF-8", standalone=True)

    def placeholder(kind, name, box, body, number):
        x, y, w, h = (emu(v) for v in box)
        return parse(f'<p:sp><p:nvSpPr><p:cNvPr id="{number}" name="{name}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="{kind}"{" idx=%s1%s" % (chr(34), chr(34)) if kind == "body" else ""}/></p:nvPr></p:nvSpPr>'
                     f'<p:spPr><a:xfrm><a:off x="{x}" y="{y}"/><a:ext cx="{w}" cy="{h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>{body[0]}</p:spPr>{body[1]}</p:sp>')

    def refill(owner, shapes):
        tree = owner.shapes._spTree
        for element in list(tree)[2:]:
            tree.remove(element)
        for element in shapes:
            tree.append(element)

    prompt = lambda text, size, colour, pad: (f'<p:txBody><a:bodyPr lIns="{emu(pad)}" tIns="0" rIns="{emu(pad)}" bIns="0" anchor="ctr"><a:noAutofit/></a:bodyPr>'
                                              f'<a:lstStyle><a:lvl1pPr algn="l"><a:defRPr sz="{size * 75}" b="1">{solid(colour)}{FACE}</a:defRPr></a:lvl1pPr></a:lstStyle><a:p><a:r><a:rPr lang="en-US"/><a:t>{text}</a:t></a:r></a:p></p:txBody>')
    refill(master, [
        placeholder("title", "Title", (0, 0, W, 112), ("", prompt("Title", 48, NAVY, 80)), 2),
        placeholder("body", "Words", (80, 144, 1120, 544), ("", f'<p:txBody><a:bodyPr lIns="0" tIns="0" rIns="0" bIns="0"><a:noAutofit/></a:bodyPr><a:lstStyle/><a:p><a:r><a:rPr lang="en-US"/><a:t>Words</a:t></a:r></a:p></p:txBody>'), 3)])
    styles = master._element.find(Q["p"] + "txStyles")
    for level in styles.find(Q["p"] + "bodyStyle"):
        if level.find(Q["a"] + "defRPr") is not None:
            level.find(Q["a"] + "defRPr").set("sz", "2100")

    kept = list(deck.slide_layouts)[:len(LAYOUTS)]
    for layout in list(deck.slide_layouts)[len(LAYOUTS):]:
        deck.slide_layouts.remove(layout)
    for layout, (key, name) in zip(kept, LAYOUTS.items()):
        box, colour, fill, ground, size = LAYOUT_TITLES[key]
        element = layout._element
        for attribute in ("type", "preserve"):
            element.attrib.pop(attribute, None)
        element.set("userDrawn", "1")
        element.cSld.set("name", name)
        for old in element.cSld.findall(Q["p"] + "bg"):
            element.cSld.remove(old)
        element.cSld.insert(0, parse(f'<p:bg><p:bgPr>{solid(GROUND[ground]["fill"])}<a:effectLst/></p:bgPr></p:bg>'))
        refill(layout, [placeholder("title", "Title", box, (solid(fill) if fill else "", prompt("Title", size, colour, 80 if key == "bar" else 0)), 2)])


def main():
    options = argparse.ArgumentParser(description="Turn a slide course into a PowerPoint file for Articulate Storyline.")
    options.add_argument("course", type=Path)
    options.add_argument("out", type=Path)
    options.add_argument("--site", help="where links that start with / open: dsd, dhs or an address (the course's own application when left out)")
    options.add_argument("--public", type=Path, default=ROOT / "public", help="the folder that holds the course's pictures and recordings")
    options.add_argument("--fit", action="store_true", help="also list the words that were set smaller to fit in Arial")
    given = options.parse_args()
    file = json.loads(given.course.read_text("utf-8"))
    if file.get("format") != "slide-course" or file.get("version") != 1:
        sys.exit(f"{given.course} is not a slide course of version 1.")
    course = file["course"]
    site = given.site or course.get("application", "dsd")
    deck = Deck(course, given.public, SITES.get(site, site))
    folder, captions = deck.write(given.out)
    kinds = [page.kind for page in deck.pages]
    recordings = sum(1 for page in deck.pages if page.narration and page.narration.get("media"))
    print(f"{given.out}: {len(kinds)} slides ({kinds.count('slide')} of the course, {kinds.count('panel')} panels, {len(kinds) - kinds.count('slide') - kinds.count('panel')} for practice and choices), "
          f"{recordings} recordings, {given.out.stat().st_size / 1e6:.1f} MB")
    if folder:
        print(f"{folder}: {captions} caption files")
    if given.fit:
        for page, name, scale in deck.shrunk:
            print(f"  slide {page.number}, {name}: {round(scale * 100)}%")
    for src in sorted(set(deck.missing)):
        print(f"  file not found: {src}", file=sys.stderr)
    return 1 if deck.missing else 0


if __name__ == "__main__":
    sys.exit(main())
