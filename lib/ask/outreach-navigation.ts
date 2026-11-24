import { DHS_EQUITY_POLICY_URL, policyEvidence, policyQuestion } from "./policy-evidence";
import { DSD_OUTREACH_GUIDE, isDisabilityOutreach } from "./outreach";

export function outreachNavigation(question: string, previousQuestion?: string) {
  const context = policyQuestion(question, previousQuestion);
  if (!isDisabilityOutreach(context)) return [];
  return [
    { title: "One DSD disability outreach guide", href: DSD_OUTREACH_GUIDE },
    { title: "DHS Equity Policy", href: policyEvidence(context)?.sourceUrl ?? DHS_EQUITY_POLICY_URL },
  ];
}
