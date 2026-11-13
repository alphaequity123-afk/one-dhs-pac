import sys, os, re, pickle, collections
sys.path.insert(0, os.path.dirname(__file__))
from spine import build, C
from specific import SUB
HERE = os.path.dirname(__file__)
COMPS = [("LS","Leading Self","Personal and professional growth through self-reflection.","Emotional intelligence, self-awareness, adaptability, cultural humility, identity, integrity"),
 ("LO","Leading Others","Interpersonal skill and influence with partners and immediate teams.","Talent development, change management, trust, conflict resolution, intercultural communication, intersectionality, empathy"),
 ("LG","Leading the Organization","Setting vision and guiding large teams with accountability.","Strategic planning, fiscal management, innovation, influence, allyship, advocacy"),
 ("LX","Leading Outside the Organization","Working accountably with partners outside the agency.","Coalitions, partnership, political savvy, negotiation, inclusion, engagement, anti-racism"),
 ("GW","Getting Work Done","Completing work and following procedure efficiently.","Results, project management, transparency, financial stewardship, continuous improvement, anti-racism"),
 ("DE","Leading with DEAI","The sixth label in MMB's training catalog.","Accessibility; allyship; creating a culture of inclusion; cultural awareness, competence and humility; pronouns"),
 ("CS","Job knowledge in the class specification","Knowledge, skills and abilities MMB lists for the job class.","For the human services classes read so far: developing and monitoring programs, applying federal and state rules, policy and legislative work, compliance, statistics, technical writing, planning, budget and staff")]
CN = {c[0]: c[1] for c in COMPS}
# topic -> (competency, anchor skill, strength)  strength: d direct, c class spec, w weak, n none
M = {
 "Program purpose, the DHS Equity Policy and Executive Order 23-12": ("GW","following procedure; anti-racism","d"),
 "Equity, equality and core terms": ("DE","creating a culture of inclusion","d"),
 "How systems and neutral rules create unequal outcomes": ("GW","anti-racism; continuous improvement","d"),
 "Your role in equity and where to get help": ("LS","integrity; self-awareness","d"),
 "Protected classes and civil rights law": ("CS","applying federal and state rules","c"),
 "Intersectionality": ("LO","intersectionality","d"),
 "Privilege, class and unearned advantage": ("LS","identity; self-awareness","d"),
 "Race and talking about race": ("LX","anti-racism","d"),
 "Disability history and the rights movement": ("DE","accessibility (the model also names ableism)","d"),
 "Models of disability and ableism": ("DE","accessibility (the model also names ableism)","d"),
 "Disability language and etiquette": ("DE","accessibility; creating a culture of inclusion","d"),
 "Specific disability communities (non-apparent, Deaf, blind, mental health, neurodiversity, brain injury)": ("DE","accessibility","d"),
 "Person-centered practice and informed choice": ("CS","developing and monitoring programs","c"),
 "Olmstead and integrated settings": ("CS","applying federal and state rules","c"),
 "Employment First": ("CS","developing and monitoring programs","c"),
 "Positive supports and reducing restrictive practices": ("CS","applying federal and state rules","c"),
 "Dignity of risk and supported decision-making": ("CS","developing and monitoring programs","c"),
 "Rights of people receiving services": ("CS","applying federal and state rules; compliance","c"),
 "Culture and disability together": ("DE","cultural awareness, competence and humility","d"),
 "Reasonable accommodation and supporting a coworker": ("DE","accessibility","d"),
 "The Minnesota disability service system": ("CS","developing and monitoring programs","c"),
 "What culture is and your own cultural identity": ("LS","identity; self-awareness","d"),
 "Generalizations, stereotypes and prejudice": ("LS","cultural humility","d"),
 "Intercultural development (the continuum from Denial to Adaptation)": ("LS","cultural humility","d"),
 "Cultural intelligence (CQ)": ("DE","cultural awareness, competence and humility","d"),
 "Cultural humility and curiosity": ("LS","cultural humility","d"),
 "Intercultural communication": ("LO","intercultural communication","d"),
 "Cultural value frameworks (individualism, power distance, time and others)": ("DE","cultural awareness, competence and humility","d"),
 "Minnesota communities": ("LX","engagement; inclusion","d"),
 "Immigration, acculturation and identity across cultures": ("LS","identity","d"),
 "Conflict across cultures": ("LO","conflict resolution","d"),
 "Language access, interpreters and translation": ("DE","accessibility","d"),
 "Linguistic and accent bias": ("LO","intercultural communication","d"),
 "Plain language": ("CS","technical writing","c"),
 "Accessible everyday communication": ("DE","accessibility","d"),
 "Accessible documents and digital accessibility": ("DE","accessibility","d"),
 "Accessible meetings and events": ("DE","accessibility","d"),
 "What an inclusive team culture is": ("DE","creating a culture of inclusion","d"),
 "Belonging": ("DE","creating a culture of inclusion","d"),
 "Trust and psychological safety": ("LO","trust","d"),
 "Respectful workplace, harassment and retaliation": ("LS","integrity","d"),
 "Bias in everyday decisions": ("LS","self-awareness","d"),
 "Microaggressions and how to respond": ("DE","creating a culture of inclusion; allyship","d"),
 "Harm, apology and repair": ("LO","conflict resolution; empathy","d"),
 "Allyship": ("DE","allyship","d"),
 "Inclusive language, pronouns and LGBTQ+ inclusion": ("DE","pronouns","d"),
 "Religious and cultural observance": ("DE","cultural awareness, competence and humility","d"),
 "Inclusive meetings and shared decisions": ("GW","transparency","w"),
 "Feedback across difference": ("LO","talent development","d"),
 "Forming teams and sharing work fairly": ("GW","project management; results","d"),
 "Everyday team communication": ("LS","emotional intelligence","d"),
 "Hybrid and remote work": ("", "", "n"),
 "Working across units and agencies": ("GW","project management","w"),
 "Wellbeing and sustainable workloads": ("LS","adaptability","w"),
 "Trauma-informed practice": ("", "", "n"),
 "Employee resource groups": ("DE","creating a culture of inclusion","w"),
 "Hiring and selection": ("LO","talent development","d"),
 "Onboarding": ("LO","talent development","d"),
 "Performance, assignments and promotion": ("LO","talent development","d"),
 "Mentoring, career growth and coaching": ("LO","talent development","d"),
 "Retention, age and the employee life cycle": ("LO","talent development","d"),
 "Leading multicultural and multilingual teams": ("LO","intercultural communication; talent development","d"),
 "Equity lens and equity analysis of policy": ("CS","policy and legislative work","c"),
 "Budget, rates, grants and contracts": ("LG","fiscal management","d"),
 "Designing programs, services and training": ("CS","developing and monitoring programs","c"),
 "Equity data, disparities and measurement": ("CS","statistics","c"),
 "Fair oversight and program integrity": ("CS","compliance","c"),
 "Leading equity: commitment, modeling and accountability": ("LG","advocacy; influence; strategic planning","d"),
 "Leading change and responding to resistance": ("LO","change management","d"),
 "Building a learning culture": ("LO","talent development","d"),
 "Community engagement and designing with people": ("LX","engagement; inclusion","d"),
 "Partnership with counties, providers and other agencies": ("LX","partnership; coalitions","d"),
}
A1, A2, A3, A4 = "Aligns substantially", "Needs revision to align", "Miscellaneous", "Aligns as supporting reference"
def load():
  rows, topic_of, _, _ = build()
  assert all(n in M for _, n, _, _ in rows), [n for _, n, _, _ in rows if n not in M]
  import json
  cache = HERE + "/course-specifics.json"
  if os.path.exists(cache): agg = collections.defaultdict(lambda: [0, 0, 0], json.load(open(cache)))
  else:
    rl = pickle.load(open(HERE + "/../rl.pkl", "rb"))
    agg = collections.defaultdict(lambda: [0, 0, 0])
    for r in rl:
      m = re.match(r"/courses/([^/#?]+)", r["href"])
      if not m or r["type"] != "course_lesson": continue
      a = agg[m.group(1)]; a[0] += r["words"]; a[1] += len(re.findall(SUB, r["text"])); a[2] += len(re.findall(r"\bDSD\b|Disability Services Division", r["text"]))
    json.dump(agg, open(cache, "w"))
  res = {}
  for c in C:
    t = topic_of[c["slug"]]; comp, skill, s = M[t]; a = agg.get(c["slug"], [1, 0, 0])
    spec = 1000 * a[1] / max(a[0], 1); dsd = 1000 * a[2] / max(a[0], 1) >= 1.5 or "DSD" in c["title"]
    ref = c["series"] == "ci-culture" or (c["series"] == "cq" and not re.match(r"cq-(cluster|leading)", c["slug"]))
    if s == "n": cat, why = A3, "No clear link to a core competency. Placed in the Miscellaneous block, in alphabetical order, per your instruction."
    elif ref: cat, why = A4, "Background on a community. Supports the competency without teaching it."
    elif s == "w": cat, why = A2, f"The link to “{skill}” is indirect. The course would need to be reframed around that skill."
    elif spec < 1 and dsd: cat, why = A2, "Right topic. Written for the Disability Services Division and without named job context, so it needs both a department-wide frame and specifics."
    elif spec < 1: cat, why = A2, "Relevant topic. Names almost no DHS program, rule, office or job task, so it needs revision to be relevant to the work."
    elif dsd: cat, why = A2, "Right topic with real specifics. Written for the Disability Services Division, so it needs a department-wide version."
    else: cat, why = A1, "Relevant to this competency in spirit and already speaks about real DHS work. Needs tagging only."
    res[c["slug"]] = dict(topic=t, comp=comp, skill=skill, cat=cat, why=why, spec=spec)
  return rows, res
if __name__ == "__main__":
  rows, res = load()
  print(collections.Counter(r["cat"] for r in res.values()))
  byc = collections.Counter((r["comp"], r["cat"]) for r in res.values())
  for k, n, *_ in COMPS: print(n, [byc[(k, a)] for a in (A1, A2, A4)])
  bys = collections.Counter((c["series"], res[c["slug"]]["cat"]) for c in C)
  for s in sorted({c["series"] for c in C}): print(s, [bys[(s, a)] for a in (A1, A2, A3, A4)])
