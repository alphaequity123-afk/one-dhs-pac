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
    "policy-program": "Which part of the decision can still change? Check the governing instruction before proposing a revision.",
    "data-research": "Check the denominator and who’s missing from the data. What else might explain the pattern?",
    supervisors: "Ask the team who can act on this and when you’ll check the result together.",
    managers: "Consider who each option would affect and agree on who will follow up.",
    "eligibility-public": "Check that you’ve understood the person’s question. What next step would work for them?",
  };
  const scope = program ? "For " + program + ", confirm that the source covers the decision before treating its wording as a requirement." : "";
  return [task.first, task.why, roleStep[family ?? ""] ?? "", scope].filter(Boolean).join("\n\n");
}
