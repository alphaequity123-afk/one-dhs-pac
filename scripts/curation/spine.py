import json, re, collections
C = json.load(open(__import__("os").path.dirname(__file__) + "/../courses-plan.json"))
def num(s):
  m = re.search(r"(\d+)", s); return int(m.group(1)) if m else 0
BY = {}
for c in C:
  if c["series"].startswith("dc-"): BY[(c["series"][-1], num(c["slug"]))] = c
def R(a, b): return list(range(a, b + 1))
# (domain, topic, staff, team, leader, intercultural, other-series slug prefixes)
SP = [
 ("Shared understanding of equity, policy and key terms", [
  ("Program purpose, the DHS Equity Policy and Executive Order 23-12", [1,2,8], [], [1,3], [], []),
  ("Equity, equality and core terms", [3,4], [], [], [], ["div-f10"]),
  ("How systems and neutral rules create unequal outcomes", [5], [], [87], [68], ["gc-structural-racism","div-a02","div-a11","outcomes-not-intentions","how-it-shows-up","ipe-03","ipe-21"]),
  ("Your role in equity and where to get help", [6,10], [7], [2,8], [], ["sm-why-this","sm-who-carries","equity-champion","gc-equity-committee","gc-accountability"]),
  ("Protected classes and civil rights law", [7], [], [], [], ["equal-opportunity"]),
  ("Intersectionality", [9], [], [14], [81], ["div-f09","div-a03"]),
  ("Privilege, class and unearned advantage", [], [], [], [9], ["div-f01","div-a07","div-i06"]),
  ("Race and talking about race", [89], [], [79], [], ["div-i05","div-i08","div-a05","anti-racism","ipe-36","div-a04"]),
 ]),
 ("Disability inclusion and rights", [
  ("Disability history and the rights movement", [11], [], [13], [], ["ipe-19","di-rights"]),
  ("Models of disability and ableism", [12,15], [], [], [], ["di-models","ipe-02"]),
  ("Disability language and etiquette", [13,14,17], [], [], [], ["di-language","disability-and-language"]),
  ("Specific disability communities (non-apparent, Deaf, blind, mental health, neurodiversity, brain injury)", [16,18,19,20], [], [68,69,70], [53,58], ["gc-deaf","sm-deaf","neurodiversity","brain-injury","dsd-08","dsd-mental","dsd-07","dsd-co-occurring"]),
  ("Person-centered practice and informed choice", [21,22,29], [], [15,16], [59], ["ipe-04","dsd-03","dsd-04","di-access-needs"]),
  ("Olmstead and integrated settings", [23,24], [82], [11,12], [], []),
  ("Employment First", [25], [], [17], [], ["dsd-05","employment-first","dsd-06"]),
  ("Positive supports and reducing restrictive practices", [26], [], [18], [], ["dsd-positive","di-de-escalation"]),
  ("Dignity of risk and supported decision-making", [27,28], [], [19,20], [], []),
  ("Rights of people receiving services", [30], [], [], [], ["ipe-32"]),
  ("Culture and disability together", [32], [], [], [51,52,54,55,56,57,90], ["family-and-natural"]),
  ("Reasonable accommodation and supporting a coworker", [83,84], [], [62,63], [], ["di-accommodations","gc-accommodation","sm-leave"]),
  ("The Minnesota disability service system", [], [], [], [], ["dsd-01","dsd-02","dsd-09","dsd-10","dsd-13","dsd-housing","dsd-justice","critical-incidents"]),
 ]),
 ("Intercultural competence and community knowledge", [
  ("What culture is and your own cultural identity", [], [], [], R(1,6), ["cv-","div-f04","div-f08","ipe-01"]),
  ("Generalizations, stereotypes and prejudice", [], [], [], [8], ["div-f07","div-i03","div-a09","div-a10"]),
  ("Intercultural development (the continuum from Denial to Adaptation)", [87], [], [81], [7,10]+R(11,19), ["idi-","acceptance-in-dhs","from-noticing","intercultural-competence-without","teams-in-minimization","what-minimization"]),
  ("Cultural intelligence (CQ)", [88], [], [82], R(21,25), ["cq-cluster"]),
  ("Cultural humility and curiosity", [31], [], [], R(26,29), ["cultural-humility-vs","cultural-broker","culture-without-theater"]),
  ("Intercultural communication", [], [31,33], [], R(31,35)+[37,38,74], ["div-f03"]),
  ("Cultural value frameworks (individualism, power distance, time and others)", [], [], [], R(41,50), []),
  ("Minnesota communities", R(33,39), [], [85], R(61,66)+[70], ["cultural-intelligence-","cq-a","cq-c","cq-e","cq-g","cq-la","cq-n","cq-s","cq-t","somali-minnesota","gc-using-community"]),
  ("Immigration, acculturation and identity across cultures", [40], [], [], R(82,87), ["ipe-22","div-i04","div-f06"]),
  ("Conflict across cultures", [85], [61,62,69], [75], [36,71,72,73,75,76,77,79,80], ["conflict-at-work","intercultural-conflict","ipe-26","di-conflict"]),
 ]),
 ("Language access and accessible communication", [
  ("Language access, interpreters and translation", [51,52,53,54], [], [96], [60,89], ["language-access","working-with-an-interpreter","ipe-10"]),
  ("Linguistic and accent bias", [60], [36], [84], [88], ["div-i09"]),
  ("Plain language", [55,56,57,58], [], [95], [39], ["plain-language"]),
  ("Accessible everyday communication", [59], [37], [], [], ["ipe-06","ipe-09","di-inclusive-communication","dsd-12"]),
  ("Accessible documents and digital accessibility", R(61,67)+[69,70], [59], [61,64,65,66], [], ["di-accessible-content","di-accessibility","ipe-16","accessibility-as-leadership"]),
  ("Accessible meetings and events", [68], [43], [50,67], [], []),
 ]),
 ("Inclusive team culture and belonging", [
  ("What an inclusive team culture is", [], [1,2,5,6,8,9,10], [], [], ["ipe-31","gc-leading-culture"]),
  ("Belonging", [80], [3,16,17,18], [], [], ["di-disability-diversity","dsd-11"]),
  ("Trust and psychological safety", [], [11,12,13,19,20], [74,48], [], []),
  ("Respectful workplace, harassment and retaliation", [81,82], [4], [71,72,73], [], ["gc-respectful","sm-named"]),
  ("Bias in everyday decisions", [71,72], [38], [5], [], ["div-f05","div-i02","div-a01","div-a08","sf-unconscious","ipe-05"]),
  ("Microaggressions and how to respond", [73,74], [], [77], [], ["div-f02","div-i01"]),
  ("Harm, apology and repair", [75], [65,66,67,68], [76,78], [40,78], ["div-a06"]),
  ("Allyship", [90], [], [], [], ["di-allyship"]),
  ("Inclusive language, pronouns and LGBTQ+ inclusion", [77,78], [], [88], [], ["div-i07","ipe-23","lgbtq"]),
  ("Religious and cultural observance", [79], [92], [90], [69], ["gc-faith","ipe-24"]),
  ("Inclusive meetings and shared decisions", [76], [41,42]+R(44,50)+[15], [], [], ["ipe-11","di-inclusive-meetings"]),
  ("Feedback across difference", [86], [63,64], [], [], ["div-i10","ipe-17"]),
  ("Forming teams and sharing work fairly", [], R(21,30), [], [], ["sm-fair-assignments"]),
  ("Everyday team communication", [], [32,34,35,39,40,56,70], [], [], ["ei-"]),
  ("Hybrid and remote work", [], R(51,55)+[58,60], [], [], ["gc-remote"]),
  ("Working across units and agencies", [], R(71,76)+R(78,81), [], [], ["ipe-18"]),
  ("Wellbeing and sustainable workloads", [100], [96,97], [92], [], ["sm-your-own-load","gc-sustaining","health-wellness","employee-viewpoint"]),
  ("Trauma-informed practice", [98], [], [93], [], ["ipe-25","di-trauma"]),
  ("Employee resource groups", [], [93], [60], [], ["gc-employee-resource"]),
 ]),
 ("Equitable workforce practices", [
  ("Hiring and selection", [], [], [51,52,53,54], [], ["sm-hiring","job-design","screening","sourcing"]),
  ("Onboarding", [], [14,57], [55], [], ["sm-first-week","onboarding","gc-new-supervisor"]),
  ("Performance, assignments and promotion", [], [91], [57,58], [], ["sm-calibration","sm-corrective","sm-rating","mobility","performance-and","sm-budget","sm-reading","sm-rules","the-record"]),
  ("Mentoring, career growth and coaching", [], [94,95], [59], [], ["gc-career","career-mentorship","gc-coaching","gc-delegation"]),
  ("Retention, age and the employee life cycle", [], [100], [56,89], [], ["stay-and-exit","gc-age","employee-life-cycle","gc-knowledge"]),
  ("Leading multicultural and multilingual teams", [], [], [83], [20,30,97,98], ["cq-leading","di-inclusive-supervision","sm-backing","ipe-29"]),
 ]),
 ("Equity in policy, programs, budget and data", [
  ("Equity lens and equity analysis of policy", [91,92], [77], [21,22,24,25,29,30], [91], ["dhs-equity-analysis","ipe-12","gc-setting","ipe-30","ipe-27","ipe-28","di-inclusive-policy","gc-automated","gc-advising"]),
  ("Budget, rates, grants and contracts", [], [], [23,26,28], [], ["ipe-37"]),
  ("Designing programs, services and training", [96,97], [], [], [92,93,94], ["ipe-13","ipe-35","ipe-14"]),
  ("Equity data, disparities and measurement", [93,94], [98,99], R(31,40), [95], ["di-disability-data","ipe-33","di-measuring"]),
  ("Fair oversight and program integrity", [], [], [], [], ["pi-","sm-fair-oversight"]),
 ]),
 ("Leading equity and systems change", [
  ("Leading equity: commitment, modeling and accountability", [], [], [4,6,7,9,10], [], ["equity-centered","equity-inclusion-leadership","gc-leading-with","gc-leading-without","di-leadership-case","di-governance","sm-senior"]),
  ("Leading change and responding to resistance", [], [], [80,91,100], [], ["change-management","di-change","dsd-leading","gc-systems","gc-foresight"]),
  ("Building a learning culture", [], [], [97,98,99], [99,100], ["facilitators-guide","sm-facilitator","di-facilitation","ipe-38","ipe-08","ipe-capstone","di-capstone"]),
 ]),
 ("Community partnership and engagement", [
  ("Community engagement and designing with people", [95], [86,87], [43,44,45,46,47], [96], ["ipe-07","ipe-15","ipe-34","di-co-design","gc-disability-led"]),
  ("Partnership with counties, providers and other agencies", [], [83,85,88,89,90], [], [], []),
 ]),
]
def build():
  seen = collections.Counter(); topic_of = {}; rows = []
  others = [c for c in C if not c["series"].startswith("dc-")]
  for dom, topics in SP:
    for name, s, t, l, i, oth in topics:
      cells = {}
      for k, nums in zip("stli", (s, t, l, i)):
        cells[k] = []
        for n in nums:
          c = BY.get((k, n))
          if not c: continue
          seen[c["slug"]] += 1; topic_of[c["slug"]] = name; cells[k].append(c)
      oc = []
      for c in others:
        if any(c["slug"].startswith(p) for p in oth) and c["slug"] not in topic_of:
          topic_of[c["slug"]] = name; oc.append(c)
      rows.append((dom, name, cells, oc))
  missing = [c["slug"] for c in C if c["slug"] not in topic_of]
  dup = [k for k, v in seen.items() if v > 1]
  return rows, topic_of, missing, dup
if __name__ == "__main__":
  rows, t, missing, dup = build()
  print(len(rows), "topics;", len(missing), "unassigned;", dup)
  for m in missing: print(m)
