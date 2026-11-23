/** Original program design. Orientation descriptions are concise paraphrases of the IDC;
 * applications to agency decisions are teaching interpretations, not assessment items. */
export const PROGRAM_ROOT = "/learn/leadership/development";
export const PROGRAM_TITLE = "Inclusive leadership in practice";
export const SOURCES = [
  { id: "idc", title: "Intercultural Development Continuum: orientations", url: "https://www.idiinventory.com/idc", use: "Framework definitions. Agency cases and crosswalks are original teaching applications, not validated indicators or assessment items." },
  { id: "idi", title: "IDI assessment, reports and development plans", url: "https://www.idiinventory.com/assessment-and-reports", use: "Distinction between learning about orientations and interpreting an assessment." },
  { id: "training", title: "CDC Quality Training Standards", url: "https://www.cdc.gov/training-development/php/qts/", use: "Objectives, realistic practice, feedback and follow-up. Adapted to this program; no claim of CDC certification." },
  { id: "transfer", title: "Evaluate learning and workplace application", url: "https://www.cdc.gov/training-development/php/about/evaluate-training-measuring-effectiveness.html", use: "Evaluate learning separately from transfer and workplace effects." },
] as const;

export const ORIENTATIONS = [
  { id: "denial", name: "Denial", meaning: "Cultural differences may be overlooked or avoided.", question: "What difference in experience have we not yet noticed?", practice: "Notice a specific difference without explaining it away. Ask about an actual experience rather than generalizing about a group." },
  { id: "polarization", name: "Polarization", meaning: "Cultural differences may be judged through opposing camps, including idealizing another culture.", question: "What judgment about a group is substituting for an explanation?", practice: "Describe the particular concern, examine your own group's variation, and seek an explanation that does not rank cultures." },
  { id: "minimization", name: "Minimization", meaning: "Emphasis on commonality can obscure meaningful differences; downplaying difference may also be a way of navigating dominant expectations.", question: "What does our common approach assume everyone can do?", practice: "Examine your own norms alongside others' experiences. Preserve a shared purpose while investigating differences in meaning, access and power." },
  { id: "acceptance", name: "Acceptance", meaning: "Different cultural perspectives are understood, although an effective response may still be uncertain.", question: "How should this understanding change the next decision?", practice: "Compare perspectives without stereotyping. Choose a bounded response and identify what you need to learn from using it." },
  { id: "adaptation", name: "Adaptation", meaning: "Perspective and behavior shift appropriately across cultural contexts.", question: "How will we check whether our adaptation works for the people involved?", practice: "Try an appropriate change, invite correction, and refine it. Adaptation does not by itself establish that structural inequity has been resolved." },
] as const;
export type OrientationId = typeof ORIENTATIONS[number]["id"];

export const STAGES = [
  { id: "foundations", title: "Foundations: see the decision differently", purpose: "Understand equity, culture and authority before choosing a response.", checkpoint: "Explain a real decision, distinguish observation from interpretation, and identify who can influence it." },
  { id: "relationships", title: "Relationships: make participation possible", purpose: "Practice listening, disagreement, feedback and repair across differences.", checkpoint: "Rehearse a difficult conversation twice, incorporating another perspective without abandoning a legitimate responsibility." },
  { id: "developing-people", title: "Developing people: share opportunity and authority", purpose: "Turn inclusive intentions into assignments, coaching, hiring and workload decisions.", checkpoint: "Use a revised people practice and examine whether the promised opportunity and support were real." },
  { id: "programs", title: "Programs: change the conditions of access", purpose: "Trace barriers, involve people in decisions, and test service changes.", checkpoint: "Test one authorized process change and explain what the evidence does and does not establish." },
  { id: "systems", title: "Systems: use resources and influence responsibly", purpose: "Work with equity professionals and partners on priorities, funding and institutional change.", checkpoint: "Present an actionable decision brief with alternatives, resource commitments, unresolved concerns and accountable owners." },
  { id: "stewardship", title: "Advanced practice: sustain and examine change", purpose: "Evaluate consequences, respond to resistance and build capability that lasts beyond one leader.", checkpoint: "Complete and revisit a capstone, including an honest account of remaining barriers and the next decision." },
] as const;
export type StageId = typeof STAGES[number]["id"];

export const RESPONSIBILITIES = [
  { id: "emerging", title: "Emerging or informal leader", task: "Choose a bounded decision you can influence. Identify the person who can authorize a change and obtain their agreement before testing it." },
  { id: "supervisor", title: "Supervisor or team lead", task: "Apply the practice to a team decision. Make time, authority, accessible participation and follow-up explicit." },
  { id: "program", title: "Manager or program leader", task: "Trace the effects across teams or service steps. Resolve competing responsibilities and resource the agreed test." },
  { id: "executive", title: "Director or executive", task: "Examine the policy, funding and accountability conditions behind the case. Sponsor a change and review its effects with people affected." },
] as const;

export const PROGRAM_GUIDANCE = {
  sequence: "Work through the six stages in order for a full development sequence. Experienced leaders can review the earlier cases and go deeper where their reasoning or practice needs attention. All modules remain open; tenure and job title do not establish mastery.",
  pace: "Suggested rhythm: one module each week, with 30–45 minutes for teaching and rehearsal plus time for the work application. Each four-module stage ends with a practice review. A 24-week sequence is an example, not an agency requirement; use a pace that leaves time to try and revisit changes.",
  privacy: "No one is asked to disclose an IDI result, debrief or individual development plan. Fictional responses illustrate concepts; they do not diagnose people. Reflection is optional. Share work products only through an agreed process and omit personal, personnel and client information.",
  partnership: "Leaders own decisions, resources and implementation. Equity professionals contribute analysis and constructive challenge. Program staff contribute operational knowledge; people affected help define the problem and judge the response. Agree responsibilities rather than assigning all corrective work to equity staff.",
  evidence: "Review the reasoning, the work product, what was tried, and what happened. Completion, confidence and satisfaction are useful process information, not proof of equitable outcomes. Examine alternative explanations, unintended burdens and differences hidden by averages.",
};
