import type { UnitId } from "../unit.ts";
import type { FitPlace } from "./where-this-fits.ts";

/**
 * Front doors for two goals that had none (blueprint move 4, December 21, 2026): Hiring and Retention, and Contracts
 * and Procurement. Each page only gathers what is already in the application (courses, practice guides, library tools,
 * trainings and the decision router), with a way in for staff and a way in for anyone who leads. No new teaching
 * content is written here: each note says what the linked resource offers, in the words of its own summary.
 *
 * Every address was checked on both live sites on December 21, 2026 (tests/goal-ways-in.test.tsx keeps the list).
 */
export type WayLink = { title: string; href: string; note: string; kind: string; units?: UnitId[] };
export type WayGroup = { id: string; title: string; intro: string; links: WayLink[] };
export type WayIn = { id: string; audience: string; title: string; intro: string; groups: WayGroup[] };
export type WaysInPage = {
  path: string;
  title: string;
  lead: string;
  intro: string[];
  /** Who decides: said plainly, so nobody mistakes a learning resource for a decision about a person or a rule. */
  authority: string;
  crumb: [label: string, href: string];
  ways: [WayIn, WayIn];
  fit: FitPlace;
};

export const HIRING_AND_BELONGING_HREF = "/learn/hiring-and-belonging";
export const CONTRACTS_AND_GRANTS_HREF = "/work/contracts-and-grants";

const r = (slug: string) => `/r/${slug}`;

export const HIRING_AND_BELONGING: WaysInPage = {
  path: HIRING_AND_BELONGING_HREF,
  title: "Hiring, welcome and belonging",
  lead: "Make your team a place people want to join and stay.",
  intro: [
    "The courses, guides and tools on this page are already part of the application. They are gathered here so you can find them in one place: for welcoming a new colleague, for building belonging on a team, and for making hiring fairer.",
    "Choose the way in that fits your work today. Take what’s useful and come back whenever it helps.",
  ],
  authority: "Decisions about a particular person’s hiring or employment stay with the hiring manager and human resources. These resources help with the practice around those decisions, never with a judgment about a person.",
  crumb: ["Learn", "/learn"],
  fit: "hiring-and-belonging",
  ways: [
    {
      id: "for-everyone",
      audience: "For everyone on a team",
      title: "Welcome people and help them belong",
      intro: "You don’t need a title to make a difference here. Most of belonging happens between colleagues.",
      groups: [
        {
          id: "welcome",
          title: "Welcome a new colleague",
          intro: "A good start helps someone understand the work and find their footing.",
          links: [
            { kind: "Course", title: "Welcoming new team members", href: r("dc-t14-welcoming-new-team-members"), note: "Help a new colleague understand the work, build useful relationships and start contributing." },
            { kind: "Course", title: "Onboarding new employees on hybrid teams", href: r("dc-t57-onboarding-new-employees-on-hybrid-teams"), note: "Help someone find support that actually helps across the team’s real locations and roles." },
            { kind: "Guide", title: "New employee onboarding and orientation", href: "/onboarding", note: "A way through the first weeks for someone who has just joined." },
          ],
        },
        {
          id: "belonging",
          title: "Build belonging on your team",
          intro: "Look at how relationships, contributions and everyday habits shape who feels part of the work.",
          links: [
            { kind: "Course", title: "Belonging at work: what it is and why it matters", href: r("dc-t3-belonging-at-work-what-it-is-and-why-it-matters"), note: "How relationships and chances to contribute support belonging and shared work." },
            { kind: "Course", title: "Belonging across race, culture, and language", href: r("dc-t17-belonging-across-race-culture-and-language"), note: "Recognize contributions and look honestly at practices that make belonging depend on familiarity." },
            { kind: "Course", title: "Belonging for employees with disabilities", href: r("dc-t16-belonging-for-employees-with-disabilities"), note: "Usable work, real choices and seeing one another beyond assumptions." },
            { kind: "Course", title: "Belonging on hybrid teams", href: r("dc-s80-belonging-on-hybrid-teams"), note: "How discussion, contributions and decision information are shared when people work in different places." },
            { kind: "Training", title: "Psychological Safety", href: "/trainings/psychological-safety", note: "What happens after someone asks a question, admits a mistake or disagrees, and how to make that moment useful." },
          ],
        },
        {
          id: "connect",
          title: "Connect beyond your team",
          intro: "Employee resource groups, mentoring and gatherings are open ways to take part.",
          links: [
            { kind: "Course", title: "Employee resource groups at the State of Minnesota", href: r("dc-t93-employee-resource-groups-at-the-state-of-minneso"), note: "Get to know the enterprise employee resource groups and what taking part involves." },
            { kind: "Reading", title: "Mentoring, sponsorship, and reverse mentoring: three different things", href: r("mentoring-sponsorship-and-reverse-mentoring-three-different-things"), note: "How each one works, and why reverse mentoring stays voluntary." },
            { kind: "Amplify Equity", title: "Mentoring", href: "/one-dsd/amplify/mentoring", note: "Explore a mentoring relationship through Amplify Equity.", units: ["dsd"] },
            { kind: "Amplify Equity", title: "Gatherings", href: "/one-dsd/amplify/gatherings", note: "Find ways to join the conversation with colleagues across the division.", units: ["dsd"] },
          ],
        },
      ],
    },
    {
      id: "for-leaders",
      audience: "For anyone who hires or leads",
      title: "Hire fairly, start well, learn why people stay",
      intro: "For supervisors, hiring managers, panel members and anyone who leads a team, with or without the title.",
      groups: [
        {
          id: "hire",
          title: "Hire fairly",
          intro: "Set the criteria before meeting candidates, and compare everyone on the work itself.",
          links: [
            { kind: "Tool", title: "Inclusive hiring lifecycle: eight stages from role design to outcomes", href: r("inclusive-hiring-lifecycle-eight-stages-from-role-design-to-outcomes"), note: "From what the work truly requires, through outreach and structured interviews, to looking at outcomes." },
            { kind: "Course", title: "Hiring Decisions: Criteria Before Candidates", href: r("sm-hiring-decisions"), note: "Set job-related criteria first, reach people widely and score everyone the same way." },
            { kind: "Course", title: "Inclusive interview panels and structured interviews", href: r("dc-l54-inclusive-interview-panels-and-structured-interv"), note: "Set up a panel, ask job-related questions and compare evidence consistently." },
            { kind: "Course", title: "Reducing bias in hiring and selection", href: r("dc-l53-reducing-bias-in-hiring-and-selection"), note: "Review recruitment, criteria and the evidence behind selection decisions." },
            { kind: "Course", title: "Using Connect 700 to hire people with disabilities", href: r("dc-l52-using-connect-700-to-hire-people-with-disabiliti"), note: "Prepare a job-related demonstration and coordinate access." },
            { kind: "Practice guide", title: "Recruit and select people with disabilities fairly", href: "/practice/disability/accessible-hiring", note: "Work through a hiring situation step by step." },
            { kind: "Start from a decision", title: "Hiring, job descriptions and staff development", href: "/work?decision=workforce#start-decision", note: "Find where to begin in the Equity Analysis Toolkit for a requirement, a panel or a development opportunity." },
          ],
        },
        {
          id: "start-well",
          title: "Plan a good start",
          intro: "The first days and months shape whether someone stays.",
          links: [
            { kind: "Course", title: "Inclusive onboarding for new employees", href: r("dc-l55-inclusive-onboarding-for-new-employees"), note: "Connect each new employee with the work, the people and the support they need." },
            { kind: "Course", title: "Onboarding and the First 90 Days", href: r("onboarding-and-first-90-days"), note: "The desk, the badge, the buddy and probation as one design, and who each part may leave out." },
            { kind: "Practice guide", title: "Make orientation and development accessible", href: "/practice/disability/orientation", note: "Plan orientation and development that work for everyone joining." },
          ],
        },
        {
          id: "stay",
          title: "Learn why people stay",
          intro: "Ask before people leave, and follow through on what you hear.",
          links: [
            { kind: "Reading", title: "Stay conversations: learning why people stay before they leave", href: r("stay-conversations-learning-why-people-stay-before-they-leave"), note: "What keeps someone, what might lead them to leave, and what they would change. Not an evaluation." },
            { kind: "Course", title: "Stay Interviews and Exit Interviews", href: r("stay-and-exit-interviews"), note: "Learn from people who stay and people who leave, then explain what happens next." },
            { kind: "Tool", title: "Team climate action plan template", href: r("team-climate-action-plan-template"), note: "Three to five actions the team can see, each with a review date. Never a way to rank people." },
            { kind: "Course", title: "Employee resource groups and leaders' role", href: r("dc-l60-employee-resource-groups-and-leaders-role"), note: "Support employees’ connection and contribution with a clear purpose and follow-through." },
            { kind: "Leadership", title: "Team discussion kits", href: "/learn/leadership/team-kits", note: "A 20-minute conversation for your next team meeting." },
            { kind: "Leadership", title: "Leading for equity", href: "/learn/leadership/leading-for-equity", note: "Pushback, blind spots and repair, for anyone who leads." },
          ],
        },
      ],
    },
  ],
};

export const CONTRACTS_AND_GRANTS: WaysInPage = {
  path: CONTRACTS_AND_GRANTS_HREF,
  title: "Contracts and grants",
  lead: "Open contracts and grants to more providers.",
  intro: [
    "If your work touches a solicitation, a grant, a contract or provider rates, this page gathers what the application already offers for it: a starting point for the decision in front of you, practical guides, courses and training versions written for finance, contracts and grants.",
    "Start where your work is today. Each piece stands on its own.",
  ],
  authority: "Procurement, grant and fiscal rules, and the decisions made under them, stay with the people who hold that authority. These resources work within current rules and do not set scoring preferences.",
  crumb: ["Your work", "/work"],
  fit: "contracts-and-grants",
  ways: [
    {
      id: "for-staff",
      audience: "For anyone working on one",
      title: "One solicitation, one requirement at a time",
      intro: "For program staff, grant and contract managers, and anyone who drafts, reviews or monitors an agreement.",
      groups: [
        {
          id: "start",
          title: "Start from the decision in front of you",
          intro: "Choose the kind of decision and see where to begin in the Equity Analysis Toolkit.",
          links: [
            { kind: "Start from a decision", title: "Contracts, grants and requests for proposals", href: "/work?decision=contracts-grants#start-decision", note: "An RFP timeline and scoring criteria, grant eligibility rules, contract language on access and translation." },
            { kind: "Start from a decision", title: "Provider requirements, standards and rates", href: "/work?decision=provider-rates#start-decision", note: "Licensing or certification standards, rate changes, provider enrollment rules." },
            { kind: "By role", title: "Finance, contracts and grants", href: "/work?family=finance-contracts", note: "Tools and learning chosen for this job family." },
          ],
        },
        {
          id: "questions",
          title: "Ask better questions at each stage",
          intro: "From the solicitation to monitoring, with the partners who own the rules.",
          links: [
            { kind: "Tool", title: "Equity in contracts, grants, and procurement: where the questions belong", href: r("equity-in-contracts-grants-and-procurement-where-the-questions-belong"), note: "The questions to ask at each stage, and the partners who own the rules." },
            { kind: "Tool", title: "Equity impact questions for policy, budget, technology, and procurement", href: r("equity-impact-questions-for-policy-budget-technology-and-procurement"), note: "Who benefits, who carries the burden, what can change, and what stays with the responsible official." },
            { kind: "Tool", title: "Operational equity review canvas: eight steps for any decision", href: r("operational-equity-review-canvas-eight-steps-for-any-decision"), note: "One pattern that works for contracts, budgets, forms and services alike." },
            { kind: "Tool", title: "Planning with partners: who to involve", href: r("planning-with-partners-who-to-involve"), note: "Who to involve before the design is settled, whether they are paid, and when they hear back." },
          ],
        },
        {
          id: "access",
          title: "Build access in from the start",
          intro: "Accessibility and language access are easier to write into an agreement than to add at launch.",
          links: [
            { kind: "Practice guide", title: "Build disability access into budgets and contracts", href: "/practice/disability/funding", note: "Work through a funding or contract situation step by step." },
            { kind: "Course", title: "Accessible procurement of technology and services", href: r("dc-l66-accessible-procurement-of-technology-and-service"), note: "Make accessibility part of the purchase, the evidence, the result and the service that follows." },
            { kind: "Course", title: "Inclusive Policy, Procurement and Technology", href: r("di-inclusive-policy-procurement-technology"), note: "Write accessibility into what the agency buys, builds, publishes and approves." },
          ],
        },
      ],
    },
    {
      id: "for-leaders",
      audience: "For anyone who leads this work",
      title: "Go deeper, and bring your team along",
      intro: "For supervisors, managers and anyone who leads grants, contracting, rates or budget work.",
      groups: [
        {
          id: "deeper",
          title: "Learn the approach in depth",
          intro: "Longer courses for the people who shape opportunities and how they are reviewed.",
          links: [
            { kind: "Course", title: "Equity in grants and contracting", href: r("dc-l26-equity-in-grants-and-contracting"), note: "Who can reach an opportunity, what the requirements ask, and how review choices are made." },
            { kind: "Course", title: "Equity in rate setting and budget decisions", href: r("dc-l23-equity-in-rate-setting-and-budget-decisions"), note: "Examine how a proposed payment would be distributed before claiming a result for access." },
            { kind: "Self-directed course", title: "Equity in Budgets, Rates, Contracts, and Procurement", href: r("equity-in-budgets-rates-contracts-and-procurement"), note: "For staff examining resource and purchasing proposals, and the supervisors and managers who decide on them." },
          ],
        },
        {
          id: "team",
          title: "Practice with your team",
          intro: "Each of these trainings has a version written for finance, contracts and grants.",
          links: [
            { kind: "Training", title: "Psychological Safety", href: "/trainings/psychological-safety?version=finance-contracts", note: "What happens after someone asks a question, admits a mistake or disagrees." },
            { kind: "Training", title: "Assertive Communication", href: "/trainings/assertive-communication?version=finance-contracts", note: "Saying what you need clearly, hearing what others mean, and respecting both." },
            { kind: "Training", title: "Cultural Humility", href: "/trainings/cultural-humility?version=finance-contracts", note: "Learning what something means to the person, and minding the influence your role carries." },
            { kind: "Toolkit", title: "Equity Analysis Toolkit", href: "/learn/equity-toolkit", note: "The DHS toolkit for examining who a decision affects and how." },
          ],
        },
      ],
    },
  ],
};

export const WAYS_IN_PAGES = [HIRING_AND_BELONGING, CONTRACTS_AND_GRANTS] as const;

/** The links a unit shows: a few Amplify Equity links belong to the division's own space. */
export const linksFor = (group: WayGroup, unit: UnitId) => group.links.filter(link => !link.units || link.units.includes(unit));
