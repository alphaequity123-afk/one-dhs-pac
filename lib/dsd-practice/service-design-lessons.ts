/** Each original lesson was read in full before this local revision. No recorded transcript is replaced. */
const references = [
 "DHS: Person-centered practices\nhttps://mn.gov/dhs/partners-and-providers/program-overviews/long-term-services-and-supports/person-centered-practices/",
 "MNIT: Procurement for accessible IT products and services\nhttps://mn.gov/mnit/about-mnit/accessibility/it-procurement.jsp",
 "W3C WAI: Involving users in web projects\nhttps://www.w3.org/WAI/planning/involving-users/",
 "DOJ: ADA Title II primer for state and local governments\nhttps://www.ada.gov/resources/title-ii-primer/",
];
function body(parts:string[]){return [...parts,"## Sources and scope","These are One DSD learning examples. They do not create new approval authority or replace applicable requirements. Sources checked November 21, 2026.",...references].join("\n\n");}
export const serviceDesignLessons:Record<string,{title:string;summary:string;body:string}>={
 "ipe-13-program-service-design--where-a-service-is-actually-designed":{
 title:"Bring people’s experience into the early decisions",
 summary:"Before a form or service process takes shape, a team makes choices about who it needs to support. Explore where DSD staff and leaders can bring disability access and people’s preferences into those decisions.",
 body:body([
 "## A question before the design is settled",
 "Imagine a DSD team preparing to replace a paper request with an online process. The goal is understandable: help people submit complete information and reduce avoidable delays. Then someone asks, “Will I be able to save it and come back with my supporter?” Another person wants to know whether the form will work with their screen reader. Those questions help the team see what a successful process needs to offer.",
 "The questions are easier to consider while the scope, requirements and resources are still being discussed. That does not mean a later concern is too late to address. It means the team should examine access throughout the project, with a clear way to respond when it learns something new.",
 "## Begin with the life on the other side of the process",
 "A project described only as reducing processing time can overlook whether people understand what to do or retain control over their information. Ask what someone is trying to accomplish and what makes that difficult now. Include people with disabilities, their chosen supporters and relevant staff or partners in describing the problem. Their perspectives may reveal different needs; no one person represents every experience.",
 "For the online request, the team might ask people to explain how they currently gather information, obtain help and follow up. The aim is to understand the experience before choosing a solution.",
 "## Carry what you learn into the project",
 "At scoping, identify who needs to participate and the decisions their experience can still influence. Allow for access arrangements and check the applicable process for compensation or reimbursement before making commitments.",
 "When writing requirements, describe the actual actions a person must be able to complete. For example: find the instructions, move through fields with a keyboard, understand an error, save progress and receive confirmation. Work with the appropriate accessibility specialists to connect those actions to applicable standards and tests.",
 "Before purchasing or contracting, use MNIT guidance and involve the responsible procurement staff. Specify accessible deliverables and how they will be evaluated. A general compliance clause can carry obligations; it is still useful to make testing, acceptance and remediation responsibilities clear. Do not assume that a requirement disappears because it was not repeated in a project document.",
 "During a pilot, invite a range of people to try the important steps, including people whose access needs the design may not yet meet. User feedback complements standards-based evaluation; neither replaces the other.",
 "At launch and afterward, explain the change in usable formats, provide a route for help and examine where people encounter barriers. A successful launch includes the team’s ability to respond.",
 "## Consider the next decision",
 "In this illustrative project, the solicitation is approaching and the team has a general accessibility statement but no agreed test plan. One response is to schedule a final check after the product is built. That may find problems, but it leaves important questions unresolved while the supplier is planning the work.",
 "A more useful next step is to identify the user actions that must work, agree on evaluation with the responsible colleagues and include those expectations in the procurement discussion. If time or resources constrain the plan, explain the effect on people and bring the decision to the role with authority to resolve it.",
 "## Try a small, concrete step",
 "Choose a current or invented project. Identify the next decision that is still open, whose experience could improve it and one question to bring to the discussion. You do not need to solve the whole project to help the team notice an important barrier."
 ])},
 "ipe-13-program-service-design--discovery-and-whose-expertise-counts-as-evidence":{
 title:"Learn what the records cannot tell you",
 summary:"A report can show how a process performed and still leave important experiences out. Bring administrative evidence together with the knowledge of people with disabilities before deciding what to change.",
 body:body([
 "## When a number opens another question",
 "Imagine a DSD team reviewing a request process with its partners. Completion rates look encouraging. During a conversation, a person explains that they began the form but stopped when they could not tell which documents were needed. A staff member recalls similar questions on the phone. The report and the conversation describe different parts of the same experience.",
 "The lesson is not to distrust the data. It is to ask who appears in each measure, who does not and what additional evidence would help. Some administrative records include incomplete requests or contacts; others do not. Check the actual dataset rather than assuming it represents everyone—or only people who finished.",
 "## Treat lived experience as knowledge",
 "People with disabilities can explain what a process asks of them, where it becomes confusing and what support would make it usable. Staff, interpreters, disability-led organizations and culturally specific organizations may notice other patterns. Bring these perspectives into the question while the team can still change its approach.",
 "Ask people about their own experience. An organization can contribute valuable knowledge without speaking for every person it serves. A community profile can help you prepare, but it cannot tell you how an individual wants to communicate or involve family.",
 "## Be clear about the invitation",
 "Different forms of participation offer different influence. If people help define the problem and compare options with the team, explain which decisions they will shape. If they are reviewing a draft, say what is already decided and what can still change. If you need advice on a particular issue, name the question and the limits of the request.",
 "Testing a draft answers another question: can someone use it? For example, invite a participant to find the deadline and explain the next step in their own words, or complete a form using their usual assistive technology. Explain that you are testing the material, not their ability. Provide the agreed communication and participation support.",
 "Plan accessibility and discuss compensation or reimbursement through the applicable process before inviting people. Avoid promising arrangements you cannot authorize. Tell participants what will be recorded, how their contribution will be used and how they will hear back.",
 "## Compare the evidence carefully",
 "In the illustrative project, the team could begin by checking whether its completion measure includes people who started but did not submit. It could then ask staff and community partners about barriers they encounter, and arrange accessible conversations or testing with people using the process.",
 "A survey inserted into the same difficult form may reach some people, but it may miss those who cannot use the form. A wider mailing list may help, but it does not by itself resolve inaccessible materials or a short response period. Match the way you gather evidence to the question and the people you need to hear from.",
 "Be honest about limits. A few conversations can reveal problems worth addressing, but they do not establish how common every experience is. Administrative patterns can help identify scale, but they may not explain why the pattern occurs. Use each kind of evidence for what it can support.",
 "## Close the conversation with a response",
 "When someone contributes time and experience, explain what the team learned and what changed. If a suggestion could not be adopted, describe the reason and any next step. This follow-through helps people understand the effect of their participation.",
 "For a current or invented project, write three short notes: what the evidence already shows, whose experience remains missing and what an accessible next conversation could clarify."
 ])},
 "ipe-13-program-service-design--requirements-defaults-and-the-burden-they-create":{
 title:"Notice what the process asks of a person",
 summary:"A document request, appointment or online step can be manageable for one person and difficult for another. Examine those differences without assuming that staff can change every requirement on their own.",
 body:body([
 "## One request, different experiences",
 "Imagine two people receiving the same request for information. One can find the document, scan it and submit it that afternoon. The other needs an accessible copy, support to understand the instructions and a way to submit it without a scanner. The wording is identical, but the effort is not.",
 "For a DSD team reviewing guidance or a service process, that difference is useful information. It can help explain why a person calls repeatedly, submits only part of a form or stops. It does not establish that the person is unwilling to participate.",
 "## Walk through the steps with someone",
 "Ask what a person has to find, understand, arrange and repeat. Consider documents, communication support, transport, time away from employment and access to technology. Include the person’s own account; do not infer a need from a diagnosis or cultural background.",
 "Look at how the steps fit together. A clear letter may still direct someone to a system they cannot use. A phone option may be difficult if the person cannot call during the available hours. A request to repeat personal information may be frustrating or distressing even when each team has a legitimate reason to ask questions.",
 "## Examine five design choices",
 "Channels: Which ways can a person reach the process, and are those options explained where they can find them? Ask whether a proposed alternative is usable in practice.",
 "Formats: Can the person read, navigate and act on the information using their usual tools and support? Plain language, document structure and communication assistance address related but different needs.",
 "Timing: Is the deadline clear, and what does the applicable rule say about how it is calculated? Identify barriers in receiving and responding to a notice. Do not change a legal or policy deadline without the required authority.",
 "Information: What decision does each requested document support? If information is already held elsewhere, ask whether it can lawfully and appropriately be reused. Privacy, consent, accuracy and program requirements may affect the answer.",
 "Participation: Can the person involve the supporters they choose while retaining their own voice and privacy? Ask how they want help rather than assuming that someone else will complete the process for them.",
 "## Work with the constraint rather than hiding it",
 "In an illustrative project, an online-only launch is proposed because phone and paper arrangements need additional resources. The team should examine who could be unable to participate, what alternatives are workable and what obligations apply. Bring those findings to the people responsible for the decision.",
 "An invitation to request an accommodation may be part of access arrangements, but it does not answer every design question. Someone must be able to find the invitation, make the request and receive an effective response. Evaluate the whole route.",
 "If an improvement is deferred, document the effect, the interim support, the decision-maker and when it will be reconsidered. Do not describe exclusion as acceptable simply because it appears in a decision log. Some obligations cannot be set aside through a project trade-off.",
 "## Prepare a useful recommendation",
 "Choose one step in a current or invented process. Describe what it asks a person to do, what you have learned about a barrier and a possible improvement. Separate changes within your responsibility from questions that need policy, accessibility, privacy, procurement or legal review.",
 "A recommendation can be modest and still matter: clearer instructions, an accessible document, a better handoff or a question the team has not yet asked. Explain how you will learn whether the change helped the people who use the process."
 ])}
};
