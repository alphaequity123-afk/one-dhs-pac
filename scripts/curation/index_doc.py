"""Plain factual index of everything an application's Ask searches. No tiers, no recommendations.
usage: index_doc.py <export.jsonl> <out.docx> <App name> [other-export.jsonl "Other app name"]"""
import json, re, sys, collections
from docx import Document
from docx.shared import Pt, RGBColor, Inches
from docx.enum.text import WD_BREAK

src, out, app = sys.argv[1], sys.argv[2], sys.argv[3]
other = sys.argv[4] if len(sys.argv) > 4 else None
other_name = sys.argv[5] if len(sys.argv) > 5 else ""
rows = [json.loads(l) for l in open(src)]
def key(r): return (r["type"], re.sub(r"\s+", " ", r["title"].lower()).strip())
other_keys = {key(json.loads(l)) for l in open(other)} if other else None
def only(r): return f"  [{app} only]" if other_keys is not None and key(r) not in other_keys else ""

def first(text, limit=230):
  t = re.sub(r"\s+", " ", (text or "")).strip()
  m = re.match(r"(.+?[.!?])(\s|$)", t)
  s = m.group(1) if m and len(m.group(1)) >= 40 else t
  if len(s) > limit: s = s[:limit].rsplit(" ", 1)[0] + "…"
  return s
def words(r): return len((r.get("text") or "").split())

doc = Document()
st = doc.styles["Normal"]; st.font.name = "Calibri"; st.font.size = Pt(10.5)
for s in doc.sections: s.left_margin = s.right_margin = Inches(0.8); s.top_margin = s.bottom_margin = Inches(0.8)
NAVY = RGBColor(0, 0x38, 0x65)
def H(text, level):
  h = doc.add_heading(text, level)
  for run in h.runs: run.font.color.rgb = NAVY
  return h
def P(text="", bold_prefix=None, italic=False, size=None, indent=None):
  p = doc.add_paragraph(); p.paragraph_format.space_after = Pt(2)
  if indent: p.paragraph_format.left_indent = Inches(indent)
  if bold_prefix: r = p.add_run(bold_prefix); r.bold = True
  r = p.add_run(text); r.italic = italic
  if size: r.font.size = Pt(size)
  return p

SERIES = [
 ("dc-s", "Staff track (course codes dc-s1 to dc-s100)", "Courses written for all staff."),
 ("dc-t", "Team track (dc-t1 to dc-t100)", "Courses about how teams work together."),
 ("dc-l", "Leader track (dc-l1 to dc-l100)", "Courses written for leaders and managers."),
 ("dc-i", "Intercultural track (dc-i1 to dc-i100)", "Courses on culture and intercultural skill."),
 ("div-f", "Diversity series, foundational (div-f)", ""), ("div-i", "Diversity series, intermediate (div-i)", ""), ("div-a", "Diversity series, advanced (div-a)", ""),
 ("ipe", "Intercultural practice and equity series (ipe)", ""), ("di", "Disability inclusion series (di)", ""), ("dsd", "Disability services practice series (dsd)", ""),
 ("sm", "Supervisor and manager series (sm)", ""), ("gc", "Leadership and growth series (gc)", ""), ("pi", "Program integrity series (pi)", ""),
 ("idi", "Intercultural development stages series (idi)", ""), ("cq", "Cultural intelligence (CQ) series (cq)", ""),
 ("ci", "Cultural intelligence by culture or country (cultural-intelligence-...)", "One course per culture, 14 lessons each."),
 ("ei", "Emotional intelligence series (ei)", ""), ("cv", "Cultural values series (cv)", ""), ("single", "Standalone courses", "Courses that are not part of a coded series."),
]
def series_of(slug):
  m = re.match(r"(dc-[stli]|div-[fia])\d", slug)
  if m: return m.group(1)
  if slug.startswith("cultural-intelligence-"): return "ci"
  m = re.match(r"(ipe|idi|cq|gc|sm|di|dsd|pi|ei|cv)-", slug)
  return m.group(1) if m else "single"
def num(slug):
  m = re.search(r"(\d+)", slug); return int(m.group(1)) if m else 0

courses = collections.OrderedDict(); rest = []
for r in rows:
  m = re.match(r"/courses/([^/#?]+)(/.*)?$", r["href"])
  if not m: rest.append(r); continue
  c = courses.setdefault(m.group(1), dict(slug=m.group(1), title=None, summary="", lessons=[], transcripts=0, words=0, row=None))
  c["words"] += words(r)
  if r["type"] == "public_media_transcript": c["transcripts"] += 1
  elif m.group(2): c["lessons"].append(r)
  else: c["title"], c["summary"], c["row"] = r["title"], r["summary"], r
for c in courses.values():
  if not c["title"]: c["title"] = (c["lessons"][0]["title"].split(": ")[0] if c["lessons"] else c["slug"])

# de-duplicate anything indexed twice
seen = set(); uniq = []
for r in rest:
  if r["id"] in seen: continue
  seen.add(r["id"]); uniq.append(r)
dups = len(rest) - len(uniq); rest = uniq
by_type = collections.defaultdict(list)
for r in rest: by_type[r["type"]].append(r)

doc.add_heading(f"{app}: full index of knowledge content", 0)
P(f"This is a plain list of everything the {app} application holds as knowledge content, taken from the application code. It lists what exists. It makes no recommendations.")
P(f"Totals: {len(rows):,} indexed items. {len(courses):,} courses containing {sum(len(c['lessons']) for c in courses.values()):,} lessons, and {len(rest):,} other items" + (f" ({dups} more are second copies of the same item)." if dups else "."))
if other_keys is not None: P(f"Items marked [{app} only] do not appear in {other_name} under the same title.", italic=True)

# ---------- Part 1
H("Part 1. Courses", 1)
groups = collections.defaultdict(list)
for c in courses.values(): groups[series_of(c["slug"])].append(c)
P("Course series in this part:", bold_prefix="")
for code, name, _ in SERIES:
  if groups.get(code): P(f"{name}: {len(groups[code])} courses, {sum(len(c['lessons']) for c in groups[code])} lessons", indent=0.25)
for code, name, note in SERIES:
  cs = groups.get(code)
  if not cs: continue
  H(f"{name} — {len(cs)} courses", 2)
  if note: P(note, italic=True)
  for c in sorted(cs, key=lambda c: (num(c["slug"]) if code != "single" and code != "ci" else 0, c["title"].lower())):
    n = num(c["slug"]) if code.startswith(("dc-", "div-", "ipe")) else None
    label = f"{code.split('-')[-1].upper() if code.startswith('dc-') else ''}{n} · " if n and code.startswith("dc-") else (f"{n} · " if n else "")
    P(f"  ({len(c['lessons'])} lessons, about {c['words']:,} words{', audio transcript' if c['transcripts'] else ''}){only(c['row']) if c['row'] else ''}", bold_prefix=f"{label}{c['title']}")
    if c["summary"]: P(first(c["summary"], 320), indent=0.25)
    if c["lessons"]:
      titles = [l["title"][len(c["title"]) + 2:] if l["title"].startswith(c["title"] + ": ") else l["title"] for l in c["lessons"]]
      P("Lessons: " + "; ".join(f"{i}. {t}" for i, t in enumerate(titles, 1)), indent=0.25, size=9.5)

# ---------- Part 2
H("Part 2. Everything else", 1)
def simple(title, types, describe=True, note=""):
  items = [r for t in types for r in by_type.pop(t, [])]
  if not items: return
  H(f"{title} — {len(items)} items", 2)
  if note: P(note, italic=True)
  for r in sorted(items, key=lambda r: r["title"].lower()):
    d = first(r["summary"] or r["text"], 200) if describe else ""
    if d.strip().lower().rstrip(".") == r["title"].strip().lower().rstrip("."): d = first(r["text"][len(r["title"]):], 200) if len(r.get("text") or "") > len(r["title"]) + 40 else ""
    P((" — " + d if d else "") + only(r), bold_prefix=r["title"], indent=0.1)

# Communities
briefs = by_type.pop("community_brief", []); research = by_type.pop("community_research", []); cal = by_type.pop("cultural_calendar", [])
if briefs or research:
  H(f"Minnesota communities — {len(briefs)} community briefs and {len(research):,} research entries", 2)
  P("Each community has one brief plus research entries: themed sections, organizations, institutions and profiles of named individuals.", italic=True)
  comm = collections.OrderedDict()
  for b in sorted(briefs, key=lambda r: r["title"].lower()): comm[b["href"].split("/")[-1]] = dict(brief=b, items=[])
  for r in research:
    k = r["href"].split("/")[-1].split("?")[0]; comm.setdefault(k, dict(brief=None, items=[]))["items"].append(r)
  for k, c in comm.items():
    title = c["brief"]["title"] if c["brief"] else k.replace("-", " ").title()
    H(title, 3)
    if c["brief"]: P(first(c["brief"]["summary"], 300) + f"  (brief: about {words(c['brief']):,} words){only(c['brief'])}")
    kinds = collections.defaultdict(list)
    for r in c["items"]:
      rest_id = r["id"][len("research-"):] if r["id"].startswith("research-") else r["id"]
      kind = "person" if re.search(r"-person-\d+$", rest_id) else "organization" if re.search(r"-organization-\d+$", rest_id) else "institution" if re.search(r"-institution-\d+$", rest_id) else "section"
      name = re.sub(r"^[^:]+:\s*", "", r["title"])
      if kind == "section":
        sec = re.sub(r"-\d+$", "", re.sub(r"^profile-", "", rest_id.split(k + "-", 1)[-1])).replace("-", " ")
        kinds["section"].append(sec.capitalize())
      else: kinds[kind].append(name)
    if kinds["section"]:
      cnt = collections.Counter(kinds["section"])
      P("; ".join(f"{s} ({n})" for s, n in cnt.items()), bold_prefix=f"Themed sections ({len(kinds['section'])} entries): ", indent=0.25, size=9.5)
    for kind, label in (("organization", "Organizations"), ("institution", "Institutions"), ("person", "Individuals profiled")):
      if kinds[kind]: P("; ".join(kinds[kind]), bold_prefix=f"{label} ({len(kinds[kind])}): ", indent=0.25, size=9.5)
if cal:
  H(f"Cultural calendar — {len(cal)} observances", 2)
  cg = collections.defaultdict(list)
  for r in cal:
    m = re.search(r"community=([^&]+)", r["href"]); cg[(m.group(1) if m else "general").replace("-", " ").title()].append(re.sub(r"^Cultural calendar:\s*", "", r["title"]))
  for k in sorted(cg): P("; ".join(cg[k]), bold_prefix=f"{k} ({len(cg[k])}): ", indent=0.1, size=9.5)

# Curricula grouped by page
cur = by_type.pop("curriculum", [])
if cur:
  H(f"Curricula (The Water We Swim In and self-directed learning) — {len(cur)} parts", 2)
  cg = collections.OrderedDict()
  for r in cur: cg.setdefault(r["href"].split("#")[0], []).append(r)
  for href, items in cg.items():
    P(f"  ({len(items)} parts, about {sum(words(i) for i in items):,} words) — {first(items[0]['summary'] or items[0]['text'], 180)}{only(items[0])}", bold_prefix=items[0]["title"], indent=0.1)
simple("CLAS curriculum and other lessons", ["learning_lesson"])
simple("Reading collection (book notes)", ["reading"])
simple("Disability services policies (policy summaries)", ["dsd_policy"])
simple("Staff library: practice notes", ["practice_note"]); simple("Staff library: job aids", ["job_aid"]); simple("Staff library: checklists", ["checklist"])
simple("Staff library: tools and question banks", ["tool", "question_bank"]); simple("Staff library: learning modules", ["learning_module"]); simple("Staff library: external references", ["external_reference"])
simple("Equity Director toolkit", ["public_director_toolkit", "public_director_toolkit_section", "public_director_toolkit_template"])
simple("Equity policy and framework pages", ["public_practice"]); simple("Equity data", ["equity_data"]); simple("Program foundation (charter and model)", ["program_framework"])
simple("Leadership learning", ["leadership_pathway", "leadership_learning"]); simple("Cultural intelligence hub", ["cultural_learning", "cultural_learning_lens"])
simple("Community outreach: organizations", ["community_organization"], describe=False); simple("Community outreach: county agencies", ["county_agency"], describe=False)
simple("Community outreach: designated providers", ["designated_provider"], describe=False); simple("Community outreach: how the system connects", ["system_connection"], describe=False)
simple("Community outreach: where to reach people", ["community_sources"])
simple("Program and site pages", ["program_destination", "public_guidance", "public_route_detail", "public_learning_hub", "learning_navigation", "theme_collection"], note="Pages of the application itself (About, Learn hubs, practice guides and so on).")
simple("Video and audio transcripts (outside courses)", ["public_media_transcript"], describe=False)
for t in sorted(by_type): simple(t.replace("_", " ").capitalize(), [t])
doc.save(out)
print("saved", out, len(courses), "courses", len(rest), "other")
