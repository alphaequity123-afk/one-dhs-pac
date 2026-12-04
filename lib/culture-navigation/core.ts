import type { Situation } from "./model.ts";

/** The first three authored situations: priorities, opportunity, and a planning conversation. */
export const CORE_SITUATIONS: Situation[] = [
  {
    id: "priorities-and-capacity", title: "When priorities outgrow capacity", theme: "organization", setting: "Team workload",
    summary: "A new priority arrives while existing work and access commitments remain. Explore what support and decisions are needed.",
    dsd: "A fictional disability-services team is asked to revise partner guidance while maintaining its existing service and accessibility commitments.",
    dhs: "A fictional human-services team is asked to introduce a new service process while maintaining its existing service and accessibility commitments.",
    lenses: ["Workload and access", "Authority and follow-through", "Employee voice"],
    role: {
      staff: "You carry out part of the work. Identify specific effects and bring a realistic request to your supervisor; you cannot unilaterally change program priorities.",
      supervisors: "You coordinate daily work. You can examine assignments and support your team, but the new priority and additional resources require a management decision.",
      management: "You sponsor the new priority. You are responsible for deciding what is resourced, deferred, simplified, or stopped after examining the effects.",
    },
    interpret: { observation: "A new priority was announced last week. Since then, two colleagues have stopped coming to development sessions they used to attend.", question: "What do you think is happening?", options: [
      { text: "They have lost interest in development.", reasoning: "abductive", coaching: "That reading comes quickly when attendance drops. It may be true for one person and not the other, and it is still a guess. Ask before treating it as fact." },
      { text: "The new priority has crowded out their time.", reasoning: "abductive", coaching: "Plausible, given the timing. It is a possibility to check, and the two colleagues may have different reasons." },
      { text: "Something about the sessions no longer works for them.", reasoning: "abductive", coaching: "Possible. A time, format or access barrier can look like absence. Ask what has changed." },
      { text: "You do not know yet. The timing is a clue, and the next step is to ask.", open: true, coaching: "Holding the question open keeps both colleagues' reasons in view. The timing suggests where to look; only they can say what changed." },
    ] },
    moments: [
      { observation: "The priority was announced last week. Two colleagues have stopped attending development sessions. No one has explained why.", question: "What would you examine first?", options: [
        { text: "Ask about workload and available support.", reasoning: "abductive", outcome: "One colleague describes overlapping deadlines; the other says a meeting time no longer works. Their reasons differ.", coaching: "You learned something specific without treating absence as lack of commitment. Missed sessions can have several explanations, so examine the work conditions before deciding what support would help." },
        { text: "Send an encouraging reminder to everyone.", reasoning: "abductive", outcome: "One colleague appreciates the reminder but still cannot attend. The other does not respond.", coaching: "Encouragement can help, but it does not establish why participation changed. Follow up with a question about timing, workload, and access." },
        { text: "Treat the missed sessions as low interest.", reasoning: "abductive", outcome: "The schedule stays unchanged. Later, a colleague explains that conflicting assignments prevented participation.", coaching: "The observation did not establish motivation. Reopen the conversation and examine the practical barrier without asking someone to prove their commitment." },
      ] },
      { observation: "A workload review now confirms overlapping deadlines. Accessible materials still need preparation time. No additional capacity has been committed.", question: "How would you bring the tradeoff into a decision?", options: [
        { text: "Document options and ask who can decide.", reasoning: "deductive", outcome: "The decision owner receives options to phase delivery, move another deadline, or provide support. They ask whose access each option would affect.", coaching: "A concrete choice helps move the issue beyond a general request to do more. Include effects on staff and people using the service; do not quietly remove access support." },
        { text: "Ask the team to absorb the extra work.", reasoning: "deductive", outcome: "A colleague offers extra time, while another cannot. The underlying capacity gap remains.", coaching: "Willingness is not the same as sustainable capacity. Examine uneven effects and bring the unresolved priority decision to the person with authority." },
        { text: "Pause the new priority immediately.", reasoning: "deductive", outcome: "The team gains time, but partners receive conflicting expectations because the change was not agreed with the decision owner.", coaching: "A pause may be reasonable, but establish who can authorize it and how affected people will hear about it. Support a timely decision rather than assuming permission." },
      ] },
      { observation: "In this fictional continuation, management agrees to phase delivery and retain access preparation. Staff still have concerns about the revised workload.", question: "What would make follow-through meaningful?", options: [
        { text: "Set a review point and invite specific concerns.", reasoning: "inductive", outcome: "The team agrees what to check, who will respond, and when. A remaining scheduling problem becomes visible.", coaching: "An approved change is a starting point; it may or may not ease the workload. Review whether it worked, respond to unresolved concerns, and explain what can change next." },
        { text: "Announce the decision and close the issue.", reasoning: "deductive", outcome: "People know the decision, but a colleague does not know where to raise a remaining barrier.", coaching: "Clear communication matters. Add a route for concerns and a named person responsible for responding." },
      ] },
    ],
    variation: "Replay with a different condition: the deadline is fixed by an external requirement, but the delivery method is still open. Which options remain, and who needs to decide? Do not assume the earlier solution still fits.",
    reflect: "Where in your own work has a new priority arrived without a decision about what gives way?",
    resources: [{ title: "Your work: role-specific resources", href: "/work" }, { title: "Leadership development", href: "/learn/leadership" }, { title: "Research: opportunity at work", href: "/research-and-evidence/racioethnic-equity" }],
  },
  {
    id: "opportunity-and-access", title: "An invitation is only the beginning", theme: "organization", setting: "Development opportunity",
    summary: "A development opportunity is open to everyone, but not everyone can take part. Examine the process and a practical response.",
    dsd: "A fictional DSD project offers staff a chance to help improve partner guidance and build new skills.",
    dhs: "A fictional DHS project offers staff a chance to help improve a service process and build new skills.",
    lenses: ["Opportunity and recognition", "Participation conditions", "Evidence and assumptions"],
    role: { staff: "You want to participate but have existing responsibilities. Clarify requirements and request support without having to disclose personal details.", supervisors: "You receive interest from several staff. Examine coverage and selection practices, and seek support when a barrier exceeds your authority.", management: "You set the project's participation conditions. Examine who can access the opportunity and resource an approach that serves the purpose." },
    interpret: { observation: "The invitation to join the project went to everyone. Several people who sounded interested have not put their names forward.", question: "What might explain it?", options: [
      { text: "They are not that interested after all.", reasoning: "abductive", coaching: "Low sign-up is easy to read as low interest. It could be so, and it is a guess until someone asks." },
      { text: "The timing or coverage may not work for them.", reasoning: "abductive", coaching: "A reasonable possibility, and one a question can test. Different people may face different barriers." },
      { text: "They may doubt they would be chosen.", reasoning: "abductive", coaching: "Possible. How selection works can shape who puts a name forward. Ask what people understood about the process." },
      { text: "It is too early to say. Find out what stands between interest and signing up.", open: true, coaching: "An open question keeps you from settling on one story. Interest, time, coverage and selection could each play a part, and the people involved can say which." },
    ] },
    moments: [
      { observation: "The same invitation went to everyone. The meetings are during a busy service period. A colleague says, 'I cannot make that work.'", question: "What does the invitation establish?", options: [
        { text: "People were informed; access still needs checking.", reasoning: "deductive", outcome: "The colleague explains that coverage, rather than interest, is the immediate barrier.", coaching: "Separate a shared invitation from the conditions for participation. Ask only for the information needed to address the barrier." },
        { text: "Everyone has an equal opportunity now.", reasoning: "deductive", outcome: "The invitation remains open, but the colleague still cannot attend.", coaching: "Equal wording does not establish equal access. Examine time, coverage, accessibility, and how selection decisions are made." },
      ] },
      { observation: "Coverage is a confirmed barrier. The project needs collaboration, but some preparation could happen at other times.", question: "Which next step would you explore?", options: [
        { text: "Compare coverage and participation options.", reasoning: "deductive", outcome: "A revised schedule and an asynchronous preparation option become possible. The project owner still needs to confirm resources.", coaching: "Preserve the work's purpose while examining workable adaptations. A proposal is not a promise of approved support." },
        { text: "Suggest participating during personal time.", reasoning: "deductive", outcome: "The colleague declines. Another person volunteers, but this does not resolve the unequal conditions.", coaching: "Do not make personal time the default cost of development. Examine workload and authorized support before framing the problem as individual effort." },
      ] },
      { observation: "A revised arrangement is approved in this fictional scenario. Several people can now participate, but you do not yet know whether the process works well.", question: "What would you review?", options: [
        { text: "Access, experience, and remaining barriers.", reasoning: "inductive", outcome: "Participants describe useful learning and a remaining issue with meeting materials.", coaching: "Recognize progress and respond to specific problems. Participation alone does not establish equitable outcomes or cultural change; keep asking what is still in the way." },
        { text: "Count attendance as proof of equity.", reasoning: "inductive", outcome: "The count increases, but it does not reveal the material-access issue.", coaching: "Counts can show reach. Check them against people's experience and process evidence before drawing a broader conclusion." },
      ] },
    ],
    variation: "Replay with adequate coverage but unclear selection criteria. What evidence and changes would now matter? Avoid treating the first barrier as the explanation for every case.",
    reflect: "Think of an opportunity you offer or have been offered. What does a person need, beyond the invitation, to take it up?",
    resources: [{ title: "Research: opportunity at work", href: "/research-and-evidence/racioethnic-equity" }, { title: "Learning pathways", href: "/learn" }, { title: "Tools for your work", href: "/learn/tools" }],
  },
  {
    id: "participation-and-choice", title: "Making room for the person's voice", theme: "people", setting: "Planning conversation",
    summary: "A support person answers first. Explore communication, preferences, and the conditions for meaningful participation.",
    dsd: "In a fictional support-planning conversation, an adult looks toward a support person, who answers a question about the adult's preferences.",
    dhs: "In a fictional service-planning conversation, an adult looks toward a support person, who answers a question about the adult's preferences.",
    lenses: ["Culture and individual preferences", "Communication access", "Service design"],
    role: { staff: "You are helping prepare or conduct the conversation. Seek the person's preferences and appropriate communication support; confirm any formal authority through the applicable process.", supervisors: "You support staff handling the conversation. Help them arrange time and communication support, and clarify what needs an authorized decision.", management: "You oversee the process. Examine whether its time, materials, and support arrangements enable meaningful participation, and resource improvements within your authority." },
    interpret: { observation: "An adult is asked what they would like from their services. They look toward the support person beside them, who answers.", question: "What do you think is happening?", options: [
      { text: "The support person is speaking over them.", reasoning: "abductive", coaching: "That reading comes quickly when a person's own voice matters to you. It may be so, and it is still a guess; other explanations fit what you saw. Ask before acting on it." },
      { text: "The adult wants the support person to answer.", reasoning: "abductive", coaching: "Possible, and only the adult can confirm it. Ask how they would like to take part." },
      { text: "The adult may need another way to respond, or more time.", reasoning: "abductive", coaching: "Worth checking. Communication support may be what is missing; you would still be acting on a guess until you ask." },
      { text: "You do not know yet. Ask how the person wants to take part.", open: true, coaching: "Holding the question open is the skill here. Each of the other readings could be true, and the adult is the one who can say which." },
    ] },
    moments: [
      { observation: "The adult has not answered directly. You do not yet know their communication preferences, the support person's role, or why they looked toward them.", question: "What would help you understand the moment?", options: [
        { text: "Ask how the person prefers to participate.", reasoning: "abductive", outcome: "Using an accessible way to respond and extra time, the adult indicates that they want support with some questions and to answer others themselves.", coaching: "You sought the person's preference rather than selecting a cultural explanation. This is one fictional outcome, not a prediction about other people." },
        { text: "Assume the support person should decide.", reasoning: "deductive", outcome: "The conversation continues through the support person, leaving the adult's wishes unclear.", coaching: "Presence does not establish decision authority. Clarify preferences and any applicable formal arrangements; do not infer them from a relationship or cultural background." },
        { text: "Exclude the support person straight away.", reasoning: "abductive", outcome: "The adult indicates that they want that person present and becomes less willing to continue.", coaching: "Private conversation can be appropriate when needed, but exclusion is not automatically supportive. Ask about preferences and respond to any specific concern through the proper process." },
      ] },
      { observation: "The adult wants support present and a different format for some questions. The current appointment is nearly over.", question: "How would you address the immediate constraint?", options: [
        { text: "Agree a supported next step and confirm arrangements.", reasoning: "deductive", outcome: "A follow-up is proposed with suitable materials. Staff must confirm availability before promising a date.", coaching: "Name what can happen now and what needs confirmation. Identify who will arrange support and how the person will hear back." },
        { text: "Finish using the existing format.", reasoning: "deductive", outcome: "The form is completed, but the person's understanding and preferences remain uncertain.", coaching: "Administrative completion does not establish meaningful participation. Address the communication need rather than treating the form as the outcome." },
      ] },
      { observation: "At the fictional follow-up, the adult contributes using their preferred format. Staff notice that the same scheduling barrier could affect others.", question: "What should happen beyond this conversation?", options: [
        { text: "Review the process without sharing the person's story.", reasoning: "inductive", outcome: "The team examines preparation time and accessible materials using only the operational details needed.", coaching: "The same barrier may affect others; one conversation suggests a pattern without proving it. Connect individual support to a process improvement while limiting personal disclosure, and seek input on whether the revised process actually helps." },
        { text: "Treat this as a one-off success.", reasoning: "inductive", outcome: "This conversation improves, but the scheduling barrier remains for the next appointment.", coaching: "Recognize the progress, then examine whether a recurring condition needs an operational response." },
      ] },
    ],
    variation: "Replay with a person who prefers to answer privately, or someone who needs an interpreter. Ask what changes; do not carry the first person's preferences into the next conversation.",
    reflect: "Whose preferences do you tend to hear through someone else? What would it take to ask the person directly?",
    resources: [{ title: "Community briefs and preparation", href: "/minnesota-communities" }, { title: "Tools for your work", href: "/learn/tools" }, { title: "Intercultural communication", href: "/learn/leadership/development/communication" }],
  },
];
