"""Write one manifest per block to data/blocks, plus the shared taxonomy. Run from anywhere:
   python3 scripts/curation/manifests.py <out-dir> <one-dsd-repo>"""
import sys, os, re, json, collections
sys.path.insert(0, os.path.dirname(__file__))
from spine import C, num, build
from align import load, COMPS, M
from priority import rate, P1, P2, P3, P4, P5
from blocks import all_blocks, block
out, DSD = sys.argv[1], sys.argv[2].rstrip("/") + "/"
os.makedirs(out, exist_ok=True)
rows, res = load(); _, topic_of, _, _ = build()
slugify = lambda t: re.sub(r"[^a-z0-9]+", "-", t.lower()).strip("-")[:70]
OUT = {"Shared understanding of equity, policy and key terms":"shared-understanding","Disability inclusion and rights":"disability-inclusion","Intercultural competence and community knowledge":"intercultural","Language access and accessible communication":"language-access","Inclusive team culture and belonging":"team-culture","Equitable workforce practices":"workforce","Equity in policy, programs, budget and data":"policy-data","Leading equity and systems change":"leading-change","Community partnership and engagement":"partnership"}
topics = [dict(id=slugify(n), title=n, outcome_area_id=OUT[d], sort=i) for i, (d, n, _, _) in enumerate(rows)]
TID = {t["title"]: t["id"] for t in topics}
CID = {"LS":"leading-self","LO":"leading-others","LG":"leading-organization","LX":"leading-outside","GW":"getting-work-done","DE":"leading-with-deai","CS":"job-knowledge"}
comps = [dict(id=CID[k], title=n, definition=d, skills=[x.strip() for x in re.split(r"[;,]", s) if x.strip()] if k != "CS" else [], sort=i) for i, (k, n, d, s) in enumerate(COMPS)]
FAM = [("executive","Executive leadership"),("managers","Managers and directors"),("supervisors","Supervisors"),("policy-program","Policy and program professionals"),("licensing-integrity","Licensing, investigations and program integrity"),("eligibility-public","Eligibility and direct public service"),("data-research","Data, research and evaluation"),("finance-contracts","Finance, contracts and grants"),("enterprise-services","Enterprise professional services"),("admin-support","Administrative and technical support")]
F = [f[0] for f in FAM]
SERF = {"dc-l":[1,2],"sm":[2],"gc":[1,2],"pi":[4,1],"dsd":[3],"ipe":[3],"di":[3,2]}
TOPF = [("Equity data",[6]),("Budget, rates",[7]),("Hiring|Onboarding|Performance|Retention|Mentoring",[2,8]),("Accessible documents|Plain language",[9,8]),("Language access|Accessible everyday|Disability language",[5]),("Fair oversight",[4]),("Equity lens|Designing programs",[3]),("Leading equity|Leading change",[0,1]),("Community engagement|Partnership with",[3]),("Protected classes|Respectful workplace",[8])]
def fams(series, topic):
  f = list(SERF.get(series, []))
  for rx, add in TOPF:
    if re.search(rx, topic): f += [x for x in add if x not in f]
  return series not in SERF, [F[x] for x in f]
PR = {P1:"starting_point",P2:"important",P3:"enrichment",P4:"reference",P5:"retire_candidate"}
AL = {"Aligns substantially":"aligns","Needs revision to align":"needs_revision","Miscellaneous":"miscellaneous","Aligns as supporting reference":"reference"}
TRACK = ("dc-s","dc-t","dc-l","dc-i")
by_topic = collections.defaultdict(list)
for c in C: by_topic[topic_of[c["slug"]]].append(c)
def anchor(topic, level=None, exclude=None):
  """The best course on a topic to connect supporting material to: a starting point first, then the Staff track."""
  cs = [c for c in by_topic[topic] if c["slug"] != exclude and res[c["slug"]]["cat"] != "Miscellaneous"] or [c for c in by_topic[topic] if c["slug"] != exclude]
  if not cs: return None
  return sorted(cs, key=lambda c: (rate(c)[0] != P1, level is not None and c["tier"] != level, TRACK.index(c["series"]) if c["series"] in TRACK else 9, num(c["slug"]), c["title"]))[0]
blocks = all_blocks(); manifests = []
NUMBERED = TRACK + ("div-f","div-i","div-a","ipe")
for sort, (bid, b) in enumerate(blocks.items()):
  items = []
  cs = b["courses"] if bid != "miscellaneous" else sorted(b["courses"], key=lambda c: c["title"].lower())
  if not all(c["series"] in NUMBERED for c in cs): cs = sorted(cs, key=lambda c: c["title"].lower())
  for i, c in enumerate(cs):
    r = res[c["slug"]]; allf, fl = fams(c["series"], r["topic"]); links = []
    if all(x["series"] in NUMBERED for x in cs) and bid != "miscellaneous" and i + 1 < len(cs):
      links.append(dict(to=cs[i+1]["slug"], kind="next_step", note="Next in this block."))
    if c["series"] in TRACK:
      for tr in TRACK:
        if tr == c["series"]: continue
        v = sorted([x for x in by_topic[r["topic"]] if x["series"] == tr], key=lambda x: num(x["slug"]))
        if v: links.append(dict(to=v[0]["slug"], kind="role_variant_of", note="The same topic written for another role."))
    if c["series"] in ("ci-culture",) or (c["series"] == "cq" and bid == "culture-profiles"):
      links.append(dict(to="gc-using-community-briefs", kind="supports", note="Read a culture profile with this guidance on using community knowledge for questions, not assumptions."))
    if not links or c["series"] not in TRACK:
      a = anchor(r["topic"], exclude=c["slug"])
      if a and not any(l["to"] == a["slug"] for l in links): links.append(dict(to=a["slug"], kind="related", note="Covers the same topic."))
    items.append(dict(id=c["slug"], kind="course", title=c["title"], level=c["tier"].lower(), topic=TID[r["topic"]], competency=CID.get(r["comp"]), skill=r["skill"] or None,
      priority=PR[rate(c)[0]], alignment=AL[r["cat"]], sequence=i + 1, all_job_families=allf, job_families=fl, links=links))
  manifests.append(dict(id=bid, name=b["name"], kind="courses", version=1, owner="Program owner", review_date=None, sort=sort, items=items))
# Slide decks: three blocks by level.
decks = json.load(open(os.path.dirname(__file__) + "/../decks.json")) if os.path.exists(os.path.dirname(__file__) + "/../decks.json") else json.load(open(os.path.dirname(__file__) + "/decks.json"))
for lvl in ("Foundational", "Intermediate", "Advanced"):
  items = []
  ds = [d for d in decks if d["level"] == lvl]
  for i, d in enumerate(ds):
    comp, skill, _ = M[d["topic"]]; allf, fl = fams("deck", d["topic"]); a = anchor(d["topic"], lvl); links = []
    if a: links.append(dict(to=a["slug"], kind="supports", note="A self-directed slide deck on the same topic."))
    if i + 1 < len(ds): links.append(dict(to="deck-" + ds[i+1]["code"].lower(), kind="next_step", note="Next deck at this level."))
    items.append(dict(id="deck-" + d["code"].lower(), kind="deck", title=d["title"], level=lvl.lower(), topic=TID[d["topic"]], competency=CID.get(comp), skill=skill or None,
      priority="important", alignment="needs_revision", sequence=i + 1, all_job_families=allf, job_families=fl, links=links))
  manifests.append(dict(id="decks-" + lvl.lower(), name="Self-directed slide curriculum: " + lvl, kind="decks", version=1, owner="Program owner", review_date=None, sort=len(manifests), items=items))
# Books: one block. Connections come from the existing reading links.
books = json.load(open(DSD + "lib/content/reading-collection.json")); rl = json.load(open(DSD + "lib/content/reading-links.json"))["rows"]
bySlug = {c["slug"]: c for c in C}; bl = collections.defaultdict(list)
for b_, target, kind, _, why in rl:
  if target.startswith("course-") and target[7:] in bySlug: bl[b_].append((bySlug[target[7:]], why))
SECT_COURSE = {1:"anti-racism-resource",2:"career-mentorship-and-sponsorship",3:"outcomes-not-intentions",4:"disability-and-language",5:"cultural-humility-vs-checklist",6:"how-it-shows-up-in-minnesota-human-services",7:"lgbtq-inclusion-in-disability-services",8:"conflict-at-work",9:"dhs-equity-analysis-toolkit"}
items = []
for i, b_ in enumerate(sorted(books, key=lambda b: b["number"])):
  ls = bl.get(b_["id"]) or [(bySlug[SECT_COURSE[b_["section"]]], "From the same reading pathway.")]
  tc = collections.Counter(c["tier"] for c, _ in ls); tp = collections.Counter(topic_of[c["slug"]] for c, _ in ls)
  # A book takes its most common linked topic that has a competency. If none has one, it takes its reading pathway's topic.
  topic = next((t for t, _ in tp.most_common() if CID.get(M[t][0])), topic_of[SECT_COURSE[b_["section"]]])
  comp, skill, _ = M[topic]; seen = set(); links = []
  for c, why in ls:
    if c["slug"] in seen: continue
    seen.add(c["slug"]); links.append(dict(to=c["slug"], kind="supports", note=why))
  items.append(dict(id="book-" + b_["id"], legacy_id="program-reading-" + b_["id"], kind="book", title=b_["title"], level=tc.most_common(1)[0][0].lower(), topic=TID[topic], competency=CID.get(comp), skill=skill or None,
    priority="enrichment", alignment="reference", sequence=i + 1, all_job_families=True, job_families=[], links=links))
manifests.append(dict(id="books", name="Recommended books", kind="books", version=1, owner="Program owner", review_date=None, sort=len(manifests), items=items))
for f in os.listdir(out):
  if f.endswith(".json"): os.remove(os.path.join(out, f))
for m in manifests: json.dump(m, open(os.path.join(out, m["id"] + ".json"), "w"), indent=1, ensure_ascii=False)
json.dump(dict(topics=topics, competencies=comps, job_families=[dict(id=a, title=b, sort=i) for i, (a, b) in enumerate(FAM)]), open(os.path.join(out, "_taxonomy.json"), "w"), indent=1, ensure_ascii=False)
ids = {it["id"] for m in manifests for it in m["items"]}
bad = [(m["id"], it["id"], l["to"]) for m in manifests for it in m["items"] for l in it["links"] if l["to"] not in ids]
nolink = [it["id"] for m in manifests for it in m["items"] if not it["links"]]
inbound = {l["to"] for m in manifests for it in m["items"] for l in it["links"]}
print(len(manifests), "blocks;", sum(len(m["items"]) for m in manifests), "items;", sum(len(it["links"]) for m in manifests for it in m["items"]), "links; broken:", len(bad), bad[:5], "; no outgoing link:", len(nolink), [x for x in nolink if x not in inbound][:10])
print(collections.Counter(l["kind"] for m in manifests for it in m["items"] for l in it["links"]))
