import json, re, sys, collections
sys.path.insert(0, __import__("os").path.dirname(__file__))
from tiers import suggest
from docx import Document
from docx.shared import Pt, RGBColor, Inches
src, out = sys.argv[1], sys.argv[2]
rows = [json.loads(l) for l in open(src)]
SERIES = [("dc-s","Staff track (dc-s)"),("dc-t","Team track (dc-t)"),("dc-l","Leader track (dc-l)"),("dc-i","Intercultural track (dc-i)"),("div-f","Diversity series, foundational (div-f)"),("div-i","Diversity series, intermediate (div-i)"),("div-a","Diversity series, advanced (div-a)"),
 ("ipe","Intercultural practice and equity series (ipe)"),("di","Disability inclusion series (di)"),("dsd","Disability services practice series (dsd)"),("sm","Supervisor and manager series (sm)"),("gc","Leadership and growth series (gc)"),("pi","Program integrity series (pi)"),
 ("idi","Intercultural development stages series (idi)"),("cq","Cultural intelligence (CQ) series (cq)"),("ci","Cultural intelligence by culture or country"),("ei","Emotional intelligence series (ei)"),("cv","Cultural values series (cv)"),("single","Standalone courses")]
def series_of(slug):
  m = re.match(r"(dc-[stli]|div-[fia])\d", slug)
  if m: return m.group(1)
  if slug.startswith("cultural-intelligence-"): return "ci"
  m = re.match(r"(ipe|idi|cq|gc|sm|di|dsd|pi|ei|cv)-", slug); return m.group(1) if m else "single"
def num(s): m = re.search(r"(\d+)", s); return int(m.group(1)) if m else 0
courses = collections.OrderedDict(); other = collections.OrderedDict()
for r in rows:
  tier, outc, aud, slug, conf, why = suggest(r)
  m = re.match(r"/courses/([^/#?]+)(/.*)?$", r["href"])
  if m:
    c = courses.setdefault(m.group(1), dict(slug=m.group(1), title=None, tier=tier, out=outc, aud=aud, why=why, n=0))
    if r["type"] == "course_lesson": c["n"] += 1
    if not m.group(2) and r["type"] != "public_media_transcript": c["title"] = r["title"]
  else:
    o = other.setdefault(r["type"], dict(n=0, tier=tier, out=outc, why=why)); o["n"] += 1
for c in courses.values(): c["title"] = c["title"] or c["slug"]

doc = Document(); st = doc.styles["Normal"]; st.font.name = "Calibri"; st.font.size = Pt(10)
for s in doc.sections: s.left_margin = s.right_margin = Inches(0.7); s.top_margin = s.bottom_margin = Inches(0.7)
NAVY = RGBColor(0, 0x38, 0x65)
def H(t, l):
  h = doc.add_heading(t, l)
  for r in h.runs: r.font.color.rgb = NAVY
def table(head, data, widths):
  t = doc.add_table(rows=1, cols=len(head)); t.style = "Light Grid Accent 1"
  for i, h in enumerate(head):
    cell = t.rows[0].cells[i]; cell.text = ""; run = cell.paragraphs[0].add_run(h); run.bold = True
  for d in data:
    cells = t.add_row().cells
    for i, v in enumerate(d): cells[i].text = str(v)
  t.autofit = False
  for i, w in enumerate(widths): t.columns[i].width = Inches(w)
  for row in t.rows:
    for i, w in enumerate(widths): row.cells[i].width = Inches(w)
  doc.add_paragraph()
T = ["Foundational", "Intermediate", "Advanced"]
doc.add_heading("One DSD People, Access and Culture: classification of existing content", 0)
doc.add_paragraph("Every existing course and collection, classified as Foundational, Intermediate, Advanced or Reference under the agreed framework: Foundational is what staff need to know, Intermediate is applying it in the job, Advanced is deeper practice and leading, and Reference is material people look up. This document classifies only. Nothing has been imported, removed, merged or rewritten.")
doc.add_paragraph("How each level was assigned is shown in the Basis column. Where a series already carries a level in its course code, that code was used. Otherwise the level comes from the series and the course title. Change any row you disagree with.")
H("Summary: courses by series and level", 1)
g = collections.defaultdict(list)
for c in courses.values(): g[series_of(c["slug"])].append(c)
data = [[name, *[sum(1 for c in g[code] if c["tier"] == t) for t in T], len(g[code])] for code, name in SERIES if g.get(code)]
data.append(["All courses", *[sum(1 for c in courses.values() if c["tier"] == t) for t in T], len(courses)])
table(["Series", *T, "Total"], data, [3.4, 1, 1, 1, 0.7])
H("Summary: courses by outcome area and level", 1)
outs = sorted({c["out"] for c in courses.values()})
table(["Outcome area", *T, "Total"], [[o, *[sum(1 for c in courses.values() if c["out"] == o and c["tier"] == t) for t in T], sum(1 for c in courses.values() if c["out"] == o)] for o in outs], [3.4, 1, 1, 1, 0.7])
H("Courses, series by series", 1)
for code, name in SERIES:
  cs = g.get(code)
  if not cs: continue
  H(f"{name} — {len(cs)} courses", 2)
  cs = sorted(cs, key=lambda c: (num(c["slug"]) if code not in ("single", "ci") else 0, c["title"].lower()))
  table(["#" if code.startswith(("dc-", "div-", "ipe")) else "", "Course", "Lessons", "Level", "Outcome area", "Basis"],
        [[num(c["slug"]) if code.startswith(("dc-", "div-", "ipe")) else "", c["title"], c["n"], c["tier"], c["out"], c["why"]] for c in cs], [0.35, 2.6, 0.55, 0.95, 1.6, 1.2])
H("Other collections", 1)
doc.add_paragraph("Collections that are not courses, classified as a whole by item type.")
table(["Item type", "Items", "Level", "Outcome area", "Basis"], [[k.replace("_", " ").capitalize(), o["n"], o["tier"].replace(" (not a learning tier)", "").replace(" (rebuild as screen, not knowledge)", ""), o["out"], o["why"]] for k, o in sorted(other.items(), key=lambda kv: -kv[1]["n"])], [1.9, 0.6, 1.1, 1.9, 1.8])
doc.save(out); print("saved", len(courses), collections.Counter(c["tier"] for c in courses.values()))
