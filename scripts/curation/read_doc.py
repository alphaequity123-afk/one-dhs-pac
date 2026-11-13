import pickle, sys, collections, os
sys.path.insert(0, os.path.dirname(__file__))
from specific import score
from docx import Document
from docx.shared import Pt, RGBColor, Inches
from docx.enum.section import WD_ORIENT
rows = pickle.load(open(sys.argv[1], "rb")); out = sys.argv[2]
doc = Document(); st = doc.styles["Normal"]; st.font.name = "Calibri"; st.font.size = Pt(10)
sec = doc.sections[0]; sec.orientation = WD_ORIENT.LANDSCAPE; sec.page_width, sec.page_height = sec.page_height, sec.page_width
sec.left_margin = sec.right_margin = Inches(0.7); sec.top_margin = sec.bottom_margin = Inches(0.7)
NAVY = RGBColor(0, 0x38, 0x65)
def H(t, l):
  h = doc.add_heading(t, l)
  for r in h.runs: r.font.color.rgb = NAVY
def P(t, bold=False): doc.add_paragraph().add_run(t).bold = bold
def B(t): doc.add_paragraph(t, style="List Bullet")
def Q(label, text):
  p = doc.add_paragraph(); p.paragraph_format.left_indent = Inches(0.4)
  p.add_run(label + "  ").bold = True; p.add_run("“" + text + "”").italic = True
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
def agg(rs):
  W = sum(r["words"] for r in rs); f = lambda k: sum(r[k] * r["words"] for r in rs) / W; g = [r["fk"] for r in rs]; n = len(g)
  return [n, f"{W:,}", f"{f('fk'):.1f}", f"{f('fog'):.1f}", f"{f('smog'):.1f}", f"{f('asl'):.1f}", f"{f('poly'):.0f}%", f"{f('short'):.0f}%",
          f"{100*sum(1 for x in g if x<10)/n:.0f}%", f"{100*sum(1 for x in g if 10<=x<12)/n:.0f}%", f"{100*sum(1 for x in g if x>=12)/n:.0f}%"], f("fk")
HEAD = ["Items", "Words", "Flesch-Kincaid grade", "Gunning Fog", "SMOG", "Words per sentence", "Words of 3+ syllables", "Sentences of 8 words or fewer", "Items below grade 10", "Items at grade 10 to 12", "Items at grade 12 or above"]
WID = [0.6, 0.9, 0.7, 0.6, 0.6, 0.7, 0.7, 0.8, 0.7, 0.7, 0.7]
SER = {"dc-s":"Staff track","dc-t":"Team track","dc-l":"Leader track","dc-i":"Intercultural track","div-f":"Diversity concepts, foundational","div-i":"Diversity concepts, intermediate","div-a":"Diversity concepts, advanced","ipe":"Intercultural practice and equity series","di":"Disability inclusion series","dsd":"Disability services practice series","sm":"Supervisor and manager series","gc":"Leadership and growth series","pi":"Program integrity series","idi":"Intercultural development stages series","cq":"Cultural intelligence (CQ) series","ci-culture":"Cultural intelligence by culture or country","ei":"Emotional intelligence series","single":"Standalone courses"}
TYP = {"course_lesson":"Course lessons","program_destination":"Pages of the current application","community_research":"Community research entries","community_brief":"Community briefs","curriculum":"Curriculum pages","reading":"Book notes","dsd_policy":"Disability Services Division policy summaries","learning_lesson":"Learning lessons (video curricula)","external_reference":"External references","leadership_pathway":"Leadership pathway pages","equity_data":"Equity data pages","job_aid":"Job aids","community_organization":"Community organizations","cultural_calendar":"Cultural calendar entries","checklist":"Checklists","practice_note":"Practice notes","program_framework":"Program frameworks","tool":"Tools"}
def block(key, names, minn=10):
  g = collections.defaultdict(list)
  for r in rows:
    if r[key]: g[r[key]].append(r)
  data = []
  for k, v in g.items():
    if len(v) < minn or k not in names: continue
    a, fk = agg(v); data.append((fk, [names[k]] + a))
  return [d for _, d in sorted(data, key=lambda x: x[0])]
doc.add_heading("One DSD People, Access and Culture: reading level and tone of the current content", 0)
P("Analysis for Gary Banks. Nothing was rewritten.", True)
a, _ = agg(rows)
H("The short answer", 1)
P(f"Your sense is right for part of the content and not for all of it. Measured across {a[0]:,} items and {a[1]} words, the content averages grade {a[2]} on Flesch-Kincaid, {a[3]} on Gunning Fog and {a[4]} on SMOG. That average hides two very different bodies of writing.")
B("The four tracks (Staff, Team, Leader, Intercultural) read at grade 12. They reach that number through long abstract nouns in short sentences of about 14 words. They are not written below your audience. They are written flat.")
B("The supervisor series, the standalone courses, the culture-by-country courses and the job aids read at grade 7 to 8.5. Almost every lesson in them falls below grade 10. This is the writing that reads low, and it is some of the most practical content in the program.")
B("Level does not rise with difficulty. Foundational content measures 11.5, Intermediate 11.0 and Advanced 11.0. An Advanced course for a director reads no differently from a first course for a new employee.")
B("The content is generic, as you said. In the Team and Intercultural tracks about three quarters of the lessons name no DHS or Minnesota program, law, office or procedure at all.")
B("There is almost no cheerleading. What reads as talking down is something else: clipped commands, the same sentences repeated in thousands of lessons, and cautions repeated so often that they imply the reader cannot tell an example from a fact.")
H("How this was measured", 1)
P("Every item in the One DSD knowledge base with at least 120 words was measured after removing page code, image paths and web addresses. Three standard formulas were used. Flesch-Kincaid and Gunning Fog combine sentence length with word length. SMOG counts words of three or more syllables. Syllables are counted by rule, so treat any single figure as accurate to about one grade. Lesson text includes headings, quiz options and captions, which pull sentence length down slightly. The comparisons between series are reliable because every series was measured the same way.")
H("Overall and by level", 1)
t = [["All content"] + a]
for k in ("Foundational", "Intermediate", "Advanced"): t.append([k + " courses"] + agg([r for r in rows if r["tier"] == k])[0])
table([""] + HEAD, t, [1.9] + WID)
H("By course series, lowest to highest", 1)
table(["Series"] + HEAD, block("series", SER), [1.9] + WID)
H("By kind of content, lowest to highest", 1)
table(["Kind of content"] + HEAD, block("type", TYP), [1.9] + WID)
P("The Disability Services Division policy summaries and the equity data pages read highest because they carry official wording and long lists. Those should stay accurate to their sources.")
H("Hear the voice for yourself", 1)
P("These are real excerpts, unedited, from lessons near the middle of each series.")
H("Lowest scoring", 2)
Q("Supervisor and manager series, grade 7.0.", "It tells you where investigations may go. It is not itself law, and courts can disagree with it. A recommendation is practical advice. It is a good idea for reasons this course explains, but no statute or policy requires it.")
Q("Job aids, grade 7.2.", "Fraud harms people. Careless oversight harms people. A flag is a lead. A gap is not fraud. Criteria describe conduct, not community.")
Q("Standalone courses, grade 7.7.", "Teaching is scheduled or it does not happen. Matching is a channel, not an identity tax.")
Q("Culture by country, grade 8.5.", "Do not use 2022 as a personality. Do not ask a person to narrate a war. Do not collect status you do not need. Do not assume every Ukrainian is last year’s arrival.")
P("The content of these lines is sound and often sharp. The form is a string of short commands. A college-educated professional hears instructions without reasons.")
H("The four tracks, grade 12", 2)
Q("Staff track.", "An environmental question examines the session structure and the contribution task: what information is needed, when discussion occurs and whether suitable ways of contributing could reduce the particular barrier. A rights-based question asks how Jules’s views and applicable participation needs are considered, with actual responsibilities and decision roles intact.")
Q("Staff track.", "Those accounts supply useful information about the draft discussion. They do not establish later service outcomes or agreement among every Somali Minnesotan. Hibo’s actual notice response and Ayaan’s proposed contribution arrangement remain unconfirmed in the supplied follow-up.")
P("The vocabulary is at a professional level. The difficulty is that the sentences are abstract and guarded. It is hard to tell what the writer wants the reader to understand or do.")
H("Highest scoring, and closest to the voice you describe", 2)
Q("Program integrity series, grade 12.4.", "DHS’s own commitments to diversity, equity, and inclusion rest on treating people as individuals rather than as representatives of a group. Fraud enforcement that is accurate about individuals and organizations is consistent with those commitments. Public conversation, or internal staff conversation, that generalizes fraud to a community is not — regardless of which community it happens to involve, and regardless of whether real fraud actually occurred.")
Q("Diversity concepts, advanced, grade 12.4.", "Maintaining that distinction is especially important under workload pressure, when simplifying labels can make difficult decisions feel easier. The goal is not to eliminate boundaries, but to ensure that boundaries remain connected to legitimate purposes and do not erase the person’s standing.")
Q("Intercultural practice and equity series, grade 10.3.", "A family that organizes care among relatives may answer “no need” to a question about unmet need, because the need is being met by people who are exhausted. A person who communicates without speech may be recorded as declining to answer.")
P("These passages make an argument, give a reason, and trust the reader. The third one scores only grade 10 and still reads as writing for a professional, which shows that the grade number is not the whole story.")
H("Tone, separate from grade level", 1)
P("I searched all the course text for the usual signs of talking down. Here is what the count shows.")
table(["Marker", "What I found", "Example"], [
 ["Cheerleading (“great job”, “don’t worry”, “you can do this”)", "Almost none. Under one instance per 10,000 words in every series. No exclamation marks.", "The one “Don’t worry, we’re here to help!” in the content is quoted as an example of what not to write."],
 ["Over-explaining (“this means”, “in other words”, “put simply”)", "Rare. Under one instance per 10,000 words.", "“In other words, the rating looked even, and the money did not.”"],
 ["Clipped commands and fragments", "Common in the low-scoring series. In the supervisor series, the standalone courses and the culture-by-country courses, 36 to 40 percent of sentences have eight words or fewer. In job aids it is 57 percent.", "“Ask.” “Name it.” “Correct.” “Never mentor anyone.”"],
 ["The same sentences repeated across lessons", "Heavy. In the four tracks, six sentences appear in about 2,286 of the 2,667 lessons, and one sentence in ten is a repeat. In the standalone courses one sentence in three is a repeat. In the culture-by-country courses it is one in two.", "“Reflect privately on a meaningful question, or use a practice example.” “Optional reflection does not replace a required process.”"],
 ["Cautions repeated inside the teaching", "Frequent in the four tracks, about 9 to 10 per 10,000 words. Each one is defensible. Together they tell readers they cannot be trusted to tell an example from a fact.", "“These invented figures support a practice description of a gap. They do not describe an actual DHS racial outcome, establish what caused a difference or predict any individual’s result.”"],
 ["Speaking to “you”", "Varies widely: about 35 per 10,000 words in the tracks and over 300 in the supervisor series. The tracks describe invented characters at a distance. The supervisor series speaks to the reader directly, which is a strength.", ""],
], [2.4, 3.7, 3.4])
H("How specific is it to DHS and Minnesota?", 1)
P("You described the content as generic. That can be measured. For every lesson I counted references to named Minnesota and DHS specifics: statutes and rules, named policies such as the Respectful Workplace Policy and Executive Order 23-12, programs such as waivers, MnCHOICES and Medical Assistance, bodies such as Minnesota Management and Budget, counties, lead agencies and Tribal Nations, labor agreements, named job roles and real procedures such as appeals and licensing. The bare words DHS, DSD and Minnesota were not counted, because a lesson can use them and still say nothing particular.")
gs = collections.defaultdict(list)
for r in rows:
  if r["series"]: r["sub"] = score(r)[0]; gs[r["series"]].append(r)
sd = []
for k, v in gs.items():
  if len(v) < 10: continue
  W = sum(r["words"] for r in v); m = sum(r["sub"] * r["words"] for r in v) / W
  sd.append((m, [SER[k], len(v), f"{m:.1f}", f"{100*sum(1 for r in v if r['sub']<1)/len(v):.0f}%", f"{100*sum(1 for r in v if r['sub']>=5)/len(v):.0f}%"]))
table(["Series, most generic first", "Lessons", "Named specifics per 1,000 words", "Lessons with almost none (could apply to any organization)", "Lessons rich in specifics (5 or more per 1,000 words)"], [d for _, d in sorted(sd, key=lambda x: x[0])], [3.0, 0.8, 1.6, 2.2, 2.0])
P("Your word is the right one. About three quarters of the lessons in the Team and Intercultural tracks, and well over half in the Staff and Leader tracks, name almost nothing that is particular to DHS or Minnesota. They would read the same at any employer. The series that are specific are the smaller ones: program integrity, the supervisor series, the disability services practice series and the leadership and growth series.")
H("Side by side", 2)
P("Generic. Real excerpts from the four tracks. The people are invented, the setting is \u201ca practice meeting\u201d or \u201ca practice notice\u201d, and no program, rule or office is named.")
Q("Team track, Team values that guide real decisions.", "Four locate the next step; two report difficulty finding the fuller exception explanation. The response contact receives questions but has no agreed arrangement for answering them. The team\u2019s progress note says the materials prove its values are fully embedded.")
Q("Intercultural track, Workplace culture as a culture.", "Examine whether the preferred method is essential or merely familiar. In a practice review meeting, staff who send written questions in advance receive little attention because the chair values quick verbal responses.")
Q("Leader track, Leading People, Access and Culture as systems change.", "The handoff arrangement has been used, the exception wording has a proposed revision and some questions remain unanswered. A long folder of meeting notes may not tell the next colleague which arrangement is current, what it is meant to do or who handles an uncertain request.")
P("Specific. Real excerpts from the series that name the actual rule, body and duty.")
Q("Supervisor and manager series.", "MMB\u2019s Policy 1436, Harassment and Discrimination Prohibited, and Policy 1329, Sexual Harassment Prohibited, say that managers and supervisors must model appropriate behavior, treat reports seriously, respond when they become aware of a problem, and \u201cimmediately report\u201d to Human Resources or the Affirmative Action Officer.")
Q("Disability services practice series.", "A positive support transition plan is the tool 245D uses to phase out restrictive practices safely. The External Program Review Committee, set up under part 9544.0130, includes an expert in positive supports, a mental health professional, a licensed health professional and a representative of the Department of Health.")
Q("Disability services practice series.", "DHS has said launch will follow CMS approval of new waiver plans and people receiving support and budget ranges through MnCHOICES at least twelve months ahead.")
P("The specific passages are also the ones that respect the reader most. They tell a professional something they could not have guessed, and they can be checked against a source.")
H("What I think is going on", 1)
B("The repositories already carry a writing rule that says to aim at roughly grades 10 to 12, and one automated check holds some text to grade 10.5 or below. The tracks meet the number. The number was never the real target.")
B("Grade formulas only count sentence length and syllables. Respect for an educated reader shows up in other ways: a claim followed by its reason, evidence with its limits, a real tradeoff, a case from the reader’s own kind of work. A passage can score grade 12 and still feel thin, and a passage can score grade 10 and feel written for a professional.")
B("The four tracks were produced to a template. That is why the same sentences recur and why every lesson has the same rhythm. For 4,000 employees across every job family, that sameness will read as machine-made faster than any reading level will.")
H("The writing standard for the new build", 1)
P("You accepted these recommendations on November 13, 2026. They are recorded here as the standard for the new build.", True)
P("Plain language and professional register are compatible. Plain language means the reader finds what they need, understands it the first time and can act on it. It does not mean short words.")
table(["Standard", "Target", "Why"], [
 ["Reading level for learning content", "Grade 11 to 13 on Flesch-Kincaid, checked with a second formula. Recommended starting points sit at the lower end. Advanced content may reach 14.", "Matches a college-educated workforce without becoming academic."],
 ["Instructions and steps", "About grade 8 to 10. Short, direct and complete sentences.", "Someone following steps should not have to work at the wording."],
 ["Layering", "A short plain summary on top, with the full professional treatment below it.", "Lets a busy reader get the point and a serious reader get the substance."],
 ["Voice", "Colleague to colleague. Variation is by role, never by assumed ability.", "The audience is educated professionals across every job family."],
 ["Specificity", "Every lesson names the real DHS program, policy, law, office or procedure it applies to, and sets its example in a named kind of DHS work. A lesson that could be used unchanged at another employer is not finished.", "Three quarters of some tracks currently name nothing particular to DHS."],
 ["How Advanced differs from Foundational", "By the complexity of the reasoning: more variables, competing duties, evidence with limits, real tradeoffs. Not by longer words.", "Today the three levels read the same."],
 ["Sentence length", "An average of 17 to 22 words, with real variation. No more than 15 percent of sentences at eight words or fewer in running prose.", "Ends the clipped rhythm without creating long, tangled sentences."],
 ["Reasons", "Every instruction carries its reason at least once.", "Professionals act on reasons. Commands without them read as talking down."],
 ["Repeated wording", "Standing notices such as privacy, voluntary participation and where to go for a formal process appear once, in the page frame, not inside every lesson. No sentence repeats across lessons in the teaching text.", "Removes about a tenth of the track text and most of the template feel."],
 ["Cautions", "State the limit of an example once per course, where it matters. Trust the reader after that.", "Keeps honesty about evidence without the defensive tone."],
 ["Professional terms", "Use the terms the job families use. Define a term once, at first use, in a clause.", "Avoids both jargon and over-explaining."],
 ["Examples", "Drawn from the reader’s own job family: a budget analyst, a licensor, an attorney, a direct care worker, an assistant commissioner.", "The current examples are mostly from disability services policy work."],
 ["Job aids and checklists", "May stay brief, in complete sentences, each with its reason available one click away.", "Point-of-use tools should be fast. They should not be the only voice."],
 ["Official sources", "Policy wording, law and quotations stay exactly as published.", "Already your rule, and it should carry over."],
 ["How it is checked", "Two formulas, the sentence-length spread, a repeated-sentence check, and a read by an editor for voice. No single number passes or fails a lesson.", "The current approach checked one number and missed the voice."],
], [2.2, 4.2, 3.1])
H("What this means for the existing content", 1)
B("The practical series that read low (supervisor, standalone, culture by country, job aids) hold strong material. They are candidates for a rewrite in a fuller voice, not for removal.")
B("The four tracks need the repeated sentences and cautions lifted out, and the teaching text given reasons and concrete cases. That is an edit of voice. The topics and structure can stay.")
B("The program integrity series, the advanced diversity concepts and the intercultural practice series are the closest existing models of the voice you are describing.")
B("None of this has been done. It is your decision whether and when.")
doc.save(out); print("ok")
