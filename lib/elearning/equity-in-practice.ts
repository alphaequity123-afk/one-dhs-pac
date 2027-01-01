import type { Course, Module, Topic } from "./types.ts";
import goals from "../../data/equity-toolkit/equity-goals.json" with { type: "json" };

/**
 * One DSD · Equity in Practice, an e-learning course built from the program owner's master blueprint
 * (December 15, 2026): one foundation module and six modules, one for each Aging and Disability
 * Services Administration (ADSA) goal. The narration is the program owner's own script, adapted from slides to
 * the web. Statements about the DHS Equity Policy follow the current policy document (version 2.0,
 * effective Aug. 4, 2023). ADSA goal wording comes from data/equity-toolkit/equity-goals.json.
 */

const POLICY = "https://mn.gov/dhs/assets/equity-policy_tcm1053-646921.pdf";
const BASE = "/learn/equity-in-practice/course";

const goal = (n: number) => goals.goals.find((g) => g.number === n)!;

const foundation: Module = {
  id: "foundation",
  label: "Foundation module",
  title: "The DHS Equity Policy, how our work connects, and the Equity Analysis Toolkit",
  summary: "Why the Equity Policy is part of everyone’s daily work, how DHS, IID, ADSA and DSD connect, and how to use the Equity Analysis Toolkit while choices are still open.",
  minutes: 15,
  objectives: [
    "Explain what the DHS Equity Policy asks of every DHS employee, and what DHS owes you in return.",
    "Trace how equity direction moves from DHS through IID and ADSA to the decisions made in DSD.",
    "Choose between a full equity analysis and an equity scan, and start it while choices are still open.",
    "Use the six core steps of the Toolkit to read evidence and weigh benefits and burdens in a real decision.",
  ],
  topics: [
    {
      kind: "text",
      title: "Pull up a chair",
      paragraphs: [
        "Pull up a chair. Give me a few minutes before you jump into the course.",
        "If you’ve spent even a month working in disability services, you know the daily reality. Across thirty-four interviews with staff from every corner of our agency, we heard the same thing: equity can feel like an extra assignment. Another checklist dropped on your desk when you already have full caseloads, tight legal deadlines and shifting guidelines. When nobody spells out what it means for your daily tasks, it is natural to ask: is this actually my job, or does it belong to someone with “equity” in their job title?",
        "Here is the plain truth. Under the DHS Equity Policy, using an equity lens isn’t an extra volunteer project. It is part of everyday work for every DHS employee. And the policy promises something just as important: DHS provides the tools and training. You shouldn’t have to guess what equity looks like at your desk, and you shouldn’t have to build your own toolkit from scratch.",
        "You do not need a special title to pause and ask who a policy helps, who might run into a roadblock, and how we will check the numbers so nobody gets left behind. That is practical equity in everyday work.",
      ],
      points: ["The Equity Policy is part of everyone’s daily work", "How our work connects: DHS (IID) → ADSA → DSD", "One foundation module, then your team’s three priority goals"],
    },
    {
      kind: "cards",
      title: "How this course works",
      intro: "Everyone in DSD takes this foundation module first. From there, you and your supervisor pick the three ADSA goal modules that connect to your team’s Three-Goal Work Plan.",
      cards: [
        { title: "Foundation module", body: "The DHS Equity Policy, how our work connects, and the Equity Analysis Toolkit." },
        { title: "Goals 1 to 3", body: "Eliminate Disparities · Community Engagement · Hiring and Retention" },
        { title: "Goals 4 to 6", body: "Learning and Development · Contracts and Procurement · Communication and Accessibility" },
        { title: "Your pathway", body: "Complete the foundation module, then the three goals in your team’s Three-Goal Work Plan." },
      ],
      after: [
        "Whether your daily work involves processing service agreements, writing communications, setting rates, building data tools or hiring new colleagues, each module gives practical guidance for the decisions you make every week. Choosing three priority goals doesn’t set aside your responsibilities under the other goals or the Equity Policy.",
      ],
    },
    {
      kind: "text",
      title: "Why the DHS Equity Policy exists",
      paragraphs: [
        "The DHS Equity Policy isn’t just an inspirational statement. It applies to every DHS employee, and vendors, contractors, grantees and volunteers can take on equity responsibilities through their agreements with DHS.",
        "It sets out priorities that include equity committees in each administration, workforce development, an equity review of contracts and procurement, authentic and ongoing community engagement, and the National CLAS Standards in everyday work.",
        "That means thinking about equity isn’t a side assignment or something only equity specialists handle. It belongs in our daily routine. And just as important, DHS provides the Equity Analysis Toolkit, annual education on the policy and toolkit, and toolkit training. You don’t have to figure this out by yourself.",
      ],
      points: [
        "Applies to every DHS employee, and to partners through their agreements",
        "Committees, workforce, contracts, community engagement and CLAS Standards",
        "Part of daily work, not an optional side project",
        "DHS provides the toolkit, education and training",
      ],
      links: [{ label: "DHS Equity Policy (PDF)", href: POLICY }],
    },
    {
      kind: "truefalse",
      title: "Policy check 1",
      statement: "The DHS Equity Analysis Toolkit only applies to new statewide legislation and formal rule changes.",
      answer: false,
      wrong: { title: "Take another look", body: "New laws and formal rules need an equity check, but the policy covers much more than that. Think about the choices your team makes every day, like writing a form, revising a procedure or setting up a vendor agreement." },
      right: { title: "Exactly: it belongs in everyday work", body: "The policy expects the Toolkit in planning meetings, group discussions, and budgeting, hiring and contracting decisions, and it requires a formal analysis for actions with long-term impact that go to a supervisor or leader for approval. If a decision changes how someone gets services, who gets paid, or how hard it is to get support, the Toolkit applies." },
    },
    {
      kind: "cards",
      title: "How equity connects across DHS",
      intro: "To see where your daily work fits, look at how equity connects across the department.",
      cards: [
        { title: "Minnesota DHS", body: "Department leadership sets the equity policy, compliance expectations and civil rights requirements for every area." },
        { title: "Innovation and Impact Division (IID)", body: "Keeps the department on track with the 2025–2026 Equity Outcome Map: equity inside DHS, equity for all Minnesotans, continuous learning, and community ideas at the center of the work." },
        { title: "Aging and Disability Services Administration (ADSA)", body: "Turns those outcomes into six operational equity goals across aging and disability programs." },
        { title: "Disability Services Division (DSD)", body: "Puts those goals to work every week: how we write waiver rules, send letters to families, work with lead agencies, build IT tools and hire our teams." },
      ],
    },
    {
      kind: "cards",
      title: "Naming the real barriers",
      intro: "Let’s be honest about what gets in the way. Across thirty-four agency-wide interviews, staff were direct about where things break down.",
      cards: [
        { title: "It feels like an extra assignment", body: "A separate form to fill out when your day is already booked solid." },
        { title: "Unsure who makes the call", body: "Do I have the green light to flag this, or does that belong to my supervisor or an equity group?" },
        { title: "Missing or clumped data", body: "Numbers broken down by county or cultural community can feel nearly impossible to find." },
        { title: "High workload and tight deadlines", body: "Heavy caseloads and tight statutory deadlines push everyone to get decisions out the door." },
      ],
      after: ["The Equity Analysis Toolkit wasn’t created to add busywork. It gives you a quick, shared way to check decisions before they lock in."],
    },
    {
      kind: "text",
      title: "Three rules before you write",
      paragraphs: [
        "Rule one: state what you are doing in one clear sentence, and write down the date the choice locks in. If you can’t say it in one sentence, you’re trying to solve too much at once.",
        "Rule two: decide whether this calls for a full equity analysis or the shorter equity scan. A tight schedule doesn’t give us permission to cut corners when a decision heavily affects people’s daily lives.",
        "Rule three: start while choices are still on the table. Filling out an equity form after the decision has been signed off isn’t an analysis.",
        "Use the full analysis for major policy updates, new programs and systems, payment formulas and division-wide standards. Use the equity scan for routine desk procedures, everyday forms and short operational memos.",
      ],
      links: [{ label: "DHS Equity Analysis Toolkit", href: "/learn/equity-toolkit/resources" }],
    },
    {
      kind: "tabs",
      title: "The six core steps",
      intro: "The equity analysis is organized into six core steps that break down into eight practical phases. Open each step to see the questions to ask. When you walk through them while options are still open, equity becomes second nature instead of an afterthought.",
      tabs: [
        { label: "1. Outcomes", heading: "Walkthrough step 1: desired results", body: ["What improvements are we trying to make?", "How does this make life fairer for people with disabilities and people of color?"] },
        { label: "2. Data", heading: "Walkthrough step 2: data", body: ["What stories and numbers do we have?", "Who is counted, who is left out, and what happens when we split the numbers so an average doesn’t hide someone?"] },
        { label: "3. Community engagement", heading: "Walkthrough step 3: engagement", body: ["How have the people affected by this choice helped shape it?", "If this affects Tribal Nations, are we holding formal government-to-government consultation?"] },
        { label: "4. Benefits and burdens", heading: "Walkthrough steps 4 and 5: benefits, burdens and impact statement", body: ["Who gains the most from this change?", "Who gets extra hurdles or confusion? Write down the real trade-offs in plain words."] },
        { label: "5. Implementation", heading: "Walkthrough steps 6 and 7: accountability and equity alignment", body: ["What is the concrete plan to roll this out?", "Who can actually approve or change things, and how does this fit with division and agency equity teams?"] },
        { label: "6. Accountability", heading: "Walkthrough step 8: sustainability and accountability", body: ["How will we check whether things are working?", "How will we report back to the people affected, and when will we reopen the decision if unfair gaps show up?"] },
      ],
    },
    {
      kind: "choice",
      title: "Practice, part 1: reading the evidence",
      situation: [
        "A DSD team is checking how long it takes people to get services after approval, across two regional lead agencies.",
        "Group A (a metro agency): 48 people were approved for services. Within 90 days, 36 of them (75%) have providers working with them.",
        "Group B (a Greater Minnesota agency): 48 people were approved for the same services. Within 90 days, 24 of them (50%) have providers working with them.",
        "That is a 25-point gap in whether people get the help they were approved for. These numbers are an illustration for practice.",
      ],
      prompt: "Looking at step 2 (data) and step 3 (community engagement), what should the team do first?",
      options: [
        { id: "a", text: "Assume case managers in Greater Minnesota need a refresher course on entering data into the computer system.", correct: false },
        { id: "b", text: "Dig into the numbers to find the root cause, checking provider availability, travel distance and paperwork handoffs, and talk directly with local families and staff before proposing a solution.", correct: true },
        { id: "c", text: "Send a memo requiring every lead agency to reach an 80% start rate within 60 days.", correct: false },
      ],
      wrong: { title: "Don’t guess or send down blanket orders", body: "Blaming staff performance or issuing blanket rules without understanding what’s happening skips the Toolkit. The numbers show where a gap is, not why. Look at the day-to-day realities and talk to the people dealing with them first." },
      right: { title: "Look beyond the averages and talk to people", body: "The numbers point to the problem, and people’s experience explains it. By looking at provider shortages, driving distances and staff turnover while listening to recipients and case coordinators, the team can find the real roadblocks before trying to fix them." },
    },
    {
      kind: "choice",
      title: "Practice, part 2: benefits, burdens and continuity",
      situation: [
        "The team found that Group B’s lower rate came from two real issues: a shortage of direct care workers in rural areas, and records lost when case managers left or changed assignments.",
        "The proposed fix on the table: an online-only provider matching website, plus a rule that automatically closes any case if services haven’t started within 90 days.",
      ],
      prompt: "Under step 4 (benefits and burdens) and step 5 (implementation), what is the biggest equity problem with this proposed fix?",
      options: [
        { id: "a", text: "An online portal speeds up internal tracking, so any hurdles for families are worth the extra office efficiency.", correct: false },
        { id: "b", text: "The plan creates hurdles for people without reliable internet or adaptive devices, and closing cases after 90 days penalizes people who can’t find an available provider.", correct: true },
        { id: "c", text: "Moving the provider list online will solve the staffing shortage by letting people search on their own.", correct: false },
      ],
      wrong: { title: "Agency convenience can’t come at the cost of the people we serve", body: "Step 4 is about finding unintended hurdles before they happen. Moving everything online without other options affects rural families and people without accessible computers. And closing cases when providers aren’t available penalizes people for a shortage they didn’t cause." },
      right: { title: "Spot the roadblocks and protect people’s support", body: "A good equity check spots how a quick fix can cause new problems. The team needs phone and paper options, a better way to transfer cases between staff, and a plan so nobody loses approved support because local providers are booked up." },
    },
    {
      kind: "truefalse",
      title: "Policy check 2",
      statement: "If a project is under a tight deadline, a team can make the decision first and complete the equity analysis afterward.",
      answer: false,
      wrong: { title: "Remember the timing rule", body: "Ask yourself: if the decision is already final, can filling out a form change anything?" },
      right: { title: "Right: check while choices are still open", body: "The policy calls for the analysis before an action goes for approval, while it can still change the decision. Filling out a form after a decision is made turns equity into paperwork. And tracking a gap without naming someone to fix it, and acting, is not enough." },
    },
    {
      kind: "resources",
      title: "Resources and your next step",
      columns: [
        {
          heading: "Core policy and tools",
          links: [
            { label: "DHS Equity Policy (PDF)", href: POLICY, note: "The policy and what it requires." },
            { label: "DHS Equity Analysis Toolkit", href: "/learn/equity-toolkit/resources", note: "The six core steps and the equity scan." },
            { label: "The six ADSA goals", href: "/learn/equity-toolkit/goals", note: "Goal descriptions and examples." },
            { label: "Apply the Toolkit", href: "/learn/equity-toolkit/apply", note: "Work through a decision of your own." },
          ],
        },
        {
          heading: "Your next steps and support",
          items: [
            "Sit down with your supervisor to pick your unit’s three priority goals for the Three-Goal Work Plan.",
            "Complete the matching goal modules in this course.",
            "For questions or coaching, contact the DSD equity team.",
          ],
        },
      ],
      closing: [
        "You’ve finished the foundation module. Connect with your supervisor, confirm which three ADSA goals your team is focusing on this year, and complete those modules. If you ever want to talk through a tough decision, my door is always open. Thank you for your time and for doing this work with real care.",
      ],
    },
  ],
};

type GoalSpec = { n: number; id: string; scenario: string; steps: string[]; myth: string; explanation: string; action: string };

const GOAL_SPECS: GoalSpec[] = [
  {
    n: 1, id: "eliminate-disparities",
    scenario: "Rates and fiscal policy: your team is modeling how a proposed reimbursement adjustment would affect rural and metro providers’ ability to keep operating, and how quickly people can start services.",
    steps: ["Step 2 (data): break fiscal and geographic data down so an average doesn’t hide a region or community.", "Step 5 (implementation): partner with the rate-setting and fiscal staff who are authorized to act."],
    myth: "Showing that an access disparity exists is enough to meet the DHS Equity Policy.",
    explanation: "Teams need to investigate the causes and carry out an action plan with the leaders authorized to act. Tracking a disparity alone isn’t enough.",
    action: "Pull one report your team uses. Check whether the data is broken down by region or race, and note who is missing from the summary.",
  },
  {
    n: 2, id: "community-engagement",
    scenario: "Policy development and rulemaking: your team is preparing a policy change and wants to hear from people with lived experience, advocates and Tribal Nations before anything is drafted.",
    steps: ["Step 3 (community engagement): engage while options are still open, hold formal government-to-government consultation with Tribal Nations, and close the loop by telling people what changed."],
    myth: "Sending a finished policy draft out for a 10-day public comment period counts as authentic community engagement.",
    explanation: "Engagement has to happen while the main choices are still open, meet people’s access needs and include clear follow-up.",
    action: "Pick an upcoming memo or form revision and write two questions to ask affected recipients or families before drafting changes.",
  },
  {
    n: 3, id: "hiring-and-retention",
    scenario: "Workplace culture and workload: your unit is reviewing its onboarding, advancement pathways and exit interview patterns across specialized DSD teams.",
    steps: ["Step 1 (outcomes): define what an equitable workplace experience looks like.", "Step 4 (benefits and burdens): look at how the way work is shared affects whether people stay."],
    myth: "Equity in hiring begins and ends with diverse interview panels.",
    explanation: "The goal asks you to examine the whole staff journey: clear onboarding, a supportive culture, fair access to advancement, and what exit data shows.",
    action: "Check your unit’s onboarding checklist to make sure a new hire is introduced to the Equity Policy, the Toolkit and your team’s ways of working in week one.",
  },
  {
    n: 4, id: "learning-and-development",
    scenario: "Systems and data training: your division is deciding who gets access to advanced data tools, systems training and leadership opportunities across DSD teams.",
    steps: ["Step 1 (desired results): build intercultural competence and skills that people use.", "Step 6 (accountability): check whether people apply what they learned in their daily work."],
    myth: "Attending one equity webinar a year meets the ADSA learning and development goal.",
    explanation: "Learning needs to be paired with practice, feedback, reflection and time set aside to learn.",
    action: "Block 30 minutes on your calendar this month to practice an equity scan on an upcoming project, or to review a colleague’s analysis.",
  },
  {
    n: 5, id: "contracts-and-procurement",
    scenario: "Grants, RFPs and vendor contracts: your team is reviewing outreach windows, bonding and insurance thresholds, and barriers that small and culturally specific providers face.",
    steps: ["Step 4 (benefits and burdens): look for procurement requirements that shut out smaller providers.", "Step 5 (implementation): work directly with the designated contract and procurement staff."],
    myth: "Contract managers can apply the Equity Analysis Toolkit on their own, without involving the staff who hold procurement authority.",
    explanation: "The goal calls for applying equity analysis together with the people who hold procurement and contract authority.",
    action: "Review an upcoming grant or RFP notice to see whether the deadlines give culturally specific and smaller Greater Minnesota providers enough time to respond.",
  },
  {
    n: 6, id: "communication-and-accessibility",
    scenario: "Public communications and recipient forms: your team is reviewing public notices, portal screens and appeal documents for plain language, screen-reader access and translation.",
    steps: ["Step 3 (engagement): test formats with the people who use them.", "Step 4 (benefits and burdens): weigh how a confusing legal notice affects whether people meet an appeal deadline."],
    myth: "A document that meets digital contrast requirements automatically meets the ADSA communication and accessibility goal.",
    explanation: "Accessibility also means plain, understandable language, translation when needed, screen-reader compatibility and respectful, person-first terms.",
    action: "Choose one public notice or email template you use often, run it through a plain-language reading-level check, and remove internal acronyms.",
  },
];

const goalModule = (s: GoalSpec): Module => {
  const g = goal(s.n);
  const topics: Topic[] = [
    {
      kind: "text",
      title: "What the goal asks",
      paragraphs: [`ADSA goal ${s.n}: “${g.summary}”`, g.focus, g.example],
      points: g.questions,
    },
    { kind: "text", title: "The situation at your desk", paragraphs: [s.scenario, "As you read the next topic, think about what a quick reaction would miss and what a fuller equity approach would add."] },
    { kind: "text", title: "Toolkit steps for this situation", paragraphs: s.steps, links: [{ label: "Open the Equity Analysis Toolkit", href: "/learn/equity-toolkit/resources" }] },
    {
      kind: "truefalse",
      title: "Check your understanding",
      statement: s.myth,
      answer: false,
      wrong: { title: "Take another look", body: "Read the goal again and think about everything it asks a team to do." },
      right: { title: "Right: that’s a common myth", body: s.explanation },
    },
    {
      kind: "text",
      title: "Your five-minute action",
      paragraphs: [s.action, "Connect this to your team’s Three-Goal Work Plan: note the action, who leads it, and when you’ll review progress."],
      links: [{ label: "The six ADSA goals", href: "/learn/equity-toolkit/goals" }],
    },
  ];
  return {
    id: s.id,
    label: `Goal ${s.n}`,
    title: g.title,
    summary: g.focus,
    minutes: 12,
    objectives: [`Explain what ADSA goal ${s.n} asks of your team in plain words.`, "Apply the matching Toolkit steps to a real DSD situation.", "Take one practical action this week."],
    topics,
  };
};

export const EQUITY_IN_PRACTICE_COURSE: Course = {
  id: "equity-in-practice",
  basePath: BASE,
  eyebrow: "For all DSD staff · Foundation and six goals",
  title: "Equity in Practice",
  summary: "The DHS Equity Policy, how DHS, IID, ADSA and DSD connect, the Equity Analysis Toolkit, and the six ADSA equity goals, applied to the decisions DSD makes every week.",
  putToUse: "Complete the foundation module, then sit down with your supervisor to choose the three goal modules that match your team’s Three-Goal Work Plan.",
  practice: ["Work through the practice situation and both policy checks in the foundation module.", "Answer the check and take the five-minute action in each goal module."],
  outcomes: foundation.objectives,
  modules: [foundation, ...GOAL_SPECS.map(goalModule)],
  sources: [
    { label: "DHS Equity Policy (PDF)", href: POLICY },
    { label: "DHS Equity Analysis Toolkit", href: "/learn/equity-toolkit/resources" },
    { label: "The six ADSA goals", href: "/learn/equity-toolkit/goals" },
  ],
  note: "Your answers and lesson progress stay in this browser. Keep any personal reflection notes in your own document.",
};
