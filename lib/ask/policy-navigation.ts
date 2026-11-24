import type { UnitId } from "../unit";
import { DHS_EQUITY_POLICY_URL, policyQuestion } from "./policy-evidence";
import { isDisabilityOutreach } from "./outreach";

export type AskNavigation = { title: string; href: string };
const divisionGuide = "/practice/disability/outreach";

export function policyNavigation(question: string, previous: string | undefined, unit: UnitId): AskNavigation[] {
  if (!isDisabilityOutreach(policyQuestion(question, previous))) return [];
  const guide = unit === "dsd" ? divisionGuide : "https://dsd-web-production-3080eb48.up.railway.app" + divisionGuide;
  return [
    { title: "One DSD disability outreach guide", href: guide },
    { title: "DHS Equity Policy", href: DHS_EQUITY_POLICY_URL },
  ];
}
