import sys, os, re, json, collections
sys.path.insert(0, os.path.dirname(__file__))
from spine import C, num, build
from align import load, CN, M, A1, A2
from priority import rate
from blocks import block
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment
out = sys.argv[1]
rows, res = load(); _, topic_of, _, _ = build()
FAM = {1:"Executive leadership",2:"Managers and directors",3:"Supervisors",4:"Policy and program professionals",5:"Licensing, investigations and program integrity",6:"Eligibility and direct public service",7:"Data, research and evaluation",8:"Finance, contracts and grants",9:"Enterprise professional services",10:"Administrative and technical support"}
SERF = {"dc-l":[2,3],"sm":[3],"gc":[2,3],"pi":[5,2],"dsd":[4],"ipe":[4],"di":[4,3]}
TOPF = [("Equity data",[7]),("Budget, rates",[8]),("Hiring|Onboarding|Performance|Retention|Mentoring",[3,9]),("Accessible documents|Plain language",[10,9]),("Language access|Accessible everyday|Disability language",[6]),("Fair oversight",[5]),("Equity lens|Designing programs",[4]),("Leading equity|Leading change",[1,2]),("Community engagement|Partnership with",[4]),("Protected classes|Respectful workplace",[9])]
SERN = {"dc-s":"Staff track","dc-t":"Team track","dc-l":"Leader track","dc-i":"Intercultural track","div-f":"Diversity concepts","div-i":"Diversity concepts","div-a":"Diversity concepts","ipe":"Intercultural practice and equity","di":"Disability inclusion","dsd":"Disability services practice","sm":"Supervisor and manager","gc":"Leadership and growth","pi":"Program integrity","idi":"Intercultural development stages","cq":"Cultural intelligence (CQ)","ci-culture":"Culture by country","ei":"Emotional intelligence","single":"Standalone"}
MMBL = {"Foundational":"In progress","Intermediate":"Proficient","Advanced":"Expert"}
def fams(series, topic):
  f = list(SERF.get(series, []))
  for rx, add in TOPF:
    if re.search(rx, topic): f += [x for x in add if x not in f]
  base = "All job families" if series not in SERF else ""
  names = "; ".join(FAM[x] for x in f)
  return (base + (". Most relevant to: " + names if names else "")) if base else names
wb = openpyxl.Workbook(); ws = wb.active; ws.title = "Courses"
HEAD = ["Title", "Block ID", "Block", "Kind", "Series", "Sequence in series", "Level", "MMB level (equivalent)", "Topic", "MMB competency", "Named skill", "Alignment finding", "Priority rating", "Job families (draft)", "Your change"]
def sheet(ws, data, widths):
  ws.append(HEAD)
  for c in ws[1]: c.font = Font(bold=True, color="FFFFFF"); c.fill = PatternFill("solid", fgColor="003865"); c.alignment = Alignment(wrap_text=True, vertical="top")
  for d in data: ws.append(d)
  for i, w in enumerate(widths): ws.column_dimensions[openpyxl.utils.get_column_letter(i + 1)].width = w
  ws.freeze_panes = "B2"; ws.auto_filter.ref = ws.dimensions
order = list(SERN)
data = []
for c in sorted(C, key=lambda c: (order.index(c["series"]), num(c["slug"]), c["title"])):
  r = res[c["slug"]]
  data.append([c["title"], *block(c), "Course", SERN[c["series"]], num(c["slug"]) or "", c["tier"], MMBL[c["tier"]], r["topic"], CN.get(r["comp"], "None"), r["skill"], r["cat"], rate(c)[0], fams(c["series"], r["topic"]), ""])
W = [48, 22, 44, 10, 26, 9, 14, 14, 42, 28, 34, 24, 26, 60, 20]
sheet(ws, data, W)
# decks
DSD = "/home/claude/one-dsd-people-access-culture/public/learning/self-directed/courses"
KW = [("policy|legislative|organizational rules","Equity lens and equity analysis of policy"),("budget|rates|contract","Budget, rates, grants and contracts"),("automated|data|evidence|dispar|logic model|evaluat|research|findings","Equity data, disparities and measurement"),("clas|language access","Language access, interpreters and translation"),("plain language|public information","Plain language"),("accessib|usable","Accessible documents and digital accessibility"),("microaggress","Microaggressions and how to respond"),("bias","Bias in everyday decisions"),("privilege|racial advantage","Privilege, class and unearned advantage"),("intersection|overlapping","Intersectionality"),("humility","Cultural humility and curiosity"),("communicat|misunderstand|dialogue","Intercultural communication"),("intercultural|cultural identity","Intercultural development (the continuum from Denial to Adaptation)"),("person-centered|choice|self-direction|personal choice","Person-centered practice and informed choice"),("neuroinclusive","Specific disability communities (non-apparent, Deaf, blind, mental health, neurodiversity, brain injury)"),("disability","Models of disability and ableism"),("brief","Minnesota communities"),("community|partnership","Community engagement and designing with people"),("recruit|selection","Hiring and selection"),("onboarding","Onboarding"),("mentoring|development","Mentoring, career growth and coaching"),("life cycle|retention|feedback","Retention, age and the employee life cycle"),("belonging|identity","Belonging"),("psychological safety|culture, harm","Trust and psychological safety"),("supervision","Leading multicultural and multilingual teams"),("learning culture|coaching|equity goals","Building a learning culture"),("systemic|routine rules","How systems and neutral rules create unequal outcomes"),("equity lens|toolkit|options|barriers|complaints|knowledge shapes","Equity lens and equity analysis of policy")]
LV = {"F":"Foundational","I":"Intermediate","A":"Advanced"}
dd = []; decks = []
for f in sorted(os.listdir(DSD)):
  m = re.match(r"One DSD - ([FIA])(\d+) - (.*)\.pptx", f)
  if not m: continue
  t = m.group(3); topic = next((n for rx, n in KW if re.search(rx, t.lower())), None); assert topic, t
  comp, skill, s = M[topic]; lvl = LV[m.group(1)]
  decks.append(dict(code=m.group(1) + m.group(2), title=t, level=lvl, topic=topic, comp=CN[comp], skill=skill))
decks.sort(key=lambda d: ("FIA".index(d["code"][0]), d["code"]))
for d in decks:
  dd.append([d["title"], "decks-" + d["level"].lower(), "Self-directed slide curriculum: " + d["level"], "Slide deck", "Self-directed curriculum", d["code"], d["level"], MMBL[d["level"]], d["topic"], d["comp"], d["skill"], "Not yet read. The slide files are in large-file storage. Alignment judged on title only.", "", fams("deck", d["topic"]), ""])
sheet(wb.create_sheet("Slide decks (72)"), dd, W)
ms = wb.create_sheet("Miscellaneous (A to Z)")
sheet(ms, sorted([d for d in data if d[1] == "miscellaneous"], key=lambda d: d[0].lower()), W)
bs = wb.create_sheet("Blocks")
bs.append(["Block ID", "Block", "Courses or decks"])
bc = collections.OrderedDict()
for d in data + dd: bc.setdefault((d[1], d[2]), 0); bc[(d[1], d[2])] += 1
for (i, n), v in bc.items(): bs.append([i, n, v])
for c in bs[1]: c.font = Font(bold=True)
bs.column_dimensions["A"].width = 28; bs.column_dimensions["B"].width = 60; bs.column_dimensions["C"].width = 18
k = wb.create_sheet("How to read this")
for line in ["One DHS People, Access and Culture: one classification for Ask (draft for Gary Banks)", "", "Every course and every slide deck carries the same tags: level, topic, MMB competency and named skill, alignment finding, priority rating and job families.", "Ask will use these tags to rank passages for the person's job family and to suggest a starting point and a next step.",
 "", "Level: Foundational, Intermediate or Advanced. Learners will see levels, as you decided. The MMB equivalent (in progress, proficient, expert) is shown beside it until you choose which names to use.",
 "Block: the self-contained collection a course belongs to. Every course is in exactly one block. Courses with no clear link to a core competency are in the Miscellaneous block, listed A to Z on their own sheet.", "Topic: one of the 72 topics in the topic spine.", "MMB competency and named skill: from MMB's leader competency model, its Leading with DEAI topics and the class specifications read so far.",
 "Alignment finding: from the alignment document.", "Priority rating: from the topic spine and priority document.",
 "Job families (draft): the ten families proposed in the workforce research. These are first tags. They become firm when DHS Human Resources provides counts by job class.",
 "Your change: write any correction here. Nothing has been imported.", "", "Sequence in series is the course's number in its track, which gives Ask the order to suggest."]: k.append([line])
k.column_dimensions["A"].width = 150; k["A1"].font = Font(bold=True, size=13)
wb.save(out)
json.dump(decks, open(os.path.dirname(__file__) + "/../decks.json", "w"), indent=1)
print("ok", len(data), len(dd), collections.Counter(d["comp"] for d in decks), collections.Counter(d["topic"] for d in decks).most_common(6))
