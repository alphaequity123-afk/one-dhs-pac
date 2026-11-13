import sys, json, re, collections, os
sys.path.insert(0, os.path.dirname(__file__))
from spine import build, C
from docx import Document
from docx.shared import Pt, RGBColor, Inches
from docx.enum.section import WD_ORIENT
out = sys.argv[1]
DSD = "/home/claude/one-dsd-people-access-culture/"
rows, topic_of, _, _ = build()
bySlug = {c["slug"]: c for c in C}
books = json.load(open(DSD + "lib/content/reading-collection.json"))
links = json.load(open(DSD + "lib/content/reading-links.json"))["rows"]
SECT = {}
src = open(DSD + "lib/content/reading-collection.ts").read()
m = re.search(r"\[\s*((?:'[^']+',?\s*)+)\]", src)
names = re.findall(r"'([^']+)'", m.group(1)) if m else []
bl = collections.defaultdict(list)
for b, target, kind, _, why in links:
  if target.startswith("course-") and target[7:] in bySlug: bl[b].append((bySlug[target[7:]], why))
RANK = {"dc-s":0,"dc-t":1,"dc-l":1,"dc-i":1}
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
def first(text, n=2):
  s = re.split(r"(?<=[.!?])\s+", " ".join(text) if isinstance(text, list) else text)
  return " ".join(s[:n])
doc.add_heading("One DHS People, Access and Culture: books and media matched to courses", 0)
P("Draft for Gary Banks to decide from. Nothing has been imported, removed, merged or rewritten.", True)
P(f"Part 1 lists all {len(books)} recommended books with a description, the topic and level each one supports, and the courses it fits best. Part 2 lists every recording, video, slide deck and companion document found in the repositories, with what it supports. Part 3 says plainly what could not be reached.")
H("What I found", 1)
B(f"The books are already connected to courses. The One DSD repository holds 1,961 written connections between a book and a course or resource, each with a one-sentence reason. {len(bl)} of the {len(books)} books connect to at least one course. I used those connections here instead of inventing new ones.")
B("There is a complete 72-deck slide curriculum already organized as 24 Foundational, 24 Intermediate and 24 Advanced decks. It is the closest thing in the existing material to the level structure you described, and it covers the same topics as the four tracks. It deserves a decision of its own: use it as the pattern for the recommended starting points, or keep it as a separate self-directed set.")
B("Three short video curricula exist with captions and transcripts: the National CLAS Standards (9 lessons), Equity in everyday decisions (8 lessons) and Intercultural understanding in everyday work (7 lessons).")
B("The Water We Swim In is a six-module podcast series on Minnesota's majority culture, with a companion episode. It supports the Intercultural track directly.")
H("Part 1. Recommended books", 1)
P("Level is the level of the courses a book is connected to most often. Books are grouped the way the current reading collection groups them.")
tiers = collections.Counter()
for s in sorted({b["section"] for b in books}):
  group = [b for b in books if b["section"] == s]
  H(f"{names[s-1] if s-1 < len(names) else 'Section ' + str(s)} ({len(group)} books)", 2)
  data = []
  for b in sorted(group, key=lambda b: b["number"]):
    ls = bl.get(b["id"], [])
    tc = collections.Counter(c["tier"] for c, _ in ls); tp = collections.Counter(topic_of[c["slug"]] for c, _ in ls)
    tier = tc.most_common(1)[0][0] if tc else "Not yet connected"; tiers[tier] += 1
    topic = tp.most_common(1)[0][0] if tp else ""
    seen = set(); top = []
    for c, why in sorted(ls, key=lambda x: (RANK.get(x[0]["series"], 2), x[0]["title"])):
      if c["title"] in seen: continue
      seen.add(c["title"]); top.append(c["title"])
      if len(top) == 3: break
    more = len({c["title"] for c, _ in ls}) - len(top)
    data.append([f"{b['title']}\n{b['authors']}", first(b["overview"]), topic, tier, "\n".join(top) + (f"\nand {more} more" if more > 0 else "")])
  table(["Book and author", "Description", "Topic it supports", "Level", "Courses it fits best"], data, [1.9, 3.4, 1.5, 0.9, 2.1])
H("Part 2. Media", 1)
P("Every item below was found by name in the One DSD repository. The level and the course are my proposals.")
def T(title, intro, head, data, widths):
  H(title, 2); P(intro); table(head, data, widths)
cl = json.load(open(DSD + "lib/content/clas-curriculum.json")); eq = json.load(open(DSD + "lib/content/equity-everyday-decisions.json")); ic = json.load(open(DSD + "lib/content/intercultural-curriculum.json")); wa = json.load(open(DSD + "lib/content/water-we-swim-in.json"))
T("Podcasts", "Two long-form recordings with transcripts, chapter navigation and passage search.", ["Recording", "Length", "Supports", "Level"], [
  ["DHS equity policy and toolkit", "46 minutes, 48 seconds", "Program purpose, the DHS Equity Policy and Executive Order 23-12; DHS Equity Analysis Toolkit course", "Foundational"],
  ["Fair access in public service: the rules we inherit", "15 minutes, 43 seconds", "How systems and neutral rules create unequal outcomes; How systems create unequal outcomes (Staff track)", "Foundational"]], [3.2, 1.5, 4.0, 1.1])
T("The Water We Swim In (podcast series)", "Six 20-minute modules and a companion episode on Minnesota's majority culture as a culture. Each has captions.", ["Module", "Supports", "Level"],
  [[f"{m['number']}. {m['title']}", "What culture is and your own cultural identity; European American cultures and the mainstream default (Intercultural track)", "Foundational"] for m in wa["modules"]] + [["Companion episode", "Same topic", "Foundational"]], [3.4, 5.2, 1.2])
T("National CLAS Standards: putting equity into your work (video and audio walkthrough)", "Nine lessons. Each has a video, an audio walkthrough, captions and a transcript.", ["Lesson", "Supports", "Level"],
  [[f"{m['id']}. {m['title']}", "Language access, interpreters and translation; The National CLAS Standards (Intercultural track)", "Intermediate"] for m in cl["modules"]], [3.4, 5.2, 1.2])
T("Equity in everyday decisions (video)", "Eight lessons that walk through an equity analysis of an ordinary decision. Each has a video, captions and a transcript.", ["Lesson", "Supports", "Level"],
  [[f"{m['id']}. {m['title']}", "Equity lens and equity analysis of policy; Using an equity lens in your work (Staff track); DHS Equity Analysis Toolkit", "Intermediate"] for m in eq["modules"]], [3.4, 5.2, 1.2])
T("Intercultural understanding in everyday work (video)", "Seven lessons. Each has a video, captions and a transcript.", ["Lesson", "Supports", "Level"],
  [[f"{m['id']}. {m['title']}", "Cultural humility and curiosity; Cultural humility in public service (Staff track)", "Foundational"] for m in ic["modules"]], [3.4, 5.2, 1.2])
pods = [("di-accommodations-and-interactive-process","Accommodations and Interactive Problem-Solving"),("dsd-03-self-direction-independent-living","Self-Direction and Independent Living"),("ipe-18-cross-division-coordination","Cross-Division Coordination"),("pi-protecting-program-without-harm","Protecting the Program Without Becoming the Harm"),("cv-decisions-and-services","Cultural Values in Decisions, Services, and Team Practice"),("cv-understanding-your-lens","Cultural Values: Understanding Your Own Lens"),("ei-conversations-and-leadership","Emotional Intelligence in Conversations, Teams, and Leadership"),("ei-understanding-emotions","Emotional Intelligence: Understanding Emotions and Choosing a Response")]
T("Course podcasts", "Eight course-length podcast episodes, each made for one course and captioned.", ["Episode for the course", "Topic", "Level"],
  [[t, topic_of.get(s, ""), bySlug[s]["tier"] if s in bySlug else ""] for s, t in pods], [4.2, 4.4, 1.2])
T("Explainer and guide videos", "Short videos that explain how the program works. These belong to the application more than to a course.", ["Video", "Supports"], [
  ["How the program works", "Program orientation"], ["Learning journey", "Program orientation"], ["Program charter", "Program orientation"], ["Core fifteen", "Program orientation"],
  ["Community briefs", "Using Community Briefs Well (Leadership and growth series); Minnesota communities"], ["Equity pause", "Bias in everyday decisions"], ["Decision depth", "Equity lens and equity analysis of policy"], ["Draft review", "Equity lens and equity analysis of policy"], ["Right person", "Your role in equity and where to get help"],
  ["Equity toolkit worked example", "DHS Equity Analysis Toolkit"], ["Equity outcome map", "Equity data, disparities and measurement"], ["Equity in practice", "Program orientation"],
  ["End-user guide (three videos, including the 2026 welcome)", "Program orientation. Describes the current application, so it would need to be remade for the new one."],
  ["Practice scenes: Accessible meeting, Community follow-up, North crossing", "Accessible meetings and events; Community engagement and designing with people"]], [4.2, 5.6])
T("Short audio", "Recordings used inside lessons.", ["Group", "Items", "Supports"], [
  ["Spoken course introductions", 44, "One spoken introduction for each of the earlier standalone courses, such as Sourcing and Outreach or Working with an Interpreter. They stay with their course."],
  ["Listening scenes", 14, "Short scenes for practice: two conflict styles, an interpreter before, during and after a conversation, pacing, a first contact handled two ways, a document packet, and a stay interview. They support Conflict across cultures, Language access, and Retention."],
  ["Audio discussions and explainers", 22, "Opening, explainer and check-in recordings for the slide decks on policy and legislative analysis, evidence, equity goals, structural racism and anti-racism."]], [2.6, 0.7, 6.5])
decks = sorted(f for f in os.listdir(DSD + "public/learning/self-directed/courses") if f.endswith(".pptx"))
KW = [("policy|legislative|rules","Equity lens and equity analysis of policy"),("budget|rates|contract","Budget, rates, grants and contracts"),("data|evidence|dispar|logic model|evaluat|research","Equity data, disparities and measurement"),("clas|language access","Language access, interpreters and translation"),("plain language|public information","Plain language"),("accessib|usable","Accessible documents and digital accessibility"),("microaggress","Microaggressions and how to respond"),("bias","Bias in everyday decisions"),("privilege|racial advantage","Privilege, class and unearned advantage"),("intersection|overlapping","Intersectionality"),("humility","Cultural humility and curiosity"),("communicat|misunderstand|dialogue","Intercultural communication"),("intercultural|cultural identity","Intercultural development (the continuum from Denial to Adaptation)"),("person-centered|choice|self-direction","Person-centered practice and informed choice"),("disability|neuroinclusive","Models of disability and ableism"),("brief","Minnesota communities"),("community|partnership","Community engagement and designing with people"),("recruit|selection","Hiring and selection"),("onboarding","Onboarding"),("mentoring|development","Mentoring, career growth and coaching"),("life cycle|retention|feedback","Retention, age and the employee life cycle"),("belonging|identity","Belonging"),("psychological safety|culture, harm","Trust and psychological safety"),("supervision","Leading multicultural and multilingual teams"),("learning culture|coaching|goals","Building a learning culture"),("systemic|routine rules","How systems and neutral rules create unequal outcomes"),("equity lens|toolkit|options|barriers|complaints","Equity lens and equity analysis of policy")]
LV = {"F":"Foundational","I":"Intermediate","A":"Advanced"}
dd = []
for f in sorted(decks, key=lambda f: ("FIA".index(re.search(r"- ([FIA])\d", f).group(1)), f)):
  m = re.match(r"One DSD - ([FIA])(\d+) - (.*)\.pptx", f); t = m.group(3)
  topic = next((n for rx, n in KW if re.search(rx, t.lower())), "")
  dd.append([f"{m.group(1)}{m.group(2)}", t, LV[m.group(1)], topic])
T("Self-directed slide curriculum (72 decks)", "24 Foundational, 24 Intermediate and 24 Advanced decks. 57 of them have transcripts in the knowledge base today.", ["Code", "Deck", "Level", "Topic it supports"], dd, [0.6, 4.6, 1.1, 3.5])
T("Training companions and working documents", "Documents offered for download.", ["Document", "Supports"], [
  ["Facilitator Guide", "Building a learning culture"], ["Learning Glossary", "Equity, equality and core terms"], ["Intercultural Competence in Practice", "Intercultural development"], ["Unconscious Bias in Everyday Decisions", "Bias in everyday decisions"], ["Understanding White Privilege", "Privilege, class and unearned advantage"],
  ["Equity review tools (five documents)", "Equity lens and equity analysis of policy"], ["Engagement documents (four) and one community outreach document", "Community engagement and designing with people"], ["One DSD planning documents (three)", "Division planning. Reference for the division."]], [4.2, 5.6])
H("Part 3. What I could not reach", 1)
B("The recordings themselves. The repository stores audio, video and slide files in large-file storage, and this workspace holds only their names, captions and transcripts. That was enough to list and match them. The files can be pulled when the build starts, so nothing is lost.")
B("Read-aloud audio for lessons and the leadership style videos. The documentation says these live on the Railway storage volume of the live application, not in the repository. I did not touch the live service, so I cannot list them by title.")
B("Media uploaded through the owner workspace. Those files are stored in the live database. I did not read the live database.")
B("The 25 “watch more” videos that appear only in One DHS. They are links to outside videos. They are listed by title in the One DHS full index.")
B("The live Railway site itself, which this workspace cannot open. Everything here comes from the repositories.")
doc.save(out); print("ok", len(bl), tiers, sum(1 for d in dd if not d[3]), names)
