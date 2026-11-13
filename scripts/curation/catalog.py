import json, collections, hashlib, re, sys
sys.path.insert(0, __import__('os').path.dirname(__file__))
from tiers import suggest, F, I, A, REF, PAGE
from canon import plan, TIERS as LTIERS
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.utils import get_column_letter

src, out = sys.argv[1], sys.argv[2]
BASE = "https://one-dsd-people-access-culture-production-2454.up.railway.app"
COLL = {
 "course_lesson":"Courses","public_media_transcript":"Courses","community_research":"Minnesota communities",
 "community_brief":"Minnesota communities","cultural_calendar":"Cultural calendar","community_sources":"Community outreach",
 "community_organization":"Community outreach","county_agency":"Community outreach","designated_provider":"Community outreach",
 "system_connection":"Community outreach","dsd_policy":"Disability services policies","reading":"Reading collection",
 "curriculum":"Curricula (Water We Swim In, self-directed)","learning_lesson":"Curricula (CLAS and other lessons)",
 "program_destination":"Program pages","program_framework":"Program foundation","public_guidance":"Program pages",
 "public_route_detail":"Program pages","public_learning_hub":"Program pages","learning_navigation":"Program pages",
 "theme_collection":"Program pages","public_practice":"Equity policy and framework","equity_data":"Equity data",
 "public_director_toolkit":"Equity Director toolkit","public_director_toolkit_section":"Equity Director toolkit",
 "public_director_toolkit_template":"Equity Director toolkit","leadership_pathway":"Leadership learning",
 "leadership_learning":"Leadership learning","cultural_learning":"Cultural intelligence","cultural_learning_lens":"Cultural intelligence",
 "practice_note":"Staff library","checklist":"Staff library","job_aid":"Staff library","tool":"Staff library",
 "question_bank":"Staff library","learning_module":"Staff library","external_reference":"Staff library",
}
TYPE_LABEL = {k: k.replace("_"," ").capitalize() for k in COLL}

def parent(r):
  t, h, title = r["type"], r["href"], r["title"]
  if h.startswith("/courses/"): return title.split(": ")[0] if ": " in title else h.split("/")[2]
  if t in ("community_research","community_brief"): return title.split(":")[0]
  if t == "cultural_calendar":
    m = re.search(r"community=([^&]+)", h); return (m.group(1) if m else "all").replace("-"," ").title()
  if ": " in title and t not in ("dsd_policy",): return title.split(": ")[0]
  return h.split("#")[0].split("?")[0]

rows = [json.loads(l) for l in open(src)]
seen_id = collections.Counter(); seen_text = {}
items = []
for r in rows:
  text = (r.get("text") or "").strip()
  words = len(text.split())
  h = hashlib.sha1(re.sub(r"\s+"," ",text.lower()).encode()).hexdigest()
  seen_id[r["id"]] += 1
  dup = ""
  if seen_id[r["id"]] > 1: dup = "Same item indexed twice"
  elif h in seen_text and words > 30: dup = f"Same text as {seen_text[h]}"
  else: seen_text.setdefault(h, r["id"])
  srcs = "; ".join(sorted({s.get("url","") for s in (r.get("publicResearchSources") or []) if s.get("url")}))[:500]
  tier, outc, aud, course, conf, why = suggest(r)
  if dup: conf, why = "High", why + "; duplicate: suggest Exclude"
  items.append(dict(tier=tier, outc=outc, aud=aud, conf=conf, why=why, id=r["id"], title=r["title"], coll=COLL.get(r["type"], "Other"), parent=parent(r), type=TYPE_LABEL.get(r["type"], r["type"]),
    status=r.get("status",""), scope=r.get("scope",""), link=BASE + r["href"], src=srcs, words=words,
    passages=max(1, round(words/220)) if words else 0, dup=dup, summary=(r.get("summary") or "")[:400]))

wb = Workbook()
hdr_font = Font(bold=True, color="FFFFFF"); hdr_fill = PatternFill("solid", fgColor="003865")
def header(ws, cols, widths):
  ws.append(cols)
  for i,c in enumerate(cols,1):
    cell = ws.cell(1,i); cell.font = hdr_font; cell.fill = hdr_fill; cell.alignment = Alignment(wrap_text=True, vertical="top")
    ws.column_dimensions[get_column_letter(i)].width = widths[i-1]
  ws.freeze_panes = "A2"
def decision(ws, col, n):
  dv = DataValidation(type="list", formula1='"Keep,Eliminate"', allow_blank=True); ws.add_data_validation(dv)
  dv.add(f"{col}2:{col}{n+1}")

# Summary
ws = wb.active; ws.title = "Summary"
ws.append(["One DSD knowledge inventory: every item Ask searches today"]); ws["A1"].font = Font(bold=True, size=14)
ws.append([f"{len(items):,} items, {sum(i['words'] for i in items):,} words. Exported from the One DSD code on GitHub (main), same documents the live Ask indexes."])
ws.append(["How to use: on 'Decide by group' mark Keep or Eliminate, and change the tier if you disagree. A mark on 'All items' overrides its group. Tiers and outcomes are my suggestions for restructuring; the content itself is already approved."])
ws.append([])
start = ws.max_row + 1
header_row = ["Collection","Items","Words","Est. passages","Duplicates"]
ws.append(header_row)
for i in range(1,6):
  c = ws.cell(start, i); c.font = hdr_font; c.fill = hdr_fill
agg = collections.OrderedDict()
for it in items:
  a = agg.setdefault(it["coll"], [0,0,0,0]); a[0]+=1; a[1]+=it["words"]; a[2]+=it["passages"]; a[3]+= 1 if it["dup"] else 0
for k,v in sorted(agg.items(), key=lambda kv:-kv[1][0]): ws.append([k,*v])
ws.append(["Total", sum(v[0] for v in agg.values()), sum(v[1] for v in agg.values()), sum(v[2] for v in agg.values()), sum(v[3] for v in agg.values())])
ws.cell(ws.max_row,1).font = Font(bold=True)
for col,w in zip("ABCDE",[44,10,14,14,12]): ws.column_dimensions[col].width = w

ws.append([]); ws.append(["Suggested tier by collection (draft, for you to confirm)"]); ws.cell(ws.max_row,1).font = Font(bold=True, size=12)
TIERS=[F,I,A,REF,PAGE]; r0 = ws.max_row + 1
ws.append(["Collection", *TIERS, "Total"])
for i in range(1,8): c=ws.cell(r0,i); c.font=hdr_font; c.fill=hdr_fill; c.alignment=Alignment(wrap_text=True)
tx = collections.defaultdict(collections.Counter)
for it in items: tx[it["coll"]][it["tier"]]+=1
for k in sorted(tx, key=lambda k:-sum(tx[k].values())): ws.append([k,*[tx[k][t] for t in TIERS], sum(tx[k].values())])
ws.append(["Total",*[sum(tx[k][t] for k in tx) for t in TIERS], len(items)]); ws.cell(ws.max_row,1).font=Font(bold=True)
ws.append([]); ws.append(["Suggested logic-model outcome (draft)"]); ws.cell(ws.max_row,1).font = Font(bold=True, size=12)
r0 = ws.max_row + 1; ws.append(["Outcome","Items","Words"])
for i in range(1,4): c=ws.cell(r0,i); c.font=hdr_font; c.fill=hdr_fill
oc = collections.Counter(); ow = collections.Counter()
for it in items: oc[it["outc"]]+=1; ow[it["outc"]]+=it["words"]
for k,v in oc.most_common(): ws.append([k,v,ow[k]])
for col,w in zip("ABCDEFG",[44,14,14,14,18,22,10]): ws.column_dimensions[col].width = w

# Logic model
lm = wb.create_sheet("Logic model (draft)")
lm.column_dimensions["A"].width = 30; lm.column_dimensions["B"].width = 110
for row in [
 ("Draft logic model for the new One DHS knowledge base",""),
 ("",""),
 ("Inputs","Reference material people look things up in: policies and statutes, agencies and providers, equity data, community briefs and research, the cultural calendar. Not sequenced as learning; Ask cites it."),
 ("Activities","Learning (courses, curricula, readings) and practice tools (job aids, checklists, templates, toolkits)."),
 ("Short-term outcome: Foundational","Staff KNOW: shared language, the DHS equity policy, why it matters, basic disability, cultural and access concepts."),
 ("Intermediate outcome: Intermediate","Staff DO: apply access, language, inclusion and equity practices in daily work and on their teams."),
 ("Long-term outcome: Advanced","Leaders LEAD: coach others, make equitable policy, budget, data and workforce decisions, and change systems."),
 ("Impact","Equitable access and outcomes for the people DHS serves, and an inclusive workplace culture."),
 ("",""),
 ("Outcome areas used in the sheet","Shared understanding of equity, policy and key terms; Disability inclusion and rights; Intercultural competence and community knowledge; Language access and accessible communication; Inclusive team culture and belonging; Equitable workforce practices; Equity in policy, programs, budget and data; Leading equity and systems change; Community partnership and engagement."),
 ("Audience is separate from tier","A staff member can take Advanced material, and a leader still needs Foundational material. Audience (All staff, Teams, Supervisors and managers, Leaders) is its own column."),
 ("How tiers were suggested","Rules, not guesses: course codes where they exist (dc-s staff, dc-t team, dc-l leader, div-f/i/a, numbered ipe and dc-i series), then item type, then title words. Each row has a one-line reason."),
]:
  lm.append(list(row))
lm["A1"].font = Font(bold=True, size=14)
for r in range(3, lm.max_row+1): lm.cell(r,1).font = Font(bold=True); lm.cell(r,2).alignment = Alignment(wrap_text=True, vertical="top")

# Groups
wg = wb.create_sheet("Decide by group")
groups = collections.OrderedDict()
for it in items:
  g = groups.setdefault((it["coll"], it["parent"]), dict(n=0, words=0, dup=0, link=it["link"], types=collections.Counter(), tier=collections.Counter(), outc=collections.Counter(), aud=it["aud"], conf=it["conf"], why=it["why"]))
  g["tier"][it["tier"]]+=1; g["outc"][it["outc"]]+=1
  g["n"]+=1; g["words"]+=it["words"]; g["dup"]+= 1 if it["dup"] else 0; g["types"][it["type"]]+=1
header(wg, ["Collection","Group (course, community, page...)","Items","Words","Duplicates","Suggested tier (confirm)","Suggested outcome (confirm)","Suggested audience","Reason","Item types","Example link","Decision","New tier (yours)","Notes"], [26,46,7,9,10,20,34,20,44,30,44,11,16,30])
for (c,p),g in sorted(groups.items(), key=lambda kv:(kv[0][0], kv[0][1].lower())):
  wg.append([c,p,g["n"],g["words"],g["dup"],g["tier"].most_common(1)[0][0],g["outc"].most_common(1)[0][0],g["aud"],g["why"],", ".join(f"{t} ({n})" for t,n in g["types"].most_common()),g["link"],"","",""])
decision(wg, "L", len(groups)); wg.auto_filter.ref = wg.dimensions
tv = DataValidation(type="list", formula1='"Foundational,Intermediate,Advanced,Reference"', allow_blank=True); wg.add_data_validation(tv); tv.add(f"M2:M{len(groups)+1}")

# Items
wi = wb.create_sheet("All items")
header(wi, ["ID","Title","Collection","Group","Type","Suggested tier (confirm)","Suggested outcome (confirm)","Suggested audience","Reason","Status","Scope","Live link","Source links","Words","Est. passages","Duplicate","Summary","Decision","Notes"],
       [28,50,26,34,20,20,34,20,40,10,10,46,30,8,10,24,60,11,30])
for it in items:
  wi.append([it["id"],it["title"],it["coll"],it["parent"],it["type"],it["tier"],it["outc"],it["aud"],it["why"],it["status"],it["scope"],it["link"],it["src"],it["words"],it["passages"],it["dup"],it["summary"],"",""])
decision(wi, "R", len(items)); wi.auto_filter.ref = wi.dimensions
# Pathway builder: one row per course, grouped by outcome and tier
wp = wb.create_sheet("Pathway builder", 2)
header(wp, ["Outcome area","Tier","Course","Series","Topic","Recommendation","Fold into","Lessons","Words","Audience","Course link","Your decision","Order in pathway","Notes"], [34,13,50,10,32,34,44,8,9,18,46,14,10,30])
course_titles = {}
for r in rows:
  m = re.fullmatch(r"/courses/([^/#?]+)", r["href"])
  if m and r["type"] != "public_media_transcript": course_titles.setdefault(m.group(1), r["title"])
courses = collections.OrderedDict()
for it in items:
  if "/courses/" not in it["link"]: continue
  slug = it["link"].split("/courses/")[1].split("/")[0]
  c = courses.setdefault(slug, dict(out=it["outc"], tier=it["tier"], title=course_titles.get(slug, it["parent"]), n=0, words=0, aud=it["aud"], link=BASE+"/courses/"+slug))
  c["n"]+=1; c["words"]+=it["words"]
TO = {"Foundational":0,"Intermediate":1,"Advanced":2}
for slug,c in courses.items():
  sm_ = re.match(r"(dc-[stli]|div-[fia])\d|(ipe|idi|cq|gc|sm|di|dsd|pi|ei)-", slug); c["series"] = (sm_.group(1) or sm_.group(2)) if sm_ else "single"
  if slug.startswith("cultural-intelligence-"): c["series"] = "ci-culture"
  c["slug"] = slug
P = plan(list(courses.values()))
for slug,c in sorted(courses.items(), key=lambda kv:(kv[1]["out"], TO.get(kv[1]["tier"],3), kv[0])):
  topic, rec, target = P[slug]
  wp.append([c["out"],c["tier"],c["title"],c["series"],topic,rec,target,c["n"],c["words"],c["aud"],c["link"],"","",""])
json.dump([dict(slug=s, title=c["title"], tier=c["tier"], out=c["out"], series=c["series"], words=c["words"], n=c["n"], topic=P[s][0], rec=P[s][1], target=P[s][2]) for s,c in courses.items()], open(out.rsplit("/",1)[0] + "/../../tmp-courses.json" if False else "courses-plan.json", "w"))
dv = DataValidation(type="list", formula1='"Keep,Fold,Eliminate,Move to Reference"', allow_blank=True); wp.add_data_validation(dv); dv.add(f"L2:L{len(courses)+1}")
wp.auto_filter.ref = wp.dimensions

# Proposed pathways: what remains after folding, by outcome area and tier
wq = wb.create_sheet("Proposed pathways", 2)
wq.append(["Proposed pathway structure (draft): kept courses by outcome area and tier, after folding overlaps"]); wq["A1"].font = Font(bold=True, size=13)
wq.append(["Each cell is one pathway. Courses fold into the backbone course named on the Pathway builder tab, so their unique material moves with them."])
wq.append([])
hr = wq.max_row + 1
wq.append(["Outcome area", "Foundational", "Intermediate", "Advanced", "Total kept", "Folded in", "Moved to Reference"])
for i in range(1,8): cc=wq.cell(hr,i); cc.font=hdr_font; cc.fill=hdr_fill; cc.alignment=Alignment(wrap_text=True)
cells = collections.defaultdict(lambda: collections.defaultdict(list)); folded = collections.Counter(); moved = collections.Counter()
for slug, c in courses.items():
  rec = P[slug][1]
  if rec.startswith("Keep"): cells[c["out"]][c["tier"]].append(c)
  elif rec.startswith("Fold"): folded[c["out"]] += 1
  else: moved[c["out"]] += 1
for o in sorted(set(cells) | set(folded) | set(moved)):
  wq.append([o, len(cells[o]["Foundational"]), len(cells[o]["Intermediate"]), len(cells[o]["Advanced"]), sum(len(v) for v in cells[o].values()), folded[o], moved[o]])
wq.append(["Total", *[sum(len(cells[o][t]) for o in cells) for t in ["Foundational","Intermediate","Advanced"]], sum(len(v) for o in cells for v in cells[o].values()), sum(folded.values()), sum(moved.values())])
wq.cell(wq.max_row,1).font = Font(bold=True)
wq.append([])
hr = wq.max_row + 1
wq.append(["Outcome area", "Tier", "Order", "Course", "Series", "Lessons", "Audience"])
for i in range(1,8): cc=wq.cell(hr,i); cc.font=hdr_font; cc.fill=hdr_fill
def order_key(c):
  m = re.search(r"(\d+)", c["slug"]); return (["dc-s","div-f","ipe","dc-t","div-i","dc-i","di","dsd","dc-l","div-a","sm","gc","pi","single","ei","idi","cq"].index(c["series"]) if c["series"] in ["dc-s","div-f","ipe","dc-t","div-i","dc-i","di","dsd","dc-l","div-a","sm","gc","pi","single","ei","idi","cq"] else 99, int(m.group(1)) if m else 0)
for o in sorted(cells):
  for t in ["Foundational","Intermediate","Advanced"]:
    for i, c in enumerate(sorted(cells[o][t], key=order_key), 1):
      wq.append([o, t, i, c["title"], c["series"], c["n"], c["aud"]])
for col, w in zip("ABCDEFG", [44, 14, 12, 60, 10, 9, 22]): wq.column_dimensions[col].width = w
wq.freeze_panes = "A5"
OUTCOME_ID = {"Shared understanding of equity, policy and key terms":"shared-understanding","Disability inclusion and rights":"disability-inclusion","Intercultural competence and community knowledge":"intercultural","Language access and accessible communication":"language-access","Inclusive team culture and belonging":"team-culture","Equitable workforce practices":"workforce","Equity in policy, programs, budget and data":"policy-data","Leading equity and systems change":"leading-change","Community partnership and engagement":"partnership"}
TIER_ID = {F:"foundational", I:"intermediate", A:"advanced", REF:"reference", PAGE:None}
cls = []
for r, it in zip(rows, items):
  slug = r["href"].split("/courses/")[1].split("/")[0].split("#")[0] if r["href"].startswith("/courses/") else None
  cls.append(dict(id=r["id"], type=r["type"], href=r["href"], tier=TIER_ID.get(it["tier"]), outcome=OUTCOME_ID.get(it["outc"]), audience=it["aud"], collection=it["coll"], group=it["parent"], duplicate=bool(it["dup"]),
    course=slug, course_recommendation=P[slug][1] if slug in P else None, course_target=P[slug][2] if slug in P else None, course_title=courses[slug]["title"] if slug in courses else None))
import os
json.dump(cls, open(os.environ.get("CLASSIFICATION_OUT", "classification.json"), "w"))
wb.save(out)
print(len(items), len(groups)); print({t:sum(1 for i in items if i['tier']==t) for t in [F,I,A,REF,PAGE]}); 
