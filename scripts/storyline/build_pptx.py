"""Build a Storyline-ready PowerPoint from a course plan (plan.json).

Storyline 360 imports .pptx slides as slides: titles (from the title placeholder), pictures with alt
text, shapes, text and notes come across. Layers do not, so each layer is placed on its own slide
right after its base slide, at the exact place it takes on the layer; the build sheet says how to
move it. Every text box is sized from the font's real widths with exact line spacing, and anything
that would not fit is reported (FIT lines), so a slide is never crowded or clipped.
Usage: python3 -I build_pptx.py <course folder> <out.pptx>
"""
import json, os, re, sys
from PIL import Image, ImageFont
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR, MSO_AUTO_SIZE
from pptx.oxml.ns import qn

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = "Google Sans Flex"
TTF = {False: f"{HERE}/fonts/GoogleSansFlex-Regular.ttf", True: f"{HERE}/fonts/GoogleSansFlex-Bold.ttf"}
LOGO = f"{HERE}/img/dhs-logo.png"

NAVY, BLUE, LIME, GREEN = "003865", "005EA5", "78BE21", "3E6B10"
INK, MUTED, LINE, TINT, ICE, WARM, WHITE = "182C3A", "4A5E6D", "D8E0E4", "EAF4FA", "F5F7FA", "F7F5F0", "FFFFFF"
TAGS = {"Learn": (TINT, BLUE), "Practice": ("E8EEF3", NAVY), "Act": ("E9F3DC", GREEN), "Learn & Act": ("E9F3DC", GREEN),
        "Denise’s story": ("E8EEF3", NAVY)}
W, H, TOP, M = 13.333, 7.5, 0.84, 0.6
BOTTOM = 7.05          # lowest edge for content
BTN_Y = 6.55           # buttons row
BODY_LH, HEAD_LH = 1.32, 1.12  # exact line heights, as a multiple of the font size

_fonts = {}


def font(size, bold):
    k = (size, bold)
    if k not in _fonts:
        _fonts[k] = ImageFont.truetype(TTF[bold], int(size * 20))
    return _fonts[k]


def wrap(text, size, width, bold=False):
    f, limit, lines = font(size, bold), width * 0.97 * 72 * 20, []
    for para in text.split("\n"):
        cur = ""
        for word in para.split(" "):
            t = (cur + " " + word).strip()
            if cur and f.getlength(t) > limit:
                lines.append(cur); cur = word
            else:
                cur = t
        lines.append(cur)
    return lines


def text_h(text, size, width, bold=False, lh=BODY_LH):
    return len(wrap(text, size, width, bold)) * size * lh / 72


def flat(p):
    return "".join(x for x, _ in p) if isinstance(p, list) else p


def rgb(h):
    return RGBColor.from_string(h)


ABBR = {"U.S", "p.m", "a.m", "Mr", "Mrs", "Ms", "St", "Dr", "Jr", "W.E.B", "vs", "e.g", "i.e"}


def first_sentence(t):
    """The first sentence, not fooled by U.S., p.m., Mr. and the like."""
    for m in re.finditer(r"[.!?][”\"]?(?=\s+[“\"A-Z]|$)", t):
        word = re.findall(r"[\w.]+$", t[:m.start()])
        if word and (word[0] in ABBR or re.fullmatch(r"[A-Z]", word[0])):
            continue
        return t[:m.end()]
    return t


class Deck:
    def __init__(self, plan, course_dir):
        self.plan, self.dir = plan, course_dir
        self.prs = Presentation()
        self.prs.slide_width, self.prs.slide_height = Inches(W), Inches(H)
        self.layout = self.prs.slide_layouts[5]  # Title Only
        self.report, self.index = [], []

    # ---------- primitives ----------
    def new(self, title, notes, sid, kind):
        s = self.prs.slides.add_slide(self.layout)
        for ph in list(s.placeholders):
            if ph.placeholder_format.idx != 0:
                ph._element.getparent().remove(ph._element)
        s.notes_slide.notes_text_frame.text = notes
        s._title_text = title
        self.index.append({"id": sid, "title": title, "kind": kind})
        return s

    def box(self, s, x, y, w, h, fill=None, line=None, lw=1.0, shape=MSO_SHAPE.RECTANGLE, name=None, radius=None):
        sh = s.shapes.add_shape(shape, Inches(x), Inches(y), Inches(w), Inches(h))
        if fill:
            sh.fill.solid(); sh.fill.fore_color.rgb = rgb(fill)
        else:
            sh.fill.background()
        if line:
            sh.line.color.rgb = rgb(line); sh.line.width = Pt(lw)
        else:
            sh.line.fill.background()
        sh.shadow.inherit = False
        if radius is not None:
            sh.adjustments[0] = radius
        if name:
            sh.name = name
        return sh

    def fill_tf(self, tf, paras, size, color=INK, bold=False, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP, lh=BODY_LH, gap=0.0, inset=0.0):
        tf.clear(); tf.word_wrap = True; tf.auto_size = MSO_AUTO_SIZE.NONE; tf.vertical_anchor = anchor
        tf.margin_left = tf.margin_right = Inches(inset); tf.margin_top = tf.margin_bottom = Inches(0)
        for i, p in enumerate(paras):
            runs = p if isinstance(p, list) else [(p, {})]
            para = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
            para.alignment = align; para.line_spacing = Pt(size * lh)
            para.space_before = Pt(gap * 72 if i else 0); para.space_after = Pt(0)
            for t, st in runs:
                r = para.add_run(); r.text = t
                f = r.font; f.name = FONT; f.size = Pt(st.get("size", size)); f.bold = st.get("bold", bold)
                f.italic = False; f.color.rgb = rgb(st.get("color", color))
        return tf

    def text(self, s, x, y, w, paras, size, name=None, h=None, **kw):
        paras = paras if isinstance(paras, list) else [paras]
        need = self.para_h(paras, size, w, kw.get("gap", 0.0), kw.get("bold", False), kw.get("lh", BODY_LH))
        tb = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h or need))
        self.fill_tf(tb.text_frame, paras, size, **kw)
        if name:
            tb.name = name
        return y + need

    def para_h(self, paras, size, w, gap=0.0, bold=False, lh=BODY_LH):
        return sum(text_h(flat(p), size, w, bold, lh) + (gap if i else 0) for i, p in enumerate(paras))

    def title(self, s, x, y, w, size=30, color=NAVY):
        t = s._title_text
        need = text_h(t, size, w, True, HEAD_LH)
        ph = s.shapes.title
        ph.left, ph.top, ph.width, ph.height = Inches(x), Inches(y), Inches(w), Inches(need)
        self.fill_tf(ph.text_frame, [t], size, color=color, bold=True, lh=HEAD_LH)
        ph.name = "Title"
        return y + need

    def picture(self, s, file, x, y, w, h, alt, focus=(0.5, 0.42), name="Photo"):
        path = file if os.path.isabs(file) else f"{self.dir}/img/{file}"
        iw, ih = Image.open(path).size
        pic = s.shapes.add_picture(path, Inches(x), Inches(y), Inches(w), Inches(h))
        want, have = w / h, iw / ih
        if have > want:
            keep = want / have; left = min(max(focus[0] - keep / 2, 0), 1 - keep)
            pic.crop_left, pic.crop_right = left, 1 - keep - left
        else:
            keep = have / want; top = min(max(focus[1] - keep / 2, 0), 1 - keep)
            pic.crop_top, pic.crop_bottom = top, 1 - keep - top
        pic._element.nvPicPr.cNvPr.set("descr", alt or "")
        pic.name = name
        return pic

    def button(self, s, x, y, label, primary=False, w=None, name=None):
        w = w or max(2.0, font(18, True).getlength(label) / (72 * 20) + 0.8)
        b = self.box(s, x, y, w, 0.56, fill=NAVY if primary else WHITE, line=NAVY, lw=1.25, shape=MSO_SHAPE.ROUNDED_RECTANGLE,
                     radius=0.14, name=name or f"Button: {label}")
        self.fill_tf(b.text_frame, [label], 18, color=WHITE if primary else NAVY, bold=True, align=PP_ALIGN.CENTER,
                     anchor=MSO_ANCHOR.MIDDLE, lh=1.0)
        return x + w

    def tag(self, s, x, y, tag, topic=None):
        bg, fg = TAGS.get(tag, (TINT, BLUE))
        tw = font(16, True).getlength(tag) / (72 * 20) + 0.4
        b = self.box(s, x, y, tw, 0.36, fill=bg, shape=MSO_SHAPE.ROUNDED_RECTANGLE, radius=0.5, name=f"Tag: {tag}")
        self.fill_tf(b.text_frame, [tag], 16, color=fg, bold=True, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, lh=1.0)
        if topic:
            self.text(s, x + tw + 0.15, y + 0.04, 8, [topic], 16, color=INK, bold=True, name="Topic", lh=1.2)
        return y + 0.52

    def header(self, s):
        """One group, so it copies onto a question slide in one go."""
        g = s.shapes.add_group_shape()
        g.name = "DHS header"
        self.box(g, 0, 0, W, 0.78, fill=NAVY, name="Header")
        self.box(g, 0, 0.78, W, 0.06, fill=LIME, name="Header accent")
        self.box(g, 0.42, 0.15, 2.06, 0.48, fill=WHITE, name="Logo plate")
        pic = g.shapes.add_picture(LOGO, Inches(0.5), Inches(0.19), height=Inches(0.40))
        pic._element.nvPicPr.cNvPr.set("descr", "Minnesota Department of Human Services")
        pic.name = "DHS logo"
        self.box(g, 2.72, 0.2, 0.014, 0.38, fill="78A0BD", name="Divider")
        self.text(g, 2.9, 0.2, 8.5, [self.plan["course"]], 18, color=WHITE, bold=True, anchor=MSO_ANCHOR.MIDDLE,
                  name="Course name", h=0.38, lh=1.15)

    def raise_title(self, s):
        """Titles go on top, so no panel covers them."""
        el = s.shapes.title._element
        tree = el.getparent(); tree.remove(el); tree.append(el)

    def check(self, sid, what, used, room):
        if used > room + 0.005:
            self.report.append((sid, f"{what}: needs {used:.2f} in, has {room:.2f} in"))

    def head(self, sl, s, x=M, w=W - 2 * M, y=1.12, size=30):
        if s.get("tag"):
            y = self.tag(sl, x, y, s["tag"], s.get("topic"))
        return self.title(sl, x, y, w, size) + 0.22

    # ---------- layouts ----------
    def split(self, sl, s):
        ph = s["photo"]; PW = 4.5
        left = ph.get("side", "left") == "left"
        px = 0 if left else W - PW
        self.picture(sl, ph["file"], px, TOP, PW, H - TOP, ph["alt"])
        if ph.get("caption"):
            ch = text_h(ph["caption"], 16, PW - 0.6) + 0.42
            self.box(sl, px, H - ch, PW, ch, fill=NAVY, name="Caption band")
            self.text(sl, px + 0.3, H - ch + 0.2, PW - 0.6, [ph["caption"]], 16, color=WHITE, name="Caption")
        x = PW + 0.55 if left else M
        w = W - PW - 0.55 - M
        y = self.head(sl, s, x, w, 1.12, 28)
        if s.get("quote"):
            qy = y
            y = self.text(sl, x + 0.3, y, w - 0.3, [s["quote"]], 22, color=NAVY, bold=True, name="Quote", lh=1.25)
            self.box(sl, x, qy + 0.04, 0.08, y - qy - 0.08, fill=LIME, name="Quote bar")
            y += 0.22
        if s.get("body"):
            y = self.text(sl, x, y, w, s["body"], 20, gap=0.14, name="Body") + 0.16
        if s.get("stats"):
            n = len(s["stats"]); sw = (w - 0.35 * (n - 1)) / n; ends = []
            for k, st in enumerate(s["stats"]):
                sx = x + k * (sw + 0.35)
                self.box(sl, sx, y, 0.06, 0.5, fill=LIME, name="Stat accent")
                e = self.text(sl, sx + 0.2, y, sw - 0.2, [st["big"]], 32, color=NAVY, bold=True, name="Stat", lh=1.15) + 0.04
                ends.append(self.text(sl, sx + 0.2, e, sw - 0.2, [st["small"]], 17, color=MUTED, name="Stat label"))
            y = max(ends) + 0.16
        if s.get("after"):
            y = self.text(sl, x, y + 0.04, w, [s["after"]], 20, name="Body") + 0.2
        bx = x
        for b in s.get("buttons", []):
            bx = self.button(sl, bx, BTN_Y, b["label"]) + 0.25
        self.check(s["id"], "text column", y - 0.2, BTN_Y - 0.15 if s.get("buttons") else BOTTOM)

    def cover(self, sl, s):
        PW = 6.2
        self.picture(sl, s["photo"]["file"], W - PW, TOP, PW, H - TOP, s["photo"]["alt"], focus=(0.52, 0.5))
        x, w = 0.75, W - PW - 1.35
        y = self.title(sl, x, 1.45, w, 38) + 0.28
        y = self.text(sl, x, y, w, [s["lead"]], 19, color=INK, name="Lead") + 0.4
        y = self.text(sl, x, y, w, [s["time"]], 18, color=MUTED, bold=True, name="Time", lh=1.2) + 0.15
        self.button(sl, x, y, "Begin", primary=True, w=2.2)
        self.check(s["id"], "cover column", y + 0.56, BOTTOM)

    def section(self, sl, s):
        self.box(sl, 0, TOP, W, H - TOP, fill=NAVY, name="Section panel")
        w = 9.8
        th = text_h(s["title"], 40, w, True, HEAD_LH); lh = text_h(s["lead"], 22, w)
        y = TOP + (H - TOP - (th + 0.45 + lh)) / 2
        self.box(sl, M + 0.3, y - 0.4, 1.1, 0.08, fill=LIME, name="Accent")
        self.title(sl, M + 0.3, y, w, 40, color=WHITE)
        self.text(sl, M + 0.3, y + th + 0.45, w, [s["lead"]], 22, color="D6EAFA", name="Lead")

    def cards(self, sl, s):
        if any(c.get("photo") for c in s["cards"]):
            return self.rows(sl, s)
        y0 = self.head(sl, s)
        cs = s["cards"]; n = len(cs); gap = 0.3
        cw = (W - 2 * M - gap * (n - 1)) / n; iw = cw - 0.7
        def inner(c):
            h = 0.08 + 0.35
            if c.get("tag"): h += 0.52
            h += text_h(c["title"], 21, iw, True, HEAD_LH) + 0.16 + text_h(c["text"], 20, iw) + 0.4
            return h
        ch = max(inner(c) for c in cs)
        y = y0 + max(0, (BOTTOM - y0 - ch) / 2 - 0.15)
        for i, c in enumerate(cs):
            cx = M + i * (cw + gap)
            self.box(sl, cx, y, cw, ch, fill=WHITE, line=LINE, lw=1, name=f"Card {c['title']}")
            self.box(sl, cx, y, cw, 0.08, fill=LIME if i % 2 == 0 else NAVY, name="Card accent")
            iy = y + 0.43
            if c.get("tag"):
                iy = self.tag(sl, cx + 0.35, iy, c["tag"])
            iy = self.text(sl, cx + 0.35, iy, iw, [c["title"]], 21, color=NAVY, bold=True, name="Card title", lh=HEAD_LH) + 0.16
            self.text(sl, cx + 0.35, iy, iw, [c["text"]], 20, name="Card text")
        self.check(s["id"], "cards", y + ch, BOTTOM)

    def rows(self, sl, s):
        """Cards with pictures: one row each, picture left, words right."""
        y = self.head(sl, s)
        cs = s["cards"]; pw = 2.3
        tw = W - 2 * M - pw - 0.4
        need = [max(1.2, text_h(c["title"], 19, tw, True, HEAD_LH) + 0.08 + text_h(first_sentence(c["text"]), 18, tw)) for c in cs]
        room = (BTN_Y - 0.25 if s.get("buttons") else BOTTOM) - y
        gap = max(0.14, min(0.35, (room - sum(need)) / max(1, len(cs) - 1)))
        for c, nh in zip(cs, need):
            self.picture(sl, c["photo"], M, y, pw, nh, c.get("alt", ""), name=f"Photo {c['title']}")
            ty = self.text(sl, M + pw + 0.4, y + 0.02, tw, [c["title"]], 19, color=NAVY, bold=True, name="Row title", lh=HEAD_LH) + 0.08
            self.text(sl, M + pw + 0.4, ty, tw, [first_sentence(c["text"])], 18, name="Row text")
            y += nh + gap
        y -= gap
        for b in s.get("buttons", []):
            self.button(sl, M, BTN_Y, b["label"])
        self.check(s["id"], "rows", y, BTN_Y - 0.15 if s.get("buttons") else BOTTOM)

    def quote(self, sl, s):
        self.box(sl, 0, TOP, W, H - TOP, fill=WARM, name="Background")
        x, w = 1.5, 10.3
        qh = text_h(s["quote"], 34, w, True, 1.18); ch = text_h(s["caption"], 20, w)
        total = 0.45 + 0.3 + qh + 0.4 + ch + 0.3 + 0.3
        y = TOP + (H - TOP - total) / 2
        y = self.title(sl, x, y, w, 22, color=GREEN) + 0.3
        qy = y
        y = self.text(sl, x, y, w, [s["quote"]], 34, color=NAVY, bold=True, lh=1.18, name="Quote") + 0.4
        self.box(sl, x - 0.42, qy + 0.06, 0.1, qh - 0.12, fill=LIME, name="Quote bar")
        y = self.text(sl, x, y, w, [s["caption"]], 20, name="Caption") + 0.3
        y = self.text(sl, x, y, w, [s["extra"]], 20, bold=True, color=INK, name="Voluntary", lh=1.2)
        self.check(s["id"], "quote", y, BOTTOM)

    def map(self, sl, s):
        y = self.head(sl, s)
        cs = s["cards"]; n = len(cs); gap = 0.28
        cw = (W - 2 * M - gap * (n - 1)) / n
        for i, c in enumerate(cs):
            cx = M + i * (cw + gap)
            self.picture(sl, c["photo"], cx, y, cw, 2.85, c.get("alt", ""), name=f"Photo {c['title']}")
            e = self.text(sl, cx, y + 3.02, cw, [c["title"]], 19, color=NAVY, bold=True, name="Part", lh=HEAD_LH)
            self.check(s["id"], "map card", e, BTN_Y - 0.2)
        self.button(sl, M, BTN_Y, s["buttons"][0]["label"])

    def _panel_body(self, sl, x, iy, w, p, size):
        iw = w - 0.85
        if "risk" in p:
            for k, (lab, body, col) in enumerate([("What happens on autopilot", p["risk"], MUTED), ("What builds real trust", p["move"], GREEN)]):
                iy = self.text(sl, x + 0.45, iy + (0.3 if k else 0), iw, [lab], 18, color=col, bold=True, name=lab, lh=1.2) + 0.08
                iy = self.text(sl, x + 0.45, iy, iw, [body], size, name="Panel text")
            return iy
        iy = self.text(sl, x + 0.45, iy, iw, [p["head"]], size + 2, color=INK, bold=True, name="Panel heading", lh=1.25) + 0.25
        return self.text(sl, x + 0.45, iy, iw, [p["text"]], size, name="Panel text")

    def panel(self, sl, rect, p, size, name_as_title=False):
        x, y, w, h = rect
        self.box(sl, x, y, w, h, fill=ICE, line=LINE, name=f"Panel {p['name']}")
        self.box(sl, x, y, 0.1, h, fill=NAVY if "risk" in p else LIME, name="Panel accent")
        if name_as_title:
            iy = self.title(sl, x + 0.45, y + 0.35, w - 0.85, 26) + 0.22
        else:
            iy = self.text(sl, x + 0.45, y + 0.35, w - 0.85, [p["name"]], 26, color=NAVY, bold=True, name="Panel name", lh=HEAD_LH) + 0.22
        return self._panel_body(sl, x, iy, w, p, size)

    def tabs(self, sl, s):
        y = self.head(sl, s)
        y = self.text(sl, M, y - 0.08, W - 2 * M, [s["intro"]], 18, color=MUTED, name="Intro") + 0.22
        n = len(s["tabs"])
        tw = max(2.6, max(font(18, True).getlength(t) for t in s["tabs"]) / (72 * 20) + 0.62)
        th, g = (0.6, 0.14) if n <= 5 else (0.56, 0.1)
        for i, t in enumerate(s["tabs"]):
            b = self.box(sl, M, y + i * (th + g), tw, th, fill=NAVY if i == 0 else WHITE, line=NAVY, lw=1.25,
                         shape=MSO_SHAPE.ROUNDED_RECTANGLE, radius=0.14, name=f"Tab: {t}")
            self.fill_tf(b.text_frame, [t], 18, color=WHITE if i == 0 else NAVY, bold=True, anchor=MSO_ANCHOR.MIDDLE, inset=0.24, lh=1.0)
        px = M + tw + 0.35
        rect = (px, y, W - M - px, BOTTOM - y)
        s["_panel"], s["_size"] = rect, 20
        for size in (20, 19, 18, 17):  # the size that fits every tab's panel
            if all(self.panel_need(rect, p, size) <= BOTTOM - 0.15 for p in [s["panel"]] + [L["panel"] for L in s.get("layers", [])]):
                s["_size"] = size; break
        used = self.panel(sl, rect, s["panel"], s["_size"])
        self.check(s["id"], "panel", used, BOTTOM - 0.15)
        self.check(s["id"], "tabs", y + n * (th + g) - g, BOTTOM)

    gates = tabs

    def panel_need(self, rect, p, size):
        x, y, w, h = rect; iw = w - 0.85
        iy = y + 0.35 + text_h(p["name"], 26, iw, True, HEAD_LH) + 0.22
        if "risk" in p:
            return iy + 2 * (18 * 1.2 / 72 + 0.08) + 0.3 + text_h(p["risk"], size, iw) + text_h(p["move"], size, iw)
        return iy + text_h(p["head"], size + 2, iw, True, 1.25) + 0.25 + text_h(p["text"], size, iw)

    def act(self, sl, s):
        y = self.head(sl, s)
        th = text_h(s["text"], 24, W - 2 * M - 1.2)
        bh = th + 1.0
        by = y + max(0.2, (BOTTOM - y - bh) / 2 - 0.2)
        self.box(sl, M, by, W - 2 * M, bh, fill=WARM, name="Action panel")
        self.box(sl, M, by, 0.12, bh, fill=LIME, name="Action accent")
        self.text(sl, M + 0.6, by + 0.5, W - 2 * M - 1.2, [s["text"]], 24, color=INK, name="Action")
        self.check(s["id"], "action", by + bh, BOTTOM)

    def file(self, sl, s):
        y = self.head(sl, s) + 0.15
        cw = 5.4
        self.box(sl, M, y, cw, 2.5, fill=WHITE, line=LINE, lw=1.25, name="File card")
        self.box(sl, M, y, cw, 0.08, fill=NAVY, name="File accent")
        self.text(sl, M + 0.4, y + 0.42, cw - 0.8, ["What the file says"], 18, color=MUTED, bold=True, name="File label", lh=1.2)
        self.text(sl, M + 0.4, y + 0.95, cw - 0.8, [s["file"]], 32, color=INK, bold=True, name="File note", lh=1.18)
        x = M + cw + 0.6; w = W - M - x
        e = self.text(sl, x, y, w, s["body"], 22, gap=0.3, name="Body")
        self.check(s["id"], "body", e, BOTTOM)

    def entry(self, sl, s):
        y = self.head(sl, s)
        y = self.text(sl, M, y - 0.06, W - 2 * M, [s["intro"]], 20, name="Instructions") + 0.3
        cw, bh = 4.6, 2.6
        self.box(sl, M, y, cw, bh, fill=WHITE, line=LINE, lw=1.25, name="Old note")
        self.box(sl, M, y, cw, 0.08, fill=NAVY, name="Old note accent")
        self.text(sl, M + 0.35, y + 0.35, cw - 0.7, ["The note as it stands"], 18, color=MUTED, bold=True, name="Old note label", lh=1.2)
        self.text(sl, M + 0.35, y + 0.85, cw - 0.7, [s["start"]], 24, color=INK, bold=True, name="Old note text", lh=1.2)
        x = M + cw + 0.4; w = W - M - x
        b = self.box(sl, x, y, w, bh, fill=WHITE, line=NAVY, lw=1.5, name="Text entry: your note")
        self.fill_tf(b.text_frame, ["Type your note here"], 18, color=MUTED, inset=0.25)
        b.text_frame.margin_top = Inches(0.22)
        self.button(sl, M, BTN_Y, s["buttons"][0]["label"])
        self.check(s["id"], "entry", y + bh, BTN_Y - 0.2)

    def steps(self, sl, s):
        y = self.head(sl, s) + 0.08
        qx = 4.95; qw = W - M - qx
        for i, st in enumerate(s["steps"]):
            rh = max(0.56, text_h(st["text"], 20, qw)) + 0.32
            c = self.box(sl, M, y, 0.56, 0.56, fill=NAVY, shape=MSO_SHAPE.OVAL, name=f"Step {i + 1}")
            self.fill_tf(c.text_frame, [str(i + 1)], 20, color=WHITE, bold=True, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, lh=1.0)
            self.text(sl, M + 0.8, y + 0.1, 3.4, [st["title"]], 20, color=NAVY, bold=True, name="Step title", lh=1.2)
            self.text(sl, qx, y + 0.1, qw, [st["text"]], 20, name="Question")
            if i < len(s["steps"]) - 1:
                self.box(sl, M, y + rh - 0.16, W - 2 * M, 0.014, fill=LINE, name="Rule")
            y += rh
        self.check(s["id"], "steps", y - 0.32, BOTTOM)

    def form(self, sl, s):
        y = self.head(sl, s)
        y = self.text(sl, M, y - 0.06, W - 2 * M, [s["intro"]], 20, name="Instructions") + 0.28
        nc = 3 if len(s["fields"]) % 3 == 0 else 2
        cw = (W - 2 * M - 0.45 * (nc - 1)) / nc
        for r in range(0, len(s["fields"]), nc):
            pair = s["fields"][r:r + nc]
            lh = max(text_h(f, 17, cw, True, 1.2) for f in pair)
            for col, f in enumerate(pair):
                fx = M + col * (cw + 0.45)
                self.text(sl, fx, y, cw, [f], 17, color=INK, bold=True, name=f"Label: {f}", lh=1.2)
                self.box(sl, fx, y + lh + 0.07, cw, 0.46, fill=WHITE, line=NAVY, lw=1.25, name=f"Text entry: {f}")
            y += lh + 0.07 + 0.46 + 0.17
        self.check(s["id"], "fields", y - 0.17, BTN_Y - 0.15)
        bx = M
        for b in s["buttons"]:
            bx = self.button(sl, bx, BTN_Y, b["label"], primary=b.get("action", "").startswith("Open")) + 0.25

    # ---------- layers ----------
    def layer(self, base, L):
        name = L["name"]
        notes = (f"Layer for the slide “{base['title']}”. In Storyline, make a layer named “{name}” on that slide, "
                 f"copy everything on this slide into it (Ctrl+A, Ctrl+C, then Ctrl+V on the layer: it keeps its place), "
                 f"then delete this slide.")
        sid = base["id"] + ":" + name
        if "panel" in L:
            sl = self.new(L["name"], notes, sid, "layer")
            used = self.panel(sl, base["_panel"], L["panel"], base["_size"], name_as_title=True)
            self.check(sid, "panel", used, BOTTOM - 0.15)
            self.raise_title(sl)
            return
        sl = self.new(L.get("heading", name), notes, sid, "layer")
        x, y, w, h = 0.9, 1.1, W - 1.8, 6.05
        dim = self.box(sl, 0, 0, W, H, fill="0B1F33", name="Dim")
        clr = dim.fill._xPr.find(qn("a:solidFill"))[0]
        clr.append(clr.makeelement(qn("a:alpha"), {"val": "55000"}))
        self.box(sl, x, y, w, h, fill=WHITE, line=NAVY, lw=1.5, name=f"Layer panel {name}")
        self.box(sl, x, y, w, 0.08, fill=LIME, name="Layer accent")
        iw = w - 1.0
        ty = self.title(sl, x + 0.5, y + 0.42, iw - 1.8, 26) + 0.3
        self.button(sl, x + w - 1.85, y + 0.32, "Close", w=1.4, name="Button: Close")
        room = y + h - 0.3
        if "items" in L:
            paras = [[(a.strip() + ": ", {"bold": True, "color": NAVY}), (b.strip(), {})] for a, b in L["items"]]
            size = next(sz for sz in (20, 19, 18, 17) if ty + self.para_h(paras, sz, iw, 0.25) <= room or sz == 17)
            ty = self.text(sl, x + 0.5, ty, iw, paras, size, gap=0.25, name="Layer text")
        if "body" in L:
            ty = self.text(sl, x + 0.5, ty, iw, L["body"], 20, gap=0.22, name="Layer text") + 0.3
        if "list" in L:
            ty = self.text(sl, x + 0.5, ty, iw, [L["list_head"]], 19, bold=True, color=NAVY, name="List heading", lh=1.25) + 0.1
            ty = self.text(sl, x + 0.5, ty, iw, ["•  " + t for t in L["list"]], 19, gap=0.06, name="List")
        if "table" in L:
            rows = L["table"]; cws = [2.45, 2.25, iw - 4.7]
            rh = [max(text_h(c, 17, cw - 0.24, r == 0) for c, cw in zip(row, cws)) + 0.14 for r, row in enumerate(rows)]
            gf = sl.shapes.add_table(len(rows), 3, Inches(x + 0.5), Inches(ty), Inches(iw), Inches(sum(rh)))
            gf.name = "Table: dates"
            tbl = gf.table
            for j, cw in enumerate(cws):
                tbl.columns[j].width = Inches(cw)
            for r, row in enumerate(rows):
                tbl.rows[r].height = Inches(rh[r])
                for j, c in enumerate(row):
                    cell = tbl.cell(r, j)
                    cell.fill.solid(); cell.fill.fore_color.rgb = rgb(NAVY if r == 0 else (WHITE if r % 2 else ICE))
                    self.fill_tf(cell.text_frame, [c], 17, color=WHITE if r == 0 else INK, bold=r == 0)
                    cell.margin_left = cell.margin_right = Inches(0.12); cell.margin_top = cell.margin_bottom = Inches(0.07)
            ty += sum(rh)
        if "columns" in L:
            cols = []
            for head, items in L["columns"]:
                if len(items) > 10:
                    half = (len(items) + 1) // 2
                    cols += [(head, items[:half]), ("", items[half:])]
                else:
                    cols.append((head, items))
            gap = 0.4; cw = (iw - gap * (len(cols) - 1)) / len(cols)
            off = 0.5 if any(h for h, _ in cols) else 0.0  # no heading row: the list starts under the title
            lsize = next(sz for sz in (20, 19, 18) if all(ty + off + self.para_h(it, sz, cw, 0.12) <= room for _, it in cols) or sz == 18)
            for k, (head, items) in enumerate(cols):
                cx = x + 0.5 + k * (cw + gap)
                if head:
                    self.text(sl, cx, ty, cw * (2 if k + 1 < len(cols) and not cols[k + 1][0] else 1) + (gap if k + 1 < len(cols) and not cols[k + 1][0] else 0),
                              [head], 19, bold=True, color=NAVY, name="List heading", lh=1.25)
                e = self.text(sl, cx, ty + off, cw, items, lsize, gap=0.12, name="List")
                self.check(sid, "list", e, room)
            self.raise_title(sl)
            return
        self.check(sid, "layer", ty, room)
        self.raise_title(sl)

    # ---------- run ----------
    def build(self):
        for s in self.plan["slides"]:
            if s["kind"] == "question":
                self.index.append({"id": s["id"], "title": "", "kind": "question"})
                continue
            sl = self.new(s["title"], s["narration"], s["id"], s["kind"])
            self.header(sl)
            kind = {"photo": "split", "stats": "split"}.get(s["kind"], s["kind"])
            getattr(self, kind)(sl, s)
            self.raise_title(sl)
            layers = s.get("layers", [])
            if s["kind"] in ("tabs", "gates"):  # the first tab gets a layer too, so every tab can be shown again
                layers = [{"name": s["panel"]["name"], "panel": s["panel"]}] + layers
            for L in layers:
                self.layer(s, L)
        return self


if __name__ == "__main__":
    course, out = sys.argv[1], sys.argv[2]
    plan = json.load(open(f"{course}/plan.json"))
    d = Deck(plan, course).build()
    d.prs.core_properties.title = plan["course"]
    d.prs.core_properties.author = "One DSD — People, Access and Culture"
    d.prs.core_properties.last_modified_by = "One DSD — People, Access and Culture"
    d.prs.save(out)
    json.dump(d.index, open(os.path.splitext(out)[0] + ".index.json", "w"), indent=1, ensure_ascii=False)
    for sid, msg in d.report:
        print("FIT", sid, msg)
    print("slides", len(d.prs.slides))
