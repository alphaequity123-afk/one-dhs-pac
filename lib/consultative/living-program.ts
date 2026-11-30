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
  consultRouteLabel: string;
  consultRouteGuidance: string;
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
  "Cultural patterns are hypotheses to check with curiosity, never labels for individuals. Always defer to the lived experience, dignity, and self-determination of the person in front of you.";

export const PRACTITIONER_NODES: Record<"one-dhs" | "one-dsd", PractitionerNodeConfig> = {
  "one-dhs": {
    id: "one-dhs",
    short: "One DHS",
    fullName: "One DHS People, Access and Culture",
    roleTitle: "Minnesota Department of Human Services",
    focusSummary:
      "Connects staff, supervisors, and equity committees and teams across the Minnesota Department of Human Services to one developmental learning spine, realistic intercultural practice, and working draft tools.",
    agencyBoundaryNote:
      "Where work crosses agency lines, confirm operational boundaries clearly across DHS, the Department of Children, Youth, and Families (DCYF), and Direct Care and Treatment (DCT).",
    consultRouteLabel: "Human consultation & equity committee/team handoff",
    consultRouteGuidance:
      "Bring this non-PII handoff summary to your division equity professional, your equity committee or equity team lead, or the Equal Opportunity and Access Division (EOAD) when formal civil rights or ADA review applies.",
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
      "Rooted in Disability Services Division practice—HCBS waivers, 245D, MnCHOICES, DWRS, Olmstead, and person-centered planning—and shared with the rest of DHS.",
    agencyBoundaryNote:
      "Keep DSD waiver, licensing, and lead-agency responsibilities distinct from DCYF child and family programs and DCT direct-care operations, and route Tribal lead agency questions through formal Tribal consultation channels.",
    consultRouteLabel: "Talk it through with a colleague",
    consultRouteGuidance:
      "When a situation needs a person, not a page, reach out the way you would to any colleague: by email or chat, to the DSD Equity Team or the person or area responsible. Bring this summary if it helps; leave out names and case details.",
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
    label: "Person-Centered Planning & Family Decision-Making",
    summary:
      "Navigating individualist forms, collectivist family care, informed choice, and dignity around disability supports.",
  },
  {
    id: "language-trust",
    label: "Language Access, Plain Language & Public Trust",
    summary:
      "Working across high- and low-context communication, qualified interpreters, and notices people can actually act on.",
  },
  {
    id: "workplace-supervision",
    label: "Supervision, Feedback & Everyday Workplace Culture",
    summary:
      "Reading power distance accurately, surfacing quiet disagreement, and keeping protective assumptions from narrowing opportunity.",
  },
  {
    id: "policy-subcultures",
    label: "Policy, Rules & Organizational Subculture Handoffs",
    summary:
      "Spotting ritual rules, bridging compliance and frontline subcultures, and closing the loop with communities.",
  },
];

export const DEVELOPMENTAL_LEVELS: DevelopmentalLevel[] = [
  {
    id: "level-1",
    number: 1,
    label: "Grounding",
    title: "Seeing What We Usually Take for Granted",
    subtitle: "Noticing our own learned habits around time, directness, family, and professionalism.",
    startingPosture:
      "I care about people and try to treat everyone fairly, so I am not always sure where cultural assumptions show up in my day.",
    humanReality:
      "Most barriers in public service are not created by people who want to cause harm. They happen when one familiar way of speaking, planning, or showing respect quietly becomes the standard for everyone. Seeing your own mental habits clearly is not about guilt—it is about gaining steadier judgment.",
    interculturalAnchor:
      "Hofstede's Onion model (visible practices vs. deep values) and separating what was actually observed from the story we automatically attach to it.",
    practicalTakeaway:
      "Pause once this week before drawing a conclusion: write down what you observed, name one alternative explanation, and ask one curious clarifying question.",
    stepForwardPrompt:
      "When you can catch your first assumption without getting defensive, you are ready to practice inside real encounters.",
    leadershipMove:
      "A transformational and inclusive leader goes first: names one assumption of their own out loud, so others can do the same without losing face.",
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
        note: "Receiving correction with steadiness and treating community background as preparation, never a personal profile.",
        dhsHref: "/trainings/cultural-humility",
        dsdHref: "/learning/self-directed/index.html?course=F02",
      },
      {
        title: "Disability, Rights, Identity, and Belonging",
        note: "Disability as part of a person's identity and culture, not only a need to be managed.",
        dhsHref: "/learning/self-directed/index.html?course=F09",
        dsdHref: "/learning/self-directed/index.html?course=F09",
      },
      {
        title: "Minnesota Communities",
        note: "Use historical and community context to ask better questions—never to predict an individual.",
        dhsHref: "/library?collection=minnesota-communities",
        dsdHref: "/minnesota-communities",
      },
    ],
  },
  {
    id: "level-2",
    number: 2,
    label: "Real encounters",
    title: "Holding Difference Without Losing the Person",
    subtitle: "Practicing steady, respectful communication across families, interpreters, providers, and colleagues.",
    startingPosture:
      "I know culture matters, but in real meetings—when timelines are tight or someone goes quiet—I sometimes freeze up, overcorrect, or miss what is really going on.",
    humanReality:
      "Good intentions do not automatically translate across power distance, high- and low-context speech, or different meanings of independence and family care. Practicing realistic Minnesota scenarios before the high-stakes moment gives you plain, usable language when it counts.",
    interculturalAnchor:
      "Hofstede's awareness-to-skills arc applied to individualism/collectivism, power distance, high- vs. low-context communication, and dignified repair.",
    practicalTakeaway:
      "Complete one Intercultural Practice Scenario and use the 5-minute Intercultural Encounter & Communication Prep Sheet before your next important meeting.",
    stepForwardPrompt:
      "When one-on-one conversations feel steadier and you start noticing the same barriers built into forms or workflows, move to changing routines.",
    leadershipMove:
      "A transformational and inclusive leader makes room before the meeting: interpreters booked, materials readable, and the quietest voice asked first.",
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
    title: "Changing the Routine, Not Just the Conversation",
    subtitle: "Redesigning notices, waiver procedures, hiring steps, and handoffs where barriers repeat.",
    startingPosture:
      "My individual conversations go better now, but the same friction keeps showing up in our forms, timelines, rate structures, notices, and county or provider handoffs.",
    humanReality:
      "Organizational culture lives in shared daily practices, not posters. If a form puts a default service ahead of a person's goal, or a notice assumes broadband and legal English, individual empathy cannot fix the bottleneck. This level turns equity insight into concrete operational drafts.",
    interculturalAnchor:
      "Moving from Hearts and Minds to Organizational Practice and Institutional Design—testing where neutral rules distribute burden unevenly.",
    practicalTakeaway:
      "Build one working draft in Work Packets—a Policy Walk-Through, Legislative Bill Brief, Plain-Language Notice Rewrite, or Community Listening Plan—and save it to My Work Folio.",
    stepForwardPrompt:
      "When you are helping a unit, leadership team, or equity committee make these practices stick over time, move to stewarding culture.",
    leadershipMove:
      "A transformational and inclusive leader fixes the routine, not just the moment: sponsors the rewrite of the notice or step, and credits the people who found the barrier.",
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
        note: "The course, then the tool: walk a real decision step by step, from the people it affects to the options.",
        dhsHref: "/courses/dhs-equity-analysis-toolkit",
        dsdHref: "/courses/dhs-equity-analysis-toolkit",
      },
      {
        title: "Plain Language as an Equity Practice",
        note: "Notices and letters people can act on, then practice it on real DSD sentences.",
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
    title: "Stewarding Culture Across the Organization",
    subtitle: "Bridging subcultures, leading fairly, and equipping equity committees and teams so progress lasts.",
    startingPosture:
      "I supervise staff, shape programs, or serve on an equity committee or team, and I need equity habits to survive leadership turnover, workload spikes, and shifting priorities.",
    humanReality:
      "In large public agencies, good equity policies routinely stall between the Administrative subculture (rules and risk), the Professional subculture (policy and clinical expertise), and the Customer-Interface subculture (frontline staff, lead agencies, and providers). Durable change requires both executive sponsorship and practical team-level stewardship.",
    interculturalAnchor:
      "Hofstede's three organizational subcultures, sponsor-plus-practitioner change stewardship, and the 90-day learning pilot discipline.",
    practicalTakeaway:
      "Run one 15-minute Intercultural Practice Scenario discussion with your unit or equity committee/team, and map one concrete 90-day practice habit.",
    stepForwardPrompt:
      "Culture stewardship is ongoing: revisit earlier steps whenever a new program, partner, or team reality calls for fresh curiosity.",
    leadershipMove:
      "A transformational and inclusive leader builds the habit into the team: a standing fifteen minutes, shared ownership, and a way for anyone to raise a concern without risk.",
    recommendedPacketIds: ["learning-lab-kit", "policy-walkthrough", "hard-conversation"],
    primaryDomain: "workplace-supervision",
    knowledgePulls: [
      {
        title: "Transformational leadership",
        note: "Leading by purpose and growth, and where it helps or costs equity on a real team.",
        dhsHref: "/learn/leadership/styles/transformational",
        dsdHref: "/learn/leadership/styles/transformational",
      },
      {
        title: "Inclusive leadership",
        note: "Making sure every voice shapes the work, with the team kit to practice it together.",
        dhsHref: "/learn/leadership/styles/inclusive",
        dsdHref: "/learn/leadership/styles/inclusive",
      },
      {
        title: "Psychological Safety",
        note: "The signature training on speaking up, with a version for each job family.",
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
        note: "Ready-to-run team sessions, one for each leadership style.",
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
    title: "Family Consensus Inside an Individualist Waiver Form",
    setting: "Annual HCBS waiver support planning meeting with a young adult with a developmental disability and three relatives.",
    situation:
      "The planning form asks for the individual's independent employment and housing goals first. Whenever you ask the young adult a direct question, they glance at their older sister and mother, who explain how the whole family shares caregiving and transportation. A colleague later whispers that the family is 'blocking self-direction.'",
    options: [
      {
        id: "A",
        label: "Ask the relatives to step out of the room so the young adult can answer independently.",
        fit: "common-trap",
        feedback:
          "Separating a person from chosen family without their request can feel abrupt, disrespectful, and unsafe—and may shut down honest participation altogether.",
        culturalLens:
          "Assumes individualist independence is the only valid expression of autonomy.",
      },
      {
        id: "B",
        label: "Let the sister complete the entire plan since the family clearly makes decisions together.",
        fit: "common-trap",
        feedback:
          "Treating family care as automatic decision-making authority can quietly erase the person's own preferences and violates person-centered informed choice.",
        culturalLens:
          "Over-corrects into a collectivist stereotype without checking what the person actually wants.",
      },
      {
        id: "C",
        label: "Honor the family's role in supporting daily life, then ask the person directly how they want their family involved and check their own priorities in plain language.",
        fit: "strongest",
        feedback:
          "This respects interdependent care while keeping the person's own direction at the center. Supported decision-making and family harmony can coexist when roles are clarified aloud.",
        culturalLens:
          "Bridges individualist program rules and collectivist family responsibility through cultural humility.",
      },
      {
        id: "D",
        label: "Note 'family resistant to self-direction' in the case file and schedule a follow-up in six months.",
        fit: "common-trap",
        feedback:
          "Labeling family interdependence as 'resistance' creates an inaccurate record that can follow the person across providers and narrow future options.",
        culturalLens:
          "Turns an unexamined cultural assumption into permanent case documentation.",
      },
    ],
    culturalHumilityNote:
      "In many households, consulting elders or siblings is an expression of care and mutual obligation—not a lack of capacity. Still, never assume every family from a community works the same way; ask the person who they want in the room and what help they want.",
    conversationalMove:
      "\"I can see how closely your family supports one another—that matters a lot in making any plan actually work. [Name], would you like to talk through the options together first, and then tell me which parts feel right to you?\"",
    relatedPacketId: "intercultural-encounter",
    relatedCourseTitle: "Supporting Informed Choice and Person-Centered Planning (I10)",
    facilitationPrompts: [
      "Where do our planning forms quietly assume that 'independent' means 'alone'?",
      "How do we keep the person's voice central without making their family feel judged or pushed aside?",
      "What one question could our team standardize to clarify who a person wants involved?",
    ],
  },
  {
    id: "pcp-agreeable-yes",
    domain: "person-centered",
    domainLabel: "Person-Centered Planning & Family Decision-Making",
    levelId: "level-1",
    title: "When 'That Sounds Fine' Is Not Yet a Choice",
    setting: "Service options review after a MnCHOICES assessment.",
    situation:
      "You walk quickly through three service arrangements to stay within the 45-minute meeting slot. When you ask, 'Are you okay with starting with the standard day program?' the person smiles and says, 'Yes, that sounds fine.' Two weeks later, they never attend, and staff wonder why they agreed.",
    options: [
      {
        id: "A",
        label: "Document non-participation because the person verbally agreed during the planning meeting.",
        fit: "common-trap",
        feedback:
          "Treating a polite acknowledgment as confirmed informed choice shifts the cost of a rushed explanation onto the person.",
        culturalLens:
          "Low-context assumption that 'yes' always equals settled commitment.",
      },
      {
        id: "B",
        label: "Slow down during the meeting, compare two concrete options side by side, and ask what questions or concerns remain before treating anything as selected.",
        fit: "strongest",
        feedback:
          "Separating 'I heard you' from 'I choose this' protects dignity and surfaces practical barriers (transportation, schedule, fit) before a service fails.",
        culturalLens:
          "Recognizes that in higher-context or higher-power-distance interactions, 'yes' often signals respect and attentiveness rather than agreement.",
      },
      {
        id: "C",
        label: "Assume the person did not understand any of the options and ask their guardian or relative to pick.",
        fit: "common-trap",
        feedback:
          "Jumping to incapacity or bypassing the person removes their voice when the real gap was pacing and explanation.",
        culturalLens:
          "Confuses polite deference with lack of capacity.",
      },
      {
        id: "D",
        label: "Send a 12-page brochure after the meeting so everything is on the record.",
        fit: "partial",
        feedback:
          "Written follow-up helps, but a dense brochure does not replace a clear two-way check of what the person actually wants next.",
        culturalLens:
          "Relies on administrative documentation instead of verified understanding.",
      },
    ],
    culturalHumilityNote:
      "Saying 'that sounds fine' can mean 'I respect your time,' 'I need to talk with my family first,' or 'I do not want to disagree with a state official.' Always check the actual next step without putting the person on the spot.",
    conversationalMove:
      "\"Thank you—before I put anything into the plan, let's check what would make this work in your real week. Would you like to compare this with one other option, or take a few days to think it over?\"",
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
    title: "Privacy, Dignity, and Asking for Disability Support",
    setting: "Outreach call with parents of a teenager who qualifies for in-home respite and community supports.",
    situation:
      "The parents are exhausted but hesitate when you describe respite and personal care services. They emphasize that they are a proud, capable family and worry about neighbors seeing agency staff coming to the door. A teammate suggests telling them they are 'leaving free services on the table.'",
    options: [
      {
        id: "A",
        label: "Emphasize the dollar value of the waiver budget they are passing up.",
        fit: "common-trap",
        feedback:
          "Framing support strictly as a financial benefit misses the deeper concern around family honor, privacy, and how disability is perceived in their social circle.",
        culturalLens:
          "Applies a purely transactional framing to a dignity-and-face concern.",
      },
      {
        id: "B",
        label: "Acknowledge the family's strength and care, normalize privacy concerns, and explore discreet or family-directed options (such as CDCS or trusted community providers) at their pace.",
        fit: "strongest",
        feedback:
          "Honoring family pride while showing practical, dignity-preserving pathways turns a stigmatized pitch into a respectful partnership.",
        culturalLens:
          "Accounts for Hofstede's insight (Ch. 4) that in face-conscious and collectivist contexts, external disability support can carry social stigma unless framed around strengthening family capacity.",
      },
      {
        id: "C",
        label: "Close the outreach file immediately because the family declined.",
        fit: "common-trap",
        feedback:
          "Hesitation is not always a final refusal—it is often an unspoken question about privacy, trust, and control.",
        culturalLens:
          "Treats initial caution as a permanent lack of interest.",
      },
      {
        id: "D",
        label: "Explain that disability stigma is outdated and everyone needs help.",
        fit: "common-trap",
        feedback:
          "Lecturing a family about their community's norms creates defensiveness and damages trust in the agency.",
        culturalLens:
          "Replaces curiosity with moral instruction.",
      },
    ],
    culturalHumilityNote:
      "Families carry real histories with stigma, surveillance, and public systems. Protecting dignity is not 'denial'—it is a reasonable priority that good service design can respect.",
    conversationalMove:
      "\"You have been carrying a tremendous amount with real love and skill. If privacy matters to your family, we can look at options that keep you in control of who comes into your home and how support looks.\"",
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
    title: "High-Context Storytelling in a Structured Eligibility Intake",
    setting: "Phone intake with an older adult and an interpreter for a long-term services screen.",
    situation:
      "Each time you ask a narrow yes/no question from the screening tool, the caller shares a longer story about their health, their grandchildren, and a bad experience at a clinic last winter. You are running 15 minutes behind and feel tempted to interrupt and say, 'I just need a yes or no.'",
    options: [
      {
        id: "A",
        label: "Interrupt firmly after each sentence and explain that the form only accepts yes or no.",
        fit: "common-trap",
        feedback:
          "Cutting off context abruptly can feel disrespectful and cause the caller to withhold critical safety or support details later in the call.",
        culturalLens:
          "Enforces a strict low-context, task-first script without bridging to the speaker.",
      },
      {
        id: "B",
        label: "Let the call run indefinitely without guiding it, leaving half the required screening items blank.",
        fit: "common-trap",
        feedback:
          "Incomplete intake information delays services for the person—care without structure still harms access.",
        culturalLens:
          "Warmth without operational clarity.",
      },
      {
        id: "C",
        label: "Listen for the concrete facts inside the story, reflect one key detail back to show you heard them, and warmly explain why the next short question helps unlock their support.",
        fit: "strongest",
        feedback:
          "This blends high care with high clarity: the person feels respected as a whole human being, and you still gather accurate information needed for eligibility.",
        culturalLens:
          "Bridges high-context relational communication with low-context administrative requirements.",
      },
      {
        id: "D",
        label: "Ask the interpreter to summarize only yes or no answers and skip the background.",
        fit: "common-trap",
        feedback:
          "Asking an interpreter to filter or edit a speaker violates professional interpreting standards and risks losing vital clinical or safety facts.",
        culturalLens:
          "Misuses the interpreter role to avoid communication friction.",
      },
    ],
    culturalHumilityNote:
      "In high-context communication, background and relationship are *how* you establish trust and give an accurate answer—not a distraction from the point.",
    conversationalMove:
      "\"Thank you for sharing what happened at the clinic—that helps me understand why trust matters here. To make sure we get the right support opened for you, I need to check three quick details next.\"",
    relatedPacketId: "intercultural-encounter",
    relatedCourseTitle: "Language Access Across a Whole Service Encounter (I14)",
    facilitationPrompts: [
      "What important information lives inside 'long answers' that a rushed yes/no script misses?",
      "How can we explain the *why* behind required questions in one warm sentence?",
      "Where do our intake time standards punish staff for building trust?",
    ],
  },
  {
    id: "lang-interpreter-center",
    domain: "language-trust",
    domainLabel: "Language Access, Plain Language & Public Trust",
    levelId: "level-1",
    title: "Keeping the Person—Not the Interpreter or Relative—at the Center",
    setting: "In-person meeting with a Deaf participant using an ASL interpreter and an adult child who came along for support.",
    situation:
      "Midway through explaining a service change, you notice yourself looking at the interpreter and saying, 'Ask them if they want to change providers.' Then the adult child jumps in to answer before the interpreter finishes signing.",
    options: [
      {
        id: "A",
        label: "Continue speaking through the adult child since they know their parent well and it speeds up the meeting.",
        fit: "common-trap",
        feedback:
          "Side-stepping the person and relying on a family member compromises informed choice, privacy, and effective communication under the ADA.",
        culturalLens:
          "Convenience overrides direct respect and legal communication access.",
      },
      {
        id: "B",
        label: "Pause gently, turn your gaze directly to the participant, speak in first person ('Would you like...'), and ask the family member to hold their thoughts until the participant responds.",
        fit: "strongest",
        feedback:
          "Speaking directly to the person and protecting interpretation pace restores their full voice and respects both the participant and the interpreter's role.",
        culturalLens:
          "Practices direct dignity, ADA effective communication, and clear role boundaries.",
      },
      {
        id: "C",
        label: "Ask the interpreter to tell the adult child to stop interrupting.",
        fit: "common-trap",
        feedback:
          "Managing meeting dynamics is the staff member's responsibility, not the interpreter's.",
        culturalLens:
          "Shifts facilitation responsibility onto the interpreter.",
      },
      {
        id: "D",
        label: "Say nothing now and send a written summary later so there is no awkwardness.",
        fit: "common-trap",
        feedback:
          "Avoiding brief discomfort in the room leaves the person excluded from their own meeting.",
        culturalLens:
          "Surface politeness ('Minnesota nice') at the expense of real inclusion.",
      },
    ],
    culturalHumilityNote:
      "Effective communication is not just having an interpreter present—it is pacing the room so the person using interpretation has equal space to think, ask questions, and decide.",
    conversationalMove:
      "\"I want to make sure I hear directly from you first, [Name], and give the interpreter time to finish. Then we'd love to hear your perspective too, [Family member].\"",
    relatedPacketId: "meeting-access",
    relatedCourseTitle: "Language Access and the Foundations of CLAS (F15)",
    facilitationPrompts: [
      "What small habits help us remember to speak directly to the person rather than to the interpreter?",
      "How can we set a warm, clear pacing norm at the start of every interpreted meeting?",
      "When have we accidentally let speed squeeze out someone's voice?",
    ],
  },
  {
    id: "lang-notice-trust",
    domain: "language-trust",
    domainLabel: "Language Access, Plain Language & Public Trust",
    levelId: "level-3",
    title: "A Legally Accurate Notice That Triggers Fear Instead of Action",
    setting: "Drafting a renewal and verification letter going to 4,000 households.",
    situation:
      "The draft notice opens with three paragraphs of statutory citations and a bold warning that benefits 'WILL BE TERMINATED' if documentation is not returned in 10 days. The actual verification step is simple, buried on page 3. A colleague worries that simplifying the opening will 'weaken legal compliance.'",
    options: [
      {
        id: "A",
        label: "Leave the notice unchanged because legal citations should always come first.",
        fit: "common-trap",
        feedback:
          "Opening with threat language and legal jargon causes eligible families—especially multilingual and disabled readers—to panic, freeze, or miss a simple step.",
        culturalLens:
          "High uncertainty avoidance prioritizing institutional self-protection over usable public communication.",
      },
      {
        id: "B",
        label: "Delete all statutory citations and appeal rights to make the letter friendlier.",
        fit: "common-trap",
        feedback:
          "Removing required rights or citations creates legal harm and strips people of information they need if they disagree.",
        culturalLens:
          "Confuses plain language with oversimplification.",
      },
      {
        id: "C",
        label: "Lead with the exact action, deadline, and free help/language-access number in plain language on page 1, and place intact statutory citations and appeal rights cleanly right below—verified with program and legal leads.",
        fit: "strongest",
        feedback:
          "Plain language preserves every legal condition while putting the reader's next step first. People act faster and more accurately when they understand what is asked without feeling threatened.",
        culturalLens:
          "Pairs institutional accuracy with human dignity and CLAS readability standards.",
      },
      {
        id: "D",
        label: "Keep the English letter as drafted and translate it word-for-word into four languages.",
        fit: "common-trap",
        feedback:
          "Translating confusing English word-for-word produces confusing translated letters and multiplies distrust.",
        culturalLens:
          "Treats translation as a mechanical afterthought rather than clear source design.",
      },
    ],
    culturalHumilityNote:
      "For communities with lived histories of sudden benefit loss or punitive government contact, an aggressive opening line is read as a threat, not a reminder.",
    conversationalMove:
      "\"Let's keep every required citation and appeal right intact, and move 'What you need to do by [Date]' and 'How to get free help in your language' to the top three lines—then confirm the wording with OGC.\"",
    relatedPacketId: "plain-language-notice",
    relatedCourseTitle: "Plain Language as an Equity Practice (F16)",
    facilitationPrompts: [
      "If a tired parent or person with a cognitive disability opened our latest notice at 9 p.m., what would they feel in the first five seconds?",
      "Where do we confuse 'legally required' with 'the way we have always written it'?",
      "Which one recurring notice in our unit would benefit most from a plain-language pass?",
    ],
  },

  // DOMAIN 3: Supervision, Feedback & Everyday Workplace Culture
  {
    id: "work-power-distance",
    domain: "workplace-supervision",
    domainLabel: "Supervision, Feedback & Everyday Workplace Culture",
    levelId: "level-2",
    title: "Deference to Hierarchy Misread as Lack of Initiative",
    setting: "Mid-year check-in between a supervisor and a newer policy analyst.",
    situation:
      "The analyst delivers thorough, accurate work on time, never interrupts in group meetings, and waits to be invited before challenging a manager's draft. The supervisor is about to write in their notes: 'Strong technical work, but lacks leadership presence and initiative.'",
    options: [
      {
        id: "A",
        label: "Record 'lacks leadership presence' because speaking up unprompted is how leaders stand out here.",
        fit: "common-trap",
        feedback:
          "Equating 'leadership presence' with one outspoken communication norm quietly penalizes staff trained in respectful deference or thoughtful listening.",
        culturalLens:
          "Low-power-distance workplace norm mistaken for an objective measure of competence.",
      },
      {
        id: "B",
        label: "Say nothing about communication norms and pass the analyst over for lead assignments.",
        fit: "common-trap",
        feedback:
          "Leaving unwritten workplace rules unspoken guarantees that newcomers without insider coaching fall behind.",
        culturalLens:
          "Hidden curriculum perpetuating unequal advancement.",
      },
      {
        id: "C",
        label: "Name the analyst's documented strengths clearly, make the unit's unwritten expectation around pushing back explicit, and invite their critique directly in both written reviews and meetings.",
        fit: "strongest",
        feedback:
          "Making unwritten rules visible—and widening how leadership is demonstrated—lets the employee shine without forcing them to change who they are.",
        culturalLens:
          "Bridges power-distance expectations with transparent, evidence-based supervision.",
      },
      {
        id: "D",
        label: "Tell the analyst they need to be more aggressive in meetings if they want to advance.",
        fit: "partial",
        feedback:
          "Candor helps, but prescribing 'aggressiveness' centers a single style instead of examining whether the meeting itself shuts out reflective contributors.",
        culturalLens:
          "Places 100% of the adaptation burden on the employee.",
      },
    ],
    culturalHumilityNote:
      "In higher-power-distance backgrounds (and in many first-generation public-service careers), waiting to be invited before contradicting a manager is a sign of professionalism and respect—not passivity.",
    conversationalMove:
      "\"Your analysis is consistently sharp. One unwritten habit on this team is that I actually rely on analysts to flag risks in my drafts early—whether in meeting comments or in writing beforehand. What works best for you?\"",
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
    title: "When Polite Silence Masks Real Disagreement",
    setting: "Unit staff meeting introducing a tightened turnaround timeline for provider reviews.",
    situation:
      "You ask, 'Does everyone feel good about this new five-day timeline?' Everyone nods politely and nobody objects. Two days later, you hear through side conversations that frontline staff think the timeline will hurt quality for small rural and culturally specific providers.",
    options: [
      {
        id: "A",
        label: "Hold everyone to the five-day timeline because they had their chance to speak up in the meeting.",
        fit: "common-trap",
        feedback:
          "Treating silence in a hierarchical room as genuine consensus breeds cynicism and drives real operational risks underground.",
        culturalLens:
          "Ignores how consensus-minded workplace norms ('Minnesota nice') and power differences suppress public dissent.",
      },
      {
        id: "B",
        label: "Reopen the question with a structured, low-risk prompt ('What is one place this timeline could break for a small provider?') and offer both live and written anonymous input before finalizing.",
        fit: "strongest",
        feedback:
          "Asking specifically where a plan could break makes candor feel like loyalty to the mission rather than personal criticism of the leader.",
        culturalLens:
          "Builds psychological safety and turns polite surface agreement into honest operational problem-solving.",
      },
      {
        id: "C",
        label: "Scrap the timeline entirely without explaining why so nobody feels upset.",
        fit: "common-trap",
        feedback:
          "Dropping accountability to preserve comfort leaves the underlying workload and turnaround problem unsolved.",
        culturalLens:
          "High warmth without operational candor.",
      },
      {
        id: "D",
        label: "Call out the quietest staff members by name in the next meeting to make them speak.",
        fit: "common-trap",
        feedback:
          "Putting people on the spot increases anxiety and usually produces even safer, less honest answers.",
        culturalLens:
          "Confuses forced participation with psychological safety.",
      },
    ],
    culturalHumilityNote:
      "In cooperative, harmony-oriented workplaces, open disagreement with a supervisor can feel risky or impolite. Leaders have to actively *invite* dissent in concrete, blame-free ways.",
    conversationalMove:
      "\"I realize asking 'does everyone feel good?' makes it hard to flag real snags. Before we lock this in, I need your honest read: where would a five-day rule break down for smaller providers or families?\"",
    relatedPacketId: "learning-lab-kit",
    relatedCourseTitle: "Psychological Safety, Respect, and Speaking Up (F19)",
    facilitationPrompts: [
      "How can we tell the difference between real alignment and polite silence on our team?",
      "What structured question makes it safest for people to surface risks early?",
      "How do we reward someone who slows a bad rollout down before launch?",
    ],
  },
  {
    id: "work-protective-assumption",
    domain: "workplace-supervision",
    domainLabel: "Supervision, Feedback & Everyday Workplace Culture",
    levelId: "level-2",
    title: "Protective Assumptions Narrowing a Colleague's Growth",
    setting: "Assigning a high-visibility interagency project lead role.",
    situation:
      "A high-performing team member who uses assistive technology and flexible scheduling for a disability is well qualified to co-lead a statewide workgroup. Because the project has tight legislative deadlines, a manager suggests assigning it to someone else 'so we don't overload them.'",
    options: [
      {
        id: "A",
        label: "Assign the project to someone else out of care for the employee's well-being.",
        fit: "common-trap",
        feedback:
          "Making protective decisions *for* an employee with a disability quietly denies them the stretch experience needed for future promotions.",
        culturalLens:
          "Well-intentioned paternalism replacing informed choice.",
      },
      {
        id: "B",
        label: "Offer the opportunity transparently—explaining the real scope, deadlines, and available access support—and let the employee decide whether they want to step in.",
        fit: "strongest",
        feedback:
          "Sharing honest expectations alongside access support respects both the employee's agency and the operational requirements of the project.",
        culturalLens:
          "Applies person-centered informed choice across the employee life cycle.",
      },
      {
        id: "C",
        label: "Assign the project but require the employee to complete it without any scheduling flexibility to prove readiness.",
        fit: "common-trap",
        feedback:
          "Treating an accommodation as a disqualifier measures conformity to one work method rather than actual capability—and risks violating ADA standards.",
        culturalLens:
          "Confuses 'how work is usually done' with essential job results.",
      },
      {
        id: "D",
        label: "Ask the employee in front of the whole team whether their disability would make the deadlines hard.",
        fit: "common-trap",
        feedback:
          "Bringing up an employee's disability in a group setting violates privacy and undermines dignity.",
        culturalLens:
          "Breaches workplace privacy and ADA confidentiality norms.",
      },
    ],
    culturalHumilityNote:
      "Caring leadership never guesses what someone can handle based on a disability or identity. Share the real work requirements, keep access processes private and normal, and let the person speak for themselves.",
    conversationalMove:
      "\"I'd like to offer you the co-lead role on this workgroup. Here is the real timeline and workload—take a day to look it over and tell me if it fits your goals and what support would make it sustainable.\"",
    relatedPacketId: "hard-conversation",
    relatedCourseTitle: "Inclusive Supervision: A Supportive Starting Point (F20)",
    facilitationPrompts: [
      "Where do well-meant 'protective' assumptions quietly limit who gets stretch assignments?",
      "How do we keep workload conversations honest without deciding for the employee?",
      "Are our high-visibility opportunities posted and offered transparently across the unit?",
    ],
  },

  // DOMAIN 4: Policy, Rules & Organizational Subculture Handoffs
  {
    id: "sys-ritual-rules",
    domain: "policy-subcultures",
    domainLabel: "Policy, Rules & Organizational Subculture Handoffs",
    levelId: "level-3",
    title: "When a 'Ritual Rule' Blocks Practical Service Access",
    setting: "Reviewing a local verification checklist used across county and Tribal lead agencies.",
    situation:
      "Staff require wet-ink signatures mailed on paper for a routine service-plan adjustment, creating two-week delays for rural families and people with mobility disabilities. When asked why, everyone says 'CMS requires it.' A quick check of federal and state policy shows verbal or electronic confirmation is already allowed.",
    options: [
      {
        id: "A",
        label: "Keep the wet-ink rule anyway because changing a familiar checklist feels risky.",
        fit: "common-trap",
        feedback:
          "Keeping an unverified barrier strictly for internal comfort shifts real delay and hardship onto the people waiting for services.",
        culturalLens:
          "Hofstede's uncertainty avoidance (Ch. 6): 'ritual rules' kept alive to soothe institutional anxiety rather than serve the mission.",
      },
      {
        id: "B",
        label: "Tell staff informally to ignore the checklist whenever a family complains.",
        fit: "common-trap",
        feedback:
          "Informal workarounds ('rigid rule, soft practice') reward families who know how to push while leaving quieter families stuck with the delay.",
        culturalLens:
          "Uneven discretion widens disparities across communities.",
      },
      {
        id: "C",
        label: "Separate the true federal/state floor from the added local habit, confirm the permissible electronic/phone options with policy leads, and update the written guidance for every lead agency.",
        fit: "strongest",
        feedback:
          "Distinguishing statutory requirements from inherited habits removes needless friction fairly for everyone—not just those who know how to escalate.",
        culturalLens:
          "Institutional redesign grounded in evidence and consistent access.",
      },
      {
        id: "D",
        label: "Switch to smartphone-only digital signatures and eliminate paper altogether.",
        fit: "common-trap",
        feedback:
          "Replacing one rigid channel with a digital-only channel creates a new barrier for older adults, rural households without broadband, and people without smartphones.",
        culturalLens:
          "Trades one single-channel default for another.",
      },
    ],
    culturalHumilityNote:
      "Always ask: 'Is this step required by federal or state law, or is it a habit we added?' Removing unnecessary local friction is one of the fastest, highest-integrity equity wins in public service.",
    conversationalMove:
      "\"Let's verify the actual federal and state floor first. If electronic and phone confirmation are already allowed, let's update the guidance so every family—not just the ones who call twice—gets the same flexibility.\"",
    relatedPacketId: "policy-walkthrough",
    relatedCourseTitle: "How Routine Rules Can Create Systemic Inequities (F22)",
    facilitationPrompts: [
      "What is one 'we've always done it this way' step in our workflow that nobody has checked against actual statute lately?",
      "Who carries the heaviest delay when a rigid checklist meets an informal workaround?",
      "How do we keep non-digital options just as fast as digital ones?",
    ],
  },
  {
    id: "sys-subculture-handoff",
    domain: "policy-subcultures",
    domainLabel: "Policy, Rules & Organizational Subculture Handoffs",
    levelId: "level-4",
    title: "Bridging Administrative, Professional, and Frontline Subcultures",
    setting: "Cross-unit planning meeting for a new HCBS remote-support or service-delivery option.",
    situation:
      "The policy/clinical team (Professional subculture) is excited about person-centered innovation; the compliance/budget team (Administrative subculture) focuses on audit risk and strict documentation; and county/provider liaisons (Customer-Interface subculture) warn that small rural and culturally specific providers cannot afford the 24/7 staffing requirement. The meeting stalls in mutual frustration.",
    options: [
      {
        id: "A",
        label: "Side with the compliance team because audit safety must always override provider concerns.",
        fit: "common-trap",
        feedback:
          "Ignoring frontline capacity means small and culturally specific providers exit the network—reducing choice for the very Minnesotans the policy aimed to help.",
        culturalLens:
          "Administrative subculture overriding Customer-Interface reality.",
      },
      {
        id: "B",
        label: "Bypass compliance review and rush the innovation to launch.",
        fit: "common-trap",
        feedback:
          "Skipping real fiscal, privacy, or federal approval safeguards sets the program up for disruption and harms public trust.",
        culturalLens:
          "Professional enthusiasm disconnected from sustainable governance.",
      },
      {
        id: "C",
        label: "Name all three perspectives as legitimate parts of one system, map the exact handoff where small providers or families get squeezed, and co-design a bounded mitigation (such as a shared network or phased wave) with an executive sponsor.",
        fit: "strongest",
        feedback:
          "Treating subculture friction as useful diagnostic evidence—rather than personal stubbornness—produces policy that is both legally durable and workable on the ground.",
        culturalLens:
          "Applies Hofstede's three organizational subcultures (Ch. 10) plus executive sponsor + practitioner stewardship.",
      },
      {
        id: "D",
        label: "Table the equity concerns for 'Phase 2' after statewide rollout.",
        fit: "common-trap",
        feedback:
          "Deferring known access and provider-capacity gaps until after launch almost always locks disparities into contracts and IT systems.",
        culturalLens:
          "Treats equity as an optional add-on rather than core design.",
      },
    ],
    culturalHumilityNote:
      "When colleagues from compliance, policy, and frontline operations clash, they are rarely fighting over values—they are protecting different parts of the public trust. Naming those subcultures lowers heat immediately.",
    conversationalMove:
      "\"Each of us is guarding something real: audit integrity, person-centered choice, and whether a two-person rural county or small provider can actually run this. Let's put all three constraints on one page and design for the smallest real-world team.\"",
    relatedPacketId: "policy-walkthrough",
    relatedCourseTitle: "Finding Barriers Across Service Procedures and Handoffs (I23)",
    facilitationPrompts: [
      "Which of the three subcultures (Administrative, Professional, Customer-Interface) usually has the loudest voice in our decisions?",
      "Which voice is usually brought in too late—after the draft is already locked?",
      "Who is our executive sponsor and who is our day-to-day practitioner lead for the change we are working on now?",
    ],
  },
  {
    id: "sys-listening-loop",
    domain: "policy-subcultures",
    domainLabel: "Policy, Rules & Organizational Subculture Handoffs",
    levelId: "level-3",
    title: "Closing the Loop After a Community Listening Session",
    setting: "Post-session debrief after 45 self-advocates, families, and community leaders shared candid feedback on a proposed service change.",
    situation:
      "Participants raised three major concerns. Your division can adopt two of them right away, but the third is constrained by federal Medicaid rules. Several staff want to wait six months until the final rule is published before sending any update, worried that saying 'no' on the third item will spark criticism.",
    options: [
      {
        id: "A",
        label: "Stay silent until the final policy publishes in six months so everything is settled.",
        fit: "common-trap",
        feedback:
          "Months of silence confirm communities' deepest fear—that listening sessions are performative and their lived expertise disappeared into a black hole.",
        culturalLens:
          "Institutional risk avoidance eroding long-term public trust.",
      },
      {
        id: "B",
        label: "Promise to adopt all three items even though federal authority is not confirmed.",
        fit: "common-trap",
        feedback:
          "Making promises the division cannot keep causes deeper distrust than an honest explanation of real limits.",
        culturalLens:
          "Sugarcoating reality instead of practicing honest partnership.",
      },
      {
        id: "C",
        label: "Publish a plain-language, accessible, translated 'You Said / We Did / What Could Not Change and Why' summary within 30 days, and share it directly back with every participant and partner.",
        fit: "strongest",
        feedback:
          "Honest, timely follow-through—naming both what changed and what could not change with clear reasons—builds real credibility even when people disagree on one point.",
        culturalLens:
          "High care plus high candor: respects community expertise as a genuine partner.",
      },
      {
        id: "D",
        label: "Post a brief internal memo on the agency intranet noting that the listening session was completed.",
        fit: "common-trap",
        feedback:
          "Counting attendance internally without reporting back to the people who showed up treats engagement as a compliance checkbox.",
        culturalLens:
          "Measures activity instead of relationship and influence.",
      },
    ],
    culturalHumilityNote:
      "Communities do not expect state agencies to say yes to everything; they expect honesty about what is open to change, respect for their time, and a straight answer on what happened to their input.",
    conversationalMove:
      "\"Within 30 days, we will send back a one-page plain-language summary in the languages of this room showing the two changes we made because of your input, and the exact federal constraint on the third item.\"",
    relatedPacketId: "community-listening",
    relatedCourseTitle: "Community Engagement With an Honest Account of Influence (I15)",
    facilitationPrompts: [
      "When was the last time we told engagement participants clearly what changed—and what did not—because of their voice?",
      "Before we invite people to a listening session, are we honest about what is genuinely open to change?",
      "Who owns the 30-day report-back before the invitation ever goes out?",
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
    `${node.short.toUpperCase()} — 15-MINUTE INTERCULTURAL PRACTICE FACILITATION GUIDE`,
    `For use by ${node.equityBodiesLabel}, unit supervisors, and staff meetings`,
    "",
    `Scenario: ${scenario.title}`,
    `Domain: ${scenario.domainLabel}`,
    `Setting: ${scenario.setting}`,
    "",
    "GROUNDING & VOLUNTARY POSTURE (2 MINUTES)",
    "- State clearly: This 15-minute practice is strictly voluntary and non-evaluative—no scores, no credit tracking, and no client, case, or personnel names.",
    `- Cultural Humility Floor: ${CULTURAL_HUMILITY_FLOOR}`,
    "",
    "1. READ THE SCENARIO ALOUD (3 MINUTES)",
    scenario.situation,
    "",
    "2. COMPARE INTERPRETATIONS WITHOUT SHAMING (6 MINUTES)",
    ...scenario.options.map((opt) => `- Option ${opt.id}: ${opt.label}`),
    "",
    "FACILITATOR DISCUSSION PROMPTS",
    ...scenario.facilitationPrompts.map((prompt, idx) => `${idx + 1}. ${prompt}`),
    "",
    "3. KEY PRACTICE TAKEAWAY & NEXT MOVE (4 MINUTES)",
    strongest ? `- Strongest practice move (Option ${strongest.id}): ${strongest.feedback}` : "",
    `- Cultural humility reminder: ${scenario.culturalHumilityNote}`,
    `- Plain-language words to try: ${scenario.conversationalMove}`,
    `- Related deeper reading: ${scenario.relatedCourseTitle}`,
    `- One team habit to test for two weeks: Agree on one small meeting, intake, notice, or handoff adjustment and check back in 3 minutes at the next meeting.`,
    "",
    "BOUNDARIES & HUMAN CONSULTATION",
    `- ${node.consultRouteGuidance}`,
    `- ${node.agencyBoundaryNote}`,
  ]
    .filter((line) => line !== undefined)
    .join("\n")
    .trim();
}

export type ConsultationHandoffInput = {
  unitShort: string;
  levelLabel: string;
  workMoment: string;
  whatTried: string;
  whereStuck: string;
  urgency: string;
};

export function buildConsultationHandoff(input: ConsultationHandoffInput): {
  summary: string;
  piiWarning: string | null;
  hasTribalContext: boolean;
} {
  const node = getPractitionerNode(input.unitShort);
  const combined = `${input.workMoment} ${input.whatTried} ${input.whereStuck}`;
  const piiWarning = detectPersonalIdentifier(combined);
  const hasTribalContext = mentionsTribalContext(combined);

  const tribalSection = hasTribalContext
    ? [
        "",
        "MANDATORY TRIBAL SOVEREIGNTY ROUTING",
        "- This situation touches Tribal Nations, Tribal lead agencies, or American Indian community sovereignty.",
        "- Route early through the ADSA Tribal Collective and the DHS Office of Indian Policy (and your DHS Tribal Liaison) before drafting policy, notices, or engagement plans.",
        "- Formal government-to-government Tribal consultation (EO 19-24) is distinct from general stakeholder listening sessions.",
      ].join("\n")
    : "";

  const summary = [
    `${node.short.toUpperCase()} — HUMAN CONSULTATION HANDOFF SUMMARY (NON-PII)`,
    "Voluntary preparation brief (the 80% prep step before human consultation)",
    "",
    `Program node: ${node.fullName}`,
    `Practice level context: ${input.levelLabel || "General consultation"}`,
    `Timeline / urgency: ${input.urgency || "Confirm target decision or meeting date"}`,
    "",
    "1. DE-IDENTIFIED SITUATION (ROLES AND PROCESS ONLY — NO NAMES OR CASE NUMBERS)",
    input.workMoment || "Describe the meeting, policy, service handoff, or workplace question.",
    "",
    "2. PREPARATION ALREADY COMPLETED (THE FIRST 80%)",
    input.whatTried || "Note any scenarios reviewed, working drafts started, or assumptions already checked.",
    "",
    "3. WHERE HUMAN JUDGMENT OR FACILITATION IS NEEDED (THE ESSENTIAL 20%)",
    input.whereStuck || "Name the tradeoff, subculture tension, leadership question, or facilitation support needed.",
    "",
    "4. RECOMMENDED ROUTING",
    `- Primary human route: ${node.consultRouteGuidance}`,
    `- Interagency check: ${node.agencyBoundaryNote}`,
    "- Formal HR, harassment, retaliation, or ADA workplace accommodation matters continue through DHS HR, EOAD, the ADA Coordinator, and Statewide Policies #1432, #1433, and #1436.",
    tribalSection,
  ]
    .join("\n")
    .trim();

  return { summary, piiWarning, hasTribalContext };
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
