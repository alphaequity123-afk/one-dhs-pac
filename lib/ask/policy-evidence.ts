import type { EvidencePassage } from "./compose";
import { isDisabilityOutreach } from "./outreach";

export const DHS_EQUITY_POLICY_URL = "https://mn.gov/dhs/assets/equity-policy_tcm1053-646921.pdf";
export const DHS_EQUITY_POLICY_SLUG = "department-of-human-services-equity-policy-policy-summary";

const passages = {
  scope: [1, "The published DHS Equity Policy applies to all DHS employees, including Disability Services Division employees. Other program rules may also apply. A division's learning guide does not set department policy."],
  formal: [3, "An action with prolonged or long-term impact scheduled for approval by a supervisor, manager, director, assistant or deputy commissioner, or the commissioner requires a formal equity analysis. It must be accompanied by the DHS Equity Analysis or Equity Scan within the DHS Equity Analysis Toolkit, or a customized tool developed in consultation with an equity director. Questions from a learning activity do not replace that instrument. For other actions, employees still apply an equity lens in daily work."],
  engagement: [3, "The policy calls for authentic, meaningful and ongoing community engagement and inclusion during the formation of new or recurring policies, practices and procedures. A meeting after approval cannot establish that people shaped the original decision. The invitation, timing or callback design may still be open to their influence. One practical option before approval is to have people who use the service test an open choice, with the communication support they prefer. Report back on their input and identify any unresolved barriers for the decision owner."],
  roles: [4, "On request, the business area's equity director advises the employees completing an analysis. Page 1 places implementation of the policy and toolkit with equity directors in partnership with their area's Equity Committee. Management promotes equity in planning and encourages staff to apply an equity lens daily. Being consulted does not establish a person's title, spending authority or responsibility for the operational change. Confirm who can authorize staff time, funding and implementation."],
  training: [5, "DHS assigns Equity Analysis Toolkit training through the agency learning platform and documents it annually in each employee's training record. Page 4 separately requires the annual staff commitment and electronic agreement to use the Toolkit. A voluntary leadership case, saved work or a supervisor's praise does not establish credit or complete either acknowledgement. Check the official record and ask the contact responsible for the assignment to verify any separate designation. The published policy does not establish a manager-approved credit exception."],
  outcomes: [2, "Employees communicate how equity impacts are reviewed and what results decisions have. Page 3 calls for measurable outcomes. The policy does not specify a callback indicator. As an evaluation choice, distinguish a count from a rate, establish the denominator and time period, check how participating programs define closure, and hear from the people who still wait. Evaluation methods serve different purposes. Report a median wait in units of time, such as minutes or hours. To show the share served within a target, name the numerator, eligible denominator and observation period. These are examples of measurement choices."],
} as const;
type Topic = keyof typeof passages;

export function policyTopics(question: string): Topic[] {
  const named = /\b(?:equity (?:policy|analysis|toolkit|scan)|formal equity review)\b/i.test(question);
  const authority = /\b(?:directors?|supervisors?|managers?|commissioners?|leadership)\b/i.test(question);
  const decision = /\b(?:decid\w*|decision|sign.off|approv\w*|propos\w*|adopt\w*|authoriz\w*|service change)\b/i.test(question);
  const longTerm = /\b(?:year[- ]?long|long[- ]term|prolonged|permanent|next year|for (?:a|one|the) (?:full )?year|twelve months|12 months)\b/i.test(question);
  const credit = /\b(?:credits?|counts? (?:as|for|toward)|training record|annual (?:requirement|acknowledg\w*|training)|assigned training)\b/i.test(question)
    && /\b(?:toolkit|trainings?|courses?|learning|leadership case|decision record|staff commitment)\b/i.test(question)
    && (!/\b(?:licen[cs]ure|continuing education|CLE|CME|academic credits?|college credits?)\b/i.test(question) || /\b(?:DHS|DSD|Equity Analysis Toolkit)\b/i.test(question));
  const assignedWaiver = authority && /\bwaiv\w*\b/i.test(question) && /\b(?:annual|yearly|assigned)\b/i.test(question) && /\b(?:training|assignment|exercise|Toolkit)\b/i.test(question);
  const outreach = isDisabilityOutreach(question);
  const engagement = /\b(?:outreach|community (?:partners?|input|members?|engagement)|community-led)\b/i.test(question)
    && /\b(?:process|polic(?:y|ies)|formation|design|decision|adopt\w*|approv\w*|draft\w*|involv\w*)\b/i.test(question);
  const roles = /\bequity (?:professionals?|directors?|consultants?|committees?|advisors?)\b/i.test(question) && (authority || decision || /\bown\w*\b/i.test(question));
  const outcomes = /\b(?:pilot|access|service|outcomes?|equity|people|inquiries|callbacks?)\b/i.test(question)
    && /\b(?:closure rate|closed on time|clos(?:ed|ing) (?:more|inquiries)|service measure|on.time closures|callback wait|(?:median|average) (?:callback )?wait(?:ing)?(?: time)?)\b/i.test(question);
  const topics: Topic[] = [];
  if (credit || assignedWaiver) topics.push("training");
  const transfer = outreach && /\b(?:(?:another|other|receiving|different|second|additional) (?:administration|division|area|unit)|across (?:administrations|divisions|units))\b/i.test(question);
  if ((authority && decision && longTerm) || transfer) topics.push("formal");
  if (outreach) topics.push("scope");
  if (roles) topics.push("roles");
  const publicFacingChange = /\b(?:invitations?|notices?|outreach|intake|applicants?|participants?|service users?|service delivery|service change|people who use)\b/i.test(question);
  if (engagement || (topics.includes("formal") && publicFacingChange)) topics.push("engagement");
  if (outcomes) topics.push("outcomes");
  if (named && !topics.length) topics.push("formal", "scope");
  return topics;
}

/** These are directions for applying evidence, distinct from the numbered policy source. */
export function policyPracticeGuidance(question: string): string {
  const topics = policyTopics(question);
  const guidance: string[] = [];
  if (topics.includes("formal") && topics.includes("engagement")) {
    guidance.push("For a proposed public-facing change, tell the learner how to invite a person affected to test a real choice before approval, in a format they choose. Carry the person's concern and any unresolved barrier to the decision owner with the analysis. Identify this as an application of the engagement objective, distinct from the required instrument.");
  }
  if (topics.includes("roles")) {
    guidance.push("Explain who does which work: the area equity director and Equity Committee implement the policy and toolkit together (page 1); the equity director advises employees doing an analysis on request (page 4); management promotes equity in planning and confirms who owns the operating change and resources. Ask who holds authority in this case. Do not assume the person seeking advice is the designated equity director.");
  }
  if (topics.includes("outcomes")) {
    guidance.push("Specify the unit for each proposed measure. Report counts as numbers, durations such as a median wait in minutes or hours, and proportions as a numerator over an eligible denominator. State the observation period separately. Use the learner's actual figures or placeholders. Do not instruct the reader to express every measure as a rate. Define the two events used to measure elapsed time and report unresolved requests separately. Verify what a cited toolkit actually lists. Successful service connection and a person's report that they could take the next step are distinct measures; present the latter as a proposed check unless the cited source specifically lists it.");
  }
  return guidance.join("\n");
}

/** Use the previous question for an actual continuation without carrying an unrelated policy topic forward. */
export function policyQuestion(question: string, previousQuestion = ""): string {
  if (!previousQuestion) return question;
  const current = policyTopics(question);
  const previous = policyTopics(previousQuestion);
  const continuation = /\b(?:they|them|those|it|that|this|same|another|earlier|still|rollout|callback|coaching questions?|decision record|present (?:the |that )?disagreement|what can I offer|what should the director clarify|four questions)\b/i.test(question);
  if (previous.length && (continuation || (current.length && previous.some(topic => current.includes(topic))))) {
    return previousQuestion + " " + question;
  }
  return question;
}

export function policyEvidence(question: string): EvidencePassage | undefined {
  const topics = policyTopics(question);
  if (!topics.length) return;
  const firstPage = passages[topics[0]][0];
  return {
    n: 1, passageId: null, slug: DHS_EQUITY_POLICY_SLUG, title: "DHS Equity Policy", parentTitle: null,
    heading: "Reading of the published DHS Equity Policy, version 2.0, effective August 4, 2023",
    content: topics.map(topic => `Page ${passages[topic][0]}. ${passages[topic][1]}`).join("\n\n"),
    sourceUrl: DHS_EQUITY_POLICY_URL + "#page=" + firstPage,
  };
}

/** A legacy course paragraph may be an appropriate learning source but cannot establish a credit exception. */
export function filterPolicyPassages<T extends { slug: string; content: string }>(items: T[], policy?: EvidencePassage): T[] {
  return items.filter(item => {
    if (policy && item.slug === policy.slug) return false;
    if (!policy?.content.includes(passages.training[1])) return true;
    const obsoleteCredit = /\b(?:training credits?|required credits?|course credits?|credit for (?:this |the )?(?:course|training)|required.training credits?|credit exception|exception (?:for|to) (?:training )?credit)\b/i.test(item.content)
      && /\bexceptions?\b/i.test(item.content);
    return !obsoleteCredit || !/\b(?:management|director|leadership|express(?:ly)?|approved|credit exceptions?)\b/i.test(item.content);
  });
}

export function withPolicyEvidence(items: EvidencePassage[], policy?: EvidencePassage): EvidencePassage[] {
  const allowed = filterPolicyPassages(items, policy);
  return (policy ? [policy, ...allowed] : allowed).map((item, i) => ({ ...item, n: i + 1 }));
}
