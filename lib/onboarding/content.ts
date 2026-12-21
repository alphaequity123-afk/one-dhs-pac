/**
 * Shared New Employee Onboarding & Application Orientation content for both
 * One DSD People, Access and Culture and One DHS People, Access and Culture.
 *
 * Grounded in Bernstein & Salipante (2025) strengths-based socialization and
 * existing program guidance. Strictly voluntary, zero-PII, and printable/downloadable
 * via Word and PDF with zero tracking or sign-in.
 */

export type UnitKey = "dsd" | "dhs";

export type OnboardingStep = {
  number: number;
  time: string;
  title: string;
  summary: string;
  actionLabel: string;
  actionHref: string;
};

export type SupervisorPhase = {
  timing: string;
  title: string;
  goal: string;
  actions: string[];
};

export type UnitOnboardingConfig = {
  unitName: string;
  shortName: string;
  lead: string;
  equityIntro: string;
  missionAnchor: string;
  qrSrc: string;
  tourStep: OnboardingStep;
  roleLinks: Array<{ label: string; href: string; note: string }>;
  teamLinks: Array<{ label: string; href: string; note: string }>;
  handoutHighlights: Array<{ area: string; whenToUse: string; path: string }>;
};

export const ONBOARDING_BY_UNIT: Record<UnitKey, UnitOnboardingConfig> = {
  dsd: {
    unitName: "One DSD People, Access and Culture",
    shortName: "One DSD",
    lead: "Welcome to the Disability Services Division. Here are a few ways to get to know your team and find guidance for your first decisions.",
    equityIntro:
      "As you learn about assessments and waivers, notice whose words shape a service plan. What would help a person with a disability and the people they choose to involve tell you what matters most?",
    missionAnchor:
      "One DSD can help you think through how to serve Minnesotans with disabilities fairly and work with colleagues respectfully.",
    qrSrc: "/images/welcome/dsd-qr.svg",
    tourStep: {
      number: 2,
      time: "At your pace",
      title: "Take the guided tour of One DSD",
      summary:
        "Visit the parts of One DSD that fit your work. Try a tool, find learning for your role or prepare for a conversation.",
      actionLabel: "Take the tour",
      actionHref: "/walkthrough",
    },
    roleLinks: [
      {
        label: "Your work",
        href: "/work",
        note: "Choose your job family to see resources closest to your daily responsibilities.",
      },
      {
        label: "Begin with equity",
        href: "/start",
        note: "Consider what dignity, access, and belonging look like when someone encounters a barrier.",
      },
      {
        label: "Minnesota Communities",
        href: "/minnesota-communities",
        note: "A brief can help you prepare questions. Each person can tell you about their own experience.",
      },
    ],
    teamLinks: [
      {
        label: "Newcomer conversations (printable team sheet)",
        href: "/one-dsd/workplace/practice-together/newcomer-conversations",
        note: "Spend 15 minutes together. Share something you enjoy doing well and ask how the team works through a question.",
      },
      {
        label: "Team agreement add-on (printable team sheet)",
        href: "/one-dsd/workplace/practice-together/team-agreement-addon",
        note: "Talk about how decisions are made and what you’d like to do differently together.",
      },
      {
        label: "Practice together as a team",
        href: "/one-dsd/workplace/practice-together",
        note: "All seven printable Word and PDF sheets for repeated team practice.",
      },
    ],
    handoutHighlights: [
      { area: "Start with the introduction", whenToUse: "Understand why this program exists and how it supports DSD's mission.", path: "/program-introduction" },
      { area: "Take the tour", whenToUse: "See how to find tools, learning and support across One DSD.", path: "/walkthrough" },
      { area: "ADSA equity goals", whenToUse: "Explore one goal, see an example or go straight to the companion resources.", path: "/learn/adsa-goals" },
      { area: "Your work", whenToUse: "Find learning and guidance matched to your job family.", path: "/work" },
      { area: "Practice together", whenToUse: "Print or download team sheets for meetings, welcoming newcomers, and fair decisions.", path: "/one-dsd/workplace/practice-together" },
      { area: "Ask", whenToUse: "Work through a plain-language policy, community, or workplace question (no names or case details).", path: "/ask" },
    ],
  },
  dhs: {
    unitName: "One DHS People, Access and Culture",
    shortName: "One DHS",
    lead: "Welcome to the Department of Human Services. Get to know your colleagues and find help with a question from your new role.",
    equityIntro:
      "You’ll see equity at work in the notices you write, the services you help shape and the way your team welcomes someone new. Which of those decisions will you help make?",
    missionAnchor:
      "One DHS connects the DHS Equity Policy to practical questions about serving Minnesotans fairly and working together with respect.",
    qrSrc: "/images/welcome/dhs-qr.svg",
    tourStep: {
      number: 2,
      time: "4 minutes",
      title: "Find a tool for your next task",
      summary:
        "Planning a meeting or reviewing a notice? Look for a guide in Tools for your work. Communities can help you prepare questions, and Research and evidence can help you check a source.",
      actionLabel: "Open Tools for your work",
      actionHref: "/learn/tools",
    },
    roleLinks: [
      {
        label: "Your work",
        href: "/work",
        note: "Choose your job family and area to see learning and guidance closest to your responsibilities.",
      },
      {
        label: "Across DHS",
        href: "/areas",
        note: "Explore how people, programs, and partnerships connect across divisions.",
      },
      {
        label: "Minnesota Communities",
        href: "/library?collection=minnesota-communities",
        note: "A brief can help you prepare questions. Each person can tell you about their own experience.",
      },
    ],
    teamLinks: [
      {
        label: "Newcomer conversations (printable team sheet)",
        href: "/one-dsd/workplace/practice-together/newcomer-conversations",
        note: "Spend 15 minutes together. Share something you enjoy doing well and ask how the team works through a question.",
      },
      {
        label: "Naming your team's unwritten rules",
        href: "/r/dc-t5-naming-your-team-s-unwritten-rules",
        note: "Revisit everyday habits whenever someone new joins so newcomers do not have to guess how meetings and decisions work.",
      },
      {
        label: "Welcoming new team members",
        href: "/r/dc-t14-welcoming-new-team-members",
        note: "Practical steps colleagues can share to help a new member find information, support, and connection.",
      },
    ],
    handoutHighlights: [
      { area: "Start with the introduction", whenToUse: "Understand why this program exists and how it supports the DHS mission.", path: "/program-introduction" },
      { area: "Your work", whenToUse: "Find learning pathways and guidance matched to your job family and area.", path: "/work" },
      { area: "Tools for your work", whenToUse: "Open practical guides for planning a meeting, reviewing a decision, or improving a service.", path: "/learn/tools" },
      { area: "Research and evidence", whenToUse: "Look up the DHS Equity Policy, laws, data, and plain-language research companions.", path: "/research-and-evidence" },
      { area: "Ask", whenToUse: "Work through a plain-language policy, community, or workplace question (no names or case details).", path: "/ask" },
    ],
  },
};

export function onboardingConfig(unit: UnitKey): UnitOnboardingConfig {
  return ONBOARDING_BY_UNIT[unit];
}

export function newEmployeeSteps(unit: UnitKey): OnboardingStep[] {
  const cfg = ONBOARDING_BY_UNIT[unit];
  return [
    {
      number: 1,
      time: "5 minutes",
      title: "See how equity shapes everyday decisions",
      summary:
        "The introduction connects the choices you make at work to the experience of the people you serve. You can read or listen at your own pace.",
      actionLabel: "Open Program introduction",
      actionHref: "/program-introduction",
    },
    cfg.tourStep,
    {
      number: 3,
      time: "10 minutes",
      title: "Explore your role",
      summary:
        "In Your work, look for a role that sounds familiar. Choose one guide or community brief you’d like to discuss with a colleague.",
      actionLabel: "Open Your work",
      actionHref: "/work",
    },
    {
      number: 4,
      time: "Weeks 2–4",
      title: "Get to know your teammates",
      summary:
        "Try a 15-minute conversation with a teammate. “What do you wish someone had explained in your first week?” The Newcomer conversations sheet has more ideas.",
      actionLabel: "Open Newcomer conversations",
      actionHref: "/one-dsd/workplace/practice-together/newcomer-conversations",
    },
  ];
}

export const SUPERVISOR_PHASES: SupervisorPhase[] = [
  {
    timing: "Before Day 1",
    title: "Prepare a welcoming, accessible start",
    goal: "What would help your new colleague arrive knowing what to expect and whom to ask for help?",
    actions: [
      "Share the schedule in advance. Ask privately what would help with access, including technology, captions, workspace or accommodations.",
      "Introduce a teammate they can turn to with everyday questions, in addition to you.",
      "Include the first-day handout in your welcome email or packet.",
    ],
  },
  {
    timing: "Week 1 (15 minutes)",
    title: "Explore the site together",
    goal: "Bring a question from your own work. You might say, “I’m planning a meeting. Could we look together at ways to include people who can’t attend?”",
    actions: [
      "Look at the program introduction together.",
      "Show two places you use, such as Your work and Ask. Explain that staff choose what to explore and there’s no completion tracking.",
      "Explain how meetings run, who makes decisions and how to raise a concern.",
    ],
  },
  {
    timing: "Weeks 2–4",
    title: "Make time for introductions",
    goal: "Your new colleague has experience to share. Give everyone a chance to learn from each other.",
    actions: [
      "Share the Newcomer conversations sheet. Set aside 15 minutes for your new colleague to meet each teammate one on one.",
      "“What have you learned in other roles that might help this team?”",
      "Use ten minutes at your next team meeting to invite suggestions for how to work together.",
    ],
  },
  {
    timing: "Day 30 & Day 90",
    title: "Ask how the work is going",
    goal: "Follow up on earlier requests. What’s working, and where could you offer more support or a chance to grow?",
    actions: [
      "“What has been clear so far, and what still feels unwritten or confusing?”",
      "“Do you have the access, context, and support you need to do your best work?”",
      "Review workload, growth opportunities, and upcoming decisions using Onboarding and the first 90 days and Inclusive onboarding for new employees.",
    ],
  },
];

export const EXISTING_ONBOARDING_RESOURCES = [
  {
    title: "Onboarding and the first 90 days",
    href: "/r/onboarding-and-first-90-days",
    note: "Help a colleague understand the work, find support, and make a usable start.",
  },
  {
    title: "Inclusive onboarding for new employees (for supervisors)",
    href: "/r/dc-l55-inclusive-onboarding-for-new-employees",
    note: "Prepare an inclusive start and check early routines for barriers.",
  },
  {
    title: "Welcoming new team members (for teammates)",
    href: "/r/dc-t14-welcoming-new-team-members",
    note: "Practical ways colleagues share information, support, and connection.",
  },
  {
    title: "Employee life cycle as a system",
    href: "/r/employee-life-cycle-as-a-system",
    note: "Consider how hiring, early support and chances to grow shape a colleague’s decision to stay.",
  },
];
