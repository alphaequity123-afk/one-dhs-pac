import type { UnitId } from "../unit";

export const toolkitWalkthrough = {
  href: "/learn/equity-toolkit/practice?guide=reminders#try-a-practice-decision",
  title: "Start the Equity Analysis Toolkit walkthrough",
};

// Match only a complete request for a demonstration. Keep questions about a
// specific decision, policy, document, or source in the regular Ask workflow.
export function wantsToolkitWalkthrough(question: string, unit: UnitId, hasAttachment: boolean) {
  if (unit !== "dsd" || hasAttachment) return false;
  const normalized = question.toLowerCase().trim()
    .replace(/[,.?!–—-]+/g, " ").replace(/\s+/g, " ").trim()
    .replace(/^(?:please )?(?:(?:can|could|would|will) you |i(?: want|['’]d like) you to )?(?:please )?/, "")
    .replace(/(?: step by step| please| in real time)+$/, "");
  const request = normalized.replace(/\b(?:the )?(?:dhs |dsd )?equity (?:analysis )?tool ?kit\b/, "@toolkit");
  if (request === normalized) return false;
  return /^(?:show|teach|tell) (?:me|us) (?:(?:step by step|in real time) )?how (?:(?:to|i|we|(?:i|we) (?:can|would)) use @toolkit|@toolkit works)$/.test(request)
    || /^(?:walk|guide|take) (?:me|us) through (?:(?:how to use|using) )?@toolkit$/.test(request)
    || /^(?:how (?:do|can) (?:i|we) use|help (?:me|us) (?:learn how to )?use|demonstrate(?: how to use)?) @toolkit$/.test(request)
    || /^(?:(?:start|open|launch|show me|give me) )?(?:(?:a|the) )?(?:guided )?(?:@toolkit (?:walk ?through|demo|demonstration)|(?:walk ?through|demo|demonstration) (?:of|for) @toolkit)$/.test(request);
}
