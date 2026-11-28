import { DSD_FRONT_DOOR } from "../site-origins";
export function isDisabilityOutreach(question: string): boolean {
  return /\b(?:disability|DSD)\b/i.test(question) && /\boutreach\b/i.test(question);
}


export function outreachScope(question: string): "division" | "adoption" | undefined {
  if (!isDisabilityOutreach(question)) return;
  const crossUnit = /\b(?:(?:another|other|receiving|different|second|additional) (?:administration|division|area|unit)|across (?:administrations|divisions|units))\b/i;
  const decisionMoves = /\b(?:adopt\w*|extend\w*|replicat\w*|transfer\w*|roll(?:ing)? (?:it )?out|same (?:process|approach)|receiving (?:administration|division|area|unit))\b/i;
  return crossUnit.test(question) && decisionMoves.test(question) ? "adoption" : "division";
}

/** Staff moving between these two sites are still working on their original decision. */
export function keepDivisionOutreach(text: string): string {
  const scoped = text
    .replace(/\bDoes (?:the |that )?(?:receiving|adopting) (?:administration|division|area|unit) require (?:a |the )?formal equity analysis(?: for this change)?\?/gi,
      "Does this DSD change meet the DHS Equity Policy’s conditions for a formal equity analysis?")
    .replace(/\bwhether (?:the |that )?(?:receiving|adopting) (?:administration|division|area|unit) requires (?:a |the )?formal equity analysis\b/gi,
      "whether this DSD change meets the DHS Equity Policy’s conditions for a formal equity analysis")
    .replace(/\b(?:the |that )?(?:receiving|adopting) (?:administration|division|area|unit)(?:['’]s)? decision owner\b/gi, "the DSD decision owner")
    .replace(/\b(?:the |that )?(?:receiving|adopting) (?:administration|division|area|unit)(?:['’]s)?\b/gi, "DSD")
    .replace(/\bIf another (?:administration|division|area|unit) (?:later )?adopts?[^.!?\n]*[.!](?:[ \t]*\[\d+\])*/gi, "")
    .replace(/\bbut it cannot authorize adoption elsewhere\b/gi, "and the DSD decision owner retains authority")
    .replace(/\s+([.!?])/g, "$1")
    .trim();
  return scoped || (text.trim() ? "Use the One DSD disability outreach guide for this decision. The DHS Equity Policy applies to the work." : "");
}

/** Learners opening the external guide keep their working notes in the One DHS tab. */
export function explainOutreachNotes(answer: string): string {
  if (!answer.trim()) return answer;
  const mentionsNote = /\b(?:notes?|drafts?|work(?:ing)? (?:notes?|drafts?))\b/i;
  const handoff = /\b(?:stay|remain|separate|copy|export|download|not (?:automatically )?(?:transfer|move|carry)|won['’]t (?:transfer|move|carry)|doesn['’]t (?:transfer|move|carry)|don['’]t (?:transfer|move|carry))\b/i;
  if (answer.split(/[.!?\n]+/).some(line => mentionsNote.test(line) && handoff.test(line))) return answer;
  return answer.trimEnd() + "\n\nYour One DHS notes stay in this tab. Copy any notes you want to take into One DSD.";
}

export function divisionQuestions(questions: string[]): string[] {
  const scoped = questions
    .filter(q => !/\b(?:another|second|different|other) (?:administration|division|area|unit)\b|\badopt(?:s|ion|ing)?\b/i.test(q))
    .map(keepDivisionOutreach)
    .filter(Boolean);
  return questions.length && !scoped.length ? ["Who can decide how DSD carries out this outreach?"] : [...new Set(scoped)];
}

/** This is the division-owned route available from One DHS. Browser drafts belong to each site. */
export const DSD_OUTREACH_GUIDE = `${DSD_FRONT_DOOR}/practice/disability/outreach`;
