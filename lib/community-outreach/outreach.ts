// The Community Outreach and Engagement front page, the planning page and the fill-in plan. Moved from the original
// One DSD app (lib/content/hub) on 2026-12-21. The front-page wording is the owner-approved wording the original
// app showed on that date (its editable surface), not the first draft in its code.

export const HUB_COPY = {
  kicker: "Community Outreach and Engagement",
  title: "Community Outreach and Engagement",
  lede: "Prepare to work with Minnesota communities, find the organizations connected with the Disability Services Division, involve people in decisions, and report back on what changed.",
  tasksTitle: "Where would you like to start?",
  cycleTitle: "One cycle, five steps",
  cycleIntro: "Use these connected steps to prepare, build relationships, involve people in decisions, and explain what follows. Revisit earlier steps when new information changes the question or reveals a participation barrier.",
  numbersNote: "Figures describe groups and conditions, not any one person. Read how people differ within a community before you read the numbers.",
  tribalNote: "Work with Tribal Nations is government-to-government consultation, not community outreach. For anything concerning Native American individuals, communities or Tribal Nations, contact the Office of Indian Affairs and the Department of Human Services offices that handle Tribal relations and consultation.",
} as const;

export const STEP_COPY: Record<OutreachStep["key"], { title: string; body: string }> = {
  Understand: { title: "Understand yourself", body: "Identify the professional and cultural expectations you bring to the interaction. Consider how those expectations influence whose knowledge you recognize and what you interpret as clear, respectful, or credible." },
  Learn: { title: "Learn about the community", body: "Review the community pages for relevant history, language, local context, and dated evidence. Use that information to prepare questions and identify what needs confirmation with the people involved." },
  Connect: { title: "Connect", body: "Find the organizations connected with the Disability Services Division, what each one does, and the public records behind each connection." },
  Engage: { title: "Engage", body: "Involve people in a decision that is still open. Plan for language, access, timing, compensation and what participants can influence." },
  Report: { title: "Report back and reflect", body: "Explain which contributions shaped the decision, what did not change and why, which issues remain unresolved, and who is responsible for follow-up. Give participants an accessible way to correct your account and assess whether it reflects their input." },
};

export type OutreachLink = { label: string; href: string };
export type OutreachTask = { title: string; body: string; href: string; action: string };
export type OutreachStep = { key: "Understand" | "Learn" | "Connect" | "Engage" | "Report"; capability: string; links: OutreachLink[] };

export const OUTREACH_TASKS: OutreachTask[] = [
  { title: "I'm preparing to meet a community", body: "Read who the community is, how people differ within it, dated figures and questions to ask.", href: "/minnesota-communities", action: "Minnesota Communities" },
  { title: "I need to find an organization", body: "See organizations connected with the Disability Services Division, what they do and the public records behind each connection.", href: "/community-outreach/organizations", action: "Organization directory" },
  { title: "I'm planning an engagement", body: "Work through the questions to answer before you reach out, then draft an engagement and report-back plan.", href: "/community-outreach/plan", action: "Plan an engagement" },
  { title: "I need to reach people", body: "Find colleges, workforce programs, associations, media, community places and events for recruitment, outreach and engagement.", href: "/community-outreach/sources", action: "Where to reach people" },
  { title: "I need to understand who does what", body: "See how the Department of Human Services, the Disability Services Division, other divisions, lead agencies and providers connect, and which designated agencies serve each county.", href: "/community-outreach/how-the-system-connects", action: "How the system connects" },
  { title: "I need to know which policy applies", body: "Find the statutes, rules, manual chapters, waiver plans and department policies that govern disability services, each summarized in plain language with what it requires and what to check for equity.", href: "/community-outreach/policies", action: "Policies that shape disability services" },
  { title: "I'm looking at the numbers", body: "Compare each county's population with the people receiving home and community-based services, by race and ethnicity.", href: "/community-outreach/county-map", action: "Minnesota county map" },
  { title: "I need to analyze a document", body: "Attach or paste a policy, program description, notice or plan and get an analysis typed as evidence, inference or gap, with next steps in this program.", href: "/equity-review/analyze", action: "Analyze a document" },
];

export function outreachSteps(organizationCount: number): OutreachStep[] {
  return [
    { key: "Understand", capability: "Cultural intelligence: drive, the motivation to learn and adapt.", links: [{ label: "Cultural Intelligence collection", href: "/learn/cultural-intelligence" }, { label: "The water we swim in", href: "/learn/water-we-swim-in" }] },
    { key: "Learn", capability: "Cultural intelligence: knowledge of how cultures shape needs and choices.", links: [{ label: "Minnesota Communities", href: "/minnesota-communities" }, { label: "Minnesota county map", href: "/community-outreach/county-map" }] },
    { key: "Connect", capability: "Cultural intelligence: strategy, planning before you act.", links: [{ label: `Organization directory (${organizationCount} organizations)`, href: "/community-outreach/organizations" }, { label: "Where to reach people", href: "/community-outreach/sources" }, { label: "County agencies", href: "/community-outreach/county-agencies" }, { label: "Providers and designated agencies", href: "/community-outreach/providers" }, { label: "Policies that shape disability services", href: "/community-outreach/policies" }, { label: "How the system connects", href: "/community-outreach/how-the-system-connects" }, { label: "Find the right person", href: "/support/right-person" }] },
    { key: "Engage", capability: "Cultural intelligence: action, adapting what you do in the moment.", links: [{ label: "Community engagement: from input to action", href: "/learn/community-connections" }, { label: "Plan an engagement", href: "/community-outreach/plan" }, { label: "Analyze a document", href: "/equity-review/analyze" }, { label: "Equity Analysis Toolkit", href: "/learn/equity-toolkit" }] },
    { key: "Report", capability: "Cultural intelligence: strategy again, checking what worked and what to change.", links: [{ label: "Report-back plan", href: "/community-outreach/plan#report-back" }] },
  ];
}

// Questions to answer before reaching out to a community.
export const BEFORE_YOU_REACH_OUT = [
  { title: "Your own lens", items: ["What do I already assume about this community, and where did that come from?", "What feels normal or polite to me that may not feel that way to others?"] },
  { title: "The decision", items: ["Is there a real decision still open? If not, say so instead of asking for input.", "Who makes the decision, and when?"] },
  { title: "The community", items: ["Have I read the community page, including how people differ within the community?", "Am I reading the figures as context about groups, not as a prediction about any one person?"] },
  { title: "Who to involve", items: ["Which organizations are connected with this work, and which people should take part directly rather than through an organization?", "Whose experience is missing, including people who could not use the service before?"] },
  { title: "Language and access", items: ["Which languages and dialects, and is an interpreter confirmed for the right one?", "What disability access, transportation, broadband, timing and caregiving needs should the plan meet?"] },
  { title: "Respect for people's time", items: ["What compensation and supports can be offered through approved arrangements?", "How and when will participants hear back about what changed?"] },
  { title: "Tribal Nations", items: ["Could this decision affect Tribal Nations or Native American communities? If so, contact the Office of Indian Affairs and the Department of Human Services offices that handle Tribal relations and consultation. Community outreach does not replace government-to-government consultation."] },
];

// Practice situations for the planning page. Each one has a question and the
// reasoning, revealed on request.
export const OUTREACH_PRACTICE = [
  {
    question: "Your team plans to send one email to an organization that serves Somali families and treat its reply as the community's view. What would you change?",
    response: "One organization cannot speak for a whole community. Ask the organization how it would like to take part, and plan other ways for people to respond directly, in the languages and formats they use. Explain what the input can change.",
  },
  {
    question: "On the county map, one group makes up a much smaller share of the people receiving home and community-based services in a county than of the county's population. A colleague says this shows people in that group do not want services. How would you respond?",
    response: "The figures describe a difference, not its cause. Before drawing any conclusion, ask what could be getting in the way: awareness, language, trust, eligibility rules, referral paths or where offices are. Talk with people affected and with organizations that serve them.",
  },
  {
    question: "You find an organization in the directory whose connection with the Disability Services Division ended in 2020. Is it still a good contact?",
    response: "Maybe, but check first. The directory records published connections, not current partnerships. Look at the organization's own website, confirm it is still working in this area, and introduce your purpose plainly rather than assuming an existing relationship.",
  },
  {
    question: "After a listening session, your team changed one requirement but kept two others that participants objected to. What should the report-back say?",
    response: "Say what changed, what did not and why, in plain language and in the languages participants used. Name who to contact with questions and when the team will check in again. A clear account of what did not change builds more trust than silence.",
  },
];

// Fields of the fill-in engagement and report-back plan. Shared by the planning page
// and its downloadable blank copy.

export const PLAN_FIELDS = [
  { key: "decision", label: "What decision is still open?", help: "Name the decision and who makes it." },
  { key: "influence", label: "What can participants influence, and what can they not?", help: "Be honest about limits. People notice when input cannot change anything." },
  { key: "who", label: "Whose experience does this decision affect? Whose is missing?", help: "Include people who could not use the service or take part before." },
  { key: "organizations", label: "Which organizations or community members will you contact, and why them?", help: "No organization speaks for a whole community. Plan to hear from people directly too." },
  { key: "language", label: "Language and communication", help: "Which languages and dialects, interpreters, plain language, American Sign Language, captions, written and spoken options." },
  { key: "access", label: "Access, timing and place", help: "Disability access, transportation, broadband, work schedules, caregiving, rural distance, observances." },
  { key: "compensation", label: "Compensation and supports", help: "What can be offered through approved arrangements, and who will confirm it?" },
  { key: "use", label: "How will you use and represent what people share?", help: "How participants can review how their words are used, and choose how their contributions may be used." },
] as const;

export const REPORT_FIELDS = [
  { key: "changed", label: "What changed because people took part?" },
  { key: "unchanged", label: "What did not change, and why?" },
  { key: "followUp", label: "Who will follow up, and when?" },
  { key: "method", label: "How will you report back?", help: "In the languages and formats participants used. Give a way to correct your summary." },
  { key: "reflect", label: "What would you do differently next time?" },
] as const;

export const REPORT_BACK_INTRO = "Fill this in after the engagement, before you close the work.";

export type DepartmentGrant = {
  organizations: string;
  communities: string[];
  focus: string;
  program: string;
  years: string;
  amounts?: string;
  record: { title: string; date: string; url: string };
};

export const DEPARTMENT_WIDE_GRANTS: DepartmentGrant[] = [
  {
    organizations: "Access North Center for Independent Living; Independent Lifestyles",
    communities: ["rural"],
    focus: "People with disabilities in northeast and central Minnesota.",
    program: "One-time technology grants",
    years: "2022",
    amounts: "$96,000 and $379,000",
    record: { title: "Technology grants to benefit older adults and people with disabilities in Minnesota", date: "December 20, 2022", url: "https://content.govdelivery.com/accounts/MNDHS/bulletins/33e78b9" },
  },
  {
    organizations: "Kang Le; Accord; and other organizations named in the same release",
    communities: [],
    focus: "Technology for older adults and people with disabilities.",
    program: "One-time technology grants",
    years: "2022",
    record: { title: "Technology grants to benefit older adults and people with disabilities in Minnesota", date: "December 20, 2022", url: "https://content.govdelivery.com/accounts/MNDHS/bulletins/33e78b9" },
  },
  {
    organizations: "Access North Center for Independent Living ($149,999); Hmong Home Health Care ($147,367, a provider); Korean Service Center ($98,618)",
    communities: ["hmong", "korean", "rural"],
    focus: "Home and community-based services provider capacity in rural and underserved communities.",
    program: "Home and Community-Based Services Provider Capacity Grants, Round 3, run by the aging and disability administration's grants unit",
    years: "December 2024 to June 2026",
    record: { title: "Provider Capacity Grants for Rural and Underserved Communities, Round 3 grantee summaries", date: "2024", url: "https://mn.gov/dhs/assets/gear-round-3-grantee-summaries_tcm1053-664033.pdf" },
  },
  {
    organizations: "PACER Center, with Family Voices of Minnesota",
    communities: ["latino", "somali"],
    focus: "Latino and Somali families of children with autism.",
    program: "A 16-month Department of Human Services grant; the record does not name a division",
    years: "2024",
    record: { title: "PACER Center press release", date: "July 17, 2024", url: "https://www.pacer.org/?p=8448" },
  },
];
