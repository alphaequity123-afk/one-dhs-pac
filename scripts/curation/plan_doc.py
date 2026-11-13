import sys, os, re, collections
sys.path.insert(0, os.path.dirname(__file__))
from spine import build, C
from priority import rate, P1, P5
from docx import Document
from docx.shared import Pt, RGBColor, Inches
from docx.enum.section import WD_ORIENT
out = sys.argv[1]
rows, topic_of, _, _ = build()
from align import load, COMPS, A1, A2
_, res = load()
COMP = [c[1] for c in COMPS]; KEY = [c[0] for c in COMPS]
T = ["Foundational", "Intermediate", "Advanced"]
grid = collections.Counter(); start = collections.Counter(); al = collections.Counter()
for c in C:
  r = res[c["slug"]]
  if r["comp"] not in KEY: continue
  k = KEY.index(r["comp"]); grid[(k, c["tier"])] += 1; al[(k, r["cat"])] += 1
  if rate(c)[0] == P1: start[k] += 1
doc = Document(); st = doc.styles["Normal"]; st.font.name = "Calibri"; st.font.size = Pt(10)
sec = doc.sections[0]; sec.orientation = WD_ORIENT.LANDSCAPE; sec.page_width, sec.page_height = sec.page_height, sec.page_width
sec.left_margin = sec.right_margin = Inches(0.7); sec.top_margin = sec.bottom_margin = Inches(0.7)
NAVY = RGBColor(0, 0x38, 0x65)
def H(t, l):
  h = doc.add_heading(t, l)
  for r in h.runs: r.font.color.rgb = NAVY
def P(t, bold=False): doc.add_paragraph().add_run(t).bold = bold
def B(t): doc.add_paragraph(t, style="List Bullet")
def table(head, data, widths):
  t = doc.add_table(rows=1, cols=len(head)); t.style = "Light Grid Accent 1"
  for i, h in enumerate(head):
    cell = t.rows[0].cells[i]; cell.text = ""; cell.paragraphs[0].add_run(h).bold = True
  for d in data:
    cells = t.add_row().cells
    for i, v in enumerate(d): cells[i].text = str(v)
  t.autofit = False
  for row in t.rows:
    for i, w in enumerate(widths): row.cells[i].width = Inches(w)
  doc.add_paragraph()
doc.add_heading("One DHS People, Access and Culture: implementation plan for the new build", 0)
P("Draft for Gary Banks to decide from. This plan proposes. It imports nothing, removes nothing and writes no courses until you say so at each gate.", True)
H("1. What this plan rests on", 1)
B("The program is voluntary and open. Nothing is required, nothing is gated, and no one is scored. The design problem is relevance: each person should find what fits their job within a minute.")
B("The governing requirements are the One DHS PRD version 3.0 of September 11, 2026 and your directives of September 7 and 14. Section 9 lists the places where this rebuild needs you to confirm or update them.")
B("The competencies in Minnesota Management and Budget (MMB) job classifications and in MMB's leadership model are determinative. You decided this on November 13. They are the spine and the context of the application. Every resource must align with them substantially, and content will be revised where it does not.")
B("The audience is the roughly 2,300 employees of today's DHS, as you confirmed.")
B("The structure is a matrix of job family by MMB competency, with levels inside each cell. The job families are the ten proposed in the workforce research, built from bargaining unit and classification series. They are still a draft for your review.")
B("Learners can see levels. The owner workspace has a sign-in, with Edit, Unpublish, Archive and Restore screens. The new build is hosted on Railway. You decided these on November 13, and they change the PRD (see section 10).")
B("Every course and all 72 slide decks carry one classification, and Ask uses it. The draft is in the workbook named One DHS classification for Ask.")
B("The writing standard you accepted on November 13 applies to everything the program writes from here on.")
B("One DSD was the proof of concept, written mostly for policy and program professionals in one division. The work now is to make the same material serve every job family in the department.")
H("2. The logic model", 1)
P("The program is built backward from impact. Each column says what the program does or produces and how you would know.")
table(["Stage", "What it is in this program", "How you would know"], [
 ["Inputs", "MMB's leader competency model and class specifications as the spine; your approved content and practice knowledge; the DHS Equity Policy, the Equity Analysis Toolkit, the Olmstead Plan, CLAS and accessibility standards; books, recordings and job aids; Ask.", "Every resource carries its source, owner, review date, job families, competency, level and priority."],
 ["Activities", "A person arrives with a question or a piece of work. The program suggests a starting point for their role, teaches through a real DHS case, gives a job aid, and Ask answers from the same material with citations.", "Share of visits that reach a resource tagged for the person's chosen job family. Share of Ask answers that cite a program resource."],
 ["Outputs", "A course opened, a job aid used, an Ask answer, a practice artifact such as a revised notice or an equity analysis draft.", "Counts in aggregate by job family and competency. Never by named person."],
 ["Short-term outcomes: people know", "Shared language and the reasons behind the policy. This is what Foundational content is for.", "Voluntary knowledge checks in aggregate. Questions asked of Ask shift from definitions toward application."],
 ["Intermediate outcomes: people do", "People apply a skill to their own work: an accessible document, a structured interview, an equity analysis. This is what Intermediate content and job aids are for.", "Practice artifacts saved by choice. Short voluntary follow-up asking what happened when it was tried. Use of the Equity Analysis Toolkit, which the Equity Policy already expects."],
 ["Long-term outcomes: teams and leaders change practice", "Units change a routine, a form, a hiring step or a policy process. This is what Advanced content, the Leader track and consultation are for.", "Changes reported by units. Requests for consultation shift from basic questions to implementation."],
 ["Impact", "Fairer access and outcomes for the people DHS serves, and a workplace where staff are treated fairly.", "DHS's own equity and disparity measures and employee survey results. The program contributes to these. It does not claim them."]], [2.0, 4.1, 3.4])
P("The PRD draws a line this plan keeps: delivery, application and benefit are three different kinds of evidence. A course completion is delivery. It is not proof that practice improved.")
H("3. The structure: job family by MMB competency", 1)
P("The columns of the matrix are MMB\u2019s five leader competencies, its Leading with DEAI topics, and the job knowledge in each class specification. DHS requirements such as the Equity Policy, the Equity Analysis Toolkit, accessibility standards, the Olmstead Plan and CLAS sit under those columns as the DHS content of each skill. They are not separate columns.")
P("Every resource is tagged with the job families it is written for, one MMB competency and named skill, a level and a priority rating. A person chooses their job family once. That choice sets the order of what they see. Nothing is hidden, and they can change it at any time.")
P("Inside each cell of the matrix, content is ordered the same way:")
B("Recommended starting points for that role.")
B("Role courses, in a suggested sequence from knowing to doing to leading.")
B("Job aids and tools for the point of use.")
B("Depth: concept courses, books, recordings.")
B("Reference: policies, community briefs, directories and data.")
P("Learners see the level of every course and deck, as you decided. Levels describe the content. They are never a gate: every resource opens directly, with no prerequisite and no completion required first.")
H("Where the 653 existing courses fall on the MMB spine", 2)
P("The full course-by-course placement is in the alignment document. Twelve courses match no competency and are left out of this table.")
table(["MMB competency", *T, "Total", "Align substantially", "Need revision to align", "Recommended starting points"], [[COMP[i], *[grid[(i, t)] for t in T], sum(grid[(i, t)] for t in T), al[(i, A1)], al[(i, A2)], start[i]] for i in range(len(COMP))], [2.8, 1.0, 1.0, 1.0, 0.7, 1.0, 1.0, 1.1])
P("MMB grades each competency as in progress, proficient or expert. Those correspond to Foundational, Intermediate and Advanced.")
H("Where the existing courses fall by job family", 2)
table(["Job family (draft)", "Existing content written for it", "Gap"], [
 ["1. Executive leadership", "None written for this level.", "No executive version of any topic. Needs short, decision-focused briefs."],
 ["2. Managers and directors", "Leader track (94 courses); Leadership and growth series (26).", "Written for the Disability Services Division. Needs DHS-wide cases."],
 ["3. Supervisors", "Leader track; Supervisor and manager series (19), which is the most specific writing in the program.", "Supervisor series reads at grade 7 and needs the fuller voice."],
 ["4. Policy and program professionals", "Staff track (89); Intercultural practice series (38); Disability inclusion (25); Disability services practice (19).", "Best served. Most cases are disability services. Other administrations need their own."],
 ["5. Licensing, investigations and program integrity", "Program integrity series (4).", "Four courses for a large and sensitive function."],
 ["6. Eligibility and direct public service", "Parts of the Staff track on language access, plain language and disability etiquette.", "No track of its own, though the research rates this family deepest on access."],
 ["7. Data, research and evaluation", "Ten Leader track data courses; two Staff track data courses.", "Written for leaders who read data, not analysts who produce it."],
 ["8. Finance, contracts and grants", "Three Leader track courses on rates, budgets, grants and contracts.", "No practitioner version."],
 ["9. Enterprise professional services (legal, HR, communications, training)", "Hiring and workforce courses in the Leader track and the earlier standalone courses; plain language and accessibility how-to courses.", "Nothing written for attorneys, appeals or communications as such."],
 ["10. Administrative and technical support", "Accessible document how-to courses; Respectful Workplace and accommodation courses.", "No starting points written for this family."],
 ["Any team, any family", "Team track (99); Intercultural track (99); Diversity concepts (31).", "Team track names the Disability Services Division throughout."]], [2.6, 3.6, 3.3])
H("4. What to keep, rebuild, retire and add", 1)
P("These are proposals from the documents you already have. Each line is your decision.")
table(["Action", "What", "Scale"], [
 ["Keep and re-tag", "The four tracks, the practice series and the concept series, placed in the matrix as they are.", "About 560 courses"],
 ["Keep as reference", "Culture-by-country courses attached to their community briefs; community briefs; policies; directories; calendar; data.", "52 courses and about 4,000 reference items"],
 ["Revise to align", "The 401 courses whose topic matches the MMB spine and whose text does not yet connect to the work of a job class. Each gets the competency named, real DHS job context and, where it was written for one division, a department-wide frame.", "401 courses, in priority order"],
 ["Rebuild the voice", "Lift the repeated sentences and cautions out of the tracks. Give the supervisor, standalone and culture series the fuller voice. Add DHS specifics to every lesson.", "All kept courses, in priority order, starting with the 49 recommended starting points"],
 ["Retire or merge", "Standalone courses that repeat a track topic; the second copy of 42 community briefs; 648 profiles of individual people; pages and pathways of the old applications.", "41 courses and about 1,900 other items"],
 ["Add: role versions", "The same 70 topics written for the job families that have nothing: executives, licensing and program integrity, eligibility and public service, data, finance, enterprise services, administrative support.", "Start with the recommended starting points for each family. That is roughly 150 to 250 new short courses, which is within the 30 percent you said you are open to."],
 ["Add: DHS-wide versions", "Team track courses that name the Disability Services Division get a department-wide version. The division version stays for the division.", "About 30 courses"],
 ["Keep and classify", "The 72-deck slide curriculum (24 Foundational, 24 Intermediate, 24 Advanced), tagged in the same scheme as the courses so Ask can use it.", "72 decks"],
 ["Defer", "Content about Native American communities and Tribal Nations stays with the Office of Indian Affairs and the DHS offices that handle Tribal matters.", "Per your September 14 directive"]], [1.7, 5.2, 2.6])
H("5. How Ask uses the structure", 1)
B("Ask stays broad. It answers any question using reasoning, the program's resources and outside research when the question calls for it, as the PRD requires.")
B("Every course, lesson and slide deck carries the same tags: level, topic, MMB competency and named skill, job families, priority rating and its place in a sequence. Ask's search uses those tags directly. The 72 slide decks are classified in the same scheme as the courses, so Ask treats them as one body of material.")
B("Ask reads the person's chosen job family and, where they state it, their level of experience. It searches passages, not whole documents, and ranks passages tagged for that family and competency first.")
B("When the question is “where do I start,” Ask offers the recommended starting point for that family and the next step in the sequence. When the question is about a piece of work, it offers the job aid and the course that teaches it.")
B("Every statement drawn from the program carries a citation that opens the exact passage. Ask separates evidence, interpretation, uncertainty and official authority.")
B("Unpublished and archived resources leave Ask at once. Ask never cites what is not available.")
B("Every answer leaves a durable record for you: the question, the answer, the sources and the outcome. Records are not shared with other staff and are never used to score anyone.")
B("Role is a choice the person makes on the page. It is not read from personnel data and is not stored as a record about them.")
H("6. How mastery and impact are measured", 1)
B("Mastery is shown by application, not by completion. Each course ends with a task on the learner's own work, and the learner may keep the result.")
B("Measures are reported in aggregate by job family, competency and administration. There is no individual ranking, no compliance score and no label attached to a person. The PRD forbids those and this plan keeps that.")
B("The intercultural development continuum organizes content. An individual's place on it is never inferred, stored or shown.")
B("Completion here does not count toward required DHS training unless leadership approves an exception, and the standing notice says so.")
B("Three questions are asked of the program each quarter: who is it reaching by job family, what are people doing with it, and what changed in a unit's practice. The third is gathered through you and the Equity Directors, not through tracking.")
H("7. Build phases, in order, with your decision at each gate", 1)
table(["Phase", "What gets built", "What you decide at the gate"], [
 ["0. Decisions on the drafts", "Nothing is built. You mark the topic spine, the priority ratings, the books and media list and the matrix.", "What is kept, retired and re-rated. Whether the alignment findings and the ten job families are right."],
 ["1. Foundation", "The new Supabase project and the new application shell, using the live One DSD application as the visual reference. The owner sign-in and the owner screens for Edit, Unpublish, Archive and Restore, with a history of every change. The knowledge base gains fields for job family, competency, level, priority, sequence and review date.", "Approve creating the Supabase project. Name the code repository. Hosting is Railway, as you decided."],
 ["2. Tag and import what you kept", "Kept content is imported as it is and tagged into the matrix. Every item is split into passages for Ask.", "Approve the tagging sheet before import. Spot-check a sample of each series."],
 ["3. Ask", "Passage search, ranking by role, cited answers, outside research, durable records. Tested with a set of real questions for each job family.", "Review the answers to the test questions. Ask goes no further until you are satisfied with them."],
 ["4. Voice and specificity", "The kept courses are revised to the writing standard, starting with the 49 recommended starting points.", "Approve five sample rewrites before any rewriting at scale."],
 ["5. Role versions for the missing job families", "New short courses for the families with gaps, starting points first.", "Which job families come first. Who in each family reviews for accuracy."],
 ["6. Books, media and job aids", "Each book, recording and job aid attached to the courses it supports. Recordings pulled from storage and checked.", "Approve the attachments."],
 ["7. Measurement", "Aggregate reporting by job family and competency. The quarterly review questions.", "Approve what is collected. The staff-record retention decision in the PRD must be settled first."],
 ["8. Launch readiness", "Accessibility to WCAG 2.2 AA, privacy review, deployment and live verification, as the PRD requires.", "The release decision."]], [2.0, 4.2, 3.3])
H("8. Risks I would watch", 1)
B("Scale without specificity. A thousand generic courses would be worse than 300 specific ones. The specificity rule and the sample gate in phase 4 guard against this.")
B("Role versions written without people from that role. A course for investigators has to be checked by an investigator. Each new family needs a named reviewer.")
B("Stale reference material. Policies, directories and rule summaries need an owner and a review date, or Ask will cite them with confidence after they change.")
B("Measurement drifting into monitoring. Aggregate only, and the choice of role stays with the person.")
H("9. Things only you can settle", 1)
B("A count of DHS employees by job class from DHS Human Resources. With it I can read the MMB class specification for every class that matters and finish the job-knowledge side of the spine. Today only a few human services class specifications have been read.")
B("The ten job families. They are a proposal from the workforce research and need your review.")
B("Your test for substantial alignment, and what happens to the 12 courses that match no MMB competency.")
B("Whether levels are named Foundational, Intermediate and Advanced, or in progress, proficient and expert as MMB names them.")
B("Whether the 72-deck curriculum also becomes the pattern for recommended starting points. It is now classified with everything else either way.")
H("10. Changes to the PRD that your decisions make", 1)
P("The PRD is version 3.0, dated September 11, 2026. These decisions of November 13 differ from it. A short version 4.0 would keep everyone working from one document, and I can draft it when you are ready.")
table(["PRD says", "You decided", "Effect"], [
 ["DHS-04: no level labels.", "Learners can see levels.", "Levels are shown. The rule that nothing is gated stays."],
 ["KPI-15 and the September 9 owner access rule: no sign-in of any kind for the owner.", "The new build has an owner sign-in.", "Owner screens sit behind a sign-in. Staff pages stay open with no sign-in."],
 ["Production is the Vercel project for One DHS.", "Railway.", "Deployment steps in the PRD are rewritten for Railway."],
 ["About 4,000 staff.", "About 2,300 staff.", "Audience and job family sizing use the current DHS."],
 ["No organizing competency framework.", "MMB job classifications and leadership model are determinative.", "Every resource is tagged and, where needed, revised to align."],
 ["Reading level of roughly grades 10 to 12 in the repository writing rule.", "The writing standard accepted November 13.", "Body text at grade 11 to 13, layered, specific to DHS work."]], [3.2, 2.8, 3.5])
doc.save(out); print("ok", {COMP[i]: sum(grid[(i, t)] for t in T) for i in range(len(COMP))})
