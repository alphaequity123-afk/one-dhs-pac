import re
P1, P2, P3, P4, P5 = "Recommended starting point", "Important for a role", "Enrichment", "Reference", "Candidate to retire or merge"
def num(s):
  m = re.search(r"(\d+)", s); return int(m.group(1)) if m else 0
# track -> list of (lo, hi, priority, reason); then per-number overrides
MOD = {
 "dc-s": [
  (1,10,P1,"Shared base for any DHS employee: the policy, the core terms and each person's part in the work."),
  (11,20,P2,"Disability basics for staff whose work touches disability services or colleagues with disabilities."),
  (21,30,P2,"Disability policy in practice for program, policy and case-facing staff."),
  (31,32,P2,"Connects culture to disability for staff who work with the public."),
  (33,39,P4,"Community-specific guidance that staff look up when they are working with that community."),
  (40,40,P2,"Explains fear of systems for staff who serve immigrant families."),
  (51,60,P2,"Language access and plain language skills for anyone who writes or speaks with the public."),
  (61,70,P2,"How-to course for anyone who produces this type of document or media."),
  (71,80,P2,"Everyday inclusion skills used on any team."),
  (81,90,P2,"Workplace rights and working across difference for any employee."),
  (91,100,P2,"Applies an equity lens to a specific kind of work product."),
 ],
 "dc-t": [
  (1,10,P2,"Team culture basics for any team that wants to work on its own culture."),
  (11,20,P2,"Trust and belonging are the conditions every other team practice depends on."),
  (21,30,P3,"General team effectiveness. Useful, and less specific to equity and inclusion."),
  (31,40,P3,"General communication habits. Useful, and less specific to equity and inclusion."),
  (41,50,P3,"Meeting practice in depth, beyond the two core meeting courses."),
  (51,60,P3,"Hybrid work practice for teams that work that way."),
  (61,70,P2,"Conflict, feedback and repair skills for any team member."),
  (71,80,P3,"Cross-unit working habits. Written for the Disability Services Division and would need a DHS-wide version."),
  (81,90,P2,"Partnership skills for teams that work with counties, providers, Tribal Nations and community organizations."),
  (91,100,P3,"Recognition, growth and wellbeing practices a team can take up when ready."),
 ],
 "dc-l": [(1,100,P2,"Leader version of this topic for supervisors, managers and directors.")],
 "dc-i": [
  (1,10,P2,"Builds the idea of culture that the rest of the Intercultural track uses."),
  (11,19,P2,"One part of the intercultural development continuum, which is the program's stated theory of change."),
  (20,20,P2,"Leader application of the continuum."),
  (21,30,P3,"Deeper study of cultural intelligence and cultural humility after the starting courses."),
  (31,40,P2,"Intercultural communication skills for staff who work with the public or on multicultural teams."),
  (41,50,P3,"Cultural value frameworks for learners who want the theory behind the practice."),
  (51,60,P2,"Culture and disability together, which is central to DHS disability work."),
  (61,70,P4,"Background on Minnesota communities that staff look up when they need it."),
  (71,80,P3,"Intercultural conflict in depth. Overlaps the Team track conflict module by design."),
  (81,90,P3,"Identity, language and belonging for learners who want more depth."),
  (91,100,P2,"Applies intercultural skill to policy, programs, data, outreach and supervision."),
 ],
}
START = "A natural first course in this area for someone new to it."
OV = {
 ("dc-s",12):(P1,"Short grounding in how disability is understood. A good first course in the disability area."),
 ("dc-s",13):(P1,"Everyday language choice that every employee makes. A good first course."),
 ("dc-s",15):(P1,"Names ableism plainly. A good first course in the disability area."),
 ("dc-s",21):(P1,"Person-centered practice is the base of Minnesota disability policy. A good first course."),
 ("dc-s",23):(P1,"The Olmstead Plan shapes much of DHS work. A good first course."),
 ("dc-s",31):(P1,"Cultural humility is the stance the whole program asks for. A good first course."),
 ("dc-s",51):(P1,"Language access is a legal duty for every public-facing employee. A good first course."),
 ("dc-s",55):(P1,"Plain language improves every document and message. A good first course."),
 ("dc-s",61):(P1,"Explains why accessible documents matter before the how-to courses."),
 ("dc-s",71):(P1,"A practical habit for decisions, more useful than awareness alone. A good first course."),
 ("dc-s",73):(P1,"Gives staff shared words for a common workplace experience. A good first course."),
 ("dc-s",81):(P1,"Every employee is covered by the Respectful Workplace Policy. A good first course."),
 ("dc-s",83):(P1,"Every employee may need or receive an accommodation request. A good first course."),
 ("dc-s",91):(P1,"The entry point to using an equity lens on your own work."),
 ("dc-t",1):(P1,"The first course for any team working on inclusion."),
 ("dc-t",2):(P1,"Frames culture as daily behavior, which the rest of the Team track builds on."),
 ("dc-t",3):(P1,"Belonging is the outcome the Team track aims at. A good first course."),
 ("dc-t",7):(P1,"Tells every team member the work is theirs, not only the leader's."),
 ("dc-t",25):(P2,"Fair distribution of work is a direct equity practice on teams."),
 ("dc-t",26):(P2,"Hidden work falls unevenly across groups. A direct equity practice."),
 ("dc-t",33):(P2,"Cultural difference in team communication is central to the program."),
 ("dc-t",36):(P2,"Supports colleagues who use English as an additional language."),
 ("dc-t",37):(P2,"Accessible team communication is a direct inclusion practice."),
 ("dc-t",41):(P2,"Core meeting course for anyone who plans meetings."),
 ("dc-t",42):(P2,"Core meeting course for anyone who facilitates."),
 ("dc-t",43):(P2,"Accessible meetings are a legal and practical need on every team."),
 ("dc-t",52):(P4,"Describes State of Minnesota telework rules. Lookup material that needs a review date."),
 ("dc-t",53):(P2,"Fairness in hybrid work for anyone who leads a hybrid team."),
 ("dc-t",58):(P2,"Visibility and fairness in hybrid work is a direct equity issue."),
 ("dc-t",59):(P2,"How-to for accessibility in Microsoft Teams."),
 ("dc-t",71):(P4,"Describes how the Disability Services Division is organized. Division-specific lookup material."),
 ("dc-t",72):(P4,"Describes where the Disability Services Division sits. Division-specific lookup material."),
 ("dc-t",93):(P4,"Describes employee resource groups at the State. Lookup material."),
 ("dc-t",98):(P2,"Using survey results with a team is how culture work gets measured."),
 ("dc-t",99):(P2,"Measuring team culture over time supports the program's evidence of benefit."),
 ("dc-l",1):(P1,"The first course for any leader: what the DHS Equity Policy asks of leaders."),
 ("dc-l",6):(P1,"Accountability without blame is the habit that turns commitments into practice."),
 ("dc-l",21):(P1,"The first course for a leader applying equity analysis to a policy change."),
 ("dc-l",32):(P1,"The first data course for a leader: reading disparity data."),
 ("dc-l",53):(P1,"The first hiring course for any hiring manager."),
 ("dc-l",62):(P1,"Every supervisor handles accommodation requests. A good first course."),
 ("dc-l",71):(P1,"Every supervisor has duties under the Respectful Workplace Policy."),
 ("dc-l",74):(P1,"Psychological safety is the leader behavior most tied to team learning."),
 ("dc-l",81):(P1,"The leader's entry to the intercultural development continuum."),
 ("dc-l",9):(P3,"Reflective course for leaders when guidance shifts."),
 ("dc-l",89):(P3,"Generational difference is useful context and a lighter topic."),
 ("dc-l",99):(P3,"Storytelling about progress, useful once work is under way."),
 ("dc-l",100):(P3,"Sustaining work under tight resources, useful once work is under way."),
 ("dc-i",1):(P1,"The first course in the Intercultural track."),
 ("dc-i",4):(P1,"Examining your own culture is where intercultural growth begins."),
 ("dc-i",8):(P1,"Separates useful generalizations from stereotypes, which protects everything after it."),
 ("dc-i",11):(P1,"Introduces how intercultural development works, the program's theory of change."),
 ("dc-i",12):(P1,"Introduces the Intercultural Development Continuum itself."),
 ("dc-i",5):(P3,"Applies the idea of culture to the workplace. Optional depth."),
 ("dc-i",6):(P3,"Applies the idea of culture to professions. Optional depth."),
 ("dc-i",26):(P2,"Cultural humility in depth supports the stance the whole program asks for."),
 ("dc-i",88):(P2,"Accent and dialect bias affects service and hiring decisions."),
 ("dc-i",89):(P2,"Interpreters as cultural brokers is practical for public-facing staff."),
 ("dc-i",60):(P4,"The National CLAS Standards are a federal reference staff look up."),
 ("dc-i",100):(P3,"Closing reflection for learners who have worked through the track."),
}
SER = {
 "div-f":(P3,"Concept course from social psychology that gives the research behind a starting course."),
 "div-i":(P3,"Deeper concept course for learners who want the research behind the practice."),
 "div-a":(P3,"Advanced concept course. Demanding material for learners who seek it out."),
 "ipe":(P2,"Applies intercultural practice to a specific part of state disability work."),
 "di":(P2,"Disability inclusion practice for staff and supervisors."),
 "dsd":(P2,"Service-system knowledge for staff who work in or with disability services."),
 "gc":(P3,"General leadership growth. Useful for leaders, and less specific to equity and inclusion."),
 "sm":(P2,"Supervisor practice with direct effect on fair treatment of employees."),
 "pi":(P2,"Written for program integrity and oversight roles."),
 "ei":(P3,"Emotional intelligence supports the other skills and is optional depth."),
 "idi":(P2,"One course per stage of the intercultural development continuum, the program's theory of change. Overlaps Intercultural track courses 13 to 18, so decide which version leads."),
 "single":(P2,"Standalone practice course."),
}
SL = {
 "dhs-equity-analysis-toolkit":(P1,"The official DHS method for equity analysis. The anchor for all policy and program work."),
 "dsd-01":(P1,"The first course for anyone new to Minnesota disability services."),
 "ipe-01":(P1,"The entry course to the intercultural practice series."),
 "di-accessibility-basics":(P1,"A short first course on accessibility for any employee."),
 "gc-new-supervisor":(P1,"The first course for a new supervisor."),
 "sm-first-week":(P1,"The first course for a new supervisor, focused on what they now answer for."),
 "sm-why-this":(P1,"Explains why equity is a supervisor's work. A good first course for supervisors."),
 "ipe-capstone":(P2,"An application project. Applying learning to real work is the strongest evidence of benefit."),
 "di-capstone":(P2,"An application project that removes a real barrier. Strong evidence of benefit."),
 "ipe-08":(P4,"Helps a learner choose what to study next. A navigation aid more than a course."),
 "sm-rules-fall-2026":(P4,"Time-bound summary of rules as of fall 2026. Needs an owner and a review date."),
 "sm-facilitator":(P4,"Guide for someone running a live practice session."),
 "facilitators-guide":(P4,"Guide for someone leading the curriculum with a group."),
 "equity-champion":(P4,"Describes a contribution procedure. Lookup material."),
 "somali-minnesota":(P4,"Community brief that staff look up when working with that community."),
 "gc-equity-committee":(P2,"Role guidance for equity committee and unit equity team members."),
 "gc-automated":(P2,"Equity in automated decisions is a growing need with no other course."),
 "gc-using-community":(P2,"Teaches staff to use community briefs for questions, not assumptions."),
 "gc-age":(P2,"Age is a protected class and no other course covers it."),
 "gc-systems":(P2,"Systems thinking supports the equity analysis courses."),
 "cultural-broker":(P3,"Explores the cultural broker role. Optional depth."),
 "culture-without-theater":(P3,"Reflective piece on real versus performed culture work."),
 "cv-":(P3,"Cultural values in depth for learners who want it."),
 "equity-inclusion-leadership":(P3,"Broad leadership overview that the Leader track covers course by course."),
 "di-leadership-case":(P3,"Makes the case for disability inclusion to leaders. Optional once commitment exists."),
 "di-facilitation":(P3,"For staff who lead peer learning."),
}
def rate(c):
  slug, ser = c["slug"], c["series"]
  if ser in ("ci-culture",) or (ser == "cq" and not re.match(r"cq-(cluster|leading)", slug)):
    return P4, "Culture profile that staff look up. Best attached to the matching community brief."
  for k, v in SL.items():
    if slug.startswith(k): return v
  if ser in MOD:
    n = num(slug)
    if (ser, n) in OV: return OV[(ser, n)]
    for lo, hi, p, why in MOD[ser]:
      if lo <= n <= hi: return p, why
  fold = c["rec"].startswith("Fold") and ser != "idi" and "inimization" not in c["title"]
  if fold and ser in ("single", "gc", "cq"):
    return P5, "TOPIC"
  if fold:
    p, why = SER.get(ser, SER["single"]); return p, why + " Overlaps the tracks on this topic by design, from this series' own angle."
  return SER.get(ser, SER["single"])
