/** How the learner described the decision and their role. A question can change either fact. */
export function coachingScope(question: string) {
  const approval = /\b(?:process|proposal|procedure|policy|plan|decision|rollout date)\s+(?:was|(?:has|had) (?:already )?been)\s+(?:already\s+)?(?:approved|finalized)\b|\b(?:approved|finalized)\s+(?:the |our |this )?(?:[\w-]+ ){0,3}(?:process|proposal|procedure|policy|plan|decision|rollout date)\b/i;
  const unsettled = /\b(?:reopened|rescinded|reversed|withdrawn|conditionally approved|provisionally approved|was not approved|was never approved|has not been approved|subject to (?:another|further|final) approval)\b/i;
  const advisor = /\b(?:i(?:['’]m| am)(?:\s+(?:an?|the))?\s+equity (?:professional|consultant|advisor|director)|i(?:['’]m| am) advising|my (?:consulting|advisory) role|as (?:an?|the) equity (?:professional|advisor|consultant|director))\b/i;
  const assignment = /\b(?:assigned|designated|authorized|asked|appointed)\s+me\s+to\s+(?:lead|complete|coordinate|write|conduct|own)\b[^.!?\n]{0,45}\banalysis\b|\bI (?:have been|was|am) (?:assigned|designated|authorized|appointed) to (?:lead|complete|coordinate|write|conduct|own)\b[^.!?\n]{0,45}\banalysis\b|\bI(?:['’]m| am) (?:the )?(?:assigned|designated) (?:analysis lead|analyst)\b/i;
  return {
    approved: approval.test(question) && !unsettled.test(question),
    advisory: advisor.test(question) && !assignment.test(question),
  };
}

type CoachingScope = ReturnType<typeof coachingScope>;

export function scopeGuidance(scope: CoachingScope): string {
  return [
    scope.approved && "The learner says the named decision was approved. Start with that fact. A later session can inform remaining implementation choices. Avoid inventing a second underlying decision or asking whether the decision they just identified was made.",
    scope.advisory && "Treat the learner as an advisor. Offer a specific advisory contribution now. Ask who was assigned to complete or coordinate the formal analysis before suggesting the learner take that work. An equity title, a request to own a fix or advice to management does not establish that assignment.",
  ].filter(Boolean).join("\n");
}

/** Keep an opening or follow-up from contradicting the facts the learner just supplied. */
export function keepStatedScope(answer: string, scope: CoachingScope): string {
  let text = answer;
  if (scope.approved) {
    text = text.replace(/\b(?:Not unless|Only if) the (?:underlying |original )?decision is still open\./gi, "The session cannot change the decision already approved.")
      .replace(/\bApproval of [^.!?\n]{1,100} does not (?:by itself )?establish whether [^.!?\n]{1,100}can influence the decision\.\s*/gi, "")
      .replace(/(?:\*\*(?:Focused|Clarifying) question:\*\*\s*)?\b(?:Was|Is) (?:only )?[^.!?\n]{1,90}(?:approved|finalized)[^.!?\n]{0,35}(?:or|while) [^.!?\n]{0,70}\bunderlying (?:program |policy )?decision[^.!?\n]{0,50}\?/gi, "")
      .replace(/\bIf the decision is settled,\s*(?=[a-z])/gi, "For the approved decision, ");
  }
  if (scope.advisory) {
    const unassigned = /^\s*(?:[-*>]\s*)?(?:respond by accepting|accept|take on)\s+(?:the\s+)?(?:(?:required|formal|equity)[\s-]+)*analysis(?: and advisory)? (?:work|role|assignment|responsibilit(?:y|ies))\b/i;
    const coordination = /\byou (?:can|should|will|must) (?:also )?(?:coordinate|own|lead|take on|complete)\s+(?:the\s+)?(?:(?:required|formal|equity)\s+)*analysis\b/i;
    text = text.replace(/[^.!?\n]+(?:[.!?](?:[ \t]*\[\d+\])*|(?=\n|$))/g, sentence => {
      if (!unassigned.test(sentence) && !coordination.test(sentence)) return sentence;
      if (/\b(?:if|once|unless|after|when)\b[^.!?\n]{0,65}\b(?:assign\w*|confirm\w*|authoriz\w*)|\b(?:do not|don['’]t|never|cannot|can['’]t|avoid)\s+(?:accept|take on|coordinate|lead|complete|own)\b/i.test(sentence)) return sentence;
      const prefix = sentence.match(/^\s*/)?.[0] ?? "";
      if (coordination.test(sentence)) return sentence.replace(coordination, "If completing the analysis is part of your assignment, you can coordinate it");
      return prefix + "Offer your advice now. Ask who has been assigned to complete the formal analysis and what support that person needs. Confirm separately who will carry out the service change.";
    });
  }
  return text.trim();
}
