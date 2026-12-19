/** Fictional situations for practice. Keep sample facts separate from a person's working draft. */
export type CaseStudy = {
  principle: string;
  lesson: string;
  story: string;
  question: string;
  choices: { action: string; feedback: string }[];
  staff: string;
  leader: string;
  compare: string;
};

/** Prompts for the fictional notice only. No staff score or compliance judgement. */
export function noticePracticeTips(text: string) {
  const tips: string[] = [];
  if (!text.trim()) return tips;
  if (!/\b(?:renewal|renew)\b/i.test(text) || !/\bform\b/i.test(text) || !/\bsign(?:ed|ature|ing)?\b/i.test(text))
    tips.push("Name the renewal form and tell the reader to sign it.");
  if (!/\b(?:may\s+10(?:th)?|10(?:th)?\s+(?:of\s+)?may|0?5[/-]10)\b/i.test(text) || !/\b(?:receiv(?:e|ed|es|ing)|reach(?:es)?|arriv(?:e|es|al)|get it|have it)\b/i.test(text))
    tips.push("Make clear that the form needs to arrive by May 10. A mailing date could leave too little time.");
  if (!/\benvelope\b/i.test(text)) tips.push("Tell the reader they can use the return envelope.");
  if (!/\b(?:call|phone|number)\b/i.test(text)) tips.push("Point to the help number at the top of the letter.");
  return tips;
}

export const cases: Record<string, CaseStudy> = {
  notice: {
    principle: "Make the next step clear",
    lesson: "A vague instruction shifts the work of figuring it out to the reader. Someone who cannot call during business hours may lose the chance to act in time.",
    story: "A service notice says, “Send the requested paperwork.” The program needs to receive the signed renewal form by May 10. The letter includes a return envelope and a help number at the top.",
    question: "What would you change first?",
    choices: [
      { action: "Put May 10 in bold at the top.", feedback: "The date is easier to spot. Readers still need to know which form to sign and whether May 10 is the mailing or arrival date." },
      { action: "Name the form, how to send it and when it must arrive.", feedback: "Readers can plan for mailing time. Include a way to get help and check that the program’s required wording remains intact." },
      { action: "Start with the help number so staff can explain.", feedback: "A conversation can help resolve unusual situations. Write out the steps too, so everyone can act without having to reach staff first." },
    ],
    staff: "Ask a colleague to use just the letter to identify what to return, where and by when. Revise any step they had to guess.",
    leader: "Have the program owner verify the revised template and accessible formats. Check whether requests for clarification fall without a rise in missed renewals.",
    compare: "Please sign the renewal form and mail it in the enclosed envelope. We need to receive it by May 10. If you need help or another format, call the number at the top of this letter.",
  },
  reminders: {
    principle: "Check who each option reaches",
    lesson: "A text can arrive sooner than a letter. A shared phone, changing number or inaccessible message can also make a reminder harder to use or less private.",
    story: "A team proposes replacing mailed appointment reminders with texts. Most people who answered an online survey prefer texts. Staff have also heard from people who share a phone.",
    question: "What evidence would you bring to the decision?",
    choices: [
      { action: "Compare the cost and speed of each method.", feedback: "Those figures help with planning. Add what happens after delivery, including whether people can use the reminder privately and attend." },
      { action: "Ask everyone with a listed mobile number by text.", feedback: "That reaches people quickly but misses those most likely to lose contact. Seek input another way from people who rarely respond online." },
      { action: "Ask through several channels and compare a choice of methods with a complete switch.", feedback: "This gives people outside the survey a say. Confirm which contact choices staff can support and how people can change them." },
    ],
    staff: "Ask how people prefer to receive reminders and what would make that method difficult. Bring recurring barriers to the team without personal details.",
    leader: "Use the applicable equity review before approval. Check privacy, resources and alternatives, then compare missed appointments and failed contacts across methods.",
    compare: "Keep mail available while we explore optional texts. Before deciding, ask people the survey missed how they receive reminders. The scheduling lead will check delivery problems and missed appointments after the first month.",
  },
  meeting: {
    principle: "Give input time to matter",
    lesson: "An invitation gives people a chance to attend. Meaningful engagement also gives them a chance to influence a decision and hear what happened to their input.",
    story: "Three people joined a weekday call about changing service hours. The group favors an earlier closing time. People who use the last appointment of the day were absent. The schedule is still open.",
    question: "What would you do before recommending a schedule?",
    choices: [
      { action: "Offer people who use late appointments a choice of ways to respond.", feedback: "You can hear directly from people most affected. Explain which hours can still change and when they will hear back." },
      { action: "Hold the same meeting again with more notice.", feedback: "More notice may help. A daytime call can still exclude the same people, so ask about timing, language and access needs." },
      { action: "Ask staff to summarize what they have heard from late visitors.", feedback: "Staff can identify concerns to explore. Invite the people who use those hours to confirm, challenge or add to that account." },
    ],
    staff: "Offer realistic ways to contribute outside the meeting. Ask what each schedule would mean for someone trying to attend.",
    leader: "Keep the options open long enough for people to respond. Arrange access support and designate who will explain which feedback changed the schedule.",
    compare: "We’re deciding when to offer the last appointment. What would an earlier closing time change for you? You can call us or send a written comment by Friday. Next week we’ll explain what we heard and which options remain.",
  },
  opportunity: {
    principle: "Look at how experience gets built",
    lesson: "A familiar choice can feel safer under pressure. When the same people always get challenging assignments, others have fewer chances to build the experience the next selection will reward.",
    story: "The same two colleagues have led every high-visibility project this year. A third has asked for stretch assignments. A new project needs someone to present to partners in three weeks.",
    question: "How would you approach the assignment?",
    choices: [
      { action: "Ask one of the usual leads to let a colleague observe.", feedback: "Observation can help someone learn. Give them a defined contribution and credit so they can also show what they can do." },
      { action: "Describe the work, invite interest and agree on support for whoever leads.", feedback: "This makes the opportunity visible. Set consistent selection criteria and reserve preparation time so taking part is feasible." },
      { action: "Offer the entire project to the person who asked for stretch work.", feedback: "This opens a door. Check that they want this particular challenge, have time for it and can get support under the deadline." },
    ],
    staff: "Ask how leads are chosen. Name one part you would like to take on and what support would help you deliver it.",
    leader: "Review who received visible assignments and credit over the past year. Share the criteria for the next one and revisit the pattern after three assignments.",
    compare: "Could we share the presentation opportunity with the team today? Let’s explain what the lead needs to deliver, how we’ll choose and what preparation time and coaching we can offer.",
  },
  hiring: {
    principle: "Identify the evidence behind a judgment",
    lesson: "People can communicate effectively in different ways. Agreeing on job-related evidence helps a panel separate personal preferences from the skills the work requires.",
    story: "A panel is reviewing a service coordinator interview. One interviewer says, “I’m unsure about their presence.” The role calls for explaining complex choices clearly. The interview included a sample explanation.",
    question: "How would you move the discussion forward?",
    choices: [
      { action: "Ask which part of the explanation supports the concern under the agreed criteria.", feedback: "This gives the panel something specific to examine. Apply the same question to favorable impressions and to each candidate." },
      { action: "Ask other interviewers whether they had the same impression.", feedback: "Agreement may reflect a shared preference. Invite each person to point to evidence from the work sample before discussing impressions." },
      { action: "Suggest a second conversation with this candidate.", feedback: "Another conversation could clarify a gap, but it changes the process for one person. Ask the hiring lead and HR how to address missing evidence consistently." },
    ],
    staff: "Identify what the sample shows about explaining options. Flag any criterion that seems to have appeared during the discussion.",
    leader: "Work with HR to clarify the assessment process. Check that panelists use consistent evidence, provide appropriate access and explain decisions under the agreed criteria.",
    compare: "Which words helped the listener understand their choices? Where did the explanation leave a question unanswered? Let’s use those same prompts for every sample and flag any gaps for the hiring lead.",
  },
  procurement: {
    principle: "Connect each requirement to a need",
    lesson: "An eligibility condition can narrow the field before anyone evaluates the work. Ask which risk the condition addresses and whether other evidence could demonstrate the same capability.",
    story: "A draft request for proposals asks for three previous state contracts. The team wants a partner that can coordinate accessible community events. The solicitation has yet to be released.",
    question: "What would you recommend during drafting?",
    choices: [
      { action: "Keep the condition and broaden outreach to new organizations.", feedback: "More organizations may see the opportunity. Those without prior state contracts would still face the same eligibility barrier." },
      { action: "Remove all experience requirements.", feedback: "This widens access but leaves a delivery risk unresolved. Identify what successful coordination requires and confirm which conditions the team can change." },
      { action: "Ask procurement to review comparable projects as another way to show experience.", feedback: "This tests whether the requirement fits the work. Establish consistent evidence and review criteria with the authorized team before publication." },
    ],
    staff: "Mark the clause, describe who it might exclude and propose evidence of comparable work for procurement staff to review.",
    leader: "Confirm the permitted criteria with procurement and the program owner. Afterward, review where potential applicants dropped out and what questions they raised.",
    compare: "Could an organization show it can arrange interpreters, accessible venues and transportation through comparable community projects? Please confirm which experience requirements are fixed and how we could evaluate alternatives consistently.",
  },
  disparities: {
    principle: "Separate the pattern from its cause",
    lesson: "A difference in outcomes points to a question worth investigating. Check the size and comparability of the groups, whose experience is missing and what happened at each step.",
    story: "Last quarter, 60 of 100 people who requested language assistance completed a renewal on time. Among people who did not request it, 180 of 225 did. The report omits when assistance was available.",
    question: "What would you tell the team?",
    choices: [
      { action: "Report that about 74% completed on time overall.", feedback: "The total is accurate, but it conceals a 20 percentage point gap. Show both group rates and counts so the team can see the difference." },
      { action: "Report both rates and investigate when assistance reached people.", feedback: "The rates are 60% and 80%. Timing is a useful lead. Check how requests were recorded and ask people which steps delayed them." },
      { action: "Explain the gap as a delay in language assistance.", feedback: "Earlier help is worth exploring. The report lacks timing data, so describe delay as a possibility and look for evidence that supports or challenges it." },
    ],
    staff: "Check the counts, definitions and missing requests. Ask where the renewal process became difficult without recording personal details here.",
    leader: "Assign a team to examine delays with affected people. After a change, check both groups’ rates, the gap and whether people could get help in time.",
    compare: "On-time renewal was 60% among people requesting language assistance and 80% among others. We need to learn why. Let’s compare time to assistance with renewal deadlines and ask people where they had to wait.",
  },
  resistance: {
    principle: "Turn agreement into a decision",
    lesson: "Support can stall when no one has time, authority or a clear next step. A repeated delay is observable. The reasons behind it are worth asking about.",
    story: "A team has twice postponed testing a new form with screen reader users. At the third meeting, a colleague says, “We all support access. We just can’t hold up release again.”",
    question: "How would you respond in the meeting?",
    choices: [
      { action: "Ask what is blocking the test and who can resolve it before release.", feedback: "This makes constraints discussable. Bring the access risk and unresolved decision to the person authorized to change the release plan." },
      { action: "Offer another presentation about the importance of accessibility.", feedback: "A presentation could address a knowledge gap. Check whether the immediate barrier is actually time, access to testing or release authority." },
      { action: "Suggest adding the test to the next meeting agenda.", feedback: "An agenda item keeps the topic visible. A third delay could put the decision beyond reach. Identify an owner and what must be resolved now." },
    ],
    staff: "Describe the two delays and the risk for someone completing the form. Ask for a specific decision or raise the concern through an available channel.",
    leader: "Decide what can move to make room for testing. Give a person time and authority to act, then review unresolved barriers before the release decision.",
    compare: "We’ve deferred the test twice. What would let us complete it while we can still change the form? Can the release lead confirm today who will arrange testing and when we’ll review the results?",
  },
  training: {
    principle: "Practice the part people find difficult",
    lesson: "A completed course tells you someone finished an activity. To learn whether it helped, give people a chance to try the skill, revise their approach and see what happens at work.",
    story: "The team finished training on service handoffs. People still call back asking who will contact them next. A supervisor has fifteen minutes at the next team meeting.",
    question: "How would you use the time?",
    choices: [
      { action: "Review the handoff guidance and invite questions.", feedback: "This can clarify the process. Reserve time for someone to try the final sentence aloud and hear what the listener understood." },
      { action: "Have pairs try a fictional handoff, switch roles and revise it.", feedback: "Both people hear how the handoff lands. If nobody can identify who owns the next step, bring that process gap to the supervisor." },
      { action: "Survey how confident people feel about handoffs.", feedback: "Confidence can reveal where people want support. Pair it with a check of what someone receiving the handoff could actually do next." },
    ],
    staff: "Try a closing sentence with a colleague. Ask them to explain who will follow up, by when and what to do if nothing happens.",
    leader: "Confirm which team owns each handoff. Check recurring questions with staff and invite feedback from people receiving the service after the change.",
    compare: "Take turns closing a fictional call. The listener will say what they expect to happen next. Revise the wording together, then flag any promise the team cannot reliably keep.",
  },
  conversation: {
    principle: "Ask whose voice should guide the conversation",
    lesson: "People differ in how they want support during a service conversation. Give the person a way to express their own preferences about communication, pace and who takes part.",
    story: "At a planning meeting, a companion answers the first two questions. The person receiving services starts to use a communication device. The meeting is running behind.",
    question: "What would you do next?",
    choices: [
      { action: "Continue with the companion and send a summary afterward.", feedback: "A summary can help someone review details. Waiting until afterward may leave them little influence over choices being made now." },
      { action: "Ask the companion to leave so the person can speak independently.", feedback: "Privacy may matter, but the person may want support. Offer a choice about who stays and how each person contributes." },
      { action: "Pause, address the person directly and allow time for their response.", feedback: "This makes room for their preferred way of communicating. Check what role they want the companion to play and adjust the agenda together." },
    ],
    staff: "Ask one question at a time, wait for the response and check your understanding before moving on.",
    leader: "Provide scheduling flexibility and communication support. Ask people afterward whether they had the time and influence they wanted.",
    compare: "How would you like us to go through these choices? I’ll give you time to respond. We can also talk about how you’d like your companion to help.",
  },
};
