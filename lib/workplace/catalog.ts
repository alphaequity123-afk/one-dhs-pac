/** Curated references to the shared catalog, not copies of course content. */
export const WORKPLACE_AREAS = [
  { id: "culture-safety", title: "Culture, belonging and safety", description: "Explore the habits that shape everyday work, how colleagues respond to questions, and what helps people contribute. Psychological safety supports speaking up; a culture of safety also depends on prevention, reporting and learning through the appropriate workplace processes.", resources: [
    { slug: "dc-t2-culture-is-what-we-do-every-day", purpose: "Notice the everyday practices that shape culture." },
    { slug: "dc-t12-psychological-safety-for-team-members", purpose: "Practice raising a question and making room for a colleague’s concern." },
    { slug: "dc-t16-belonging-for-employees-with-disabilities", purpose: "Examine how everyday team practices support access and belonging." },
  ] },
  { id: "employee-voice", title: "Employee experience and voice", description: "Prepare for conversations about what work feels like and what could improve. Explore survey interpretation, listening, and stay or exit conversations. Actual surveys and staff listening sessions follow the division’s confirmed arrangements and information-sharing procedures.", resources: [
    { slug: "employee-viewpoint-and-wellbeing-surveys", purpose: "Consider what employee-experience information can and cannot tell us." },
    { slug: "dc-t32-listening-to-understand", purpose: "Practice listening and checking understanding before choosing a response." },
    { slug: "stay-and-exit-interviews", purpose: "Explore conversations about the conditions that help people stay and the reasons they leave." },
  ] },
  { id: "join-grow-stay", title: "Recruitment, retention and growth", description: "Connect a welcoming start with opportunities to learn, contribute and grow. Staff, colleagues and leaders have different parts to play throughout the employee experience.", resources: [
    { slug: "dc-t14-welcoming-new-team-members", purpose: "Help a new colleague find information, support and connection." },
    { slug: "dc-t94-mentoring-and-peer-learning", purpose: "Explore mentoring and learning alongside colleagues." },
    { slug: "dc-t91-recognition-that-is-fair-and-meaningful", purpose: "Recognize contributions in ways that are useful and fair." },
  ] },
  { id: "teamwork", title: "Working together", description: "Find practical help for meetings, shared expectations, hybrid work and handoffs between people or teams.", resources: [
    { slug: "dc-t23-writing-a-team-agreement", purpose: "Develop shared expectations that people can discuss and use." },
    { slug: "dc-t43-accessible-meetings-for-all-abilities", purpose: "Prepare meetings with usable materials and ways to participate." },
    { slug: "dc-t51-working-well-on-a-hybrid-team", purpose: "Support colleagues working across locations." },
    { slug: "dc-t75-handoffs-that-work", purpose: "Clarify the next task and check that a handoff is understood." },
  ] },
  { id: "feedback-repair", title: "Feedback, disagreement and repair", description: "Work through differences, consider impact and choose a useful next conversation. Voluntary learning and repair do not replace formal workplace processes.", resources: [
    { slug: "dc-t63-peer-to-peer-feedback", purpose: "Practice giving and receiving feedback with colleagues." },
    { slug: "dc-t64-feedback-across-power-differences", purpose: "Consider how authority affects both offering and receiving feedback." },
    { slug: "dc-t68-when-to-seek-outside-help", purpose: "Recognize when a concern needs support beyond a team conversation." },
  ] },
  { id: "wellbeing", title: "Workload and wellbeing", description: "Make work demands visible, ask for support and consider the decisions that affect sustainable work. Individual coping practices sit alongside responsibilities for priorities, resources and working conditions.", resources: [
    { slug: "dc-t96-team-wellbeing-and-sustainable-workloads", purpose: "Prepare a useful discussion of capacity, priorities and unfinished work." },
    { slug: "dc-t97-supporting-each-other-through-hard-work", purpose: "Support colleagues through emotionally demanding work." },
    { slug: "dc-t60-respecting-boundaries-and-time", purpose: "Consider focus time, response expectations and recovery." },
  ] },
] as const;

/** Different responsibilities remain separate resources, connected as companions. */
export const WORKPLACE_LEADER_COMPANIONS = [
  { slug: "dc-t13-creating-psychological-safety-as-a-leader", purpose: "Respond to questions and concerns as a leader." },
  { slug: "dc-t98-using-engagement-survey-results-with-your-team", purpose: "Discuss survey findings and explain what happens next." },
  { slug: "dc-l55-inclusive-onboarding-for-new-employees", purpose: "Prepare an inclusive start for a new employee." },
  { slug: "dc-l56-retaining-employees-from-underrepresented-groups", purpose: "Examine conditions and opportunities that affect retention." },
] as const;

export const workplaceSlugs = () => [...WORKPLACE_AREAS.flatMap(area => area.resources.map(resource => resource.slug)), ...WORKPLACE_LEADER_COMPANIONS.map(resource => resource.slug)];
