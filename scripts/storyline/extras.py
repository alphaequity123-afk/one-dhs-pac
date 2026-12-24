"""The files that go with a Storyline deck: practice questions, the full brief, the commitment card and the build sheet.

Usage: python3 -I extras.py <course folder> <package folder> <deck .index.json>
Reads <course folder>/plan.json. Writes into the package folder:
  Practice questions.xlsx and .txt   (Articulate's import format, choice-level feedback)
  Resources/<course> - full brief.pdf (from a Word file, through LibreOffice)
  Resources/<course> - commitment card.docx
  Build sheet.docx
"""
import json, os, re, shutil, subprocess, sys, tempfile

from docx import Document
from docx.enum.section import WD_ORIENT
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor
from openpyxl import Workbook

HERE = os.path.dirname(os.path.abspath(__file__))
LOGO = os.path.join(HERE, "img", "dhs-logo.png")
FONT = "Google Sans Flex"
NAVY, LIME, INK, MUTED, ICE = "003865", "78BE21", "182C3A", "4A5E6D", "F5F7FA"
sys.path.insert(0, HERE)
from themes import CREDIT, THEMES, DEFAULT  # noqa: E402
MUSIC = CREDIT  # the artist only, never a song title (program owner, 2026-12-24)


def slug(t):
    t = t.replace("’", "").replace("'", "").replace("&", "and")
    return re.sub(r"[^a-z0-9]+", "-", t.lower()).strip("-")[:60].rstrip("-")


def scene_folder(name):
    return name.replace("’", "'")


# ---------- practice questions ----------
def questions(plan, out):
    rows, txt = [], ["// Practice questions for “" + plan["course"] + "”. Import with File > Import > Questions from File.",
                     "// Every question is practice: no score is kept. The recommended answer is marked *.", ""]
    for q in plan["questions"]:
        text = q["title"] if q["id"].startswith("d") else q["prompt"]
        choices = [("*" if o["recommended"] else "") + o["label"] + " | " + o["feedback"] for o in q["options"]]
        rows.append(["MC", 0, text] + choices)
        txt += ["MC", "0", text] + choices + [""]
    wb = Workbook(); ws = wb.active; ws.title = "Questions"
    ws.append(["//Question Type", "//Points", "//Question Text"] + [f"//Answer Choice {i}" for i in range(1, 11)])
    for r in rows:
        ws.append(r)
    for col, w in zip("ABCDEF", (16, 10, 60, 60, 60, 60)):
        ws.column_dimensions[col].width = w
    wb.save(os.path.join(out, "Practice questions.xlsx"))
    with open(os.path.join(out, "Practice questions.txt"), "w", encoding="utf-8-sig", newline="\r\n") as f:
        f.write("\n".join(txt))


# ---------- Word helpers ----------
def shade(cell, hexcolor):
    tcPr = cell._tc.get_or_add_tcPr()
    sh = OxmlElement("w:shd"); sh.set(qn("w:val"), "clear"); sh.set(qn("w:color"), "auto"); sh.set(qn("w:fill"), hexcolor)
    tcPr.append(sh)


def borders(cell, color="D8E0E4", size=8, sides=("top", "left", "bottom", "right")):
    tcPr = cell._tc.get_or_add_tcPr()
    b = OxmlElement("w:tcBorders")
    for side in ("top", "left", "bottom", "right"):
        e = OxmlElement(f"w:{side}")
        if side in sides:
            e.set(qn("w:val"), "single"); e.set(qn("w:sz"), str(size)); e.set(qn("w:color"), color)
        else:
            e.set(qn("w:val"), "nil")
        b.append(e)
    tcPr.append(b)


def no_borders(table):
    tblPr = table._tbl.tblPr
    b = OxmlElement("w:tblBorders")
    for side in ("top", "left", "bottom", "right", "insideH", "insideV"):
        e = OxmlElement(f"w:{side}"); e.set(qn("w:val"), "nil"); b.append(e)
    tblPr.append(b)


def header_row(row):
    trPr = row._tr.get_or_add_trPr()
    e = OxmlElement("w:tblHeader"); e.set(qn("w:val"), "true"); trPr.append(e)


def run(p, text, size=None, bold=False, color=INK, italic=False):
    r = p.add_run(text)
    r.font.name = FONT; r.font.bold = bold; r.font.italic = italic
    r._element.rPr.rFonts.set(qn("w:cs"), FONT)
    if size: r.font.size = Pt(size)
    r.font.color.rgb = RGBColor.from_string(color)
    return r


def new_doc(title, landscape=False):
    d = Document()
    d.core_properties.title = title
    d.core_properties.author = "One DSD — People, Access and Culture"
    d.core_properties.last_modified_by = "One DSD — People, Access and Culture"
    d.core_properties.language = "en-US"
    st = d.styles["Normal"]
    st.font.name = FONT; st.font.size = Pt(11); st.font.color.rgb = RGBColor.from_string(INK)
    rpr = st.element.get_or_add_rPr(); rf = rpr.find(qn("w:rFonts"))
    for k in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        rf.set(qn(k), FONT)
    lang = OxmlElement("w:lang"); lang.set(qn("w:val"), "en-US"); rpr.append(lang)
    st.paragraph_format.space_after = Pt(6); st.paragraph_format.line_spacing = 1.2
    for name, size, color in (("Title", 24, NAVY), ("Heading 1", 17, NAVY), ("Heading 2", 13, NAVY), ("Heading 3", 11.5, NAVY)):
        h = d.styles[name]
        h.font.name = FONT; h.font.size = Pt(size); h.font.bold = True; h.font.color.rgb = RGBColor.from_string(color)
        h.font.italic = False
        rf = h.element.get_or_add_rPr().get_or_add_rFonts()
        for k in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
            rf.set(qn(k), FONT)
        for a in ("w:asciiTheme", "w:hAnsiTheme", "w:cstheme", "w:eastAsiaTheme"):
            rf.attrib.pop(qn(a), None)
        h.paragraph_format.space_before = Pt(14 if name != "Title" else 0); h.paragraph_format.space_after = Pt(6)
        h.paragraph_format.keep_with_next = True
    tpPr = d.styles["Title"].element.get_or_add_pPr()
    for e in tpPr.findall(qn("w:pBdr")):
        tpPr.remove(e)
    sec = d.sections[0]
    if landscape:
        sec.orientation = WD_ORIENT.LANDSCAPE
        sec.page_width, sec.page_height = sec.page_height, sec.page_width
    sec.left_margin = sec.right_margin = Inches(0.9)
    sec.top_margin = Inches(1.15); sec.bottom_margin = Inches(0.8); sec.header_distance = Inches(0.3)
    # the DHS header: logo top left on white, course band in navy, lime line under it
    hd = sec.header
    hp = hd.paragraphs[0]
    width = sec.page_width - sec.left_margin - sec.right_margin
    t = hd.add_table(1, 2, width)
    no_borders(t)
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    c0, c1 = t.rows[0].cells
    c0.width, c1.width = Inches(2.1), width - Inches(2.1)
    pic = c0.paragraphs[0].add_run().add_picture(LOGO, height=Inches(0.36))
    docpr = pic._inline.docPr
    docpr.set("descr", "Minnesota Department of Human Services"); docpr.set("title", "Minnesota Department of Human Services")
    shade(c1, NAVY)
    p = c1.paragraphs[0]; p.paragraph_format.space_after = Pt(0); p.paragraph_format.left_indent = Inches(0.12)
    run(p, title, 11, True, "FFFFFF")
    for c in (c0, c1):
        borders(c, LIME, 18, ("bottom",))
        c.vertical_alignment = 1
    hp._element.getparent().remove(hp._element)
    return d


def heading(d, text, level):
    return d.add_heading(text, level)


def para(d, parts, size=None, after=None, style=None):
    p = d.add_paragraph(style=style)
    for part in parts if isinstance(parts, list) else [parts]:
        if isinstance(part, tuple):
            run(p, part[0], size, **part[1])
        else:
            run(p, part, size)
    if after is not None:
        p.paragraph_format.space_after = Pt(after)
    return p


def bullet(d, parts):
    return para(d, parts, style="List Bullet")


def table(d, head, rows, widths):
    t = d.add_table(rows=1, cols=len(head))
    t.alignment = WD_TABLE_ALIGNMENT.LEFT
    t.autofit = False
    hr = t.rows[0]; header_row(hr)
    for c, h, w in zip(hr.cells, head, widths):
        shade(c, NAVY); c.width = Inches(w)
        p = c.paragraphs[0]; p.paragraph_format.space_after = Pt(0)
        run(p, h, 10.5, True, "FFFFFF")
    for i, r in enumerate(rows):
        cells = t.add_row().cells
        for c, v, w in zip(cells, r, widths):
            c.width = Inches(w)
            if i % 2: shade(c, ICE)
            p = c.paragraphs[0]; p.paragraph_format.space_after = Pt(0)
            for k, line in enumerate(v.split("\n")):
                if k: p = c.add_paragraph(); p.paragraph_format.space_after = Pt(0)
                run(p, line, 10.5)
    for row in t.rows:
        for c in row.cells:
            borders(c)
    d.add_paragraph().paragraph_format.space_after = Pt(2)
    return t


def to_pdf(docx_path, pdf_path):
    tmp = tempfile.mkdtemp()
    subprocess.run(["soffice", "--headless", "--convert-to", "pdf", "--outdir", tmp, docx_path], check=True,
                   capture_output=True, timeout=180)
    shutil.move(os.path.join(tmp, os.path.splitext(os.path.basename(docx_path))[0] + ".pdf"), pdf_path)
    shutil.rmtree(tmp, ignore_errors=True)


# ---------- the full brief ----------
def brief(plan, path_pdf):
    d = new_doc(plan["course"] + " — full brief")
    d.add_heading(plan["course"], 0)
    para(d, [("The full brief", {"bold": True, "color": MUTED})], 13)
    para(d, [("Our ground rule: ", {"bold": True, "color": NAVY}), "“" + plan["card"]["ground_rule"] + "”"], 12)
    for part in plan["brief"]:
        d.add_heading(part["name"], 1)
        for sec in part["sections"]:
            d.add_heading(sec["title"], 2)
            para(d, sec["body"])
    d.add_heading("Keep learning in One DSD", 1)
    for r in plan["resources"]:
        bullet(d, [(r["label"] + ": ", {"bold": True}), r["url"]])
    d.add_paragraph()
    para(d, [(MUSIC, {"color": MUTED})], 9.5)
    tmp = path_pdf[:-4] + ".docx"
    d.save(tmp); to_pdf(tmp, path_pdf); os.remove(tmp)


# ---------- the commitment card ----------
def card(plan, path):
    c = plan["card"]
    d = new_doc(plan["course"] + " — commitment card")
    d.add_heading("My commitment", 0)
    para(d, "Pick one live notice, meeting, service, or policy in your unit and map it to the Equity Analysis Toolkit.", 12)
    para(d, [("Our ground rule: ", {"bold": True, "color": NAVY}), "“" + c["ground_rule"] + "”"], 11.5)
    for f in c["fields"]:
        d.add_heading(f, 3)
        t = d.add_table(rows=1, cols=1); t.autofit = False
        cell = t.rows[0].cells[0]; cell.width = Inches(6.7)
        borders(cell, NAVY, 8)
        cell.paragraphs[0].paragraph_format.space_after = Pt(0)
        for _ in range(2):
            cell.add_paragraph().paragraph_format.space_after = Pt(0)
    d.add_heading("Five questions to keep close", 1)
    for s in c["steps"]:
        bullet(d, [(s["title"] + ": ", {"bold": True, "color": NAVY}), s["text"]])
    d.add_heading("Before, in the room, and after", 1)
    for s in c["before"]:
        bullet(d, [(s["title"] + ": ", {"bold": True, "color": NAVY}), s["text"]])
    d.add_heading("Lists to choose from", 1)
    d.add_heading("Your division or partner DHS area", 3)
    para(d, "; ".join(c["areas"]) + ".", 10.5)
    d.add_heading("Where you are in the Equity Analysis Toolkit", 3)
    for t in c["toolkit"]:
        bullet(d, t)
    d.save(path)


# ---------- the build sheet ----------
def build_sheet(plan, index, out):
    course = plan["course"]
    slides = [s for s in plan["slides"] if s["kind"] != "question"]
    by_id = {s["id"]: s for s in slides}
    qids = {q["id"]: q for q in plan["questions"]}
    # where each PowerPoint slide sits
    pos, n = {}, 0
    for e in index:
        if e["kind"] == "question":
            continue
        n += 1
        pos[e["id"]] = n
    scenes = []
    for s in plan["slides"]:
        if not scenes or scenes[-1][0] != s["scene"]:
            scenes.append((s["scene"], []))
        scenes[-1][1].append(s)

    d = new_doc(course + " — Storyline build sheet")
    d.add_heading(f"Building “{course}” in Storyline 360", 0)
    para(d, "Everything here is ready to bring into Storyline. Work through the steps in order. The slides, titles, "
            "alt text and narration scripts come across with the PowerPoint file; layers, buttons, questions, audio "
            "and the player are set up in Storyline by hand, as listed below.", 11.5)

    d.add_heading("What is in this folder", 1)
    table(d, ["File or folder", "What it is"], [
        [f"{course}.pptx", "The slides. Each slide has its title, alt text on every photo, and its narration script in the notes. "
                          "Each layer sits on its own slide, right after the slide it belongs to."],
        ["Practice questions.xlsx", "The seven practice questions with feedback for every answer, in Articulate’s import format. "
                                    "Practice questions.txt is the same set as a text file."],
        ["Narration", "One MP3 for each slide, read in the owner’s voice, with a captions file (.vtt) of the same name. "
                      "The music follows the program’s audio standard: a short opening, brief cues at turning points, a moment of soft music "
                      "to think, and the theme again at the close. The teaching itself has no music."],
        ["Resources", "The full brief (PDF) and the commitment card (Word), for the player’s Resources tab."],
        ["Fonts", "Google Sans Flex, regular and bold, with its open font licence."],
    ], [2.0, 4.7])

    d.add_heading("1. Before you start", 1)
    bullet(d, "Install the two fonts in the Fonts folder: right-click each .ttf file and choose Install for all users. "
              "Close and reopen Storyline. If the font is missing when you import, Storyline swaps it for Arial.")
    bullet(d, "Start a new project and set Design > Story Size to 1280 × 720 (16:9).")
    bullet(d, "Design > Fonts: choose Google Sans Flex for headings and body, so the practice question slides match.")

    d.add_heading("2. Bring in the slides, one scene at a time", 1)
    para(d, "Use File > Import > PowerPoint and choose the .pptx. In the import window, click Select None, tick the slides "
            "for one scene, and set Insert into scene to New scene. Repeat for each scene, then rename each scene in Story View. "
            "The positions below are the slides’ places in the PowerPoint file; they do not appear anywhere in the course.")
    rows = []
    for name, items in scenes:
        ids = [s["id"] for s in items if s["kind"] != "question"]
        first, last = pos[ids[0]], pos[ids[-1]]
        last_layer = max(v for k, v in pos.items() if k.split(":")[0] in ids)
        rows.append([scene_folder(name), f"{first} to {max(last, last_layer)}", by_id[ids[0]]["title"]])
    table(d, ["Scene", "PowerPoint slides", "Starts with"], rows, [2.3, 1.5, 2.9])
    para(d, "After importing, select every slide, and in Slide Properties set Slide advances to By user.")

    d.add_heading("3. Turn the layer slides into layers", 1)
    para(d, "A layer slide follows the slide it belongs to and carries the layer’s name as its title. For each one:")
    for t in ("On the slide it belongs to, click New Layer in the Slide Layers panel and give it the name in the table.",
              "Go to the layer slide, press Ctrl+A, then Ctrl+C.",
              "Go back to the new layer and press Ctrl+V. Everything lands in the same place.",
              "Delete the layer slide."):
        bullet(d, t)
    para(d, "Then open each layer’s properties (the gear on the layer) and set them as listed.")
    rows = []
    for s in slides:
        layers = s.get("layers", [])
        if s["kind"] in ("tabs", "gates"):
            names = [s["panel"]["name"]] + [L["name"] for L in layers]
            rows.append([s["title"], "\n".join(names), "Hide other slide layers: on. Hide objects on base layer: off."])
        elif layers:
            rows.append([s["title"], "\n".join(L["name"] for L in layers),
                         "Prevent the user from clicking on the base layer: on. Hide other slide layers: on. "
                         "Pause timeline of base layer: on."])
    table(d, ["Slide", "Layers", "Layer properties"], rows, [2.4, 2.0, 2.3])

    d.add_heading("4. Buttons and what they do", 1)
    para(d, "Select each button and add the trigger in the Triggers panel. Every button already has its look and its "
            "words; add a Hover and a Selected state if you want them (Format > States).")
    rows = []
    for s in slides:
        for b in s.get("buttons", []):
            if "layer" in b:
                what = f"Show layer “{b['layer']}” when the user clicks"
            elif b.get("action", "").startswith("Jump"):
                what = "Jump to next slide when the user clicks"
            elif b.get("action", "").startswith("Open"):
                what = "Open URL/File when the user clicks: choose the commitment card in Resources (Storyline packs the file in)"
            else:
                what = b.get("action", "")
            rows.append([s["title"], b["label"], what])
        if s["kind"] in ("tabs", "gates"):
            rows.append([s["title"], "Each tab", "Show layer with the tab’s name when the user clicks. Put all the tabs in "
                                                 "one button set (select them, right-click > Button Set), and give the first tab the "
                                                 "Selected state at the start. Add one more trigger: show the first tab’s layer when the timeline starts."])
    rows.append(["Every overlay layer", "Close", "Hide layer: this layer, when the user clicks"])
    table(d, ["Slide", "Button", "Trigger"], rows, [2.4, 1.9, 2.4])

    d.add_heading("5. Typing boxes", 1)
    for s in slides:
        if s["kind"] == "entry":
            bullet(d, f"“{s['title']}”: Insert > Input > Text Entry. Draw it over the box marked “Type your note here”, "
                      f"then delete the drawn box. Name the variable YourNote.")
        if s["kind"] == "form":
            bullet(d, f"“{s['title']}”: draw a Text Entry over each of the {len(s['fields'])} white boxes and delete the drawn boxes. "
                      "Name each one after its label. What people type stays on their screen; nothing is scored or sent.")

    d.add_heading("6. Practice questions", 1)
    para(d, "Use File > Import > Questions from File and choose Practice questions.xlsx. Import each question into its scene, "
            "then drag it into place:")
    after = {}
    for i, s in enumerate(plan["slides"]):
        if s["kind"] == "question":
            prev = next(p for p in reversed(plan["slides"][:i]) if p["kind"] != "question")
            after.setdefault(prev["title"], []).append(qids[s["id"]])
    rows = [[" then ".join(f"“{q['title']}”" for q in qs), t] for t, qs in after.items()]
    table(d, ["Question", "Goes right after the slide"], rows, [3.6, 3.1])
    para(d, "On each question slide:")
    for t in ("Form View: Feedback By Choice (already set by the import), Attempts Unlimited, Shuffle Never.",
              "Copy the DHS header group from any slide (it is one group named “DHS header”) and paste it on the question slide.",
              "Slide Properties: turn on Next, so practice stays optional. There is no results slide; nothing is scored.",
              "The topic tag and the short label (Practice, or Denise’s story) can be added as text above the question if you like."):
        bullet(d, t)
    para(d, "Feedback wording: every answer’s feedback starts with “Why this works:” or “Pause and look closer:”. Open View > "
            "Feedback Master and delete the words “Correct” and “Incorrect” from those layouts, so learners see only that feedback.")

    d.add_heading("7. Narration and captions", 1)
    para(d, "On each slide’s base layer: Insert > Audio > Audio from File, and choose the MP3 named for the slide. Then, with the "
            "audio selected, choose Import Captions in the audio Options and pick the .vtt file of the same name. "
            "Layers and practice questions have no narration.")
    rows = []
    for name, items in scenes:
        for s in items:
            if s["kind"] == "question":
                continue
            rows.append([s["title"], f"Narration\\{scene_folder(name)}\\{slug(s['title'])}.mp3"])
    table(d, ["Slide", "Audio file (captions: same name, .vtt)"], rows, [3.2, 3.5])
    para(d, "The music is already in each audio file; nothing needs adding in Storyline. The first slide opens with about "
            "six seconds of music that falls well under the voice and fades away. Each lesson’s first slide and each "
            "action step begin with a few seconds of music; a story that opens with a question has the music under its "
            "first words and a few seconds of soft music to think before it goes on. The last slide brings the music "
            "back under the closing words and ends on a final chord. The teaching has no music under it.")

    d.add_heading("8. Reading order for screen readers", 1)
    para(d, "Storyline does not bring the reading order across from PowerPoint. On each slide open Home > Focus Order and set:")
    for t in ("DHS logo, slide title, topic tag, the text in the order it reads, photos, then the buttons.",
              "Take out the shapes that only decorate: header bar, accent lines, panel backgrounds, the dimmed backdrop on layers.",
              "On layers: the layer title first, then its text, then Close."):
        bullet(d, t)
    para(d, "Every photo already has its alt text from the PowerPoint file; check one or two in Size and Position > Alt Text.")

    d.add_heading("9. Player", 1)
    for t in ("Home > Player > Features: Menu on, Resources on, Captions on, Glossary off, Notes off.",
              "Menu: show slide titles only, and leave Number entries automatically off.",
              "Colors and Effects: keep the navy (#003865) and use the Google Sans Flex font.",
              "Resources: add the two files in the Resources folder and these links:"):
        bullet(d, t)
    for r in plan["resources"]:
        para(d, [("     " + r["label"] + ": ", {"bold": True}), r["url"]], 10.5, after=2)
    para(d, [("Resources description (paste it in): ", {"bold": True}), MUSIC], 10.5)

    d.add_heading("10. Publish for TrainLink", 1)
    for t in ("Publish > LMS. Output: SCORM 1.2.",
              "Reporting and Tracking: track using the number of slides viewed (all slides), and report status as Complete/Incomplete.",
              "Publish > Web gives the shareable, downloadable copy. Keep it private until it has been reviewed."):
        bullet(d, t)
    d.save(os.path.join(out, "Build sheet.docx"))


def main():
    course_dir, out, index_path = sys.argv[1], sys.argv[2], sys.argv[3]
    plan = json.load(open(os.path.join(course_dir, "plan.json")))
    index = json.load(open(index_path))
    os.makedirs(os.path.join(out, "Resources"), exist_ok=True)
    questions(plan, out)
    brief(plan, os.path.join(out, "Resources", plan["course"] + " - full brief.pdf"))
    card(plan, os.path.join(out, "Resources", plan["course"] + " - commitment card.docx"))
    build_sheet(plan, index, out)
    print("done")


if __name__ == "__main__":
    main()
