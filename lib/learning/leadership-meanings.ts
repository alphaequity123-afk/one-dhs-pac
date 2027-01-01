import { absorbedBy } from "@/lib/leadership/deep";

const courses: Record<string,string> = {
  "lo-c01": "Useful feedback connects a specific part of someone’s work to a clear expectation while there is still time to try again.",
  "lo-c02": "Psychological safety means people can raise a concern, admit a mistake or ask for help without fear of being punished or humiliated.",
  "lo-c03": "Working through conflict means uncovering the needs behind different positions and finding a fair way to test the facts in dispute.",
  "lo-c04": "Trust grows when people can rely on what someone says and does. Repair starts with acknowledging the effect of a broken commitment.",
  "lo-c05": "Empathy is the effort to understand another person’s experience and check that understanding before offering support.",
  "lo-c06": "Onboarding helps a new colleague build working relationships, understand expectations and find accessible ways to learn the job.",
  "lo-c07": "Retention means creating conditions in which people can see a future for themselves at work. Access to development and support can shape that choice.",
  "lo-c08": "Burnout can arise from sustained work stress. The demands of a job and the resources available to meet them are both worth examining.",
  "lo-c09": "Workload planning means weighing commitments against time and capacity so people know what can move and who may be affected.",
  "lo-c10": "Delegation gives a person a clear responsibility, the authority to make specific choices and access to the support needed to follow through.",
  "lo-c11": "Participation means people have a genuine opportunity to influence a decision while alternatives are still open.",
  "lo-c12": "Staff development links a capability someone wants to build with a real opportunity to practice it and receive useful feedback.",
  "lo-c13": "Professional growth can mean deepening a skill, widening a contribution or preparing for a different role. A clear goal helps make the next opportunity visible.",
  "lo-c14": "Fair access to opportunity includes who hears about an assignment, who can prepare and whose work others get to see.",
  "lo-c15": "Leading change involves explaining what is settled, inviting concerns about the effects and adjusting what can still change.",
  "lo-c16": "Problem diagnosis separates an observed pattern from possible explanations. Testing those explanations can prevent a solution from missing the cause.",
  "lo-c17": "A strategy connects a desired result to choices about where effort and resources will make a difference.",
  "lo-c18": "Program evaluation asks whether an effort is producing the intended results, for whom and under what conditions.",
  "lo-c19": "Community engagement gives people affected by a decision a chance to shape it and see what happened to their ideas.",
  "lo-c20": "Person-centered decision making begins with what matters to the person and the support they choose to make and communicate decisions.",
  "lo-c21": "Accessible communication lets people receive information, respond and participate in a format they can use.",
  "lo-c22": "Inclusive leadership makes respect visible in how people are addressed, how ideas are heard and how decisions are shared.",
  "ic-c01": "Culture includes shared expectations about how people relate, communicate and make decisions. Professional settings have cultures of their own.",
  "ic-c02": "Community context helps explain what people may encounter when seeking support. Each person can describe what works for them.",
  "ic-c03": "Equity asks whether people have a fair opportunity to benefit. A single rule can place very different demands on different people.",
  "ic-c04": "Cultural humility means checking the limits of an interpretation and inviting the person involved to explain what matters.",
  "ic-c05": "A defensive response can turn an unfamiliar practice into a perceived threat. Separating observations from assumptions gives people room to understand one another.",
  "ic-c06": "Common ground is a shared interest people can build on. A shared purpose can still leave important differences in experience unexplored.",
  "ic-c07": "A cultural lens is the set of expectations that shapes what feels familiar, professional or respectful to a person.",
  "ic-c08": "A cultural pattern describes something people may encounter in a setting. Its relevance to any one person is an open question.",
  "ic-c09": "Disability can be part of identity, culture and community. People choose how to describe their own experience and what support they want.",
  "ic-c10": "Values shape judgments about what matters. Past experiences with institutions can influence whose guidance feels trustworthy today.",
  "ic-c11": "Power includes the ability to set the agenda, shape the options and decide what happens after a discussion.",
  "ic-c12": "Adaptation means making a deliberate change in communication or practice so people can work across different expectations.",
  "ic-c13": "Responsive service design uses what people experience to improve the ways they can reach, choose and use support.",
  "ic-c14": "Intercultural change turns a better understanding of different perspectives into a change people can experience and evaluate.",
  "lo-32": "Budget management tracks available funds alongside commitments already made, including costs that have yet to appear in a report.",
  "lo-38": "Public communication means sharing accurate, authorized information in ways people can understand while protecting privacy.",
  "lo-42": "Project management connects an intended result to the decisions, responsibilities and handoffs needed to deliver it.",
  "lo-44": "Technology access means someone can complete the work with the tools and accommodations they use.",
  "lo-45": "A grant proposal explains a documented need, the changes funding could make possible and how the result would be assessed."
};

export function leadershipMeaning(id:string) {
  return courses[absorbedBy(id)?.id ?? id];
}

export const areaMeanings: Record<string,string> = {
  "leading-self": "Self-awareness means noticing how personal experience shapes a judgment before acting on it.",
  "leading-others": "Developing people means making feedback, support and meaningful opportunities available in ways colleagues can use.",
  "leading-the-organization": "Setting priorities means deciding where limited attention and resources can improve the results people experience.",
  "leading-outside-the-organization": "Partnership means agreeing on what people need to accomplish together and whose knowledge and authority shape each decision.",
  "getting-work-done": "Planning connects a result people need to the work, resources and follow-up that can make it happen.",
  "leading-with-deai": "Fair access means people can participate, influence decisions and benefit, including when disability, race or language shape the barriers they face."
};

export const developmentMeanings: Record<string,string> = {
  "purpose-and-power": "Leadership power includes who can frame a question, set priorities and change a decision that affects other people.",
  "observe-before-interpreting": "An observation describes what happened. An interpretation is one possible explanation for it.",
  "orientations-in-decisions": "An intercultural orientation is a way of making sense of differences. It can help explain a response without labeling the person.",
  "choose-authority": "Decision authority describes what someone can decide, where others have a voice and which choices belong to someone else.",
  "listen-and-adapt": "Adaptive listening means checking what another person meant and using that understanding to change a response.",
  "participation-before-decision": "Meaningful participation gives people a chance to influence a decision while the options are still open.",
  "feedback-across-difference": "Fair feedback connects an observable action to a shared standard and leaves room to hear how circumstances affected the work.",
  "conflict-and-repair": "Repair means acknowledging the effect of harm and making a change the people affected can recognize.",
  "offer-real-opportunity": "Access to opportunity includes who learns about an assignment, who has time to prepare and who can participate with support.",
  "coach-and-sponsor": "Coaching helps someone develop a skill. Sponsorship uses influence to open a specific opportunity with the person’s agreement.",
  "fair-evidence-of-capability": "Evidence of capability is work someone has had a fair opportunity to demonstrate against a relevant standard.",
  "workload-and-real-delegation": "Delegation gives someone responsibility for a result together with time, authority and support to achieve it.",
  "trace-a-service-barrier": "A service barrier is something about how support is offered or arranged that keeps a person from using it.",
  "person-directed-decisions": "A person-directed decision starts with the person’s priorities and the support they choose to express and act on them.",
  "engage-before-design": "Early engagement invites people who will use a service to shape the problem and the possible solutions.",
  "test-accessible-change": "An accessibility test examines whether people can complete a real task using the methods and technology they rely on.",
  "partner-with-equity-professionals": "Equity consultation brings specialized advice to a decision. Responsibility for acting on the advice stays with the decision maker.",
  "budget-for-access": "Budgeting for access means estimating and funding what people need to participate while plans can still change.",
  "cross-boundary-accountability": "Shared accountability means each partner understands their part in a result and someone follows the handoff through.",
  "lead-change-with-dissent": "Dissent is disagreement that can reveal a cost, risk or missing perspective in a proposed change.",
  "evaluate-distribution": "A distributional review examines who received a benefit, who experienced a burden and whose experience an average might hide.",
  "accountability-without-surveillance": "Accountability makes commitments and results visible while protecting privacy and collecting only what the review needs.",
  "sustain-capability": "A team sustains a skill when colleagues can use it, teach it and adapt it as responsibilities change.",
  "capstone-equity-in-action": "Equity in action connects what affected people say to a decision, a practical change and evidence of how that change worked."
};
