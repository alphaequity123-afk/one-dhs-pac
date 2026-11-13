import sys, json
from openpyxl import load_workbook
from openpyxl.styles import Font, PatternFill, Alignment
path = sys.argv[1]
wb = load_workbook(path)
if "Gap map" in wb.sheetnames: del wb["Gap map"]
ws = wb.create_sheet("Gap map", 1)
H = Font(bold=True, color="FFFFFF"); FILL = PatternFill("solid", fgColor="003865"); NEW = PatternFill("solid", fgColor="FFF7E0"); SEC = Font(bold=True, size=13)
def head(cols, widths=None):
  ws.append(cols); r = ws.max_row
  for i in range(1, len(cols)+1):
    c = ws.cell(r, i); c.font = H; c.fill = FILL; c.alignment = Alignment(wrap_text=True, vertical="top")
def row(vals, new=False):
  ws.append(vals); r = ws.max_row
  for i in range(1, len(vals)+1):
    c = ws.cell(r, i); c.alignment = Alignment(wrap_text=True, vertical="top")
    if new: c.fill = NEW
def section(t, note=""):
  ws.append([]); ws.append([t]); ws.cell(ws.max_row, 1).font = SEC
  if note: ws.append([note])

ws.append(["Gap map: Foundational common core, Intermediate modules and Advanced follow-ons (draft for review)"]); ws["A1"].font = Font(bold=True, size=14)
ws.append(["Shape: a pyramid by reach. Foundational is a short required core (34 courses, 4 of them new). Intermediate is the largest, organized in modules of 10. Advanced is deeper practice for anyone, with a leadership strand. Highlighted rows are new courses to write."])

CORE = [
 ("Shared understanding of equity, policy and key terms", [
   ("People, Access and Culture at DSD: what it means and why it matters", "dc-s1", "Explain in two sentences why equity is part of every DHS job, including yours.", "In two sentences, why does equity apply to the work you do?"),
   ("The DHS Equity Policy for staff", "dc-s2", "Describe what the DHS Equity Policy asks of every employee.", "What does the Equity Policy ask you to do before a decision is final?"),
   ("Equity vs. equality", "dc-s3 (absorbs div-f10)", "Tell equity, equality and fairness apart using a real example.", "Give one example where equal treatment produces an unequal result."),
   ("How systems create unequal outcomes", "dc-s5", "Explain how a neutral-looking rule or process can produce unequal results.", "Name one rule in your area that could affect groups differently, and how."),
   ("Intersectionality in everyday work", "dc-s9 (absorbs div-f09)", "Recognize that people hold several identities at once and that barriers can stack.", "Describe how two identities together might change someone's experience of a service."),
 ]),
 ("Disability inclusion and rights", [
   ("Foundations of Disability Services in Minnesota", "dsd-01", "Describe how disability services are organized in Minnesota and where DSD fits.", "Who decides eligibility for a waiver, and who delivers the service?"),
   ("Models of disability: medical, social, and rights-based", "dc-s12 (absorbs di-models, ipe-02)", "Explain the medical, social and rights-based models and why DHS uses a rights-based approach.", "Describe the same barrier using the medical model and then the social model."),
   ("Understanding ableism", "dc-s15", "Recognize ableism in everyday practices, language and assumptions.", "Name one assumption about disability you have seen at work and a better alternative."),
   ("Person-centered practices in Minnesota", "dc-s21 (absorbs ipe-04)", "Explain what person-centered practice and informed choice require of staff.", "What makes a plan person-centered rather than service-centered?"),
   ("Minnesota's Olmstead Plan for staff", "dc-s23", "Explain the Olmstead decision and what Minnesota's plan means for daily work.", "What does 'the most integrated setting' mean, and who decides?"),
 ]),
 ("Intercultural competence and community knowledge", [
   ("What is culture?", "dc-i1 (absorbs dc-i2 iceberg, dc-i3)", "Describe culture as learned, shared and changing, mostly below the surface.", "Name two parts of your own culture that others would not see right away."),
   ("Your own cultural identity", "dc-i4", "Describe your own cultural identity and how it shapes what feels 'normal'.", "What is one thing you treat as normal that another person might not?"),
   ("Generalizations vs. stereotypes", "dc-i8 (absorbs div-f07)", "Use cultural knowledge as a starting question, not a conclusion about a person.", "Turn this stereotype into a respectful question you could ask instead."),
   ("How intercultural development works", "dc-i11 (absorbs dc-i12, idi series)", "Describe the stages of intercultural development and that growth is possible.", "Which stage describes 'we're all the same, so I treat everyone the same'?"),
   ("Cultural humility in public service", "dc-s31 (absorbs cultural-humility-vs-checklist)", "Practice curiosity, self-reflection and shared power instead of a checklist.", "How is cultural humility different from cultural competence?"),
 ]),
 ("Language access and accessible communication", [
   ("Language access rights and duties", "dc-s51 (promoted; absorbs ipe-10, language-access-plan)", "State who has a right to language help at DHS and what staff must do.", "A caller speaks limited English. What must you offer, and at what cost to them?"),
   ("Plain language basics", "dc-s55 (promoted; absorbs plain-language-in-human-services)", "Write and speak so people can find, understand and use information the first time.", "Rewrite this sentence in plain language."),
   ("Why digital accessibility matters", "dc-s61 (promoted)", "Explain who is shut out by inaccessible documents and what the State standard requires.", "Name two things that make a Word document unusable with a screen reader."),
   ("Person-first and identity-first language", "dc-s13", "Choose respectful disability language and follow the person's preference.", "When would you use identity-first language, and how would you know?"),
 ]),
 ("Inclusive team culture and belonging", [
   ("What makes a DSD team inclusive", "dc-t1 (promoted)", "Describe the everyday behaviors that make a team inclusive.", "Name one practice on your team that helps or hinders inclusion."),
   ("Culture is what we do every day", "dc-t2 (promoted)", "Connect team culture to daily habits, not slogans.", "What is one unwritten rule on your team?"),
   ("Belonging at work: what it is and why it matters", "dc-t3 (promoted; absorbs di-disability-diversity-belonging)", "Explain belonging and how it affects work and retention.", "What is one thing that helped you feel you belonged on a team?"),
   ("Everyone shapes culture, not just leaders", "dc-t7 (promoted)", "Identify how any team member shapes culture.", "Name one thing you could do this week that would shift your team's culture."),
   ("Microaggressions: recognition, intent, and impact", "div-f02 (absorbs dc-s73)", "Recognize microaggressions and separate intent from impact.", "Someone says 'I didn't mean it that way.' What still matters?"),
 ]),
 ("Equitable workforce practices", [
   ("Protected classes under the Minnesota Human Rights Act", "dc-s7 (moved from intercultural)", "List the protected classes and what they mean for employment decisions.", "Is 'public assistance status' a protected class in Minnesota employment?"),
   ("The Respectful Workplace Policy for staff", "dc-s81 (promoted)", "Describe what the policy requires and how to raise a concern.", "Where do you go if you experience disrespect at work, and what happens next?"),
   ("Requesting a reasonable accommodation", "dc-s83 (promoted; absorbs di-accommodations, gc-accommodation-transitions)", "Explain how anyone can request an accommodation, in plain words, and who decides.", "Does a request have to say 'ADA' or 'reasonable accommodation'?"),
   ("NEW: How fair employment decisions work at DHS", "new", "Explain the basics of fair hiring, assignments, development and promotion at the State.", "Name two steps that keep a hiring decision fair before anyone sees a candidate."),
 ]),
 ("Equity in policy, programs, budget and data", [
   ("Using an equity lens in your work", "dc-s91 (promoted)", "Apply four basic equity questions to a decision in your own work.", "Who benefits, who is burdened and who is missing from this decision?"),
   ("NEW: What an equity analysis is and when DHS uses one", "new", "Explain the difference between an equity scan and a full equity analysis and when each applies.", "Your unit is changing an eligibility form. Scan or full analysis, and why?"),
   ("NEW: Reading equity data: averages, gaps and who is missing", "new", "Read a simple disaggregated table and spot gaps that averages hide.", "The average wait is 30 days. What else do you need to know before calling it fair?"),
 ]),
 ("Leading equity and systems change", [
   ("Your role in equity, whatever your job", "dc-s6 (moved from shared understanding)", "Identify where your own role has influence over equity outcomes.", "Name one decision you touch where equity could be considered earlier."),
   ("Executive Order 23-12 for staff", "dc-s8", "Explain what Executive Order 23-12 requires of agencies and staff.", "What does EO 23-12 ask agencies to do differently?"),
   ("NEW: Influence without authority: equity in the work you touch", "new", "Use questions, evidence and timing to influence decisions you do not own.", "How would you raise an equity concern about a decision your manager owns?"),
 ]),
]

section("1. Foundational common core (required for everyone)", "Each course maps to one short-term outcome and ends with a short 'can you explain it' check.")
head(["Outcome area", "Course", "Source", "Short-term outcome (learner can...)", "Check question"])
n_core = n_new = 0
for area, items in CORE:
  for title, src, outc, check in items:
    row([area, title, src, outc, check], new=src == "new"); n_core += 1; n_new += src == "new"
row([f"Total: {n_core} core courses ({n_new} new)", "", "", "", ""])

GAPS = [
 ("Shared understanding of equity, policy and key terms", "Core is complete (5).", "Staff use shared terms correctly in meetings and documents.", "dc-s10, dc-s30, div-f05, ipe-03/07/08 move to Intermediate as a 'Core concepts in practice' module.", "None.", "Leaders explain and defend equity decisions in public.", "dc-l1 to dc-l10 (leading equity), div-a series (structural and identity harm).", "None."),
 ("Disability inclusion and rights", "Core is complete (5).", "Staff apply person-centered, rights-based practice.", "Module 'Disability practice' (dc-s11, s16, s17, s19, s20, s24 to s29, s32) and dsd-02 to dsd-13.", "None.", "Staff handle complex cases; leaders design for integration.", "dc-l11 to dc-l20, dsd-leading-system-change, brain injury and co-occurring courses.", "None."),
 ("Intercultural competence and community knowledge", "Core is complete (5).", "Staff adapt communication and practice across cultures.", "Modules: IDC stages (dc-i13 to i20), CQ (i21 to i30), Communication (i31 to i40), Frameworks (i41 to i50), Disability and culture (i51 to i60), Minnesota communities (i61 to i70 with dc-s33 to s40), Conflict (i71 to i80), Identity (i81 to i90).", "Culture-by-country material now sits in Reference as culture profiles.", "Staff build intercultural practice into programs and coach others.", "dc-i91 to i100, dc-l81 to l85, cq-leading (folded).", "None."),
 ("Language access and accessible communication", "Core is complete (4).", "Staff produce accessible, plain-language, translated materials.", "Modules: Language access (dc-s52 to s60), Digital accessibility (dc-s62 to s70).", "None.", "Staff lead accessible communication for programs.", "dc-l64 to dc-l66, dc-l84, dc-l95, dc-l96.", "Thin for non-leaders: consider one practice-level Advanced course on accessible public communications (from ipe-09)."),
 ("Inclusive team culture and belonging", "Core is complete (5, 4 promoted from the Team track).", "Teams build trust, run inclusive meetings and handle conflict.", "Team track in modules: Trust and belonging (t11 to t20), Forming teams (t21 to t30), Communication (t31 to t40), Meetings and decisions (t41 to t50), Hybrid work (t51 to t60), Conflict and repair (t61 to t70), Cross-unit work (t71 to t80), Partnerships (t81 to t90), Sustaining culture (t91 to t100).", "Too large as one pathway: split into the 9 modules shown.", "Staff and leaders repair harm and lead culture change.", "dc-l71 to dc-l80, div-a06, ipe-26 (folded into dc-l75).", "None."),
 ("Equitable workforce practices", "Gap filled: 3 promoted plus 1 new course.", "Staff take part fairly in hiring panels, onboarding and peer development.", "dc-s82, dc-s84, single-topic courses (folded into dc-l53 to l58).", "Intermediate for non-supervisors is thin.", "Deeper practice for anyone, plus the supervisor strand.", "Supervisor strand: sm series (19). Leadership: dc-l51 to dc-l60.", "NEW Advanced for anyone: 'Serving on a fair hiring panel and giving fair peer feedback' (from dc-l54, sm-hiring-decisions, screening-and-selection)."),
 ("Equity in policy, programs, budget and data", "Gap filled: 1 promoted plus 2 new courses.", "Staff complete an equity scan and read service data by group.", "dc-s92 to s96, ipe-12 and 13 (folded), DHS Equity Analysis Toolkit.", "None once Foundational is filled.", "Staff complete a full equity analysis; leaders apply it to budgets, rates and contracts.", "Leadership strand: dc-l21 to dc-l40.", "NEW Advanced for anyone: 'Conducting a full equity analysis, start to finish' (from the toolkit course, Director toolkit templates, dc-l21, dc-l30). NEW: 'Analyzing disaggregated service data' (from dc-l34, dc-l35, ipe-33)."),
 ("Leading equity and systems change", "Gap filled: 2 moved plus 1 new course.", "Staff lead small changes in their own work and coach peers.", "ei-conversations-and-leadership, gc series for emerging leaders.", "Thin: consider promoting 3 gc courses (leading without authority, coaching conversations, systems thinking) to Intermediate.", "Leaders run systems change and sustain it.", "dc-l91 to dc-l100, gc series, pi series, change management (folded).", "None."),
]
section("2. Gap map by outcome area and tier")
head(["Outcome area", "Foundational", "Intermediate outcome", "Intermediate courses and modules", "Intermediate gap", "Advanced outcome", "Advanced courses", "Advanced gap"])
for g in GAPS: row(list(g))

NEWC = [
 ("NEW Foundational: How fair employment decisions work at DHS", "Equitable workforce practices", "Explain the basics of fair hiring, assignments, development and promotion at the State.",
  "1. Decisions follow criteria set before candidates are seen. 2. Protected classes and what fair selection means in practice. 3. Stretch assignments and development are opportunities that must be shared fairly. 4. Where to ask questions or raise concerns (HR, Respectful Workplace).",
  "Name two steps that keep a hiring decision fair before anyone sees a candidate.", "equal-opportunity-in-employment, job-design-and-the-posting, screening-and-selection, dc-l53, dc-l57, sm-hiring-decisions"),
 ("NEW Foundational: What an equity analysis is and when DHS uses one", "Equity in policy, programs, budget and data", "Explain the difference between an equity scan and a full equity analysis and when each applies.",
  "1. The Equity Policy requires analysis before decisions are final. 2. Scan vs. full analysis: what goes in and who decides. 3. The four core questions: who benefits, who is burdened, who is missing, what changes. 4. Where the toolkit and templates live.",
  "Your unit is changing an eligibility form. Scan or full analysis, and why?", "DHS Equity Analysis Toolkit course, job aid 'Equity scan or full equity analysis', Equity Director toolkit foundation, dc-s92"),
 ("NEW Foundational: Reading equity data: averages, gaps and who is missing", "Equity in policy, programs, budget and data", "Read a simple disaggregated table and spot gaps that averages hide.",
  "1. Why averages hide differences. 2. Reading a table broken out by group. 3. Who is missing from the data and why it matters. 4. Pairing numbers with lived experience. 5. Privacy when data describes small groups.",
  "The average wait is 30 days. What else do you need to know before calling it fair?", "dc-s93, dc-l34, dc-l35, dc-l36, Equity data baseline pages (goal 1 to 6)"),
 ("NEW Foundational: Influence without authority: equity in the work you touch", "Leading equity and systems change", "Use questions, evidence and timing to influence decisions you do not own.",
  "1. Map where your role touches a decision. 2. Ask questions early, before options are fixed. 3. Bring evidence and the people affected. 4. Escalate respectfully and document.",
  "How would you raise an equity concern about a decision your manager owns?", "gc-leading-without-authority, gc-advising-decision-makers, dc-s6, dc-l8"),
 ("NEW Advanced: Conducting a full equity analysis, start to finish", "Equity in policy, programs, budget and data", "Complete a full equity analysis on a real change, with evidence and participation.",
  "1. Scope and intake. 2. Evidence and data. 3. Engagement with affected people. 4. Options and mitigation. 5. Record, decision and follow-up.", "Walk through your analysis of a sample change and defend one recommendation.",
  "DHS Equity Analysis Toolkit, Director toolkit templates, dc-l21, dc-l24, dc-l30"),
 ("NEW Advanced: Analyzing disaggregated service data", "Equity in policy, programs, budget and data", "Analyze service data by group and report findings responsibly.",
  "1. Choosing comparisons. 2. Small numbers and suppression. 3. Testing explanations. 4. Communicating findings with care.", "Interpret a sample table and write two careful sentences about it.", "dc-l34, dc-l35, dc-l39, ipe-33"),
 ("NEW Advanced: Serving on a fair hiring panel and giving fair peer feedback", "Equitable workforce practices", "Take part in selection and peer review in a way that is structured and bias-aware.",
  "1. Structured questions and scoring. 2. Notes that record evidence, not impressions. 3. Calibration. 4. Feedback across difference.", "Score a sample answer against the criteria and explain your score.", "dc-l54, sm-hiring-decisions, screening-and-selection, dc-t63, dc-t64"),
]
section("3. Outlines for new courses (not written yet)")
head(["Course", "Outcome area", "Outcome (learner can...)", "Key points", "Check question", "Source material to draw on"])
for n in NEWC: row(list(n), new=True)

for col, w in zip("ABCDEFGH", [36, 46, 40, 52, 40, 38, 40, 46]): ws.column_dimensions[col].width = w
wb.save(path)
print("gap map written", n_core, n_new)
