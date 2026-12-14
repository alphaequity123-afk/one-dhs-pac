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
    lead: "A welcoming start for new employees—and an orientation to how equity lives in everyday disability services work.",
    equityIntro:
      "In the Disability Services Division, equity is not a separate checklist. It shows up in how we write guidance, run assessments and waivers, listen to people with disabilities and families, and treat one another as colleagues.",
    missionAnchor:
      "Every resource in One DSD is guided by one practical question: does this help us serve Minnesotans with disabilities fairly and work together with respect?",
    qrSrc: "/images/welcome/dsd-qr.svg",
    tourStep: {
      number: 2,
      time: "At your pace",
      title: "Take the guided tour of One DSD",
      summary:
        "Visit the parts of One DSD that fit your work. Try a tool, find learning for your role or prepare for a conversation.",
      actionLabel: "Open Take the tour",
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
        note: "Read one community brief relevant to your work as preparation—never as a profile of an individual.",
      },
    ],
    teamLinks: [
      {
        label: "Newcomer conversations (printable team sheet)",
        href: "/one-dsd/workplace/practice-together/newcomer-conversations",
        note: "Short 15-minute conversations where a new employee meets each teammate, shares their strengths, and learns how the unit really works.",
      },
      {
        label: "Team agreement add-on (printable team sheet)",
        href: "/one-dsd/workplace/practice-together/team-agreement-addon",
        note: "Revisit team norms whenever someone new joins so unwritten rules are named aloud.",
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
    lead: "A welcoming start for new employees—and an orientation to how equity lives in everyday work across the Department of Human Services.",
    equityIntro:
      "Across the Department of Human Services, equity is part of how we fulfill our public mission. It shows up in how we design policies and programs, communicate with Minnesotans, collaborate across divisions, and welcome new colleagues.",
    missionAnchor:
      "Every resource in One DHS is open to every employee with no sign-in, grounded in the DHS Equity Policy and one practical question: does this help us serve Minnesotans fairly and work together with respect?",
    qrSrc: "/images/welcome/dhs-qr.svg",
    tourStep: {
      number: 2,
      time: "4 minutes",
      title: "Orient yourself to the five parts of One DHS",
      summary:
        "See how the site is organized before you need it in a busy week: Your work (by job family and area), Tools for your work (practical guides), Communities (background preparation), Research and evidence (studies and policy summaries), and Ask (working through a question in plain language).",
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
        note: "Read one community brief relevant to your work as preparation—never as a profile of an individual.",
      },
    ],
    teamLinks: [
      {
        label: "Newcomer conversations (printable team sheet)",
        href: "/one-dsd/workplace/practice-together/newcomer-conversations",
        note: "Organization-neutral 15-minute conversations where a new employee meets each teammate, shares their strengths, and learns how the unit really works.",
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
      title: "Start with why equity lives in our work",
      summary:
        "Listen to or read the program introduction. It explains what this program is, who it is for, and how equity connects directly to fair, effective public service—with no sign-in and no tracking.",
      actionLabel: "Open Program introduction",
      actionHref: "/program-introduction",
    },
    cfg.tourStep,
    {
      number: 3,
      time: "10 minutes",
      title: "Connect to your role and the communities we serve",
      summary:
        "Open Your work, select your job family (optional), and skim one resource or Minnesota Communities brief connected to your area so you see how the site supports real tasks.",
      actionLabel: "Open Your work",
      actionHref: "/work",
    },
    {
      number: 4,
      time: "Weeks 2–4",
      title: "Have short newcomer conversations with your team",
      summary:
        "Use the printable Newcomer conversations sheet to meet each teammate for 15 minutes—sharing the strengths and perspectives you bring and asking how the work really gets done here.",
      actionLabel: "Open Newcomer conversations",
      actionHref: "/one-dsd/workplace/practice-together/newcomer-conversations",
    },
  ];
}

export const SUPERVISOR_PHASES: SupervisorPhase[] = [
  {
    timing: "Before Day 1",
    title: "Prepare a welcoming, accessible start",
    goal: "Remove avoidable friction before the new employee arrives so their first week builds trust and clarity.",
    actions: [
      "Check access and accommodation needs proactively—technology, captioning, workspace setup, or schedule clarity—without waiting for the employee to ask twice.",
      "Pair the new employee with a peer buddy who is not their supervisor so they have an informal place to ask everyday questions.",
      "Include the printable 1-page Day-1 Orientation Handout (Word or PDF) in the welcome email or Day-1 packet.",
    ],
  },
  {
    timing: "Week 1 (15 minutes)",
    title: "Walk through the application together",
    goal: "Model that using People, Access and Culture for real work questions is normal, practical, and supported—not extra homework.",
    actions: [
      "Open the application on a shared screen during a Week 1 check-in and open Program introduction together.",
      "Show two places you actually use—for example, Your work, Minnesota Communities, or Ask—and explain that nothing is tracked or required.",
      "Name two or three unwritten rules of the unit plainly (how decisions get made, how to flag a concern, how meetings run) so the newcomer does not have to guess.",
    ],
  },
  {
    timing: "Weeks 2–4",
    title: "Protect time for strengths-based newcomer conversations",
    goal: "Help the new employee build equal-footing relationships across the team rather than relying only on the supervisor.",
    actions: [
      "Print or share the Newcomer conversations sheet with the team and protect 15 minutes on calendars for the newcomer to meet each existing member one-on-one.",
      "Ask the newcomer what distinctive strengths, prior experiences, or ways of working they bring that the team should know about.",
      "Spend 10 minutes in a regular team meeting revisiting your team's working norms so the new member helps shape how the group works together.",
    ],
  },
  {
    timing: "Day 30 & Day 90",
    title: "Check clarity, fairness, and belonging",
    goal: "Catch small barriers early and connect onboarding to ongoing growth and fair workload.",
    actions: [
      "Ask plainly: \"What has been clear so far, and what still feels unwritten or confusing?\"",
      "Ask plainly: \"Do you have the access, context, and support you need to do your best work?\"",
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
    note: "See how recruitment, onboarding, development, voice, and retention reinforce one another.",
  },
];
