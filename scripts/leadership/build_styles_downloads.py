"""Writes the leadership styles guide as Word files, one per application, from lib/leadership/styles/guide.json.

Usage: python -I scripts/leadership/build_styles_downloads.py
Then convert each .docx to PDF (Word or LibreOffice) next to it.
"""
import json
import os

import docx
from docx.enum.text import WD_BREAK
from docx.shared import Pt, RGBColor

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
guide = json.load(open(os.path.join(ROOT, "lib/leadership/styles/guide.json"), encoding="utf-8"))
OUT = os.path.join(ROOT, "public/downloads/leadership")
os.makedirs(OUT, exist_ok=True)

UNITS = {
    "dsd": dict(short="One DSD", file="one-dsd",
                served="Minnesotans with disabilities and their families"),
    "dhs": dict(short="One DHS", file="one-dhs",
                served="every person the Minnesota Department of Human Services serves"),
}
SWOT = [("helps", "Strengths to build on"), ("falls_short", "Where to adapt"),
        ("on_purpose", "Opportunities for growth"), ("at_risk", "Effects to watch")]


def labeled(d, items):
    for item in items:
        p = d.add_paragraph(style="List Bullet")
        if item["label"]:
            p.add_run(item["label"] + ". ").bold = True
        p.add_run(item["text"])


for unit_id, unit in UNITS.items():
    d = docx.Document()
    normal = d.styles["Normal"]
    normal.font.name = "Calibri"
    normal.font.size = Pt(11)
    for name in ("Title", "Heading 1", "Heading 2", "Heading 3"):
        d.styles[name].font.color.rgb = RGBColor(0x1F, 0x2A, 0x37)
    d.core_properties.title = f"{unit['short']} Leadership: leadership styles and how they shape the people you lead"
    d.core_properties.author = f"{unit['short']} People, Access and Culture"

    d.add_paragraph(f"{unit['short']} Leadership", style="Title")
    d.add_paragraph("Leadership styles and how they shape the people you lead", style="Subtitle")
    d.add_paragraph(f"Leadership shapes whether {unit['served']} get service that is fair, respectful and easy to understand. "
                    "It shows up in ordinary moments: who is asked before a decision, how work is shared, which concerns are heard "
                    "and who is given the chance to grow.")
    d.add_paragraph("Every leader uses several styles. The aim is to see your own patterns clearly and choose your approach on purpose. "
                    "Each style is described the same way: what it looks like, where it helps, how to adapt it, how it affects staff "
                    "and the people they serve, and what to do. The guidance supports your judgment; decisions stay with you and the "
                    "person or area responsible.")
    d.add_heading("The styles", level=1)
    for group in guide["groups"]:
        p = d.add_paragraph()
        p.add_run(group["title"] + ". ").bold = True
        p.add_run(", ".join(s["name"] for s in guide["styles"] if s["group"] == group["id"]) + ".")

    for group in guide["groups"]:
        for s in [s for s in guide["styles"] if s["group"] == group["id"]]:
            d.paragraphs[-1].add_run().add_break(WD_BREAK.PAGE)
            d.add_heading(s["name"], level=1)
            meta = d.add_paragraph()
            meta.add_run(group["title"]).italic = True
            p = d.add_paragraph()
            p.add_run(s["summary"]).bold = True
            d.add_paragraph(s["opener"])
            p = d.add_paragraph()
            p.add_run("How it affects staff: ").bold = True
            p.add_run(s["staff"])

            d.add_heading("What it looks like", level=2)
            for text in s["look"]["paragraphs"]:
                d.add_paragraph(text)
            if s["look"]["behaviors"]:
                d.add_heading("What you might notice", level=3)
                labeled(d, s["look"]["behaviors"])

            d.add_heading("Strengths and opportunities", level=2)
            for key, title in SWOT:
                d.add_heading(title, level=3)
                for text in s["swot"][key]:
                    d.add_paragraph(text)

            d.add_heading("How it affects staff and fair service", level=2)
            for text in s["impact"]["intro"]:
                d.add_paragraph(text)
            for point in s["impact"]["points"]:
                d.add_heading(("Where it helps: " if point["tone"] == "help" else "Where to take care: ") + point["title"], level=3)
                for text in point["text"]:
                    d.add_paragraph(text)

            practice_start = len(d.paragraphs)
            d.add_heading("What to do", level=2)
            if s["impact"]["what_to_do_intro"]:
                d.add_paragraph(s["impact"]["what_to_do_intro"])
            labeled(d, s["impact"]["what_to_do"])

            related = [r for r in guide["styles"] if r["slug"] in s["related"]]
            if related:
                # Keep the action steps with their related styles on the same page.
                for paragraph in d.paragraphs[practice_start:]:
                    paragraph.paragraph_format.keep_with_next = True
                p = d.add_paragraph()
                p.add_run("Often compared with: ").bold = True
                p.add_run("; ".join(r["name"] for r in related) + ".")

    path = os.path.join(OUT, f"{unit['file']}-leadership-styles-practice-guide.docx")
    d.save(path)
    print("wrote", path)
