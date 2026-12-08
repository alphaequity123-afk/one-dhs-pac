/**
 * Examples on /learn/equity-in-practice, moved from the original One DSD app (lib/content/learn-page-copy.ts) on
 * 2026-12-07. Links to /library/<id> are shown only when that item is published here (see library-links.ts); links
 * marked dsdOnly open tools still served by the original app and are left out on One DHS.
 */
export const DSD_ONLY_LINKS = new Set(["/practice/clas", "/practice/requirements", "/learning/self-directed/index.html?course=A21"]);

export type LearnPageLink = { title: string; href: string; use: string };
export type EquityInPracticeExample = { id: string; title: string; situation: string; action: string; goals: string; links: LearnPageLink[]; evidence: string };

/** /learn/equity-in-practice: four situations from disability services work. */
export const EQUITY_IN_PRACTICE_EXAMPLES: readonly EquityInPracticeExample[] = [
  { id: "cfss", title: "Make a service change easier to understand", situation: "Imagine a person reading information about moving to Community First Services and Supports (CFSS) and wondering what to do next or where to turn for help.", action: "Examine the notice with people who use it. Compare clearer wording and accessible formats, then check whether people can explain their next step.", goals: "Eliminate Disparities · Community Engagement · Communication and Accessibility", links: [
    { title: "Equity Analysis Toolkit", href: "/learn/equity-toolkit", use: "Examine who may face barriers, whose perspectives are needed, and which alternatives deserve consideration." },
    { title: "National Culturally and Linguistically Appropriate Services Standards and language-access planning", href: "/practice/clas", use: "Consider cultural and language access, the people responsible, and the requirements that apply to the service." },
    { title: "Plain language and accessible documents checklist", href: "/library/ja-plain-language", use: "Review purpose, language, accessibility, and the action the reader needs to take." },
    { title: "Language access checklist", href: "/library/ja-language-access-checklist", use: "Prepare the language support people need to understand information and participate." }
  ], evidence: "Look for whether people understand the message and can find help—not simply whether the notice was sent." },
  { id: "planning", title: "Connect assessment, planning, and navigation", situation: "A person wants their preferences reflected in planning and needs understandable next steps.", action: "Follow the handoffs between assessment, support planning, and navigation. MnCHOICES supports assessment and planning; Disability Hub MN helps people understand options and navigate services. Eligibility and service decisions remain with the responsible agencies.", goals: "Eliminate Disparities · Community Engagement · Learning and Development", links: [
    { title: "Engagement and report-back plan", href: "/practice/gp-3", use: "Invite perspectives while choices are open and explain what happened to the input." },
    { title: "Teams and Cross-Collaboration", href: "/learn/collaboration", use: "Practice clear handoffs, shared responsibilities, and communication across teams and partners." },
    { title: "Measurement and evaluation", href: "/practice/measurement", use: "Identify what would show whether the handoff became more understandable and useful." }
  ], evidence: "Look for whether people can describe their choices, identify the next contact, and participate in decisions." },
  { id: "procurement", title: "Examine a technical-assistance contract", situation: "Imagine a DSD team considering a purchase of provider training and technical assistance for organizations serving different communities and locations.", action: "This hypothetical purchase is distinct from Medicaid provider enrollment and individual service authorization. Examine scope, outreach, and accessibility with the responsible contracting staff before choices are settled.", goals: "Contracts and Procurement · Eliminate Disparities · Community Engagement", links: [
    { title: "Procurement and contract review", href: "/practice/gp-10", use: "Prepare questions about participation, accessibility, proposed terms, and the review needed before a decision." },
    { title: "Equity Analysis Toolkit", href: "/learn/equity-toolkit", use: "Compare alternatives and their effects, including burdens that may fall differently across organizations." }
  ], evidence: "Look for whose participation improved and whether the support is usable; a completed contract alone does not establish the result." },
  { id: "workforce", title: "Help a new colleague contribute", situation: "A new employee is learning how disability programs, team responsibilities, and partner organizations connect.", action: "A supervisor and colleagues make expectations clear, identify relevant learning, and check that materials, relationships, and support help the employee participate.", goals: "Hiring and Retention · Learning and Development · Communication and Accessibility", links: [
    { title: "Inclusive hiring and workforce planning", href: "/practice/gp-6", use: "Consider access and support across hiring, onboarding, and continuing opportunity." },
    { title: "Learning and facilitation plan", href: "/practice/gp-5", use: "Connect learning to a real responsibility and a useful opportunity to practice." },
    { title: "Stay conversations and retention", href: "/library/pn-stay-interviews-and-retention", use: "Learn what helps colleagues contribute, find support, and raise concerns before deciding what to improve." }
  ], evidence: "Look for understandable responsibilities, usable support, and opportunities to contribute—not only course completion." }
];

/** /learn/equity-in-practice: where to go when the question involves policy or legislation. */
export const EQUITY_IN_PRACTICE_POLICY_LINKS: readonly LearnPageLink[] = [
  { title: "DHS equity policy", href: "/r/department-of-human-services-equity-policy-policy-summary", use: "Read the policy that informs the work." },
  { title: "Equity analysis for policy review", href: "/learn/equity-toolkit/policy-review", use: "Explore how equity analysis can inform a policy recommendation." },
  { title: "Policy and legislative analysis learning", href: "/learning/self-directed/index.html?course=A21", use: "Work through policy, legislative, and bill analysis with examples and practice." },
  { title: "Connect applicable requirements with your work", href: "/practice/requirements", use: "Identify the relevant source and the people authorized to interpret or act on it." },
];

