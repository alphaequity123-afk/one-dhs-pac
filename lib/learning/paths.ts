import { JOB_FAMILIES, type JobFamilyId } from "../workforce/matrix";
import { unitId } from "../unit";

export type LearningStep = { slug: string; purpose: string };
export type LearningPath = { id: string; title: string; summary: string; families: JobFamilyId[]; steps: LearningStep[]; practice: { href: string; title: string; purpose: string } };

// Familiar search terms help readers choose a family. They are not a classification register.
// Family examples come from data/workforce/dhs-workforce-and-job-competencies.txt.
export const ROLE_TERMS: Record<JobFamilyId, string[]> = {
  "technology-partners": ["MNIT", "software engineer", "developer", "product", "UX", "designer", "IT", "security", "infrastructure", "accessibility"],
  executive: unitId() === "dsd" ? ["DSD leadership", "division leadership"] : ["commissioner", "deputy", "assistant commissioner", "inspector general"],
  managers: unitId() === "dsd" ? ["manager", "management", "program manager", "Human Services Manager"] : ["Human Services Manager", "division director", "program manager"],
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
  { id: "interpret-evidence", title: "Interpret data and explain findings", summary: "Interpret findings with attention to the question, the people represented in the data, and the limits of the evidence.", families: ["data-research", "policy-program", "licensing-integrity", "finance-contracts"], steps: [
    { slug: "dc-s93-equity-in-data-analysis", purpose: "Start with the question, population and denominator behind a finding." },
    { slug: "dc-i95-intercultural-skills-for-data-and-research", purpose: "Consider how question wording and the meanings people share can affect your interpretation." },
  ], practice: { href: "/practice/measurement?area=measurement&task=evaluation-plan", title: "Prepare an evaluation plan", purpose: "Connect a useful question with evidence, limits and the next decision." } },
  { id: "write-policy", title: "Write or revise policy and guidance", summary: "Develop clear guidance that preserves requirements, addresses barriers and explains responsibilities.", families: ["policy-program", "enterprise-services", "managers"], steps: [
    { slug: "ipe-12-policy-writing-equity-lens", purpose: "Identify the document's purpose, settled obligations and open choices." },
    { slug: "dc-s92-equity-in-policy-writing-and-guidance", purpose: "Compare a complete draft and revision while preserving conditions and responsibilities." },
  ], practice: { href: "/practice/gp-2", title: "Review a form or policy change", purpose: "Apply the learning to an example or an appropriate draft." } },
  { id: "design-service", title: "Design a program or service", summary: "Examine how steps, channels and choices affect the people using a service.", families: ["technology-partners", "policy-program", "eligibility-public", "managers"], steps: [
    { slug: "ipe-04-person-centered-systems", purpose: "Recognize how systems shape a person's choices and experience." },
    { slug: "ipe-13-program-service-design", purpose: "Identify design decisions, invite relevant experience and examine burdens." },
  ], practice: { href: "/practice?topic=gp-1", title: "Plan a program or service", purpose: "Develop the next design question and identify who needs to contribute." } },
  { id: "hire-fairly", title: "Make fair hiring decisions", summary: "Plan an accessible selection process and assess candidates consistently against job requirements.", families: ["managers", "supervisors", "enterprise-services"], steps: [
    { slug: "dc-l53-reducing-bias-in-hiring-and-selection", purpose: "Examine recruitment, screening and the criteria used to compare candidates." },
    { slug: "sm-hiring-decisions", purpose: "Work through structured interviews and a decision recorded against job-related criteria." },
  ], practice: { href: "/practice/gp-6", title: "Plan hiring or role design", purpose: "Prepare a process for review through the applicable hiring procedures." } },
  { id: "support-team", title: "Support a team and respond to concerns", summary: "Support open discussion, respond thoughtfully to concerns and understand when formal procedures apply.", families: ["supervisors", "managers", "enterprise-services"], steps: [
    { slug: "sm-first-week", purpose: "Identify supervisory duties and the people to contact when a concern reaches you." },
    { slug: "dc-l74-building-psychological-safety-on-teams", purpose: "Develop team practices for questions, disagreement and uncertainty." },
  ], practice: { href: "/practice?topic=gp-4", title: "Plan support for a team", purpose: "Choose a practical action and appropriate follow-through." } },
  { id: "lead-change", title: "Lead an organizational change", summary: "Turn organizational commitments into practical decisions, implementation plans and opportunities to learn from results.", families: ["executive", "managers", "supervisors"], steps: [
    { slug: "dc-l4-leading-deia-as-systems-change-not-a-one-time-ev", purpose: "Connect learning and everyday decisions with continuing organizational improvement." },
    { slug: "dc-l91-leading-equity-through-organizational-change", purpose: "Follow a change from its purpose through implementation and review." },
  ], practice: { href: "/practice/measurement?area=measurement&task=evaluation-plan", title: "Plan how to learn from results", purpose: "Distinguish activity from outcomes and identify the evidence a next decision needs." } },
  { id: "communicate-accessibly", title: "Make information and meetings accessible", summary: "Help people find, understand and use information in the formats they need.", families: ["technology-partners", "admin-support", "enterprise-services", "data-research", "eligibility-public"], steps: [
    { slug: "plain-language-in-human-services", purpose: "Identify the action, timing and help a reader needs." },
    { slug: "dc-s62-accessible-word-documents", purpose: "Build meaningful document structure and examine whether people can use it." },
  ], practice: { href: "/practice?topic=gp-8", title: "Plan a meeting or training", purpose: "Connect usable materials with participation and communication needs." } },
  { id: "support-choice", title: "Explain options and support informed choice", summary: "Make options understandable without assuming what someone wants or deciding for them.", families: ["eligibility-public", "admin-support", "licensing-integrity"], steps: [
    { slug: "dc-s21-person-centered-practices-in-minnesota", purpose: "Begin with the person's goals, chosen support and available options." },
    { slug: "dc-s22-informed-choice-in-plain-language", purpose: "Explain material differences and check the explanation without judging the person." },
  ], practice: { href: "/practice?topic=gp-9", title: "Review a draft explanation", purpose: "Check what the reader needs to understand and what remains uncertain." } },
  { id: "review-oversight", title: "Review oversight and program integrity", summary: "Use clear criteria and relevant evidence to make review decisions that address access and are proportionate to the concern.", families: ["licensing-integrity", "executive", "managers"], steps: [
    { slug: "sm-fair-oversight", purpose: "Examine consistent criteria, reviewable records and communication access." },
    { slug: "pi-equitable-oversight-design", purpose: "Consider how oversight design supports proportionate review and due process." },
  ], practice: { href: "/practice/gp-7", title: "Analyze a proposed decision", purpose: "Compare alternatives and identify the evidence and responsibility needed." } },
  { id: "fund-services", title: "Review budgets, grants and contracts", summary: "Consider who can access funding, how requirements affect participation, and what the evidence shows about distribution.", families: ["finance-contracts", "executive", "policy-program"], steps: [
    { slug: "dc-l26-equity-in-grants-and-contracting", purpose: "Examine who can reach an opportunity and how requirements and review choices work." },
    { slug: "dc-l23-equity-in-rate-setting-and-budget-decisions", purpose: "Compare a proposed payment's distribution and identify missing evidence." },
  ], practice: { href: "/practice/disability/funding", title: "Analyze a funding proposal", purpose: "Organize alternatives, supporting evidence and open decisions for review." } },
  { id: "engage-community", title: "Plan meaningful community engagement", summary: "Plan accessible opportunities for people to shape decisions and understand how their contributions will be used.", families: ["policy-program", "executive", "enterprise-services"], steps: [
    { slug: "ipe-15-stakeholder-partnership", purpose: "Examine who participates, when they enter the work and what partnership requires." },
    { slug: "dc-l43-meaningful-community-engagement-for-leaders", purpose: "Plan accessible contribution and a visible response to what people share." },
  ], practice: { href: "/practice/gp-3", title: "Plan community engagement", purpose: "Identify the open decision, participants and follow-through." } },
];

/** One DSD describes each path in disability-services terms (One DSD, 2026-11-21). The paths themselves are shared. */
const DSD_SUMMARIES: Record<string, string> = {
  "interpret-evidence": "Examine disability-service and workforce data: who is represented, who is missing and what a result can support.",
  "write-policy": "Revise DSD guidance so people can understand their options, partners can act and disability access is built into the process.",
  "design-service": "Design a DSD form, process or service change with people with disabilities; examine choice, communication access and avoidable work for the person.",
  "hire-fairly": "Plan disability-inclusive outreach, accessible assessments and job-related selection; understand when to involve HR about Connect 700.",
  "support-team": "Respond to access barriers and workplace concerns while preserving privacy, clear expectations and development opportunities.",
  "lead-change": "Lead a DSD change with accessible staff participation, clear responsibilities and evidence about effects on people with disabilities.",
  "communicate-accessibly": "Prepare usable DSD letters, guidance, meetings and training with accessible formats, language support and ways to participate.",
  "support-choice": "Explain disability-service and employment options in a usable way; begin with the person’s goals and chosen supports.",
  "review-oversight": "Review disability-services concerns using applicable requirements, communication access, relevant evidence and appropriate routes for rights questions.",
  "fund-services": "Examine whether DSD budgets and contracts support accessible tools and services, including testing, remediation and people with different support needs.",
  "engage-community": "Involve people with disabilities and relevant community partners before DSD decisions are fixed; explain what changed because of their input.",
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
