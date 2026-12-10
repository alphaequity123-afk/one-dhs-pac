import { findDecision, type StaffDecision } from "../staff-decisions";

export const CONSULTANT_GUIDANCE = `For a work decision, give one feasible next step and a short reason. Separate what a source establishes from your interpretation. Explain what information would change the advice. Label an unverified interpretation as a possibility. Avoid counting repeated source text as independent evidence. Where helpful, finish with a concrete work product the person can use or one focused question. Keep simple lookups direct. Use program context as a search cue only. Cite applicable source text for program requirements. If you cannot establish the requirement or its scope, identify what needs confirmation. Role is context, never proof of authority. When a person corrects a fact, explicitly revise any recommendation that depended on the old fact. Use the new fact to identify the evidence to check, one action and one way to tell whether it helped. For instance, a phone upload failure calls for testing the upload and an accessible submission option before revising notice wording.`;

export function decisionForQuestion(question: string, id?: string) {
  const selected = findDecision(id);
  if (selected) return selected;
  const matchers: Array<[RegExp, string]> = [
    [/incomplete form|add(?:ing)? (?:another |a |one more )?required field|proposed change/i, "review-change"],
    [/revise (?:a |this |the |our )?(?:renewal )?(?:notice|guidance)|notice.{0,55}(?:unclear|confus|wording)|clarify.{0,35}(?:notice|instructions)/i, "revise-guidance"],
    [/regional (?:delay|difference)|(?:rates?|delays?) differ|interpret.{0,20}(?:pattern|finding)|one region.{0,40}delay/i, "interpret-pattern"],
    [/handoff|hand.off|concern.{0,40}(?:lost|between teams)/i, "handoff"],
    [/plan.{0,26}(?:participation|community engagement)|input before revising/i, "participation"],
    [/explain.{0,16}(?:available supports|options|trade.offs)/i, "explain-choice"],
  ];
  return findDecision(matchers.find(([pattern]) => pattern.test(question))?.[1]);
}

export function practiceRecommendation(task: StaffDecision, family: string | null, program?: string) {
  const roleStep: Record<string, string> = {
    "policy-program": "For a program review, identify the governing instruction and record which part of the decision is open.",
    "data-research": "For analysis, record the denominator, missing observations and one alternative explanation.",
    supervisors: "For a team discussion, name the person who can act and when the team will check the result.",
    managers: "For a management decision, compare the consequences of the options and confirm who owns the follow-up.",
    "eligibility-public": "For a service conversation, confirm the person's question and agree on a reachable next step.",
  };
  const scope = program ? "For " + program + ", confirm that the source covers the decision before treating its wording as a requirement." : "";
  return ["Suggested next step", task.first, task.why, roleStep[family ?? ""] ?? "", scope].filter(Boolean).join("\n\n");
}
