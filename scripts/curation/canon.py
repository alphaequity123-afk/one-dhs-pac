import re
TOPICS = [
 ("Culture profiles (by country or culture)", r"^cultural-intelligence-(?!cq)|^cq-(?!cluster|leading)(anglo|arab|confucian|eastern|germanic|latin|nordic|southern|sub-saharan|afghan|eritrean|sudanese|tibetan)"),
 ("Reasonable accommodation", r"accommodat|interactive-process"),
 ("Plain language", r"plain-language|easy-read|acronym"),
 ("Language access and interpreters", r"language-access|interpret|translat|writing-for-translation|linguistic|accent|disability-and-language|language-identity"),
 ("Accessible documents and media", r"accessible-(word|powerpoint|excel|pdf|video|content)|alt-text|contrast|accessibility-checker|digital-accessib|ada-title-ii|accessibility-in-microsoft"),
 ("Accessibility in the organization", r"accessib"),
 ("Implicit bias and decisions", r"implicit-bias|unconscious-bias|bias-in-everyday|checking-assumptions|ambiguous-bias|bias-reduction|aversive"),
 ("Microaggressions", r"microaggress|microintervention"),
 ("Intercultural development (IDC/IDI)", r"^idi-|intercultural-development|minimization|polarization|denial-not|acceptance|adaptation|^dc-i1[2-8]|intercultural-competence|from-noticing"),
 ("Cultural intelligence (CQ)", r"\bcq\b|cq-|cultural-intelligence-cq"),
 ("Cultural humility", r"humility"),
 ("Intercultural communication", r"intercultural-communication|high-context|direct-and-indirect-comm|nonverbal|communication-styles|communication-across|team-communication|silence-pace"),
 ("Conflict across difference", r"conflict|mediat|disagree"),
 ("Psychological safety and trust", r"psychological-safety|trust"),
 ("Belonging", r"belong"),
 ("Respectful workplace, harassment, retaliation", r"respectful-workplace|harass|retaliat|discriminat|named-in-complaint"),
 ("Hiring and selection", r"hiring|hire|selection|interview-panel|structured-interview|sourcing|posting|job-design|screening|affirmative|connect-700|equal-opportunity"),
 ("Onboarding", r"onboard|first-90|first-week"),
 ("Performance and development", r"performance|rating|calibration|corrective|stretch|promotion|mobility"),
 ("Mentoring and sponsorship", r"mentor|sponsor|career"),
 ("Olmstead and integrated settings", r"olmstead|integrated-setting|most-integrated|community-living"),
 ("Person-centered practice and informed choice", r"person-centered|informed-choice|self-direction"),
 ("Employment First", r"employment-first|customized-employment|competitive-integra|economic-inclusion"),
 ("Positive supports", r"positive-supports|restrictive|de-escalation"),
 ("Dignity of risk and supported decision making", r"dignity-of-risk|supported-decision|guardian"),
 ("Disability history, models and justice", r"disability-history|models-of-disability|models-and-perspectives|disability-rights|disability-justice|ableism|disability-culture|disability-identity|views-of-disability"),
 ("Deaf, DeafBlind and hard of hearing", r"deaf"),
 ("Neurodiversity", r"neuro"),
 ("Mental health", r"mental-health|psychiatric"),
 ("Brain injury", r"brain-injury"),
 ("Equity data and disparities", r"data|disparit|measur|dashboard|evaluation"),
 ("Equity analysis of policy and programs", r"equity-analysis|equity-lens|policy-writing|equity-impact|policy-change|lens-for-policy|policy-and-bulletin|program-design|service-design|rate-setting|budget|fiscal|grants|contracting|procurement|resource-allocation"),
 ("Race, racism and structural racism", r"structural-racism|white-supremacy|whiteness|anti-racism|racism|about-race|racial|colorism"),
 ("Privilege", r"privilege"),
 ("Intersectionality", r"intersection"),
 ("DHS equity policy and core terms", r"equity-policy|executive-order|deia-at|what-it-means|equity-vs-equality|equality-equity|key-deia-terms|why-it-matters"),
 ("Trauma-informed practice", r"trauma"),
 ("LGBTQ and gender inclusion", r"lgbtq|pronoun|gender"),
 ("Religious and cultural observance", r"religio|faith|observance"),
 ("Hybrid and remote work", r"hybrid|telework|remote"),
 ("Inclusive meetings", r"meeting"),
 ("Community engagement and partnership", r"engagement|engaging|community-voices|co-design|partnership|advisory|community-partners|working-with-providers|counties"),
 ("Change management", r"change-management|organizational-change|bringing-people|through-change"),
 ("Employee resource groups", r"resource-group"),
 ("Immigration and refugee communities", r"immigra|refugee|migration"),
 ("Wellbeing and burnout", r"burnout|wellbeing|caring-for-yourself|your-own-load|moral-distress|wellness"),
 ("Code-switching", r"code-switch"),
 ("Feedback across difference", r"feedback"),
 ("Allyship and bystander action", r"ally|bystander"),
]
def topic_for(slug, title):
  k = slug.lower() + " " + re.sub(r"[^a-z0-9]+", "-", title.lower())
  for name, rx in TOPICS:
    if re.search(r"(?:^|\b)(?:" + rx + ")", k): return name
  return None

BACKBONE = ("dc-s", "dc-t", "dc-l", "dc-i", "div-f", "div-i", "div-a")
RANK = {"dc-s":0,"dc-t":0,"dc-l":0,"dc-i":0,"div-f":1,"div-i":1,"div-a":1,"ipe":2,"di":3,"dsd":3,"gc":4,"sm":4,"single":5,"ei":5,"pi":5,"idi":6,"cq":7,"ci-culture":8}
TIERS = ["Foundational","Intermediate","Advanced"]

def plan(courses):
  """courses: list of dicts with slug,title,series,tier,words. Returns slug -> (topic, recommendation, canonical_title)."""
  by = {}
  for c in courses:
    c["topic"] = topic_for(c["slug"], c["title"])
    by.setdefault(c["topic"], []).append(c)
  result = {}
  for topic, group in by.items():
    for c in group:
      if topic is None:
        result[c["slug"]] = ("(unique topic)", "Keep", ""); continue
      if topic.startswith("Culture profiles"):
        result[c["slug"]] = (topic, "Move to Reference (culture profile, attach to community briefs)", ""); continue
      if c["series"] in BACKBONE:
        result[c["slug"]] = (topic, "Keep (backbone)", ""); continue
      same = [o for o in group if o["series"] in BACKBONE and o["tier"] == c["tier"]]
      near = sorted([o for o in group if o["series"] in BACKBONE], key=lambda o: abs(TIERS.index(o["tier"]) - TIERS.index(c["tier"])) if o["tier"] in TIERS and c["tier"] in TIERS else 9)
      def sim(o):
        a = set(re.findall(r"[a-z]{4,}", c["title"].lower() + " " + c["slug"])); b = set(re.findall(r"[a-z]{4,}", o["title"].lower() + " " + o["slug"]))
        return len(a & b) / (len(a | b) or 1)
      pool = same or near
      target = max(pool, key=lambda o: (sim(o), -abs(TIERS.index(o["tier"]) - TIERS.index(c["tier"])) if o["tier"] in TIERS and c["tier"] in TIERS else 0, o["words"])) if pool else None
      if target:
        result[c["slug"]] = (topic, "Fold into backbone course", target["title"]); continue
      peers = sorted([o for o in group if o["tier"] == c["tier"] and o["series"] not in BACKBONE], key=lambda o: (RANK.get(o["series"], 5), -o["words"]))
      if peers[0] is c: result[c["slug"]] = (topic, "Keep (canonical for this topic and tier)", "")
      else: result[c["slug"]] = (topic, "Fold into canonical course", peers[0]["title"])
  # Reviewed by hand: the toolkit course is the core method, and plain language belongs with the basics course.
  if "dhs-equity-analysis-toolkit" in result: result["dhs-equity-analysis-toolkit"] = ("Equity analysis of policy and programs", "Keep (core method, anchors Advanced policy pathway)", "")
  if "plain-language-in-human-services" in result: result["plain-language-in-human-services"] = ("Plain language", "Fold into backbone course", "Plain language basics")
  return result
