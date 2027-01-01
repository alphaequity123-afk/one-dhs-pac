/** Exact paths only. Existing query-driven, administrative, and detail routes stay with the full application. */
export const paths = {
  home: "/",
  work: "/work",
  // Keep the division's legacy /areas redirect to Begin with equity intact.
  areas: "/across-dhs",
  start: "/start",
  communities: "/minnesota-communities",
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
export const navigation: [View, string][] = [
  ["home", "Home"], ["inside", "Inside DSD"], ["learn", "Learn"], ["practice", "Practice"], ["work", "Act"],
  ["areas", "Across DHS"], ["leadership", "Leadership"], ["workplace", "Workplace"],
  ["communities", "Communities"], ["topics", "Topics A–Z"],
];
export const recordings = [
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
] as const;

export const agencyDirectory = "https://dhs.peopleaccessculture.com/areas";

export const reference = [
  ["Begin with equity", paths.start],
  ["Tools for your work", "/learn/tools"],
  ["Read the One DSD tour", "/walkthrough"],
  ["Understanding into Action", "/understanding-into-action"],
  ["Equity-centered practice", "/equity-centered-practice"],
  ["Equity Analysis Toolkit", "/learn/equity-toolkit/resources"],
  ["Program introduction", "/program-introduction"],
  ["Program charter", "/program-foundation"],
  ["Culture Navigator", "/culture-navigator"],
  ["Culture Calendar", "/calendar"],
  ["Glossary", "/glossary"],
  ["Audio library", "/audio-library"],
  ["Research and evidence", "/research-and-evidence"],
  ["DHS news and providers", "/dhs-updates"],
  ["About", "/about"],
  ["How to use this site", "/user-guide"],
  ["Accessibility", "/accessibility"],
  ["Support", "/support"],
  ["Site map", "/site-map"],
] as const;
type Card = [title: string, description: string, href: string, image: string];
type Hub = {
  title: string;
  section: string;
  lead: string;
  image: string;
  action: [label: string, href: string];
  group: string;
  featured?: Card[];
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
  "Meet colleagues through a book club, a conversation or shared interests.",
  paths.amplify,
  "learn",
];
const workplace: Card = [
  "Your workplace",
  "Build trust and work through concerns.",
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
  "Read stories and share ideas in Amplify Equity.",
  paths.inside,
  "team",
];
const toolkit: Card = [
  "Equity Analysis Toolkit",
  "Examine who a decision affects and how.",
  "/learn/equity-toolkit/resources",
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
  "Practice guides",
  "Work through decisions in disability services.",
  "/practice/disability",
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
    lead: "Stories, ideas and connections from across our division. Share a win or suggest a change to help your team.",
    action: ["Share an idea", "#idea"],
    group: "Explore Inside DSD",
    cards: [],
  },
  home: {
    title: "People, Access and Culture",
    section: "One DSD",
    image: "team",
    lead: "A place to learn, practice and act. Find practical ways to bring equity into your work with colleagues and the Minnesotans you serve.",
    action: ["Find help by task", "#tasks"],
    group: "What’s here for you",
    // Owner, 2026-12-21: Minnesota Communities and the featured item sit with the other cards. Across DHS stays in the
    // main menu; Begin with equity joins the featured rotation (lib/essentials/featured.ts).
    cards: [
      ["Your work", "Find practical tools for your role.", paths.work, "plan"],
      ["Learn", "Choose a course or learning pathway.", paths.learn, "learn"],
      ["Minnesota Communities", "Find a brief by community or place.", paths.communities + "#directory", "community"],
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
        "Disability Services Division",
        "Find division resources in One DHS.",
        agencyDirectory + "/dsd",
        "team",
      ],
      [
        "Office of Indian Policy",
        "Find guidance on relations with Tribal Nations.",
        agencyDirectory + "/indian-policy",
        "conversation",
      ],
      [
        "Equity and Inclusion",
        "Find policy and practice resources.",
        agencyDirectory + "/equity-inclusion",
        "plan",
      ],
    ],
  },
  start: {
    title: "Begin with equity",
    section: "One DSD",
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
    section: "One DSD",
    image: "plan",
    lead: "Decide who will follow up. Check with the person whether support arrived and made a difference in daily life.",
    action: ["Find a decision", "#decisions"],
    group: "Tools for everyday decisions",
    cards: [
      [
        "New to DSD",
        "Find your way through your first weeks.",
        "/onboarding",
        "team",
      ],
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
    lead: "Explore how disability, race, gender and culture intersect in access to services.",
    action: ["Browse all courses", "/learn?browse=all"],
    group: "Where would you like to start?",
    featured: [
      ["Six equity goals", "Follow a service decision from approval to the support a person receives.", "/learn/equity-in-practice/course", "plan"],
      ["DHS Equity Analysis Toolkit", "Compare options before changing a policy, form or service.", "/learn/equity-toolkit/resources", "team"],
      ["Minnesota Communities", "Explore community perspectives and prepare for a conversation.", paths.communities + "#directory", "community"],
      ["Leadership development", "Consider how 16 leadership styles affect staff and the people we serve.", paths.leadership, "lead"],
      ["Disability in practice", "Make two decisions, see their effects and prepare a follow-up in any of 32 courses.", "/disability-courses/index.html", "team"],
    ],
    cards: [
      [
        "Disability and access",
        "Explore disability rights, inclusion and communication.",
        "/learn/collections/disability-access",
        "lead",
      ],
      // The owner's narrated slide courses (2026-12-22; lib/courses/slides.ts).
      ["Cultural Humility", "Ask what an experience means to someone, and check your assumptions.", "/learn/cultural-humility", "listen"],
      ["National CLAS Standards", "Follow one ordinary notice, and help it work for the people it is for.", "/learn/clas/course", "meeting"],
      ["Ethnocultural Empathy", "Understand experiences that are not your own, and respond well when a colleague shares one.", "/learn/ethnocultural-empathy", "meeting"],
      role,
      [
        "Learn by task",
        "Start with a decision, meeting or conversation.",
        "/learn?view=task",
        "plan",
      ],
      [
        "Racism and anti-racism",
        "Consider how racism can affect access to disability services.",
        "/learn/racism-and-antiracism",
        "conversation",
      ],
    ],
  },
  leadership: {
    title: "Leadership",
    section: "One DSD",
    image: "lead",
    lead: "See how a leadership decision shapes what staff feel able to say and what changes for the people we serve.",
    action: [
      "Watch the leadership introduction",
      "/learn/leadership?full=1#leadership-overview",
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
    title: "Your workplace",
    section: "One DSD",
    image: "group",
    lead: "Make it easier to speak up, take part and work together. Start with a situation you recognize.",
    action: ["Practice a decision", paths.practice],
    group: "Work together",
    cards: [
      amplify,
      inside,
      [
        "One DSD Team",
        "Bring an idea to your section or help a colleague lead a discussion.",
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
    lead: "What helps everyone have a say at work? Bring a book or a question to colleagues in other sections. You’re welcome to lead a conversation or just listen.",
    action: ["Visit Inside DSD", paths.inside],
    group: "Ways to take part",
    cards: [
      ["Start a book club", "Choose a book and a 30-minute discussion guide, or bring your own reading.", "/one-dsd/amplify/book-club", "research"],
      ["Host a conversation", "Bring one question to colleagues in other sections for 20 minutes.", "/one-dsd/amplify/discussion", "conversation"],
      ["Learn with a colleague", "Ask a peer about a skill you’d like to try.", "/one-dsd/amplify/mentoring", "learn"],
      ["More ways to gather", "Invite a co-host, share an interest or take a break together.", "/one-dsd/amplify/gatherings", "group"],
    ],
    waysIn: [
      ["Resources for a conversation", "/one-dsd/amplify/materials"],
      ["For co-leads", "/one-dsd/amplify/co-leads"],
      ["Ideas into practice", "/one-dsd/amplify/ideas"],
      ["Room to recharge", "/one-dsd/amplify/well-being"],
      ["Meet the One DSD Team", "/one-dsd/team"],
    ],
  },
  library: {
    title: "The Library",
    section: "One DSD",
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
    section: "One DSD",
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
    lead: "Compare ways to respond when a support plan misses what someone needs. See who gets a say and what each choice makes possible.",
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
    "What’s a good question for a book club with colleagues from different sections?",
  practice:
    "What questions could help our team find out whether a change to meetings helped people participate?",
};
