import sys, os, re, json, collections
sys.path.insert(0, os.path.dirname(__file__))
from spine import C, num
from align import load, A3
MODS = {
 "dc-s": ("staff", "Staff track", ["Equity foundations", "Disability basics", "Disability policy in practice", "Culture and community", None, "Language access and plain language", "Digital accessibility", "Everyday inclusion", "Workplace rights and working across difference", "Equity in your work"]),
 "dc-t": ("team", "Team track", ["Team culture", "Trust and belonging", "Forming teams and fair work", "Team communication", "Meetings and decisions", "Hybrid teams", "Conflict, feedback and repair", "Working across units", "Partnership", "Recognition, growth and wellbeing"]),
 "dc-l": ("leader", "Leader track", ["Leading equity", "Disability rights and policy leadership", "Equity in policy and budget", "Data and disparities", "Community engagement", "Workforce equity", "Accessibility and accommodation", "Respectful workplace and repair", "Intercultural leadership", "Sustaining the work"]),
 "dc-i": ("intercultural", "Intercultural track", ["Culture and identity", "Intercultural development", "Cultural intelligence and humility", "Intercultural communication", "Cultural frameworks", "Culture and disability", "Minnesota communities", "Intercultural conflict", "Identity and language", "Intercultural practice at work"]),
}
OTHER = {"div-f": ("concepts-foundational", "Diversity concepts: foundational"), "div-i": ("concepts-intermediate", "Diversity concepts: intermediate"), "div-a": ("concepts-advanced", "Diversity concepts: advanced"),
 "ipe": ("intercultural-practice", "Intercultural practice and equity"), "di": ("disability-inclusion", "Disability inclusion"), "dsd": ("disability-services", "Disability services practice"),
 "sm": ("supervisors", "Supervisor and manager practice"), "gc": ("leadership-growth", "Leadership and growth"), "pi": ("program-integrity", "Program integrity"), "idi": ("development-stages", "Intercultural development stages"),
 "cq": ("culture-profiles", "Culture profiles"), "ci-culture": ("culture-profiles", "Culture profiles"), "ei": ("emotional-intelligence", "Emotional intelligence"), "single": ("standalone-practice", "Standalone practice courses")}
_, RES = load()
def block(c):
  if RES[c["slug"]]["cat"] == A3: return "miscellaneous", "Miscellaneous"
  s = c["series"]
  if s in MODS:
    key, name, mods = MODS[s]; i = (num(c["slug"]) - 1) // 10
    return f"{key}-{i+1:02d}", f"{name}: {mods[i]}"
  if s == "cq" and re.match(r"cq-(cluster|leading)", c["slug"]): return "cultural-intelligence", "Cultural intelligence (CQ)"
  if c["slug"].startswith("cv-"): return "cultural-values", "Cultural values"
  return OTHER[s]
def all_blocks():
  b = collections.OrderedDict()
  for c in sorted(C, key=lambda c: (list(MODS).index(c["series"]) if c["series"] in MODS else 9, num(c["slug"]), c["title"])):
    k, n = block(c); b.setdefault(k, dict(id=k, name=n, courses=[]))["courses"].append(c)
  return b
if __name__ == "__main__":
  b = all_blocks(); print(len(b))
  for k, v in b.items(): print(k.ljust(26), len(v["courses"]), v["name"])
