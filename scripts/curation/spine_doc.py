import sys, json, re, collections
sys.path.insert(0, __import__("os").path.dirname(__file__))
from spine import build, C, num
from priority import rate, P1, P2, P3, P4, P5
from docx import Document
from docx.shared import Pt, RGBColor, Inches
from docx.enum.section import WD_ORIENT
out = sys.argv[1]
rows, topic_of, missing, dup = build()
assert not missing and not dup
def R(c):
  p, why = rate(c)
  if why == "TOPIC": why = f"Standalone course on a topic the four tracks already cover (“{topic_of[c['slug']]}”). Keep only if it adds a distinct DHS angle."
  return p, why
doc = Document(); st = doc.styles["Normal"]; st.font.name = "Calibri"; st.font.size = Pt(9.5)
sec = doc.sections[0]; sec.orientation = WD_ORIENT.LANDSCAPE; sec.page_width, sec.page_height = sec.page_height, sec.page_width
sec.left_margin = sec.right_margin = Inches(0.6); sec.top_margin = sec.bottom_margin = Inches(0.6)
NAVY = RGBColor(0, 0x38, 0x65)
def H(t, l):
  h = doc.add_heading(t, l)
  for r in h.runs: r.font.color.rgb = NAVY
def P(t, bold=False):
  p = doc.add_paragraph(); r = p.add_run(t); r.bold = bold; return p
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
SERIES = [("dc-s","Staff track"),("dc-t","Team track"),("dc-l","Leader track"),("dc-i","Intercultural track"),("div-f","Diversity concepts, foundational"),("div-i","Diversity concepts, intermediate"),("div-a","Diversity concepts, advanced"),
 ("ipe","Intercultural practice and equity series"),("di","Disability inclusion series"),("dsd","Disability services practice series"),("sm","Supervisor and manager series"),("gc","Leadership and growth series"),("pi","Program integrity series"),
 ("idi","Intercultural development stages series"),("cq","Cultural intelligence (CQ) series"),("ci-culture","Cultural intelligence by culture or country"),("ei","Emotional intelligence series"),("single","Standalone courses")]
SN = dict(SERIES)
doc.add_heading("One DHS People, Access and Culture: topic spine and priority rating", 0)
P("Draft for Gary Banks to decide from. Nothing has been imported, removed, merged or rewritten.", True)
P("This document does two things with the 653 existing courses and the other resources. Part 1 lines up every topic across the Staff, Team, Leader and Intercultural tracks, so you can see which courses are the same topic written for a different role. Part 2 rates every course by how valuable it is, with a one-line reason. Part 3 rates the other kinds of resources.")
H("How to read the ratings", 1)
P("The program is voluntary and open, so no rating here means required. A rating says how valuable a course is and for whom. It is separate from the level (Foundational, Intermediate, Advanced).")
table(["Rating", "What it means"], [
 [P1, "A good first course in its area for the role it is written for. These are what the program should suggest first when someone arrives without a specific question."],
 [P2, "Valuable for people in a particular role or kind of work. Most of the catalogue belongs here."],
 [P3, "Optional depth for people who want more after the practical courses."],
 [P4, "Material people look up when they need it, more than a course they work through."],
 [P5, "A standalone course on a topic the four tracks already cover for the same audience. Keeping it is harmless on a voluntary platform, and it does add clutter to search and to Ask."]], [2.2, 7.4])
cnt = collections.Counter(R(c)[0] for c in C)
table(["Rating", "Courses"], [[p, cnt[p]] for p in (P1, P2, P3, P4, P5)] + [["All courses", len(C)]], [2.6, 1])
H("Three things the current program requirements change about this exercise", 1)
B("Levels cannot be gates or labels that sort people. The requirements say there are no prerequisite gates, no arbitrary level labels, and no completion required before any resource opens. So Foundational, Intermediate and Advanced are best used behind the scenes, to order suggestions and to guide Ask, and shown to staff only as plain guidance such as “a good place to start.”")
B("The intercultural development continuum is the program's stated theory of change, with content for every stage. For that reason the six stage courses and the courses on Minimization are rated as valuable, even though they overlap the Intercultural track. They are not treated as duplicates.")
B("Content about Native American communities and Tribal Nations defers to the Office of Indian Affairs and the DHS offices that handle Tribal matters. Nothing in this document proposes writing or finishing that content.")

H("Part 1. Topic spine", 1)
ntrack = sum(1 for r in rows if sum(bool(r[2][k]) for k in "stli") >= 1)
multi = sum(1 for r in rows if sum(bool(r[2][k]) for k in "stli") >= 2)
P(f"The 381 courses in the four tracks cover {ntrack} distinct topics. {multi} of those topics appear in two or more tracks. That is the design working as intended: the same topic is written once for an individual employee, once for a team, once for a leader, and once through an intercultural lens. A further {len(rows) - ntrack} topics exist only in the other series.")
P("Each row is one topic. Read across to see the role versions. The last column shows courses from the other series on the same topic. An empty cell is a gap: that role has no version of the topic yet.")
def cell(cs): return "\n".join(c["title"] for c in sorted(cs, key=lambda c: num(c["slug"])))
def ocell(cs): return "\n".join(f"{c['title']} ({SN.get(c['series'], c['series'])})" for c in cs[:14]) + (f"\nand {len(cs) - 14} more, listed in Part 2" if len(cs) > 14 else "")
last = None
for dom, name, cells, oc in rows:
  if dom != last:
    if last: table(["Topic", "Staff", "Team", "Leader", "Intercultural", "Other series"], data, [1.5, 1.7, 1.6, 1.7, 1.6, 1.7])
    H(dom, 2); data = []; last = dom
  data.append([name, cell(cells["s"]), cell(cells["t"]), cell(cells["l"]), cell(cells["i"]), ocell(oc)])
table(["Topic", "Staff", "Team", "Leader", "Intercultural", "Other series"], data, [1.5, 1.7, 1.6, 1.7, 1.6, 1.7])
H("What the spine shows", 2)
gaps_l = [n for d, n, c, o in rows if c["s"] and not c["l"]]
gaps_s = [n for d, n, c, o in rows if c["l"] and not c["s"] and not c["t"]]
B("Topics with a Staff version and no Leader version: " + "; ".join(gaps_l) + ".")
B("Topics with a Leader version and no Staff or Team version: " + "; ".join(gaps_s) + ".")
B("The Team track and parts of the Leader track are written for the Disability Services Division by name (for example “How DSD is organized” and “DSD within ADSA”). For a 4,000-person department these need a DHS-wide version, with the division version kept for the division.")
B("The tracks have no version written for executives (commissioner, assistant commissioners, division directors) and none for roles such as financial, information technology, legal, licensing or direct care staff. The workforce research now under way will show which job families need their own version.")

H("Part 2. Priority rating, series by series", 1)
g = collections.defaultdict(list)
for c in C: g[c["series"]].append(c)
for code, name in SERIES:
  if not g.get(code): continue
  H(f"{name} ({len(g[code])} courses)", 2)
  key = (lambda c: num(c["slug"])) if code.startswith(("dc-", "div-", "ipe")) else (lambda c: c["title"])
  table(["Course", "Level", "Rating", "Reason"], [[c["title"], c["tier"], *R(c)] for c in sorted(g[code], key=key)], [3.3, 1.0, 1.7, 3.6])

H("Part 3. Other resources, by kind", 1)
P("These are rated as groups. Every individual title is in the full index you already have.")
table(["Kind of resource", "Items", "Rating", "Reason"], [
 ["Job aids, checklists, tools and practice notes", 79, P2, "These carry learning into the work. Each should be attached to the course it supports so a learner meets it at the point of use."],
 ["Director toolkit sections and templates", 29, P2, "Working templates for directors. Attach to the Leader track."],
 ["Program frameworks", 53, P2, "Describe the logic of the program itself. They should shape the new structure and be shown where they explain a path."],
 ["Recommended books and book notes", 304, P3, "Depth for motivated learners. A separate document matches each one to a course."],
 ["Podcast and video transcripts", 208, P3, "Belong with their recording. A separate document matches each one to a course."],
 ["Community briefs", 85, P4, "Looked up when working with a community. 42 of the 85 are the same briefs indexed twice, and the second copy is a candidate to retire."],
 ["Community research entries", 3485, P4, "Background research behind the briefs. 648 of these are profiles of individual people, which do not belong in a staff knowledge base and are candidates to retire."],
 ["Cultural calendar entries", 569, P4, "Dates and observances that staff look up."],
 ["Disability Services Division policies", 274, P4, "Division-specific. The official source stays the authority, so these should link out and carry a review date."],
 ["County agencies, designated providers, community organizations and system connections", 202, P4, "Directories. Useful for lookup and easy to let go stale, so each needs an owner and a review date."],
 ["External references", 69, P4, "Links to outside sources that staff look up."],
 ["Equity data pages", 42, P4, "Data for lookup. Supports the data courses."],
 ["Curriculum, pathway and module pages from the current applications", 401, P5, "These describe the old structure. The new structure replaces them, so they should be rebuilt, not carried over."],
 ["Site and navigation pages from the current applications", 836, P5, "Pages of the old websites. The new application has its own pages."],
], [3.3, 0.7, 1.9, 3.7])
doc.save(out); print("ok", cnt, ntrack, multi, len(gaps_l), len(gaps_s))
