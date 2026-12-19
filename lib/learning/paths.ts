import { JOB_FAMILIES, type JobFamilyId } from "../workforce/matrix";
import { unitId } from "../unit";

export type LearningStep = { slug: string; purpose: string };
export type LearningPath = { id: string; title: string; summary: string; families: JobFamilyId[]; steps: LearningStep[]; practice: { href: string; title: string; purpose: string } };

// Familiar search terms help readers choose a family. They are not a classification register.
// Family examples come from data/workforce/dhs-workforce-and-job-competencies.txt.
export const ROLE_TERMS: Record<JobFamilyId, string[]> = {
  "technology-partners": ["MNIT", "software engineer", "developer", "product", "UX", "designer", "IT", "security", "infrastructure", "accessibility"],
  executive: ["commissioner", "deputy", "assistant commissioner", "inspector general"],
  managers: ["Human Services Manager", "division director", "program manager"],
  supervisors: ["Human Services Supervisor", "program supervisor", "team supervisor"],
  "policy-program": ["policy analyst", "program analyst", "Human Services Program Representative", "Program Specialist", "Program Consultant"],
  "licensing-integrity": ["licensor", "investigator", "auditor", "background studies", "program integrity"],
  "eligibility-public": ["eligibility", "medical review", "call line", "public service"],
  "data-research": ["Management Analyst", "data analyst", "research scientist", "research analyst", "evaluation", "statistics"],
  "finance-contracts": ["budget", "accounting", "contract manager", "grant manager", "procurement"],
  "enterprise-services": ["legal", "appeals", "human resources", "HR", "equity", "communications", "trainer"],
  "admin-support": ["Office and Administrative Specialist", "Customer Service Specialist", "front desk", "scheduling", "administrative assistant"],
};

export function matchingFamilies(query: string) {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return JOB_FAMILIES.filter(f => {
    const text = [f.title, f.typical_roles, ...ROLE_TERMS[f.id]].join(" ").toLowerCase();
    return words.every(word => text.includes(word));
  });
}

const PATHS: LearningPath[] = [
  { id: "interpret-evidence", title: "Interpret data and explain findings", summary: "Whose experience shows up in the numbers? Consider what the data can tell you and what you’ll need to ask.", families: ["data-research", "policy-program", "licensing-integrity", "finance-contracts"], steps: [
    { slug: "dc-s93-equity-in-data-analysis", purpose: "Who was counted, and what group does the percentage describe?" },
    { slug: "dc-i95-intercultural-skills-for-data-and-research", purpose: "How might people have understood the question differently?" },
  ], practice: { href: "/practice/measurement?area=measurement&task=evaluation-plan", title: "Prepare an evaluation plan", purpose: "Choose a question you can answer and explain what you still won’t know." } },
  { id: "write-policy", title: "Write or revise policy and guidance", summary: "Help readers see what they need to do, where they have a choice and whom to ask for help.", families: ["policy-program", "enterprise-services", "managers"], steps: [
    { slug: "ipe-12-policy-writing-equity-lens", purpose: "What does the policy require, and where can someone use judgment?" },
    { slug: "dc-s92-equity-in-policy-writing-and-guidance", purpose: "Compare two drafts. Can readers still tell who does what and when?" },
  ], practice: { href: "/practice/gp-2", title: "Review a form or policy change", purpose: "Try a sample form or a draft you have permission to use." } },
  { id: "design-service", title: "Design a program or service", summary: "Follow a request from the first question to the final answer. Where might someone get stuck?", families: ["technology-partners", "policy-program", "eligibility-public", "managers"], steps: [
    { slug: "ipe-04-person-centered-systems", purpose: "Notice where a person gets to make a choice and what might narrow it." },
    { slug: "ipe-13-program-service-design", purpose: "Ask someone who uses the service which steps take the most effort." },
  ], practice: { href: "/practice?topic=gp-1", title: "Plan a program or service", purpose: "What would you like to change? Who could help you try it?" } },
  { id: "hire-fairly", title: "Make fair hiring decisions", summary: "How can each candidate show what they can do? Plan an accessible process and compare people against the same job requirements.", families: ["managers", "supervisors", "enterprise-services"], steps: [
    { slug: "dc-l53-reducing-bias-in-hiring-and-selection", purpose: "Who hears about an opening, and how does the panel compare candidates?" },
    { slug: "sm-hiring-decisions", purpose: "Practice asking consistent questions and explaining how the answers relate to the job." },
  ], practice: { href: "/practice/gp-6", title: "Plan hiring or role design", purpose: "Prepare a plan you can review with the people responsible for hiring." } },
  { id: "support-team", title: "Support a team and respond to concerns", summary: "Someone raises a difficult concern. What can you do in the conversation, and when do you need a formal response?", families: ["supervisors", "managers", "enterprise-services"], steps: [
    { slug: "sm-first-week", purpose: "When someone brings you a concern, what’s yours to do? Who can help?" },
    { slug: "dc-l74-building-psychological-safety-on-teams", purpose: "How could you make it easier to raise a question or disagree?" },
  ], practice: { href: "/practice?topic=gp-4", title: "Plan support for a team", purpose: "Choose what you can offer now and when you’ll check back." } },
  { id: "lead-change", title: "Lead an organizational change", summary: "What changes for people if your plan goes ahead? Decide with them how you’ll know whether it helped.", families: ["executive", "managers", "supervisors"], steps: [
    { slug: "dc-l4-leading-deia-as-systems-change-not-a-one-time-ev", purpose: "Look for one everyday decision your team could make differently." },
    { slug: "dc-l91-leading-equity-through-organizational-change", purpose: "Follow a change from the first suggestion to a conversation about what happened." },
  ], practice: { href: "/practice/measurement?area=measurement&task=evaluation-plan", title: "Plan how to learn from results", purpose: "What evidence would show that the change helped someone?" } },
  { id: "communicate-accessibly", title: "Make information and meetings accessible", summary: "Can someone find the information, use it in a format that works for them and take part in the conversation?", families: ["technology-partners", "admin-support", "enterprise-services", "data-research", "eligibility-public"], steps: [
    { slug: "plain-language-in-human-services", purpose: "Can a reader tell what to do, by when and whom to ask for help?" },
    { slug: "dc-s62-accessible-word-documents", purpose: "Try moving through a document by its headings. Can you find what you need?" },
  ], practice: { href: "/practice?topic=gp-8", title: "Plan a meeting or training", purpose: "How would you find out which formats and ways to participate would help?" } },
  { id: "support-choice", title: "Explain options and support informed choice", summary: "How could you explain the differences between options and leave the choice with the person?", families: ["eligibility-public", "admin-support", "licensing-integrity"], steps: [
    { slug: "dc-s21-person-centered-practices-in-minnesota", purpose: "Ask what matters to the person and whom they want involved." },
    { slug: "dc-s22-informed-choice-in-plain-language", purpose: "Explain what each option would mean. How could you check that you explained it clearly?" },
  ], practice: { href: "/practice?topic=gp-9", title: "Review a draft explanation", purpose: "What could the reader do next? Which questions might they still have?" } },
  { id: "review-oversight", title: "Review oversight and program integrity", summary: "What does the evidence support? Plan a response that fits the concern and gives people a fair chance to reply.", families: ["licensing-integrity", "executive", "managers"], steps: [
    { slug: "sm-fair-oversight", purpose: "Could someone follow the reasons for a decision and respond in a format they can use?" },
    { slug: "pi-equitable-oversight-design", purpose: "How can you protect due process and match the review to the concern?" },
  ], practice: { href: "/practice/gp-7", title: "Analyze a proposed decision", purpose: "Compare two possible responses. What evidence supports each, and who can act?" } },
  { id: "fund-services", title: "Review budgets, grants and contracts", summary: "Who can apply, who gets funding and how might the requirements affect those decisions?", families: ["finance-contracts", "executive", "policy-program"], steps: [
    { slug: "dc-l26-equity-in-grants-and-contracting", purpose: "Follow a funding opportunity from the invitation through the review." },
    { slug: "dc-l23-equity-in-rate-setting-and-budget-decisions", purpose: "Compare who would receive payments and where you still need information." },
  ], practice: { href: "/practice/disability/funding", title: "Analyze a funding proposal", purpose: "Which choices remain open? What would you bring to the person deciding?" } },
  { id: "engage-community", title: "Plan meaningful community engagement", summary: "When can people still shape a decision? Plan how to invite them in and explain what changed afterward.", families: ["policy-program", "executive", "enterprise-services"], steps: [
    { slug: "ipe-15-stakeholder-partnership", purpose: "Who is at the table, when did they join and what can they influence?" },
    { slug: "dc-l43-meaningful-community-engagement-for-leaders", purpose: "Offer people a choice of ways to contribute and plan how to get back to them." },
  ], practice: { href: "/practice/gp-3", title: "Plan community engagement", purpose: "What can still change? Who needs to hear back, and when?" } },
];

/** One DSD describes each path in disability-services terms (One DSD, 2026-11-21). The paths themselves are shared. */
const DSD_SUMMARIES: Record<string, string> = {
  "interpret-evidence": "Whose experience is missing from the disability services or workforce data? Consider what that means for the conclusion you draw.",
  "write-policy": "Could someone using DSD guidance see their choices and what to do next? What would a partner need to help?",
  "design-service": "Invite someone who uses a DSD service to try a form with you. What could you change to make it easier to understand, choose and respond?",
  "hire-fairly": "How could an applicant with a disability show the skills the job calls for? Consider outreach, accessible assessments and when to ask HR about Connect 700.",
  "support-team": "A colleague says they can’t take part in a learning opportunity. How could you help while protecting their privacy?",
  "lead-change": "Whose experience could shape a DSD change? Plan how staff can take part and how people with disabilities can tell you what changed for them.",
  "communicate-accessibly": "What would help someone read a DSD letter or take part in a meeting? Explore formats, language support and ways to respond.",
  "support-choice": "Start with the person’s goals. How could you explain employment and service options with the support they choose?",
  "review-oversight": "When a concern comes up, what do the requirements and evidence tell you? Consider how the person can respond and where to take a question about rights.",
  "fund-services": "Does the DSD budget or contract cover testing with people who need different kinds of support? What would it take to fix a barrier they find?",
  "engage-community": "Which parts of a DSD decision can people with disabilities and community partners still influence? How will they hear what changed?",
};

export const LEARNING_PATHS: LearningPath[] = unitId() === "dsd" ? PATHS.map(path => ({ ...path, summary: DSD_SUMMARIES[path.id] ?? path.summary })) : PATHS;

/** A ready-to-use question for the work in each pathway; no personal information is included. */
export const PATHWAY_ASK_QUESTIONS: Readonly<Record<string, string>> = {
  "interpret-evidence": "How can I check whose perspectives are represented in this data, examine my assumptions, and explain the findings with their limitations?",
  "write-policy": "How can I consider different perspectives and make policy guidance easier to use while preserving its requirements?",
  "design-service": "How can I involve people affected by a service, question my assumptions, and adapt the design to their needs?",
  "hire-fairly": "How can I check assumptions about communication and experience while designing an accessible, job-related hiring process?",
  "support-team": "How can I invite different perspectives on my team and adapt how we communicate and respond to concerns?",
  "lead-change": "How can I involve different perspectives in an organizational change and learn whether the change improves people's experience?",
  "communicate-accessibly": "How can I check my assumptions and adapt information or a meeting to people's communication and access needs?",
  "support-choice": "How can I explain options and ask about a person's priorities without assuming what matters to them?",
  "review-oversight": "How can I apply requirements consistently, check assumptions and communicate respectfully during a review?",
  "fund-services": "How can I examine who can access funding, question assumptions in the requirements and consider practical alternatives?",
  "engage-community": "How can I invite community perspectives, avoid assumptions and adapt engagement so people can influence the decision?",
};

export function pathwayAskHref(path: LearningPath, family?: string | null) {
  const q = PATHWAY_ASK_QUESTIONS[path.id];
  if (!q) return "/ask";
  const query = new URLSearchParams({ learningPath: path.id });
  if (JOB_FAMILIES.some(item => item.id === family)) query.set("learningFamily", family!);
  return `/ask?${query.toString()}`;
}

export function pathsForFamily(family?: string | null) {
  return family ? LEARNING_PATHS.filter(p => p.families.includes(family as JobFamilyId)) : LEARNING_PATHS;
}
export function learningHref(values: Record<string, string | undefined | null>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value) query.set(key, value);
  return `/learn${query.size ? `?${query}` : ""}`;
}

/** Carry the learning context across the agency/division document boundary. */
export function practiceHref(path: LearningPath, family?: string | null) {
  const url = new URL(path.practice.href, "https://agency.invalid");
  url.searchParams.set("learningPath", path.id);
  if (JOB_FAMILIES.some(f => f.id === family)) url.searchParams.set("learningFamily", family!);
  return `${url.pathname}${url.search}${url.hash}`;
}
