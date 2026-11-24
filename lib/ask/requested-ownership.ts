/** A request to fix a service identifies a sponsor, but does not give that person approval authority. */
export function ownershipRequest(question: string) {
  const role = /\b(manager|supervisor|director|commissioner)\s+(?:has\s+)?(?:asked|wants?|assigned|told|requested)\s+(?:me|us|our team|that (?:I|we))\s+(?:to\s+)?(?:own|lead|fix|correct|coordinate|take responsibility for|take on|implement)\b/i.exec(question)?.[1].toLowerCase();
  if (!role) return;
  const statements = question.split(/[.!?;\n]+/);
  const confirmed = statements.findLastIndex(statement => {
    // A meeting, an earlier approval or asking someone else to act does not schedule a decision.
    const actor = new RegExp("\\b" + role + "\\s+(?:will|is (?:scheduled|set|due) to)\\s+(?:formally\\s+)?(?:approve|decide|sign off|vote on)\\b", "i");
    const passive = new RegExp("\\b(?:scheduled|set)\\s+(?:for (?:final )?approval (?:by|from)|to be approved by)\\s+(?:(?:the|our|my|a)\\s+)?" + role + "\\b", "i");
    const roleApproval = new RegExp("\\b(?:scheduled|set) for (?:the |our |my )?" + role + "(?:['’]s)? (?:final )?approval\\b", "i");
    const fact = actor.exec(statement) ?? passive.exec(statement) ?? roleApproval.exec(statement);
    return !!fact && !/\b(?:if|whether|might|may|not|never|no longer|cancelled|canceled|last year|last month)\b/i.test(statement.slice(0, fact.index));
  });
  const rescinded = statements.slice(confirmed + 1).some(statement => /\b(?:approval|decision|meeting|vote)\b[^.!?]{0,30}\b(?:cancelled|canceled|withdrawn|postponed indefinitely)\b/i.test(statement));
  return confirmed >= 0 && !rescinded ? undefined : role;
}

export function ownershipGuidance(role: string): string {
  return "The learner says a " + role + " requested work. That request establishes neither an approval appointment nor who may decide. If the learner has not identified an approver and scheduled decision, ask who will approve the proposal and whether approval is scheduled. State the page 3 procedure conditionally until those facts are confirmed. Preserve an approval fact the learner supplies on a later turn. An equity director’s advice on request is a distinct page 4 responsibility.";
}

/** Repair a specific attribution when a draft upgrades the requester's role to approver. */
export function groundOwnership(answer: string, role: string, formalCitation?: number): string {
  const schedule = new RegExp("\\b(?:scheduled|set) for (?:the |our |your |a )?" + role + "(?:['’]s)? (?:final )?approval\\b|\\b(?:scheduled|set) (?:for approval by|to be approved by) (?:the |your |a )?" + role + "\\b", "i");
  const assignedDecision = new RegExp("\\b(?:the |your |our )?" + role + "\\s+(?:(?:should|must|will|can|is to)\\s+(?:then\\s+)?(?:approve|decide|sign off)\\b|(?:owns|holds|has) (?:the |final )?(?:decision|approval authority|final say)\\b|is (?:the |your )?(?:approver|decision[- ]maker|approval authority)\\b)", "i");
  const assumedInQuestion = new RegExp("\\b(?:what|when|how)\\s+(?:will|should|must)\\s+(?:the |your |our )?" + role + "\\s+(?:approve|decide|sign off)\\b", "i");
  return answer.replace(/[^.!?\n]+(?:[.!?](?:[ \t]*\[\d+\])*|(?=\n|$))/g, sentence => {
    if (/^\s*(?:[-*>#\s]+)?(?:if\b|confirm (?:if|whether|who)\b|ask (?:if|whether|who)\b|check (?:if|whether|who)\b|whether\b)/i.test(sentence)) return sentence;
    if (!schedule.test(sentence) && !assignedDecision.test(sentence) && !assumedInQuestion.test(sentence)) return sentence;
    const indent = sentence.match(/^\s*/)?.[0] ?? "";
    if (sentence.trimEnd().endsWith("?")) return indent + "Who can approve the change, and has that decision been scheduled?";
    if (/\bequity (?:analysis|scan)|customized tool|formal (?:analysis|review)\b/i.test(sentence)) {
      const refs = formalCitation ? " [" + formalCitation + "]" : "";
      return indent + "Confirm who can approve the proposal and whether that decision is scheduled. A change with lasting impact scheduled for approval by a supervisor, manager, director, assistant or deputy commissioner, or commissioner needs the DHS Equity Analysis, Equity Scan, or a customized tool developed in consultation with an equity director." + refs;
    }
    return indent + "Ask who can authorize the change, who can commit staff or funding, and who will carry it out.";
  });
}
