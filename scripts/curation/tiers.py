import re
F, I, A, REF, PAGE = "Foundational", "Intermediate", "Advanced", "Reference (not a learning tier)", "App page (rebuild as screen, not knowledge)"

OUTCOMES = [
 ("Leading equity and systems change", r"lead|leader|executive|director|governance|systems? change|system-change|at-scale|direction|stewardship|foresight|sustain|organizational-change|accountab|change-management|influence|culture-carrier|without-authority|purpose"),
 ("Equity in policy, programs, budget and data", r"policy|budget|rate|fiscal|legislat|grant|contract|procure|data|disparit|measure|evaluat|dashboard|analysis|impact|waiver|hcbs|program-design|service-design|oversight|fraud|automated|resource-allocation|toolkit"),
 ("Equitable workforce practices", r"hiring|hire|selection|interview|onboard|retain|retention|promotion|stretch|performance|mentor|sponsor|career|posting|sourcing|exit|stay-and|employee-life|affirmative|connect-700|calibration|corrective|rating|leave-and|assignments|succession|delegation|coaching|supervis|first-week|named-in-complaint|equal-opportunity|mobility"),
 ("Language access and accessible communication", r"language-access|languages?$|plain|terms-in-plain|interpret|translat|writing|alt-text|accessib|word-doc|powerpoint|excel|pdf|contrast|video-and-audio|checker|easy-read|acronym|phone-and-email|communication|accent|dialect|naming|meeting"),
 ("Disability inclusion and rights", r"disab|ableism|deaf|blind|olmstead|person-centered|informed-choice|employment-first|integrated|positive-supports|dignity|supported-decision|accommodat|neuro|brain-injury|ada\\b|independent|self-direction|mental-health|executive-function|aging|caregiving|guardian|restrictive|customized-employment|benefits|housing|reentry|substance|coaching-direct|communication-methods|community-mapping|early-adversity|personal-outcomes|service-coordination|service-system"),
 ("Inclusive team culture and belonging", r"team|belong|psychological|trust|respectful|harass|retaliat|microaggress|conflict|feedback|hybrid|telework|wellbeing|burnout|repair|apolog|harm|ally|bystander|inclusive|recognition|resource-group|erg\\b|gossip|silo|handoff|cross-unit|workload|pronoun|lgbtq|gender|religio|faith|age-inclusion|generational|psych"),
 ("Intercultural competence and community knowledge", r"cultur|intercultural|cq|idi|minimization|polarization|denial|acceptance|adaptation|integration|iceberg|context|collectiv|power-distance|honor|migration|refugee|immigra|somali|hmong|latino|karen|oromo|african|asian|black|white|whiteness|european|rural|minnesota|community|communities|brief|broker|humility|stereotyp|ethnocentr|identity|code-switch|colorism|classism|socialization"),
 ("Shared understanding of equity, policy and key terms", r"equity|deia|diversity|anti-racism|racism|bias|privilege|intersection|protected|executive-order|terms|equality|fairness|why|what-it-means|your-role|help|structural"),
]

SERIES_OUTCOME = [(r"^(dc-i|idi-|cq-|cultural-intelligence-)", "Intercultural competence and community knowledge"),
 (r"^dc-t", "Inclusive team culture and belonging"), (r"^sm-", "Equitable workforce practices"), (r"^(gc-|pi-)", "Leading equity and systems change"),
 (r"^(dsd-|di-)", "Disability inclusion and rights")]
STRONG = r"\b(?:disab|deaf|blind|accessib|accommodat|ableism|olmstead|language-access|interpret|plain-language|hiring|hire|policy|data|budget)"
def outcome_for(key):
  k = key.lower()
  if re.search(r"working-respectfully-with|communities|community-brief", k) and not k.startswith("dc-l"): return "Intercultural competence and community knowledge"
  for rx, name in SERIES_OUTCOME:
    if name == "Leading equity and systems change" and re.search(STRONG, k): continue
    if re.match(rx, k) and not (name == "Intercultural competence and community knowledge" and re.search(STRONG, k) and not k.startswith("cultural-intelligence-")) and not (name == "Inclusive team culture and belonging" and re.search(STRONG, k)):
      return name
  for name, rx in OUTCOMES:
    if re.search(r"\b(?:" + rx + ")", k): return name
  return "Shared understanding of equity, policy and key terms"

def num(s):
  m = re.search(r"(\d+)", s); return int(m.group(1)) if m else 0

def course_tier(slug):
  s = slug.lower()
  if m := re.match(r"dc-s(\d+)", s): n=int(m.group(1)); return (F if n <= 40 else I), "All staff"
  if s.startswith("dc-t"): return I, "Teams"
  if s.startswith("dc-l"): return A, "Leaders and managers"
  if m := re.match(r"dc-i(\d+)", s): n=int(m.group(1)); return (F if n <= 20 else A if n >= 91 else I), "All staff"
  if s.startswith("div-f"): return F, "All staff"
  if s.startswith("div-i"): return I, "All staff"
  if s.startswith("div-a"): return A, "All staff"
  if s.startswith("idi-"): return I, "All staff"
  if s.startswith("cq-"): return (F if "foundation" in s else A if "leading" in s else I), "All staff"
  if s.startswith("cultural-intelligence-"): return I, "All staff"
  if s.startswith("gc-"): return A, "Leaders and managers"
  if s.startswith("sm-"): return A, "Supervisors and managers"
  if s.startswith("pi-"): return A, "Leaders and managers"
  if s.startswith("ipe-"):
    if "capstone" in s: return A, "All staff"
    n = num(s); return (F if n <= 8 else I if n <= 18 else A), "All staff"
  if s.startswith("di-"):
    if re.search(r"basics|models|disability-diversity|language-and-respectful", s): return F, "All staff"
    if re.search(r"leadership|governance|change-management|capstone|measuring", s): return A, "Leaders and managers"
    return I, "All staff"
  if s.startswith("dsd-"):
    if s.startswith("dsd-01"): return F, "All staff"
    if "leading" in s: return A, "Leaders and managers"
    return I, "All staff"
  if s.startswith("ei-"): return I, "All staff"
  if re.search(r"leader|leadership|manag|supervis|system|governance|change-management|facilitator", s): return A, "Leaders and managers"
  if re.search(r"basics|what-|without-a-score|plain-language|foundation|acceptance-in|disability-and-language|equal-opportunity", s): return F, "All staff"
  return I, "All staff"

TYPE_TIER = {
 "dsd_policy":(REF,"Reference"),"county_agency":(REF,"Reference"),"designated_provider":(REF,"Reference"),"system_connection":(REF,"Reference"),
 "community_sources":(REF,"Reference"),"community_organization":(REF,"Reference"),"equity_data":(REF,"Reference"),"cultural_calendar":(REF,"Reference"),
 "community_research":(REF,"Reference"),"community_brief":(REF,"Reference"),"external_reference":(REF,"Reference"),"program_framework":(REF,"Reference"),
 "program_destination":(PAGE,"—"),"learning_navigation":(PAGE,"—"),"public_route_detail":(PAGE,"—"),"public_learning_hub":(PAGE,"—"),"theme_collection":(PAGE,"—"),"public_guidance":(PAGE,"—"),
 "practice_note":(I,"All staff"),"checklist":(I,"All staff"),"job_aid":(I,"All staff"),"tool":(I,"All staff"),"question_bank":(I,"All staff"),"learning_module":(F,"All staff"),
 "public_director_toolkit":(A,"Leaders and managers"),"public_director_toolkit_section":(A,"Leaders and managers"),"public_director_toolkit_template":(A,"Leaders and managers"),
 "reading":(I,"All staff"),"curriculum":(F,"All staff"),"learning_lesson":(F,"All staff"),"leadership_pathway":(A,"Leaders and managers"),"leadership_learning":(I,"All staff"),
 "cultural_learning":(F,"All staff"),"cultural_learning_lens":(F,"All staff"),"public_practice":(F,"All staff"),
}
REF_OUTCOME = {
 "dsd_policy":"Disability inclusion and rights","county_agency":"Community partnership and engagement","designated_provider":"Community partnership and engagement",
 "system_connection":"Community partnership and engagement","community_sources":"Community partnership and engagement","community_organization":"Community partnership and engagement",
 "equity_data":"Equity in policy, programs, budget and data","cultural_calendar":"Intercultural competence and community knowledge","community_research":"Intercultural competence and community knowledge",
 "community_brief":"Intercultural competence and community knowledge","program_framework":"Leading equity and systems change","public_practice":"Shared understanding of equity, policy and key terms",
 "curriculum":"Intercultural competence and community knowledge","cultural_learning":"Intercultural competence and community knowledge","cultural_learning_lens":"Intercultural competence and community knowledge",
 "leadership_pathway":"Leading equity and systems change","leadership_learning":"Leading equity and systems change",
 "public_director_toolkit":"Equity in policy, programs, budget and data","public_director_toolkit_section":"Equity in policy, programs, budget and data","public_director_toolkit_template":"Equity in policy, programs, budget and data",
}

CODED = {"dc-s":"Staff track (dc-s), numbered 1-100; 1-40 are basics","dc-t":"Team track (dc-t): applying practices with a team","dc-l":"Leader track (dc-l): leading and deciding",
 "dc-i":"Intercultural track (dc-i), numbered; 1-20 basics, 91-100 leading","div-f":"Course code marks it foundational (div-f)","div-i":"Course code marks it intermediate (div-i)",
 "div-a":"Course code marks it advanced (div-a)","ipe-":"Practice series (ipe), numbered; 1-8 basics, 19+ complex practice","sm-":"Supervisor and manager series (sm)",
 "gc-":"Leadership growth series (gc)","idi-":"Intercultural development stages (idi): applying a model"}
def outcome_conf(key):
  k = key.lower(); hits = [n for n, rx in OUTCOMES if re.search(r"\b(?:" + rx + ")", k)]
  return ("High" if len(hits) == 1 else "Medium") if hits else "Low"
def suggest(r):
  t, href = r["type"], r["href"]
  if href.startswith("/courses/"):
    slug = href.split("/")[2]; tier, aud = course_tier(slug)
    code = next((c for c in CODED if slug.startswith(c)), None)
    if code: conf, why = "High", CODED[code]
    elif re.match(r"(cq-|cultural-intelligence-|di-|dsd-|pi-|ei-)", slug): conf, why = "Medium", "Series pattern; tier inferred from series and title"
    elif tier != "Intermediate": conf, why = "Medium", "Title words suggest this tier"
    else: conf, why = "Low", "No tier signal in title; defaulted to Intermediate"
    oc = outcome_conf(slug)
    return tier, outcome_for(slug), aud, slug, min(conf, oc, key=["Low","Medium","High"].index), why
  tier, aud = TYPE_TIER.get(t, (I, "All staff"))
  if tier == PAGE: return tier, "—", aud, None, "High", "Site page or navigation; the new app rebuilds it as a screen"
  if tier == REF: return tier, REF_OUTCOME.get(t) or outcome_for(r["id"]+" "+r["title"]), aud, None, "High", f"{t.replace('_',' ')} is lookup material, not a lesson"
  out = REF_OUTCOME.get(t) or outcome_for(r["id"] + " " + r["title"])
  return tier, out, aud, None, "Medium", f"Item type ({t.replace('_',' ')}) usually sits at this tier"
