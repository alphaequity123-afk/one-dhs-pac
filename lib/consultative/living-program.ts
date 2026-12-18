import {
  WorkPacketId,
  detectPersonalIdentifier,
  mentionsTribalContext,
} from "./work-packets";

export type DevelopmentalLevelId = "level-1" | "level-2" | "level-3" | "level-4";

export type ScenarioDomainId =
  | "person-centered"
  | "language-trust"
  | "workplace-supervision"
  | "policy-subcultures";

export type PractitionerNodeConfig = {
  id: "one-dhs" | "one-dsd";
  short: string;
  fullName: string;
  roleTitle: string;
  focusSummary: string;
  agencyBoundaryNote: string;
  equityBodiesLabel: string;
  learnHref: string;
  workPacketsHref: string;
  practiceTracksHref: string;
};

export type DevelopmentalLevel = {
  id: DevelopmentalLevelId;
  number: 1 | 2 | 3 | 4;
  label: string;
  title: string;
  subtitle: string;
  startingPosture: string;
  humanReality: string;
  interculturalAnchor: string;
  practicalTakeaway: string;
  stepForwardPrompt: string;
  /** What a transformational and inclusive leader does at this step: the program's leadership spine. */
  leadershipMove: string;
  recommendedPacketIds: WorkPacketId[];
  primaryDomain: ScenarioDomainId;
  knowledgePulls: Array<{
    title: string;
    note: string;
    dhsHref: string;
    dsdHref: string;
  }>;
};

export type ScenarioOption = {
  id: "A" | "B" | "C" | "D";
  label: string;
  fit: "strongest" | "partial" | "common-trap";
  feedback: string;
  culturalLens: string;
};

export type InterculturalScenario = {
  id: string;
  domain: ScenarioDomainId;
  domainLabel: string;
  levelId: DevelopmentalLevelId;
  title: string;
  setting: string;
  situation: string;
  options: ScenarioOption[];
  culturalHumilityNote: string;
  conversationalMove: string;
  relatedPacketId: WorkPacketId;
  relatedCourseTitle: string;
  facilitationPrompts: string[];
};

export type ProgramReflection = {
  levelId: DevelopmentalLevelId;
  note: string;
  feelingSteady: boolean;
  updatedAt: string;
};

export const PROGRAM_REFLECTION_STORAGE_KEY = "pac.livingProgramReflections.v1";

export const CULTURAL_HUMILITY_FLOOR =
  "A person’s own experience is a good place to begin. When a cultural pattern seems familiar, what could you ask to see whether it fits here?";

export const PRACTITIONER_NODES: Record<"one-dhs" | "one-dsd", PractitionerNodeConfig> = {
  "one-dhs": {
    id: "one-dhs",
    short: "One DHS",
    fullName: "One DHS People, Access and Culture",
    roleTitle: "Minnesota Department of Human Services",
    focusSummary:
      "Across the Minnesota Department of Human Services, staff, supervisors and equity teams can use these examples to practice a conversation or prepare a draft together.",
    agencyBoundaryNote:
      "When work involves more than one agency, check who is responsible at DHS, the Department of Children, Youth, and Families (DCYF) or Direct Care and Treatment (DCT).",
    equityBodiesLabel: "division equity committees and equity teams",
    learnHref: "/learn",
    workPacketsHref: "/work-packets",
    practiceTracksHref: "/practice-tracks",
  },
  "one-dsd": {
    id: "one-dsd",
    short: "One DSD",
    fullName: "One DSD People, Access and Culture",
    roleTitle: "Disability Services Division",
    focusSummary:
      "The Disability Services Division brings examples from person-centered planning, HCBS waivers, 245D, MnCHOICES, DWRS and Olmstead to colleagues across DHS.",
    agencyBoundaryNote:
      "Check which waiver, licensing and lead agency responsibilities belong to DSD. DCYF handles child and family programs and DCT handles direct care operations. Follow formal Tribal consultation channels for Tribal lead agency questions.",
    equityBodiesLabel: "the DSD Equity Team and ADSA Equity Committee",
    learnHref: "/learn",
    workPacketsHref: "/work-packets",
    practiceTracksHref: "/practice-tracks",
  },
};

export function getPractitionerNode(unitShort: string): PractitionerNodeConfig {
  return unitShort.toLowerCase().includes("dsd")
    ? PRACTITIONER_NODES["one-dsd"]
    : PRACTITIONER_NODES["one-dhs"];
}

export const SCENARIO_DOMAINS: Array<{ id: ScenarioDomainId; label: string; summary: string }> = [
  {
    id: "person-centered",
    label: "Planning with people and families",
    summary:
      "Explore who the person wants involved in decisions about disability supports.",
  },
  {
    id: "language-trust",
    label: "Language and trust",
    summary:
      "Try working with an interpreter or revising a notice so the reader can act on it.",
  },
  {
    id: "workplace-supervision",
    label: "Teams and supervision",
    summary:
      "Consider how colleagues can raise a concern or ask for an opportunity.",
  },
  {
    id: "policy-subcultures",
    label: "Policy and services",
    summary:
      "Look at what happens when a policy reaches a team or a family.",
  },
];

export const DEVELOPMENTAL_LEVELS: DevelopmentalLevel[] = [
  {
    id: "level-1",
    number: 1,
    label: "Grounding",
    title: "Notice an assumption",
    subtitle: "Consider what feels familiar to you about time, family and respect.",
    startingPosture:
      "I try to be fair, but I'm not always sure where my assumptions show up.",
    humanReality:
      "When someone looks to a relative before answering, you might wonder who’s making the decision. That glance alone leaves a lot open.",
    interculturalAnchor:
      "What did you see? What did you add to it?",
    practicalTakeaway:
      "At your next meeting, pause to consider another explanation. A question like “How would you like to talk this through?” may help.",
    stepForwardPrompt:
      "What would help you stay curious when someone corrects your first impression?",
    leadershipMove:
      "If you lead the meeting, you could start by sharing a time you had to reconsider your own interpretation.",
    recommendedPacketIds: ["intercultural-encounter", "meeting-access"],
    primaryDomain: "person-centered",
    knowledgePulls: [
      {
        title: "Equity vs. equality",
        note: "Why the same treatment can produce unequal results, and what fair access asks of everyday work.",
        dhsHref: "/courses/dc-s3-equity-vs-equality",
        dsdHref: "/courses/dc-s3-equity-vs-equality",
      },
      {
        title: "Cultural Humility in Everyday Public Service",
        note: "Practice hearing a correction and asking about someone’s own experience.",
        dhsHref: "/trainings/cultural-humility",
        dsdHref: "/learning/self-directed/index.html?course=F02",
      },
      {
        title: "Disability, Rights, Identity, and Belonging",
        note: "Explore what disability can mean for identity, culture and belonging.",
        dhsHref: "/learning/self-directed/index.html?course=F09",
        dsdHref: "/learning/self-directed/index.html?course=F09",
      },
      {
        title: "Minnesota Communities",
        note: "Use local history to prepare questions you’d like to ask.",
        dhsHref: "/library?collection=minnesota-communities",
        dsdHref: "/minnesota-communities",
      },
    ],
  },
  {
    id: "level-2",
    number: 2,
    label: "Real encounters",
    title: "Work through a conversation",
    subtitle: "Try a conversation with a family, interpreter, provider or colleague.",
    startingPosture:
      "I know culture matters, but in tense moments I freeze, overcorrect or miss what's going on.",
    humanReality:
      "A direct question can feel welcome to one person and rushed to someone else. That can be especially true when you have a say in the services they receive.",
    interculturalAnchor:
      "How would they like to talk about their options? Who would they like involved?",
    practicalTakeaway:
      "Try one conversation here, then use the planning sheet to prepare for a meeting of your own.",
    stepForwardPrompt:
      "What words would you like to have ready when a conversation gets difficult?",
    leadershipMove:
      "If you’re organizing the meeting, ask about interpretation, accessible materials and ways people would like to contribute.",
    recommendedPacketIds: ["intercultural-encounter", "hard-conversation", "plain-language-notice"],
    primaryDomain: "language-trust",
    knowledgePulls: [
      {
        title: "Language Access and the Foundations of CLAS",
        note: "Interpreters, translated materials and the National CLAS Standards in everyday DSD work.",
        dhsHref: "/learning/self-directed/index.html?course=F15",
        dsdHref: "/learning/self-directed/index.html?course=F15",
      },
      {
        title: "Community Engagement: Listening with Purpose and Respect",
        note: "Listening while a decision is still open, and reporting back what changed.",
        dhsHref: "/learning/self-directed/index.html?course=F13",
        dsdHref: "/learning/self-directed/index.html?course=F13",
      },
      {
        title: "The first conversation",
        note: "Raising a concern with a colleague early, plainly and respectfully, before it becomes formal.",
        dhsHref: "/courses/bf-02-the-first-conversation",
        dsdHref: "/courses/bf-02-the-first-conversation",
      },
      {
        title: "Prepare for a conversation",
        note: "Plan language access, plain explanations and respectful questions ahead of time.",
        dhsHref: "/minnesota-communities/prepare",
        dsdHref: "/minnesota-communities/prepare",
      },
    ],
  },
  {
    id: "level-3",
    number: 3,
    label: "Changing routines",
    title: "Change a routine",
    subtitle: "Revisit a form, a notice or a step that keeps causing trouble.",
    startingPosture:
      "My conversations go better, but the same problems keep showing up in our forms, notices and handoffs.",
    humanReality:
      "Imagine a form that asks you to select a service before you’ve had a chance to hear what the person wants.",
    interculturalAnchor:
      "What might change if the first question were about the person’s goals?",
    practicalTakeaway:
      "You could draft a different opening question, revise a notice or plan how to ask people about the change.",
    stepForwardPrompt:
      "Who could try the change and tell you what helped?",
    leadershipMove:
      "If you lead the team, make time to test the idea. Ask the people who spotted the problem how they’d like their contribution acknowledged.",
    recommendedPacketIds: [
      "policy-walkthrough",
      "legislative-bill-analysis",
      "plain-language-notice",
      "community-listening",
    ],
    primaryDomain: "policy-subcultures",
    knowledgePulls: [
      {
        title: "An Equity Lens for Ordinary Decisions",
        note: "Five questions to ask of any routine decision before it reaches the public.",
        dhsHref: "/learning/self-directed/index.html?course=F21",
        dsdHref: "/learning/self-directed/index.html?course=F21",
      },
      {
        title: "Equity Analysis Toolkit",
        note: "Work through one decision, from the people it affects to the options you can offer.",
        dhsHref: "/courses/dhs-equity-analysis-toolkit",
        dsdHref: "/courses/dhs-equity-analysis-toolkit",
      },
      {
        title: "Plain Language as an Equity Practice",
        note: "Practice revising sentences from DSD letters so the reader can find the next step.",
        dhsHref: "/learning/self-directed/index.html?course=F16",
        dsdHref: "/learning/self-directed/index.html?course=F16",
      },
      {
        title: "Person-Centered Thinking in Public Decisions",
        note: "Keeping the person's goals ahead of the default service when rules and forms are designed.",
        dhsHref: "/learning/self-directed/index.html?course=F11",
        dsdHref: "/learning/self-directed/index.html?course=F11",
      },
    ],
  },
  {
    id: "level-4",
    number: 4,
    label: "Stewarding culture",
    title: "Help a change last",
    subtitle: "Plan how to keep a useful practice going when priorities or staffing change.",
    startingPosture:
      "I lead people or programs, and these habits need to outlast busy seasons and leadership changes.",
    humanReality:
      "A team agrees to call people back after a service change. Then the person who made those calls leaves. Who picks up that work?",
    interculturalAnchor:
      "Ask the people who set the policy and the people who make the calls what each needs to keep the promise.",
    practicalTakeaway:
      "Set aside 15 minutes with your team. Pick one habit to try for 90 days and decide how you’ll review it together.",
    stepForwardPrompt:
      "If a new colleague joined tomorrow, how would they learn what the team agreed to do?",
    leadershipMove:
      "As a leader, you can protect time for follow-up and offer a private way to raise concerns.",
    recommendedPacketIds: ["learning-lab-kit", "policy-walkthrough", "hard-conversation"],
    primaryDomain: "workplace-supervision",
    knowledgePulls: [
      {
        title: "Transformational leadership",
        note: "When does a shared goal help your team, and whose priorities might it overlook?",
        dhsHref: "/learn/leadership/styles/transformational",
        dsdHref: "/learn/leadership/styles/transformational",
      },
      {
        title: "Inclusive leadership",
        note: "Use the team kit to make room for different perspectives before you decide.",
        dhsHref: "/learn/leadership/styles/inclusive",
        dsdHref: "/learn/leadership/styles/inclusive",
      },
      {
        title: "Psychological Safety",
        note: "Practice raising a concern in a situation that fits your role.",
        dhsHref: "/trainings/psychological-safety",
        dsdHref: "/trainings/psychological-safety",
      },
      {
        title: "Inclusive Supervision: A Supportive Starting Point",
        note: "Everyday supervision habits that widen opportunity and trust.",
        dhsHref: "/learning/self-directed/index.html?course=F20",
        dsdHref: "/learning/self-directed/index.html?course=F20",
      },
      {
        title: "Team discussion kits",
        note: "Find a short team conversation for each leadership style.",
        dhsHref: "/learn/leadership/team-kits",
        dsdHref: "/learn/leadership/team-kits",
      },
    ],
  },
];

export const INTERCULTURAL_SCENARIOS: InterculturalScenario[] = [
  // DOMAIN 1: Person-Centered Planning & Family Decision-Making
  {
    id: "pcp-collectivist-waiver",
    domain: "person-centered",
    domainLabel: "Person-Centered Planning & Family Decision-Making",
    levelId: "level-2",
    title: "Who does the young adult want involved?",
    setting: "Annual HCBS waiver support planning meeting with a young adult with a developmental disability and three relatives.",
    situation:
      "The planning form asks for the individual's independent employment and housing goals first. Whenever you ask the young adult a direct question, they glance at their older sister and mother, who explain how the whole family shares caregiving and transportation. A colleague later whispers that the family is 'blocking self-direction.'",
    options: [
      {
        id: "A",
        label: "Ask the relatives to step out of the room so the young adult can answer independently.",
        fit: "common-trap",
        feedback:
          "A private conversation may be welcome. Asking relatives to leave first could take away support the young adult wanted.",
        culturalLens:
          "How could you offer a choice about who stays?",
      },
      {
        id: "B",
        label: "Let the sister complete the entire plan since the family clearly makes decisions together.",
        fit: "common-trap",
        feedback:
          "The sister may know the family routine well. The young adult still needs a chance to say what they want.",
        culturalLens:
          "Helping someone every day doesn’t automatically give a relative authority to decide.",
      },
      {
        id: "C",
        label: "Thank the family for explaining how they help. Ask the young adult who they’d like involved and what matters to them.",
        fit: "strongest",
        feedback:
          "The young adult can choose what help to accept and still direct the plan.",
        culturalLens:
          "Asking about a goal in their own words can bring out something the form missed.",
      },
      {
        id: "D",
        label: "Note 'family resistant to self-direction' in the case file and schedule a follow-up in six months.",
        fit: "common-trap",
        feedback:
          "That description could follow the family into the next meeting.",
        culturalLens:
          "What did you observe directly? What would you need to check before drawing a conclusion?",
      },
    ],
    culturalHumilityNote:
      "Some people want time to talk with family before they answer. Others prefer privacy. The young adult can tell you what feels comfortable.",
    conversationalMove:
      "“Would you like to talk this through together first, or would a few minutes on your own help?”",
    relatedPacketId: "intercultural-encounter",
    relatedCourseTitle: "Supporting Informed Choice and Person-Centered Planning (I10)",
    facilitationPrompts: [
      "Where do our planning forms quietly assume that 'independent' means 'alone'?",
      "How do we keep the person's voice central without making their family feel judged or pushed aside?",
      "What could you ask early in a meeting to find out who the person wants involved?",
    ],
  },
  {
    id: "pcp-agreeable-yes",
    domain: "person-centered",
    domainLabel: "Person-Centered Planning & Family Decision-Making",
    levelId: "level-1",
    title: "What did “that sounds fine” mean?",
    setting: "Service options review after a MnCHOICES assessment.",
    situation:
      "You fit three service options into a 45-minute meeting. When you suggest a day program, the person says, “Yes, that sounds fine.” Two weeks later, they haven’t attended. Thinking back, how might you approach that conversation?",
    options: [
      {
        id: "A",
        label: "Document non-participation because the person verbally agreed during the planning meeting.",
        fit: "common-trap",
        feedback:
          "A note about attendance tells only part of the story.",
        culturalLens:
          "What might you learn by checking how the first day would fit into the person’s week?",
      },
      {
        id: "B",
        label: "Go back over two choices together and ask what would work in a typical week.",
        fit: "strongest",
        feedback:
          "Comparing a typical day with each option gives the person a chance to picture the schedule and travel.",
        culturalLens:
          "Someone may find it easier to raise a concern when you make time to talk it through.",
      },
      {
        id: "C",
        label: "Assume the person did not understand any of the options and ask their guardian or relative to pick.",
        fit: "common-trap",
        feedback:
          "A missed visit tells you very little about a person’s understanding.",
        culturalLens:
          "Ask what support they want and check any formal decision-making arrangements.",
      },
      {
        id: "D",
        label: "Send a 12-page brochure after the meeting so everything is on the record.",
        fit: "partial",
        feedback:
          "A written reminder can help if the format works for the reader.",
        culturalLens:
          "Who could follow up about what they’d like to try?",
      },
    ],
    culturalHumilityNote:
      "People sometimes say yes to acknowledge a suggestion while they’re still thinking. A little time can make room for a different answer.",
    conversationalMove:
      "“Would you like to compare this with another option or take some time to think it over?”",
    relatedPacketId: "intercultural-encounter",
    relatedCourseTitle: "Understanding Meaning Across Communication Differences (F04)",
    facilitationPrompts: [
      "How often do our meeting timelines reward fast agreement over genuine understanding?",
      "What does a respectful check-back sound like so it never feels like a quiz?",
      "What habit can we adjust so 'I need more time' is an easy, normal answer?",
    ],
  },
  {
    id: "pcp-dignity-support",
    domain: "person-centered",
    domainLabel: "Person-Centered Planning & Family Decision-Making",
    levelId: "level-2",
    title: "When a family asks for privacy",
    setting: "Outreach call with parents of a teenager who qualifies for in-home respite and community supports.",
    situation:
      "The parents are exhausted but hesitate when you describe respite and personal care services. They emphasize that they are a proud, capable family and worry about neighbors seeing agency staff coming to the door. A teammate suggests telling them they are 'leaving free services on the table.'",
    options: [
      {
        id: "A",
        label: "Emphasize the dollar value of the waiver budget they are passing up.",
        fit: "common-trap",
        feedback:
          "It may help to explain costs, but the parents asked about privacy.",
        culturalLens:
          "What would they want to know about who comes to the house?",
      },
      {
        id: "B",
        label: "Ask what would feel comfortable and explore approved family-directed options or trusted providers together.",
        fit: "strongest",
        feedback:
          "Acknowledging what the family already does can make it easier to talk about support.",
        culturalLens:
          "Check which arrangements are available before promising a particular service.",
      },
      {
        id: "C",
        label: "Close the outreach file immediately because the family declined.",
        fit: "common-trap",
        feedback:
          "The family may want time to think.",
        culturalLens:
          "Would they welcome a later call or prefer to contact you themselves?",
      },
      {
        id: "D",
        label: "Explain that disability stigma is outdated and everyone needs help.",
        fit: "common-trap",
        feedback:
          "Your intent might be to reassure them. They may hear a judgment about what matters to them.",
        culturalLens:
          "How could you invite them to describe their concern in their own words?",
      },
    ],
    culturalHumilityNote:
      "Privacy can matter for many reasons. Families can decide how much of that history they want to share.",
    conversationalMove:
      "“I hear that privacy matters to you. Would it help to talk about who might visit and what choices you’d have?”",
    relatedPacketId: "meeting-access",
    relatedCourseTitle: "Disability, Rights, Identity, and Belonging (F09)",
    facilitationPrompts: [
      "How does our outreach language unintentionally sound like charity or surveillance instead of partnership?",
      "Which service options give families the most dignity and privacy, and do we explain them early?",
      "How do we keep the door open warmly when a family says 'not right now'?",
    ],
  },

  // DOMAIN 2: Language Access, Plain Language & Public Trust
  {
    id: "lang-high-context-intake",
    domain: "language-trust",
    domainLabel: "Language Access, Plain Language & Public Trust",
    levelId: "level-2",
    title: "A caller has more to tell you",
    setting: "Phone intake with an older adult and an interpreter for a long-term services screen.",
    situation:
      "Each time you ask a narrow yes/no question from the screening tool, the caller shares a longer story about their health, their grandchildren, and a bad experience at a clinic last winter. You are running 15 minutes behind and feel tempted to interrupt and say, 'I just need a yes or no.'",
    options: [
      {
        id: "A",
        label: "Interrupt firmly after each sentence and explain that the form only accepts yes or no.",
        fit: "common-trap",
        feedback:
          "You may get through the form more quickly. You may also miss a detail that changes how you understand a need.",
        culturalLens:
          "Where could you pause and check what you heard?",
      },
      {
        id: "B",
        label: "Give the caller the rest of the appointment to talk and leave the remaining questions for later.",
        fit: "common-trap",
        feedback:
          "The caller has had time to tell their story. Unanswered questions may still delay the next step.",
        culturalLens:
          "How could you guide the conversation back to the form?",
      },
      {
        id: "C",
        label: "Acknowledge what happened at the clinic and explain why you need to ask the next question.",
        fit: "strongest",
        feedback:
          "The caller hears that their experience matters and understands why you need another detail.",
        culturalLens:
          "A short pause also gives the interpreter time to finish.",
      },
      {
        id: "D",
        label: "Ask the interpreter to summarize only yes or no answers and skip the background.",
        fit: "common-trap",
        feedback:
          "The interpreter needs room to convey the caller’s whole message. A summary could lose a concern about safety or support.",
        culturalLens:
          "You can guide the pace by asking one short question at a time.",
      },
    ],
    culturalHumilityNote:
      "A story may be how someone explains what they need. Which detail might change the next question you ask?",
    conversationalMove:
      "“Thank you for telling me what happened at the clinic. Could I check three details now so I understand what support you’re looking for?”",
    relatedPacketId: "intercultural-encounter",
    relatedCourseTitle: "Language Access Across a Whole Service Encounter (I14)",
    facilitationPrompts: [
      "What important information lives inside 'long answers' that a rushed yes/no script misses?",
      "How could you explain why a question matters in one sentence?",
      "Where could you allow more time for a conversation like this?",
    ],
  },
  {
    id: "lang-interpreter-center",
    domain: "language-trust",
    domainLabel: "Language Access, Plain Language & Public Trust",
    levelId: "level-1",
    title: "A family member answers before the interpreter finishes",
    setting: "In-person meeting with a Deaf participant using an ASL interpreter and an adult child who came along for support.",
    situation:
      "Midway through explaining a service change, you notice yourself looking at the interpreter and saying, 'Ask them if they want to change providers.' Then the adult child jumps in to answer before the interpreter finishes signing.",
    options: [
      {
        id: "A",
        label: "Continue speaking through the adult child since they know their parent well and it speeds up the meeting.",
        fit: "common-trap",
        feedback:
          "The adult child can offer support, but their answer may differ from the participant’s wishes.",
        culturalLens:
          "What would make it easier to hear from the participant directly?",
      },
      {
        id: "B",
        label: "Address the participant directly. Allow time for the interpreter to finish and for the participant to answer.",
        fit: "strongest",
        feedback:
          "Waiting gives the participant time to follow the full question in ASL and respond.",
        culturalLens:
          "They can decide when they’d like their family member to join in.",
      },
      {
        id: "C",
        label: "Ask the interpreter to tell the adult child to stop interrupting.",
        fit: "common-trap",
        feedback:
          "An interpreter helps people understand one another. You can guide whose turn it is to speak.",
        culturalLens:
          "How could you thank the family member and make space for the participant?",
      },
      {
        id: "D",
        label: "Say nothing now and send a written summary later so there is no awkwardness.",
        fit: "common-trap",
        feedback:
          "A summary can help later. The person still needs time to shape today’s decision.",
        culturalLens:
          "A pause now can make a difference.",
      },
    ],
    culturalHumilityNote:
      "For effective communication, consider how much time the person has to follow the interpretation, ask questions and decide.",
    conversationalMove:
      "“I’d like to pause so the interpreter can finish. Would you like to change providers? Take the time you need.”",
    relatedPacketId: "meeting-access",
    relatedCourseTitle: "Language Access and the Foundations of CLAS (F15)",
    facilitationPrompts: [
      "What small habits help us remember to speak directly to the person rather than to the interpreter?",
      "How could you agree on a comfortable pace before the meeting starts?",
      "When have we accidentally let speed squeeze out someone's voice?",
    ],
  },
  {
    id: "lang-notice-trust",
    domain: "language-trust",
    domainLabel: "Language Access, Plain Language & Public Trust",
    levelId: "level-3",
    title: "Can a family find the next step in a renewal notice?",
    setting: "Drafting a renewal and verification letter going to 4,000 households.",
    situation:
      "The draft notice opens with three paragraphs of statutory citations and a bold warning that benefits 'WILL BE TERMINATED' if documentation is not returned in 10 days. The actual verification step is simple, buried on page 3. A colleague worries that simplifying the opening will 'weaken legal compliance.'",
    options: [
      {
        id: "A",
        label: "Leave the notice unchanged because legal citations should always come first.",
        fit: "common-trap",
        feedback:
          "The citations matter. A reader worried about losing benefits may miss the action on page three.",
        culturalLens:
          "What should someone be able to find at a glance?",
      },
      {
        id: "B",
        label: "Delete all statutory citations and appeal rights to make the letter friendlier.",
        fit: "common-trap",
        feedback:
          "A shorter letter can still leave a reader unsure how to challenge a decision.",
        culturalLens:
          "Keep required citations, conditions and appeal rights intact.",
      },
      {
        id: "C",
        label: "Lead with the action, deadline and number for free language help. Keep the citations and appeal rights together below and confirm the wording.",
        fit: "strongest",
        feedback:
          "Readers can see what to do, when to do it and where to get help.",
        culturalLens:
          "Ask the program and legal reviewers to check the full wording before it goes out.",
      },
      {
        id: "D",
        label: "Keep the English letter as drafted and translate it word-for-word into four languages.",
        fit: "common-trap",
        feedback:
          "Translation helps readers get information in their language. They would still have to look for the action on page three.",
        culturalLens:
          "What could you clarify before translation and review with readers afterward?",
      },
    ],
    culturalHumilityNote:
      "A warning can feel especially urgent to someone who has lost benefits before. Can a worried reader still find the help number?",
    conversationalMove:
      "“Could we put the action, date and free language help on the first page, keep the full citations and appeal rights, then check the wording with OGC?”",
    relatedPacketId: "plain-language-notice",
    relatedCourseTitle: "Plain Language as an Equity Practice (F16)",
    facilitationPrompts: [
      "What would a reader looking at this notice late in the evening need to find first?",
      "Where do we confuse 'legally required' with 'the way we have always written it'?",
      "Which of your team’s letters would you like to try revising?",
    ],
  },

  // DOMAIN 3: Supervision, Feedback & Everyday Workplace Culture
  {
    id: "work-power-distance",
    domain: "workplace-supervision",
    domainLabel: "Supervision, Feedback & Everyday Workplace Culture",
    levelId: "level-2",
    title: "How does an analyst show initiative?",
    setting: "Mid-year check-in between a supervisor and a newer policy analyst.",
    situation:
      "The analyst delivers thorough, accurate work on time, never interrupts in group meetings, and waits to be invited before challenging a manager's draft. The supervisor is about to write in their notes: 'Strong technical work, but lacks leadership presence and initiative.'",
    options: [
      {
        id: "A",
        label: "Record 'lacks leadership presence' because speaking up unprompted is how leaders stand out here.",
        fit: "common-trap",
        feedback:
          "A general impression gives the analyst little to act on.",
        culturalLens:
          "What work have you seen that shows how they spot risks or guide a decision?",
      },
      {
        id: "B",
        label: "Say nothing about communication norms and pass the analyst over for lead assignments.",
        fit: "common-trap",
        feedback:
          "The analyst may have no way to know what you’re looking for.",
        culturalLens:
          "How could you explain what the next assignment involves and ask about their interest?",
      },
      {
        id: "C",
        label: "Recognize the analyst’s work. Invite early comments on your drafts in writing or during the meeting.",
        fit: "strongest",
        feedback:
          "Specific feedback gives the analyst a choice about how to contribute.",
        culturalLens:
          "A written question before the meeting might surface a concern in time to change the draft.",
      },
      {
        id: "D",
        label: "Tell the analyst they need to be more aggressive in meetings if they want to advance.",
        fit: "partial",
        feedback:
          "Your colleague now knows you want to hear more. They may still wonder what a useful contribution would look like.",
        culturalLens:
          "Could you offer a concrete example?",
      },
    ],
    culturalHumilityNote:
      "Some people wait for an invitation out of respect. Others are thinking through the details. Ask how the analyst prefers to share a concern.",
    conversationalMove:
      "“Your analysis is thorough. I’d value an early warning if I miss a risk in a draft. Would you rather write to me or talk it over in the meeting?”",
    relatedPacketId: "hard-conversation",
    relatedCourseTitle: "Fair Feedback, Retention, and Transitions (I20)",
    facilitationPrompts: [
      "What unwritten rules about 'leadership presence' exist in our division that no one explains during onboarding?",
      "How do we separate actual work quality from how loudly someone speaks in a meeting?",
      "What is one way we can gather thoughtful critique before a decision is locked in?",
    ],
  },
  {
    id: "work-minnesota-silence",
    domain: "workplace-supervision",
    domainLabel: "Supervision, Feedback & Everyday Workplace Culture",
    levelId: "level-4",
    title: "Everyone nodded. What did you miss?",
    setting: "Your team is considering a shorter deadline for provider reviews.",
    situation:
      "You ask, 'Does everyone feel good about this new five-day timeline?' Everyone nods politely and nobody objects. Two days later, you hear through side conversations that frontline staff think the timeline will hurt quality for small rural and culturally specific providers.",
    options: [
      {
        id: "A",
        label: "Hold everyone to the five-day timeline because they had their chance to speak up in the meeting.",
        fit: "common-trap",
        feedback:
          "A nod may mean someone heard the plan. Concerns about small providers could still go unspoken.",
        culturalLens:
          "How might your role influence what people feel comfortable saying?",
      },
      {
        id: "B",
        label: "Ask where the deadline could cause trouble and offer a choice of speaking or writing privately before deciding.",
        fit: "strongest",
        feedback:
          "A specific question makes it easier to discuss the work without feeling that you’re criticizing the person who proposed it.",
        culturalLens:
          "Tell people how you’ll use their suggestions.",
      },
      {
        id: "C",
        label: "Set the deadline aside and move on without discussing the change.",
        fit: "common-trap",
        feedback:
          "You’ve made time for reconsideration. Staff may still need to know what to tell providers today.",
        culturalLens:
          "What would clarify the interim plan?",
      },
      {
        id: "D",
        label: "Ask the people who haven’t spoken yet to respond in front of the team.",
        fit: "common-trap",
        feedback:
          "Being called on can feel risky, especially when the person asking has authority over your work.",
        culturalLens:
          "Would a little time to think or a private conversation help?",
      },
    ],
    culturalHumilityNote:
      "People may want to raise a concern privately. A choice about how to respond can help you hear from more of the team.",
    conversationalMove:
      "“I asked whether everyone felt good about the timeline. Let me ask that differently. Where might five days be too short for a smaller provider or family?”",
    relatedPacketId: "learning-lab-kit",
    relatedCourseTitle: "Psychological Safety, Respect, and Speaking Up (F19)",
    facilitationPrompts: [
      "How can we tell the difference between real alignment and polite silence on our team?",
      "What could you ask to learn about risks early?",
      "How can you support a colleague who raises a concern before a change goes into effect?",
    ],
  },
  {
    id: "work-protective-assumption",
    domain: "workplace-supervision",
    domainLabel: "Supervision, Feedback & Everyday Workplace Culture",
    levelId: "level-2",
    title: "Who gets the chance to lead?",
    setting: "A statewide workgroup needs a co-lead.",
    situation:
      "A high-performing team member who uses assistive technology and flexible scheduling for a disability is well qualified to co-lead a statewide workgroup. Because the project has tight legislative deadlines, a manager suggests assigning it to someone else 'so we don't overload them.'",
    options: [
      {
        id: "A",
        label: "Assign the project to someone else out of care for the employee's well-being.",
        fit: "common-trap",
        feedback:
          "You may be trying to protect a colleague’s time. They also lose the chance to consider an opportunity.",
        culturalLens:
          "What would you ask anyone interested in this assignment?",
      },
      {
        id: "B",
        label: "Discuss the role, deadlines and available support privately. Give the colleague time to decide.",
        fit: "strongest",
        feedback:
          "Your colleague can weigh the deadlines against their own goals.",
        culturalLens:
          "Talking privately leaves room to ask about support without sharing personal information with the team.",
      },
      {
        id: "C",
        label: "Assign the project but require the employee to complete it without any scheduling flexibility to prove readiness.",
        fit: "common-trap",
        feedback:
          "A fixed schedule could rule out someone who can meet the actual deadlines.",
        culturalLens:
          "Clarify what the project requires and follow the established accommodation process.",
      },
      {
        id: "D",
        label: "Ask the employee in front of the whole team whether their disability would make the deadlines hard.",
        fit: "common-trap",
        feedback:
          "A public question could reveal private information about a colleague’s disability.",
        culturalLens:
          "Keep individual access needs private and discuss the project requirements with everyone.",
      },
    ],
    culturalHumilityNote:
      "Let the person weigh the opportunity. Your part is to explain the workload clearly and make it safe to ask about support.",
    conversationalMove:
      "“I’d like to offer you the co-lead role. Here’s the timeline. Would you like a day to think about how this fits your goals and what support would help?”",
    relatedPacketId: "hard-conversation",
    relatedCourseTitle: "Inclusive Supervision: A Supportive Starting Point (F20)",
    facilitationPrompts: [
      "When might concern about someone’s workload keep them from hearing about an opportunity?",
      "How do we keep workload conversations honest without deciding for the employee?",
      "How do people learn about opportunities to lead on your team?",
    ],
  },

  // DOMAIN 4: Policy, Rules & Organizational Subculture Handoffs
  {
    id: "sys-ritual-rules",
    domain: "policy-subcultures",
    domainLabel: "Policy, Rules & Organizational Subculture Handoffs",
    levelId: "level-3",
    title: "Does the signature have to be on paper?",
    setting: "Reviewing a local verification checklist used across county and Tribal lead agencies.",
    situation:
      "In this example, a local checklist calls for an original signature by mail. Some families wait two extra weeks for a service plan change. Staff believe CMS requires it. A first review suggests phone or electronic confirmation may also be allowed for this change.",
    options: [
      {
        id: "A",
        label: "Keep the wet-ink rule anyway because changing a familiar checklist feels risky.",
        fit: "common-trap",
        feedback:
          "A familiar process gives staff a common reference. Families are still waiting for the mail.",
        culturalLens:
          "Which steps are required for this change, and which ones did the team add?",
      },
      {
        id: "B",
        label: "Suggest an alternative only when a family calls to raise a concern.",
        fit: "common-trap",
        feedback:
          "Some families get a faster answer. Others may have no idea there’s another way.",
        culturalLens:
          "How could everyone learn about the same options?",
      },
      {
        id: "C",
        label: "Verify the options with policy staff and update the written instructions for every lead agency.",
        fit: "strongest",
        feedback:
          "Clear guidance gives staff a consistent way to explain the choices.",
        culturalLens:
          "How could you check whether people using different methods get timely service?",
      },
      {
        id: "D",
        label: "Switch to smartphone-only digital signatures and eliminate paper altogether.",
        fit: "common-trap",
        feedback:
          "Some families could sign quickly. Anyone without a smartphone would lose a way to respond.",
        culturalLens:
          "Which options could stay available for people who prefer paper or phone?",
      },
    ],
    culturalHumilityNote:
      "A familiar step can feel required. Check the rules that apply to the specific service before offering an alternative.",
    conversationalMove:
      "“Could we confirm the options with the policy team? If phone or electronic confirmation is allowed, let’s include those choices in the instructions everyone gets.”",
    relatedPacketId: "policy-walkthrough",
    relatedCourseTitle: "How Routine Rules Can Create Systemic Inequities (F22)",
    facilitationPrompts: [
      "Which familiar step would you like to check against current guidance?",
      "Who waits longest when the alternatives are hard to find?",
      "How do we keep non-digital options just as fast as digital ones?",
    ],
  },
  {
    id: "sys-subculture-handoff",
    domain: "policy-subcultures",
    domainLabel: "Policy, Rules & Organizational Subculture Handoffs",
    levelId: "level-4",
    title: "Can a small provider offer the proposed service?",
    setting: "Several teams are planning a new remote support option for home and community-based services.",
    situation:
      "The policy and clinical teams want people to have more choice. Budget and compliance staff need reliable records for audits. County and provider contacts say some small rural and culturally specific providers can’t afford round-the-clock coverage. The conversation stalls.",
    options: [
      {
        id: "A",
        label: "Side with the compliance team because audit safety must always override provider concerns.",
        fit: "common-trap",
        feedback:
          "The documentation may be clear while small providers still can’t staff the service.",
        culturalLens:
          "What choices would remain for someone in a rural area?",
      },
      {
        id: "B",
        label: "Bypass compliance review and rush the innovation to launch.",
        fit: "common-trap",
        feedback:
          "A faster start may appeal to people waiting for support. Missed budget, privacy or approval checks could interrupt the service later.",
        culturalLens:
          "Which decisions need review before a trial can begin?",
      },
      {
        id: "C",
        label: "Compare what each team needs. Ask a sponsor and providers to explore shared coverage or a phased start.",
        fit: "strongest",
        feedback:
          "Putting the concerns side by side gives the team a specific problem to work on.",
        culturalLens:
          "What could you test with a small provider and the people they serve before expanding?",
      },
      {
        id: "D",
        label: "Table the equity concerns for 'Phase 2' after statewide rollout.",
        fit: "common-trap",
        feedback:
          "Waiting gives the team more experience. Once contracts and systems are in place, changing the staffing plan may be harder.",
        culturalLens:
          "What could you check now while the plan is still open?",
      },
    ],
    culturalHumilityNote:
      "Teams may disagree because they’re responsible for different parts of the work. What does each team know that the others need to hear?",
    conversationalMove:
      "“Can we put the audit requirements, the person’s goals and the staffing limits on one page? Let’s see how a small team would make this work.”",
    relatedPacketId: "policy-walkthrough",
    relatedCourseTitle: "Finding Barriers Across Service Procedures and Handoffs (I23)",
    facilitationPrompts: [
      "Whose concerns tend to get the most time in these meetings?",
      "Who could help you test the draft while there’s still time to change it?",
      "Who can authorize a change and who can check how it works day to day?",
    ],
  },
  {
    id: "sys-listening-loop",
    domain: "policy-subcultures",
    domainLabel: "Policy, Rules & Organizational Subculture Handoffs",
    levelId: "level-3",
    title: "What happened to the ideas people shared?",
    setting: "Your team met with 45 self-advocates, family members and community leaders about a proposed service change.",
    situation:
      "Participants raised three major concerns. Your division can adopt two of them right away, but the third is constrained by federal Medicaid rules. Several staff want to wait six months until the final rule is published before sending any update, worried that saying 'no' on the third item will spark criticism.",
    options: [
      {
        id: "A",
        label: "Stay silent until the final policy publishes in six months so everything is settled.",
        fit: "common-trap",
        feedback:
          "Waiting may give you a final answer. In the meantime, participants may wonder whether anyone used their suggestions.",
        culturalLens:
          "What could you share now?",
      },
      {
        id: "B",
        label: "Promise to adopt all three items even though federal authority is not confirmed.",
        fit: "common-trap",
        feedback:
          "A promise can feel reassuring until people learn one request is outside the division’s authority.",
        culturalLens:
          "How could you explain the limit and what you can do?",
      },
      {
        id: "C",
        label: "Send participants and partners an accessible, translated summary within 30 days. Explain both changes and the limit on the third request.",
        fit: "strongest",
        feedback:
          "A timely update shows which ideas changed the proposal and why one request remains out of reach.",
        culturalLens:
          "How would participants tell you if the summary missed something important?",
      },
      {
        id: "D",
        label: "Post a brief internal memo on the agency intranet noting that the listening session was completed.",
        fit: "common-trap",
        feedback:
          "The memo tells colleagues a meeting took place. People who contributed are still waiting for news.",
        culturalLens:
          "Who will take the update back to them?",
      },
    ],
    culturalHumilityNote:
      "People can disagree with the outcome and still value a clear explanation. What format and language did participants ask for?",
    conversationalMove:
      "“Within 30 days, we’ll share a short update in the languages people requested. We’ll explain the two changes you helped make and what the federal rule limits.”",
    relatedPacketId: "community-listening",
    relatedCourseTitle: "Community Engagement With an Honest Account of Influence (I15)",
    facilitationPrompts: [
      "When did you last explain how a community suggestion changed a decision?",
      "Before we invite people to a listening session, are we honest about what is genuinely open to change?",
      "Who could take responsibility for the 30-day update before invitations go out?",
    ],
  },
];

export function buildTeamFacilitationGuide(
  scenario: InterculturalScenario,
  unitShort: string
): string {
  const node = getPractitionerNode(unitShort);
  const strongest = scenario.options.find((opt) => opt.fit === "strongest");

  return [
    `${node.short} · A 15-minute team conversation`,
    scenario.title,
    scenario.setting,
    "",
    "Getting started (2 minutes)",
    `Invite ${node.equityBodiesLabel} or your team to work with this fictional example. Leave out names and private details. Anyone can listen or pass.`,
    CULTURAL_HUMILITY_FLOOR,
    "",
    "Read the situation together (3 minutes)",
    scenario.situation,
    "",
    "Compare possible responses (6 minutes)",
    ...scenario.options.map(opt => `• ${opt.label}`),
    "",
    ...scenario.facilitationPrompts.map(prompt => `• ${prompt}`),
    "",
    "What could you try together? (4 minutes)",
    strongest ? `${strongest.label} ${strongest.feedback}` : "",
    scenario.culturalHumilityNote,
    scenario.conversationalMove,
    "",
    "Choose one change to try for two weeks. At your next meeting, set aside three minutes to hear what helped and what still needs attention.",
    `For more practice, look for ${scenario.relatedCourseTitle}.`,
    "",
    node.agencyBoundaryNote,
  ]
    .filter((line) => line !== undefined)
    .join("\n")
    .trim();
}

export function readProgramReflections(): Record<string, ProgramReflection> {
  try {
    const raw = window.localStorage.getItem(PROGRAM_REFLECTION_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    return parsed as Record<string, ProgramReflection>;
  } catch {
    return {};
  }
}

export function saveProgramReflection(
  levelId: DevelopmentalLevelId,
  note: string,
  feelingSteady: boolean
): Record<string, ProgramReflection> {
  const current = readProgramReflections();
  const next: Record<string, ProgramReflection> = {
    ...current,
    [levelId]: {
      levelId,
      note,
      feelingSteady,
      updatedAt: new Date().toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
    },
  };
  try {
    window.localStorage.setItem(PROGRAM_REFLECTION_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Browser storage is optional
  }
  return next;
}
