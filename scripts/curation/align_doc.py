import sys, os, re, collections
sys.path.insert(0, os.path.dirname(__file__))
from spine import C, num
from align import load, COMPS, CN, M, A1, A2, A3, A4
from docx import Document
from docx.shared import Pt, RGBColor, Inches
from docx.enum.section import WD_ORIENT
out = sys.argv[1]; rows, res = load()
doc = Document(); st = doc.styles["Normal"]; st.font.name = "Calibri"; st.font.size = Pt(9.5)
sec = doc.sections[0]; sec.orientation = WD_ORIENT.LANDSCAPE; sec.page_width, sec.page_height = sec.page_height, sec.page_width
sec.left_margin = sec.right_margin = Inches(0.6); sec.top_margin = sec.bottom_margin = Inches(0.6)
NAVY = RGBColor(0, 0x38, 0x65)
def H(t, l):
  h = doc.add_heading(t, l)
  for r in h.runs: r.font.color.rgb = NAVY
def P(t, bold=False): doc.add_paragraph().add_run(t).bold = bold
def B(t): doc.add_paragraph(t, style="List Bullet")
def table(head, data, widths):
  t = doc.add_table(rows=1, cols=len(head)); t.style = "Light Grid Accent 1"
  for i, h in enumerate(head):
    cell = t.rows[0].cells[i]; cell.text = ""; cell.paragraphs[0].add_run(h).bold = True
  for d in data:
    cells = t.add_row().cells
    for i, v in enumerate(d): cells[i].text = str(v)
  t.autofit = False
  for row in t.rows:
    for i, w in enumerate(widths): row.cells[i].width = Inches(w)
  doc.add_paragraph()
cat = collections.Counter(r["cat"] for r in res.values())
doc.add_heading("One DHS People, Access and Culture: alignment of existing content to the Minnesota Management and Budget competencies", 0)
P("Draft for Gary Banks to review. Nothing has been imported, removed or rewritten.", True)
P("The standard, in your words of November 13, 2026: the material must be in the spirit of, and substantially in alignment with, the core competencies of staff and the work they do. It does not have to match exactly. Material is revised where that is needed to make it relevant to the work, and nothing is redone that does not need it. Courses that do not seem relevant go into a Miscellaneous block in alphabetical order.", True)
P("You decided on November 13, 2026 that the competencies in Minnesota Management and Budget (MMB) job classifications and in MMB's leadership model are determinative. They are the spine and the context of the application, and every resource must align with them substantially. This document sets out that spine and places each of the 653 existing courses, and each kind of other resource, against it.")
H("The result in brief", 1)
table(["Finding", "Courses", "What it means"], [
 [A1, cat[A1], "Relevant to a core competency in spirit, and the course already speaks about real DHS work. It needs a tag and nothing else."],
 [A2, cat[A2], "The topic is relevant. The course is written generically or for the Disability Services Division only, so it needs revision to be relevant to the work. The topic and structure stay."],
 [A4, cat[A4], "Culture-by-country background. It supports a competency without teaching one."],
 [A3, cat[A3], "No clear link to a core competency. Listed alphabetically in section 4."],
 ["All courses", len(C), ""]], [2.3, 0.8, 6.5])
B("Almost nothing is off the spine. The topics you approved over time map to MMB's model well, because MMB built equity language into every competency.")
B("The work is in the 401. Their topics align and their text does not: it names no program, rule, office or job task, which is the same weakness you called generic.")
B("Revision here means adding real DHS job context to a course. It does not mean rewriting the course. The 401 are ranked by priority in the classification workbook, so revision can start with the recommended starting points.")
B("No existing course uses MMB's own words. Across all course text the phrase “Leading Self” appears five times, and “Leading Others”, “Leading the Organization” and “Getting Work Done” never appear. Under your standard that is not a failure. The competency is carried by the tag and shown on the page.")
H("The limit of this draft", 1)
P("The leadership model side is complete: I worked from MMB's Competency Definition Guide of March 2024 and its Leading with DEAI topics, as gathered in the workforce research. The class specification side is partial. Only a few class specifications have been read so far, all human services classes (Program Specialist, Program Consultant, Manager). A count of DHS employees by job class from DHS Human Resources would let me read the specification for every class that matters and finish that side. Until then, any row anchored to a class specification is a first reading.")
H("1. The governing spine", 1)
byc = collections.Counter((r["comp"], r["cat"]) for r in res.values())
table(["MMB competency", "MMB definition (condensed)", "Skills MMB names", A1, A2, "Supporting reference"],
  [[n, d, s, byc[(k, A1)], byc[(k, A2)], byc[(k, A4)] or ""] for k, n, d, s in COMPS], [1.7, 2.1, 3.4, 0.8, 0.8, 0.8])
P("MMB grades each competency as in progress, proficient or expert. Those three steps correspond to the Foundational, Intermediate and Advanced levels already assigned to every course, so the levels can be renamed to MMB's terms if you want one vocabulary.")
P("Leading the Organization has the fewest courses. That matches the gap found earlier: nothing is written for executives, and little on strategic planning or fiscal management.")
H("2. Topics mapped to the spine", 1)
P("Each of the 72 topics from the topic spine, with the MMB competency and named skill it serves.")
ST = {"d": "Direct: MMB names this skill", "c": "Through the class specification", "w": "Indirect", "n": "No match found"}
tc = collections.defaultdict(collections.Counter)
for r in res.values(): tc[r["topic"]][r["cat"]] += 1
last = None; data = []
for dom, name, cells, oc in rows:
  comp, skill, s = M[name]
  data.append([name, CN.get(comp, "None"), skill or "None", ST[s], tc[name][A1], tc[name][A2], tc[name][A3] + tc[name][A4] or ""])
data.sort(key=lambda d: ([c[1] for c in COMPS] + ["None"]).index(d[1]))
table(["Topic", "MMB competency", "Named skill it serves", "Strength of the match", A1, A2, "Other"], data, [2.6, 1.6, 2.0, 1.4, 0.7, 0.7, 0.6])
H("3. Every course, series by series", 1)
SERIES = [("dc-s","Staff track"),("dc-t","Team track"),("dc-l","Leader track"),("dc-i","Intercultural track"),("div-f","Diversity concepts, foundational"),("div-i","Diversity concepts, intermediate"),("div-a","Diversity concepts, advanced"),
 ("ipe","Intercultural practice and equity series"),("di","Disability inclusion series"),("dsd","Disability services practice series"),("sm","Supervisor and manager series"),("gc","Leadership and growth series"),("pi","Program integrity series"),
 ("idi","Intercultural development stages series"),("cq","Cultural intelligence (CQ) series"),("ci-culture","Cultural intelligence by culture or country"),("ei","Emotional intelligence series"),("single","Standalone courses")]
g = collections.defaultdict(list)
for c in C: g[c["series"]].append(c)
for code, name in SERIES:
  cs = g.get(code)
  if not cs: continue
  k = collections.Counter(res[c["slug"]]["cat"] for c in cs)
  H(f"{name}: {k[A1]} align, {k[A2]} need revision, {k[A3]} miscellaneous" + (f", {k[A4]} supporting reference" if k[A4] else ""), 2)
  key = (lambda c: num(c["slug"])) if code.startswith(("dc-", "div-", "ipe")) else (lambda c: c["title"])
  table(["Course", "MMB competency and named skill", "Finding", "Why, and what revision would involve"],
    [[c["title"], (CN.get(res[c["slug"]]["comp"], "None") + (": " + res[c["slug"]]["skill"] if res[c["slug"]]["skill"] else "")), res[c["slug"]]["cat"], res[c["slug"]]["why"]] for c in sorted(cs, key=key)], [2.9, 2.4, 1.5, 2.8])
H("4. Miscellaneous block, in alphabetical order", 1)
P("These courses have no clear link to a core competency. They stay available and searchable. They are grouped here so you can scan them and move any that you see differently.")
table(["Course", "Came from", "Topic", "Level"], [[c["title"], dict(SERIES)[c["series"]], res[c["slug"]]["topic"], c["tier"]] for c in sorted([c for c in C if res[c["slug"]]["cat"] == A3], key=lambda c: c["title"].lower())], [4.2, 2.2, 2.2, 1.0])
H("5. Other resources", 1)
table(["Kind of resource", "Items", "Finding", "Note"], [
 ["Job aids, checklists, tools and practice notes", 79, A1, "These are tied to real tasks. Tag each to the competency of the course it supports."],
 ["Director toolkit sections and templates", 29, A1, "Leading the Organization and Leading Others."],
 ["Books and book notes", 304, A4, "Each already connects to courses, so it inherits their competency."],
 ["Recordings, videos and the 72 slide decks", "about 200", A2, "Topics align. They carry the same generic framing as the courses they belong to."],
 ["Community briefs and community research", "about 2,900 after duplicates and individual profiles are set aside", A4, "Leading Outside the Organization: engagement and inclusion."],
 ["Cultural calendar", 569, A4, "Leading with DEAI: cultural awareness."],
 ["Disability Services Division policies", 274, A1, "Job knowledge in the class specification, for the human services program classes in that division only."],
 ["Directories of counties, providers and organizations", 202, A4, "Leading Outside the Organization: partnership."],
 ["Equity data pages", 42, A4, "Job knowledge: statistics. Getting Work Done: results."],
 ["Pages and pathways of the old applications", "about 1,200", "Not carried over", "They describe the old structure. The new structure is the MMB spine."]], [3.0, 1.6, 1.8, 3.2])
H("6. What is still open", 1)
B("Whether to use MMB's level names (in progress, proficient, expert) in place of Foundational, Intermediate and Advanced.")
B("Whether DHS Human Resources can provide the count of employees by job class, so the class specification side can be finished.")
doc.save(out); print("ok", cat)
