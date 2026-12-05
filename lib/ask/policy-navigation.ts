import type { UnitId } from "../unit";
import { DHS_EQUITY_POLICY_URL, policyEvidence, policyQuestion } from "./policy-evidence";
import { isDisabilityOutreach } from "./outreach";

export type AskNavigation = { title: string; href: string };
/** Both applications open their own copy of the guide (owner, 2026-12-05). */
export const OUTREACH_GUIDE = "/practice/disability/outreach";

export function policyNavigation(question: string, previous: string | undefined, _unit?: UnitId): AskNavigation[] {
  const context = policyQuestion(question, previous);
  if (!isDisabilityOutreach(context)) return [];
  return [
    { title: "One DSD disability outreach guide", href: OUTREACH_GUIDE },
    { title: "DHS Equity Policy", href: policyEvidence(context)?.sourceUrl ?? DHS_EQUITY_POLICY_URL },
  ];
}
