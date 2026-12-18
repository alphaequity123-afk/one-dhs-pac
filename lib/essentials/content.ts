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
  ["home", "Home"],
  ["work", "Your work"],
  ["areas", "Across DHS"],
  ["learn", "Learn"],
  ["leadership", "Leadership"],
  ["workplace", "Workplace"],
  ["communities", "Communities"],
  ["topics", "Topics A–Z"],
];
export const recordings = [
  ["One DSD welcome video and transcript", "/#welcome-film"],
  ["The six ADSA goals in practice", "/learn/adsa-goals"],
  ["Take the One DSD video tour", "/walkthrough"],
  ["Audio library and podcasts", "/audio-library"],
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
  ["Take the One DSD video tour", "/walkthrough"],
  ["Understanding into Action", "/understanding-into-action"],
  ["Equity-centered practice", "/equity-centered-practice"],
  ["Equity Analysis Toolkit", "/learn/equity-toolkit"],
  ["Program introduction", "/program-introduction"],
  ["Program charter", "/program-foundation"],
  ["Culture Navigator", "/culture-navigator"],
  ["Culture Calendar", "/calendar"],
  ["Glossary", "/glossary"],
  ["Audio library", "/audio-library"],
  ["Research and evidence", "/research-and-evidence"],
  ["DHS news and providers", "/dhs-updates"],
  ["Program integrity", "/program-integrity"],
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
  cards: Card[];
};
const amplify: Card = [
  "Amplify Equity",
  "Join a gathering, find a mentor or share an idea in Inside DSD.",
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
  "See how a different response might change a conversation.",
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
  "Think through who might benefit and who could be left out.",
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
  "Practice guides",
  "Work through decisions in disability services.",
  "/practice/disability",
  "meeting",
];
const principles: Card = [
  "Understanding into Action",
  "See how seven principles can guide a conversation or decision.",
  "/understanding-into-action",
  "listen",
];

export const hubs: Record<View, Hub> = {
  inside: {
    title: "Inside DSD",
    section: "Amplify Equity",
    image: "team",
    lead: "What’s working well on your team? Share an idea another DSD team could try or suggest a change that would make your work easier.",
    action: ["Share an idea", "#idea"],
    group: "More ways to connect",
    cards: [amplify, workplace, practice, library],
  },
  home: {
    title: "People, Access and Culture",
    section: "One DSD",
    image: "team",
    lead: "Whose voice is missing from a service plan? Try a conversation, look at an example or find a guide for your next meeting.",
    action: ["Find help by task", "#tasks"],
    group: "Explore One DSD",
    cards: [
      ["Your work", "Plan with a person about services or employment.", paths.work, "plan"],
      [
        "Across DHS",
        "Find out which team handles a question.",
        paths.areas,
        "research",
      ],
      ["Learn", "Try one lesson or follow a series at your own pace.", paths.learn, "learn"],
      [
        "Begin with equity",
        "Consider who can use a form or take part in a meeting.",
        paths.start,
        "meeting",
      ],
    ],
  },
  areas: {
    title: "Across DHS",
    section: "Minnesota Department of Human Services",
    image: "research",
    lead: "Looking for the team that handles a particular service? You can search by what the team does, even if you don’t know its name.",
    action: ["Find an area", "#directory"],
    group: "Department resources",
    cards: [
      [
        "DHS news and providers",
        "Read department updates and notices for providers.",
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
        "See how equity guidance applies to decisions at work.",
        agencyDirectory + "/equity-inclusion",
        "plan",
      ],
    ],
  },
  start: {
    title: "Begin with equity",
    section: "One DSD",
    image: "meeting",
    lead: "Someone wants to apply for a job, but the online form won’t work with their assistive technology. What would give them a fair chance to apply?",
    action: ["Explore the five values", "#values"],
    group: "Put the values to work",
    cards: [
      principles,
      toolkit,
      [
        "Try a situation",
        "Help a team make a meeting easier to join.",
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
    lead: "Start with the role closest to your work. If you’re planning with a colleague, you can also explore the guidance they’ll see.",
    action: ["Choose a role", "#roles"],
    group: "Tools for everyday decisions",
    cards: [
      [
        "New to DSD",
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
  },
  learn: {
    title: "Learn",
    section: "Learning pathways",
    image: "learn",
    lead: "Learning for the work you do. Explore how to support someone’s choices, plan an accessible meeting or work through a concern with a colleague.",
    action: ["Browse all courses", "/learn?browse=all"],
    group: "Find your next course",
    cards: [
      role,
      [
        "Learn by task",
        "Start with a decision, meeting or conversation.",
        "/learn?view=task",
        "plan",
      ],
      [
        "Disability and access",
        "Explore disability rights, inclusion and communication.",
        "/learn/collections/disability-access",
        "lead",
      ],
      [
        "Racism and anti-racism",
        "Consider how you could respond when you notice unfair treatment.",
        "/learn/racism-and-antiracism",
        "conversation",
      ],
    ],
  },
  leadership: {
    title: "Leadership",
    section: "One DSD",
    image: "lead",
    lead: "How do you hear from a colleague who rarely speaks in meetings? Try a different approach or bring a question to your team.",
    action: [
      "Explore leadership styles",
      "/learn/leadership?full=1#find-a-style",
    ],
    group: "Support your team",
    cards: [
      discussion,
      [
        "Leadership courses",
        "Work through a decision you might face in your role.",
        "/learn/leadership/courses",
        "plan",
      ],
      [
        "Leadership development",
        "Prepare to give feedback or guide your team through change.",
        "/learn/leadership/development",
        "meeting",
      ],
      practice,
    ],
  },
  workplace: {
    title: "Your workplace",
    section: "One DSD",
    image: "group",
    lead: "What would help a new colleague feel comfortable asking a question? Explore ways to build trust and make it easier for everyone to take part.",
    action: ["Practice a decision", paths.practice],
    group: "Work together",
    cards: [
      amplify,
      inside,
      [
        "Team learning",
        "Try a short activity at your next meeting.",
        "/one-dsd/team",
        "board",
      ],
      [
        "Culture and safety",
        "Notice whose ideas get heard and what makes it easier to speak up.",
        "/one-dsd/workplace/water-we-swim-in",
        "listen",
      ],
    ],
  },
  amplify: {
    title: "Amplify Equity",
    section: "One DSD Workplace",
    image: "meeting",
    lead: "In One DSD’s employee engagement space, you can meet a colleague, share an idea in Inside DSD or find a mentor. Choose what works for you.",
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
        "Plan a first conversation with a mentor or colleague.",
        "/one-dsd/amplify/mentoring",
        "conversation",
      ],
      [
        "Materials",
        "Find a starting question for a group discussion.",
        "/one-dsd/amplify/materials",
        "research",
      ],
      practice,
    ],
  },
  library: {
    title: "The Library",
    section: "One DSD",
    image: "research",
    lead: "Find a guide for a task, a recording or a source to read further. For a policy decision, check the original wording and how it applies to your work.",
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
    title: "Minnesota communities",
    section: "People and place",
    image: "community",
    lead: "A community brief can help you prepare for a conversation. Leave room for each person to tell you what matters to them and how they’d like to take part.",
    action: ["Find a community", "#directory"],
    group: "Plan a conversation",
    cards: [
      [
        "Prepare together",
        "Plan what to ask and how people can participate.",
        "/minnesota-communities/prepare",
        "meeting",
      ],
      [
        "Check assumptions",
        "Separate what you’ve heard from what you still need to ask.",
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
        "Find community organizations and plan how to reach out.",
        "/community-outreach",
        "plan",
      ],
    ],
  },
  topics: {
    title: "Topics A–Z",
    section: "One DSD",
    image: "board",
    lead: "Try a familiar word, such as housing or language. Each topic brings together readings, tools and courses you can use in your work.",
    action: ["Browse topics", "#directory"],
    group: "Related resources",
    cards: [],
  },
  practice: {
    title: "Everyday practice",
    section: "One DSD Workplace",
    image: "plan",
    lead: "Think of a conversation you’d like to handle differently. Choose a fictional example, compare a few responses and see what might help your team.",
    action: ["Choose a situation", "#situations"],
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
    "How could I bring up a meeting routine that leaves someone out and invite the team to try a change?",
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
    "We changed how we run meetings. What could I ask colleagues to find out if it’s easier to take part?",
};
