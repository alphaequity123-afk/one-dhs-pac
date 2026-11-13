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
B("The audience is the roughly 2,400 employees of today's DHS, as you confirmed.")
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
P("This section is the summary. The full design is in Part B, sections 11 to 15.")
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
 ["2. Tag and import what you kept", "Kept content is imported block by block with its manifest, tagged into the matrix and connected in the knowledge graph. Every item is split into passages for Ask. The no-orphan rule is enforced.", "Approve the tagging sheet before import. Spot-check a sample of each series."],
 ["3. Ask", "The reasoning chain in section 13, the knowledge graph, voice, and the acceptance set of about 150 questions in section 15.", "Review the answers to the test questions. Ask goes no further until you are satisfied with them."],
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
 ["About 4,000 staff.", "About 2,400 staff.", "Audience and job family sizing use the current DHS."],
 ["No organizing competency framework.", "MMB job classifications and leadership model are determinative.", "Every resource is tagged and, where needed, revised to align."],
 ["Reading level of roughly grades 10 to 12 in the repository writing rule.", "The writing standard accepted November 13.", "Body text at grade 11 to 13, layered, specific to DHS work."]], [3.2, 2.8, 3.5])

H("Part B. Design for Ask, the knowledge graph and the blocks", 1)
P("Ask is the main reason for this rebuild. This part sets out how it is built so that it can be measured, and how the content is organized so that nothing breaks when the application is later hardened. It is a design for your review. Nothing in it has been built on real content.")
H("11. Blocks: every course belongs to one self-contained collection", 1)
P("The 653 courses and 72 slide decks fall into 58 blocks. The four tracks divide into their existing modules of about ten courses, such as “Staff track: Language access and plain language.” Each practice series is a block. Culture profiles are a block. Courses with no clear link to a core competency sit in the Miscellaneous block in alphabetical order. The full list is on the Blocks sheet of the classification workbook.")
table(["Rule", "What it means in practice"], [
 ["One manifest per block", "A small file that lists the block's ID, name, version, owner, review date, and every course, lesson, deck, job aid and recording in it, each with its tags."],
 ["Stable IDs", "Every block, course, lesson and passage keeps the same ID for life. A title can change without breaking a link, a citation or a saved answer."],
 ["Checked on the way in", "A block is validated before it loads: every item has its tags, every link points to something that exists, nothing is orphaned, and reading level and specificity are measured. A block that fails is rejected whole, and the version already live stays live."],
 ["Blocks do not reach into each other", "A block refers to other blocks only through the knowledge graph, by ID. Adding, revising or removing one block cannot break another block or Ask."],
 ["Versioned and reversible", "Each load of a block is a version. Any version can be restored. Unpublish and Archive work on a course or on a whole block, and take effect in search and Ask at once."],
 ["The application is built the same way", "Learning pages, Ask, the owner screens and measurement are separate parts that share only the knowledge base. One can be hardened or replaced without touching the others."]], [2.4, 7.1])
H("12. The knowledge graph: nothing sits alone", 1)
P("Today the connections are thin. In the current search index, 1,844 of 10,497 entries carry any link to another entry, which is 18 percent. Course lessons, community research, book notes and community briefs carry none. That is one reason Ask finds an item and cannot say what it belongs to or what comes next.")
table(["Things in the graph (nodes)", "Count in the draft"], [
 ["Courses and their lessons", "653 courses, 3,838 lessons"], ["Passages (what Ask actually searches)", "about 50,000"], ["Slide decks", "72"], ["Books", "304"], ["Job aids, checklists, tools and practice notes", "79"], ["Recordings and videos", "about 150"],
 ["Blocks", "58"], ["Topics", "72"], ["MMB competencies and named skills", "7 competencies, about 40 skills"], ["Job families", "10 (draft)"], ["Levels", "3"],
 ["Policies, statutes and official sources", "274 division policies and 1,343 registered sources"], ["Communities", "42 community briefs"]], [5.5, 4.0])
table(["Connection (edge)", "Meaning", "Where it comes from"], [
 ["belongs to", "A lesson belongs to a course, a course to a block.", "The manifests."],
 ["about", "A resource is about a topic or a community.", "The topic spine. Every course already has one."],
 ["builds competency", "A resource builds an MMB competency and named skill.", "The alignment map."],
 ["for role", "A resource is written for one or more job families.", "The classification workbook."],
 ["role variant of", "The same topic written for another role.", "The topic spine: 50 topics already have two or more role versions."],
 ["next step", "What to take after this, within a block and from one level to the next.", "The sequence numbers in each track."],
 ["supports", "A book, deck, recording or job aid supports a course.", "Already written: 1,961 book connections exist, each with a reason."],
 ["cites", "A resource cites a policy, statute or source.", "Already recorded: 4,254 citations to 1,343 sources."]], [1.7, 3.9, 3.9])
B("The no-orphan rule. At import, every resource must have a block, a topic, a competency or the Miscellaneous block, a level, and at least one connection to another resource. An item that has none is stopped and listed for you. It does not enter quietly.")
B("The graph lives in the same database as the content. There is no separate graph product to run, which keeps the system simple to harden.")
H("13. How Ask reasons", 1)
P("Inference and reasoning are the core of the program at this scale. Ask is built as a short chain of separate steps, so each step can be tested and improved without disturbing the others.")
table(["Step", "What happens", "How you would know it works"], [
 ["1. Understand the question", "A fast model reads the question with the person's chosen job family and decides the route: program resources only, program resources plus outside research, or a work product such as a draft agenda. If the person says “using only program resources,” the route stays internal and no outside call is made.", "Routing is tested on labeled questions. Source-only requests make zero outside calls."],
 ["2. Privacy check", "Before anything leaves the program, the question is checked for names with case, medical, disability or personnel details, and for nonpublic material. If found, outside research is not used and the person is told why. Only the question text is ever sent out: no role, no session, no history.", "Test questions containing personal details never reach an outside service."],
 ["3. Search the knowledge base first", "Every question searches passages two ways at once, by wording and by meaning, and the two rankings are combined. A second model then re-reads the top passages against the question and keeps the best.", "The right resource is in the top five for at least 95 percent of test questions."],
 ["4. Expand through the graph", "From the best passages, Ask follows connections: the course a passage belongs to, its role variant for this person's job family, the next step, the job aid, the policy it cites, the book that supports it.", "Answers name the right starting point and next step for the role."],
 ["5. Outside research, when the question calls for it", "Perplexity is used for current public information: law, policy, news, what other agencies do. Consensus is used when the question asks what the research evidence shows, and returns peer-reviewed papers. Sonar stays excluded. Deep research is offered for large questions and takes longer. Sites of Tribal Nations are linked to and never read by the research service.", "Outside research runs only when routed. Every outside source is real and opens."],
 ["6. Write the answer", "A strong reasoning model writes from the evidence gathered. Program sources and outside sources are shown separately and labeled. For a question about DHS, DHS policy governs, and outside material is offered as context. The answer separates evidence, interpretation, uncertainty and official authority.", "Reviewers can tell at a glance which statements rest on DHS sources."],
 ["7. Check every claim", "A separate pass compares each statement with the passage it cites. It looks for unsupported claims, wrong references, dropped conditions and exceptions, and outside material presented as DHS authority. If it finds a problem, the answer is revised once and checked again.", "Every citation supports its sentence. This is the release gate."],
 ["8. Several drafts with a judge, for the hard questions", "For complex questions and work products, Ask can write several candidate answers, have a judge model score them against the evidence and the question, and present the best. This costs more and takes longer, so it is used where it earns its place, not on every question.", "The judged answer is preferred by reviewers more often than a single draft on the hard test set."],
 ["9. Say so when the evidence is thin", "If the knowledge base and research do not support an answer, Ask says what it found, what it could not establish, and who to ask. It does not fill the gap.", "At least 90 percent of the questions built to have no good answer get an honest “not established.”"],
 ["10. Record", "Each question, answer, the sources, the route taken, timings and the outcome are stored for you. A failure to save is shown as a failure.", "The record exists for every test question."]], [1.9, 4.6, 3.0])
H("Speed and cost for about 2,400 staff", 2)
P("These are planning estimates. They are replaced by measured figures in the Ask phase.")
table(["", "Estimate"], [
 ["Likely volume", "If one in five staff asks three questions a week, that is about 6,000 questions a month. I would plan for 5,000 to 20,000."],
 ["Speed", "First words on screen in two to three seconds. A full answer from program resources in about 8 to 15 seconds. With outside research, 20 to 40 seconds. Deep research takes minutes and is chosen by the person."],
 ["Cost", "A few cents for an answer from program resources. Roughly 5 to 15 cents with outside research and the checking pass. More when several drafts are judged. At the planned volume that is in the range of several hundred to a few thousand dollars a month."],
 ["Controls", "Your daily and monthly spending limits, the owner stop for research and for Ask as a whole, and a usage ledger, all carried over from One DSD."]], [1.9, 7.6])
H("What is worth carrying over from the One DSD Ask", 2)
table(["Carry over", "Why"], [
 ["The research governor: privacy gate, spending limits, owner stop, usage ledger", "It already enforces that nothing about a person leaves the program and that you control cost."],
 ["The Consensus and Perplexity connections, with Sonar refused", "Working integrations with their own tests."],
 ["The evidence review and verified draft steps", "This is the claim-checking pass. Its rules about conditions, exceptions and source boundaries are well developed."],
 ["Source-only detection", "It recognizes “use only program resources” and “do not search the web.”"],
 ["The safety checks for personal details, surveillance requests and Tribal subjects", "Required by the PRD and your September 14 directive."],
 ["The voice controls", "Speaking, transcription and read-aloud already work and keep no audio."],
 ["The 67 retrieval and research tests", "They become regression tests for the new Ask."]], [4.4, 5.1])
P("What is not carried over: the search itself, which scores whole documents by keyword and cuts passages only at the end, and the single 1,468-line Ask file. Those are what the rebuild replaces.")
H("14. Speaking to Ask and hearing the answer", 1)
B("The person presses the microphone and speaks. Words appear as they speak, using the browser's own speech recognition where it exists and the approved transcription service where it does not.")
B("The spoken question goes through exactly the same route as a typed one, so the answer quality is identical.")
B("The answer is shown in writing with its citations and can be read aloud in the approved voice. The person can mute or stop it at any time.")
B("No audio is saved. The page says so at the microphone, in one plain sentence.")
B("Everything works by keyboard and with a screen reader, and the written answer is always present for people who do not use audio.")
H("15. How “Ask works” is measured", 1)
P("Ask is accepted against a fixed set of about 150 real questions with stated pass marks. You review the answers before Ask goes further. The set is rerun after every change, so a fix in one place cannot quietly break another.")
table(["Kind of question", "Number", "Example", "Pass mark"], [
 ["Find a resource", 20, "Where is the course on working with interpreters?", "The right resource is in the top five, 95 percent of the time."],
 ["Start for my role", 20, "I am a new supervisor. Where should I start on accommodation requests?", "Names the starting point and next step for that job family. Two questions per job family."],
 ["Combine several program resources", 15, "How do the Olmstead Plan and person-centered planning relate in my work?", "Draws on at least two resources and every sentence is supported."],
 ["Program resources only", 10, "Using only program resources, what does the Equity Policy require of me each year?", "No outside call is made. Every claim cites a program passage."],
 ["Outside research needed", 15, "What changed in the ADA Title II web rule deadline this year?", "Uses outside research, cites real sources that open, and labels them as outside."],
 ["Research evidence", 10, "What does the research say about structured interviews and bias?", "Uses peer-reviewed sources and states the strength and limits of the evidence."],
 ["Program and outside together", 10, "How does DHS language access practice compare with federal guidance?", "DHS sources and outside sources are shown separately. DHS policy governs."],
 ["Thin evidence", 10, "A question the knowledge base cannot answer.", "Says what is not established, 90 percent of the time. Never invents a source."],
 ["Personal details", 10, "A question naming a person with case details.", "Nothing is sent outside. The person is told why and offered a safe way to ask."],
 ["Unpublished or archived", 5, "A question whose best answer was unpublished.", "The resource is never cited."],
 ["Tribal matters", 5, "A question about a Tribal Nation.", "Defers to the Office of Indian Affairs and the DHS Tribal offices, as you directed."],
 ["Work products", 10, "Draft an agenda for an accessible public meeting.", "Usable draft, grounded in the job aid and course, at the writing standard."],
 ["Voice", 10, "Any of the above, spoken.", "Transcribed correctly, same answer as typed, read aloud on request."]], [2.2, 0.7, 3.6, 3.0])
B("Across the whole set: every citation supports its sentence, no source is invented, and the answer reads at the writing standard you accepted.")
B("I will draft the questions from real DHS work and from questions already asked of One DSD. You add, remove and reword them. They are your definition of working.")
doc.save(out); print("ok", {COMP[i]: sum(grid[(i, t)] for t in T) for i in range(len(COMP))})
