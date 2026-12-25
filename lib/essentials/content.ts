import { byUnit, currentUnit } from "../unit.ts";
import { MENU } from "../menu.ts";

/** "One DSD" or "One DHS". One shared set of compact pages; what differs between the two is chosen by byUnit below. */
const { short, calendar } = currentUnit();

/** Exact paths only. Existing query-driven, administrative, and detail routes stay with the full application. */
export const paths = {
  home: "/",
  work: "/work",
  ...byUnit({
    // Keep the division's legacy /areas redirect to Begin with equity intact.
    dsd: { areas: "/across-dhs", start: "/start", communities: "/minnesota-communities" },
    dhs: { communities: "/community-briefs", areas: "/areas", start: "/start" },
  }),
  leadership: "/learn/leadership",
  learn: "/learn",
  workplace: "/one-dsd/workplace",
  topics: "/topics",
  inside: "/one-dsd/amplify/inside-dsd",
  amplify: "/one-dsd/amplify",
  library: "/library",
  practice: "/one-dsd/workplace/practice",
} as const;
export type View = keyof typeof paths;
export const views = Object.keys(paths) as View[];
export const viewOf = (path: string) =>
  views.find((key) => paths[key] === path);
/** The main menu, shared with the rest of the application (lib/menu.ts). */
export const navigation: [View, string][] = MENU.map(([key, label]) => [key, label]);
export const recordings: readonly (readonly [label: string, href: string])[] = [
  // Only One DHS's guide has the demonstration videos.
  ...byUnit<[string, string][]>({ dsd: [], dhs: [["Watch the step-by-step demonstrations", "/user-guide#demonstrations-title"]] }),
  ["Audio library and podcasts", "/audio-library"],
  ["Cultural Humility course", "/learn/cultural-humility"],
  ["DHS Equity Analysis Toolkit course", "/learn/equity-toolkit/course"],
  ["National CLAS Standards course", "/learn/clas/course"],
  ["Ethnocultural Empathy course", "/learn/ethnocultural-empathy"],
  ["Assertive communication", "/trainings/assertive-communication"],
  ["Cultural humility", "/trainings/cultural-humility"],
  ["Psychological safety", "/trainings/psychological-safety"],
  ["Leadership video courses", "/learn/leadership?full=1#style-courses"],
  ["Equity in practice", "/learn/equity-in-practice"],
  [
    "Equity Analysis Toolkit worked example",
    "/learn/equity-toolkit/practice#worked-example",
  ],
];

export const agencyDirectory = "https://dhs.peopleaccessculture.com/areas";
/** The directory of DHS areas: One DSD's page opens the detailed pages on One DHS, which has them itself. */
export const areaPages = byUnit({ dsd: agencyDirectory, dhs: paths.areas });

export const reference: readonly (readonly [label: string, href: string])[] = [
  ["Begin with equity", paths.start],
  ...byUnit<[string, string][]>({
    dsd: [
      ["Tools for your work", "/learn/tools"],
      ["Read the One DSD tour", "/walkthrough"],
    ],
    dhs: [],
  }),
  ["Understanding into Action", "/understanding-into-action"],
  ["Equity-centered practice", "/equity-centered-practice"],
  ["Equity Analysis Toolkit", "/learn/equity-toolkit"],
  ["Program introduction", "/program-introduction"],
  ...byUnit<[string, string][]>({
    dsd: [["Program charter", "/program-foundation"]],
    dhs: [
      ["DHS Equity Policy", "/r/department-of-human-services-equity-policy-policy-summary"],
      ["Minnesota communities collection", "/library?collection=minnesota-communities"],
      ["Approaches to equity and their impact", "/approaches-and-impact"],
      ["Tools for your work", "/learn/tools"],
      ["Disability Services Division", "/areas/dsd"],
    ],
  }),
  ["Culture Navigator", "/culture-navigator"],
  [calendar, "/calendar"],
  ["Glossary", "/glossary"],
  ["Audio library", "/audio-library"],
  ["Research and evidence", "/research-and-evidence"],
  ["DHS news and providers", "/dhs-updates"],
  ["About", "/about"],
  ["How to use this site", "/user-guide"],
  ["Accessibility", "/accessibility"],
  ["Support", "/support"],
  ["Site map", "/site-map"],
];
type Card = [title: string, description: string, href: string, image: string];
type Hub = {
  title: string;
  section: string;
  lead: string;
  image: string;
  action: [label: string, href: string];
  group: string;
  cards: Card[];
  /** Program areas with their own front door, listed by name under the cards. */
  programs?: [title: string, href: string][];
  /** "More ways in": front doors that gather existing resources for one kind of work (lib/program/ways-in.ts). */
  waysIn?: [title: string, href: string][];
};
// Blueprint move 4, December 21, 2026: front doors for hiring and retention, and for contracts and procurement.
const hiringWay: [string, string] = ["Hiring, welcome and belonging", "/learn/hiring-and-belonging"];
const contractsWay: [string, string] = ["Contracts and grants", "/work/contracts-and-grants"];
const amplify: Card = [
  "Amplify Equity",
  byUnit({
    dsd: "Explore employee engagement through gatherings, mentoring and Inside DSD.",
    dhs: "Join a gathering or find a mentor.",
  }),
  paths.amplify,
  "learn",
];
const workplace: Card = [
  ...byUnit<[string, string]>({
    dsd: ["Your workplace", "Build trust and work through concerns."],
    dhs: ["One DSD Workplace", "Explore the division’s workplace resources."],
  }),
  paths.workplace,
  "lead",
];
const practice: Card = [
  "Everyday practice",
  "Try a service or workplace decision.",
  paths.practice,
  "plan",
];
const library: Card = [
  "The Library",
  "Find courses, readings and audio.",
  paths.library,
  "research",
];
const inside: Card = [
  "Inside DSD",
  byUnit({
    dsd: "Read stories and share ideas in Amplify Equity.",
    dhs: "Share an idea or celebrate progress across teams.",
  }),
  paths.inside,
  "team",
];
const toolkit: Card = [
  "Equity Analysis Toolkit",
  "Examine who a decision affects and how.",
  "/learn/equity-toolkit",
  "plan",
];
const role: Card = [
  "Learn by role",
  "Find courses for the work you do.",
  "/learn?view=role#roles",
  "learn",
];
const discussion: Card = [
  "Team discussion kits",
  "Lead a 20-minute conversation at your next meeting.",
  "/learn/leadership/team-kits",
  "group",
];
const tools: Card = [
  ...byUnit<[string, string, string]>({
    dsd: ["Practice guides", "Work through decisions in disability services.", "/practice/disability"],
    dhs: ["Tools for your work", "Plan a conversation, review a policy or design a service.", "/learn/tools"],
  }),
  "meeting",
];
const principles: Card = [
  "Understanding into Action",
  "Apply seven principles to everyday work.",
  "/understanding-into-action",
  "listen",
];

export const hubs: Record<View, Hub> = {
  inside: {
    title: "Inside DSD",
    section: "Amplify Equity",
    image: "team",
    lead: "Stories, ideas and connections from " + byUnit({ dsd: "across our division", dhs: "the Disability Services Division" }) + ". Share a win or suggest a change to help your team.",
    action: ["Share an idea", "#idea"],
    group: "Explore Inside DSD",
    cards: [amplify, workplace, practice, library],
  },
  home: {
    title: "People, Access and Culture",
    section: short,
    image: "team",
    lead: "A place to learn, practice and act. Find practical ways to bring equity into your work with colleagues and the Minnesotans you serve.",
    action: ["Find help by task", "#tasks"],
    group: "What’s here for you",
    // Owner, 2026-12-21, One DSD: Minnesota Communities and the featured item sit with the other cards. Across DHS stays
    // in the main menu; Begin with equity joins the featured rotation (lib/essentials/featured.ts).
    cards: [
      ["Your work", "Find practical tools for your role.", paths.work, "plan"],
      ...byUnit<Card[]>({ dsd: [], dhs: [["Across DHS", "Explore administrations and offices.", paths.areas, "research"]] }),
      ["Learn", "Choose a course or learning pathway.", paths.learn, "learn"],
      byUnit<Card>({
        dsd: ["Minnesota Communities", "Meet the community briefs, starting with a short film.", paths.communities + "#welcome", "community"],
        dhs: ["Begin with equity", "See how five values guide decisions.", paths.start, "meeting"],
      }),
    ],
  },
  areas: {
    title: "Across DHS",
    section: "Minnesota Department of Human Services",
    image: "research",
    lead: "Find an administration, office or division. Explore its responsibilities and the resources that support its work.",
    action: ["Find an area", "#directory"],
    group: "Department resources",
    cards: [
      [
        "DHS news and providers",
        "Find updates and provider information.",
        "/dhs-updates",
        "learn",
      ],
      [
        ...byUnit<[string, string]>({
          dsd: ["Disability Services Division", "Find division resources. Opens One DHS."],
          dhs: ["The DSD example", "Explore the Disability Services Division."],
        }),
        areaPages + "/dsd",
        "team",
      ],
      [
        "Office of Indian Policy",
        "Find guidance on relations with Tribal Nations." + byUnit({ dsd: " Opens One DHS.", dhs: "" }),
        areaPages + "/indian-policy",
        "conversation",
      ],
      [
        "Equity and Inclusion",
        "Find policy and practice resources." + byUnit({ dsd: " Opens One DHS.", dhs: "" }),
        areaPages + "/equity-inclusion",
        "plan",
      ],
    ],
  },
  start: {
    title: "Begin with equity",
    section: short,
    image: "meeting",
    lead: "If an online form doesn’t work with someone’s assistive technology, the opportunity is still out of reach. What would make the next step usable?",
    action: ["Explore the five values", "#values"],
    group: "Put the values to work",
    cards: [
      principles,
      toolkit,
      [
        "Try a situation",
        "Work through an access barrier.",
        "/start?full=1#try-it",
        "learn",
      ],
      practice,
    ],
  },
  work: {
    title: "Your work",
    section: short,
    image: "plan",
    lead: "Choose a role or a decision. Find a practical step you can take and a way to check whether it helped.",
    action: ["Choose a role", "#roles"],
    group: "Tools for everyday decisions",
    cards: [
      [
        byUnit({ dsd: "New to DSD", dhs: "New to DHS" }),
        "Find your way through your first weeks.",
        "/onboarding",
        "team",
      ],
      toolkit,
      [
        "Plain language",
        "Practice writing a notice people can use.",
        "/practice/plain-language",
        "conversation",
      ],
      tools,
    ],
    // Owner, 2026-12-21: the division's home and community-based services unit is an anchor unit of the program.
    programs: [["Home and community-based services: waivers, Waiver Reimagine and person-centered planning", "/hcbs"]],
    waysIn: [contractsWay, hiringWay],
  },
  learn: {
    title: "Learn",
    section: "Learning pathways",
    image: "learn",
    lead: "Learning for the work you do. Choose a task, a role or a course to practice a decision you face at work.",
    action: ["Browse all courses", "/learn?browse=all"],
    group: "Find your next course",
    cards: [
      // The owner's narrated slide courses (2026-12-22; lib/courses/slides.ts).
      ["Cultural Humility", "Ask what an experience means to someone, and check your assumptions.", "/learn/cultural-humility", "listen"],
      ["DHS Equity Analysis Toolkit", "Follow one DHS team through the six steps, then use them yourself.", "/learn/equity-toolkit/course", "team"],
      ["National CLAS Standards", "Follow one ordinary notice, and help it work for the people it is for.", "/learn/clas/course", "meeting"],
      ["Ethnocultural Empathy", "Understand experiences that are not your own, and respond well when a colleague shares one.", "/learn/ethnocultural-empathy", "meeting"],
      role,
      [
        "Learn by task",
        "Start with a decision, meeting or conversation.",
        byUnit({ dsd: "/learn?view=task", dhs: "/learn?view=task#tasks" }),
        "plan",
      ],
      [
        "Disability and access",
        ...byUnit<[string, string]>({
          dsd: ["Explore disability rights, inclusion and communication.", "/learn/collections/disability-access"],
          dhs: ["Make meetings and information accessible.", "/learn?task=communicate-accessibly"],
        }),
        "lead",
      ],
      [
        "Racism and anti-racism",
        "Examine patterns and practice a response.",
        "/learn/racism-and-antiracism",
        "conversation",
      ],
    ],
  },
  leadership: {
    title: "Leadership",
    section: short,
    image: "lead",
    lead: "See how different ways of leading affect your team. Choose a situation to practice or a discussion to lead.",
    action: [
      "Explore leadership styles",
      "/learn/leadership?full=1#find-a-style",
    ],
    group: "Support your team",
    cards: [
      [
        "Leading for equity",
        "Pushback, blind spots and repair, for anyone who leads.",
        "/learn/leadership/leading-for-equity",
        "listen",
      ],
      discussion,
      [
        "Leadership courses",
        "Practice decisions from your own job family.",
        "/learn/leadership/courses",
        "plan",
      ],
      [
        "Leadership development",
        "Explore skills for leading people and change.",
        "/learn/leadership/development",
        "meeting",
      ],
    ],
    waysIn: [hiringWay, contractsWay],
  },
  workplace: {
    title: byUnit({ dsd: "Your workplace", dhs: "One DSD Workplace" }),
    section: short,
    image: "group",
    lead: byUnit({
      dsd: "Make it easier to speak up, take part and work together. Start with a situation you recognize.",
      dhs: "Explore examples from the Disability Services Division. Consider how a team in your area could improve participation, trust and follow-through.",
    }),
    action: ["Practice a decision", paths.practice],
    group: "Work together",
    cards: [
      amplify,
      inside,
      [
        "Team learning",
        "Use a shared activity to explore how your team works.",
        "/one-dsd/team",
        "board",
      ],
      [
        "Culture and safety",
        "Consider which everyday habits shape participation.",
        "/one-dsd/workplace/water-we-swim-in",
        "listen",
      ],
    ],
    waysIn: [hiringWay],
  },
  amplify: {
    title: "Amplify Equity",
    section: "One DSD Workplace",
    image: "meeting",
    lead: byUnit({
      dsd: "Amplify Equity is One DSD’s employee engagement space. Share an idea in Inside DSD, join a gathering or find a mentor.",
      dhs: "Connect with colleagues, share an idea and learn from each other. Take part in the ways that work for you.",
    }),
    action: ["Visit Inside DSD", paths.inside],
    group: "Ways to take part",
    cards: [
      [
        "Gatherings",
        "Find ways to join the conversation.",
        "/one-dsd/amplify/gatherings",
        "learn",
      ],
      [
        "Mentoring",
        "Explore a mentoring relationship.",
        "/one-dsd/amplify/mentoring",
        "conversation",
      ],
      [
        "Materials",
        "Use resources for a group discussion.",
        "/one-dsd/amplify/materials",
        "research",
      ],
      practice,
    ],
  },
  library: {
    title: "The Library",
    section: short,
    image: "research",
    lead: "Look up a source, listen to a recording or find a practical guide. Check the original source before acting on a policy.",
    action: ["Search the Library", "#library-search"],
    group: "Browse collections",
    cards: [
      [
        "Courses",
        "Explore learning by subject.",
        "/library?collection=courses",
        "learn",
      ],
      [
        "Policies",
        "Look up disability services policies.",
        "/library?collection=disability-services-policies",
        "plan",
      ],
      [
        "Research and evidence",
        "Compare studies, laws, data and community perspectives.",
        "/research-and-evidence",
        "meeting",
      ],
      [
        "Audio library",
        "Listen to a lesson or read its transcript.",
        "/audio-library",
        "conversation",
      ],
    ],
  },
  communities: {
    title: "Minnesota Communities",
    section: "People and place",
    image: "community",
    lead: "Meet Minnesotans through their histories, traditions and contributions. Let people tell you what matters to them.",
    action: ["Find a community", "#directory"],
    group: "Plan a conversation",
    cards: [
      [
        "Prepare together",
        "Plan questions and access arrangements.",
        "/minnesota-communities/prepare",
        "meeting",
      ],
      [
        "Check assumptions",
        "Consider what you might be missing.",
        "/minnesota-communities/assumptions",
        "conversation",
      ],
      [
        "Culture Calendar",
        "Check observances as you plan.",
        "/calendar",
        "research",
      ],
      [
        "Community outreach",
        "Find organizations and plan an engagement.",
        "/community-outreach",
        "plan",
      ],
    ],
  },
  topics: {
    title: "Topics A–Z",
    section: short,
    image: "board",
    lead: "Find a topic by name or keyword. Each topic connects to its readings, tools and courses.",
    action: ["Browse topics", "#directory"],
    group: "Related resources",
    cards: [],
  },
  practice: {
    title: "Everyday practice",
    section: "One DSD Workplace",
    image: "plan",
    lead: "Try a decision about services, partnerships or your workplace. See how each choice affects the people involved.",
    action: ["Choose a situation", "#apply-title"],
    group: "Practice a decision",
    cards: [],
  },
};

// Suggested questions contain no visitor input. Ask opens in draft mode.
export const questions: Record<View, string> = {
  areas:
    "Which DHS offices could help me plan a more accessible public meeting, and where can I check their responsibilities?",
  start:
    "How could I check whether people can use an application form before we release it?",
  inside:
    "How can I invite quieter colleagues to share their ideas without putting them on the spot?",
  home: "How can our team make a service notice easier to understand?",
  work: "Which tools could help me check whether a service notice is clear and accessible?",
  learn:
    "What could I practice with my team after a lesson on language access?",
  workplace:
    "How can I raise a concern about a team process and agree on a next step?",
  leadership:
    "How could I tell whether the same people always get the most visible assignments?",
  communities:
    "How can I plan a conversation with community members without assuming what people need?",
  library:
    "How do I distinguish a practice guide from an official policy when I review a source?",
  topics:
    "What is the difference between language access and plain language? Can you give an example?",
  amplify:
    "How could a mentoring pair choose a practical goal for their first meeting?",
  practice:
    "What questions could help our team find out whether a change to meetings helped people participate?",
};
