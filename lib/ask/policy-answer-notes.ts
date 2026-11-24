import type { EvidencePassage } from "./compose";
import { DHS_EQUITY_POLICY_URL } from "./policy-evidence";

type PolicyNote = { page: number; content: string; excerpt: string };

const responsibilities: PolicyNote = {
  page: 1,
  content: "The area equity director and Equity Committee work together to implement the DHS Equity Policy and toolkit.",
  excerpt: "Page 1 assigns successful implementation of the policy and tool to DHS equity directors in partnership with the administration or area’s Equity Committee.",
};
const acknowledgement: PolicyNote = {
  page: 4,
  content: "DHS also requires an annual staff commitment to advancing equity and an electronic agreement to use the toolkit. These are separate from the assigned training on your learning record.",
  excerpt: "Page 4 lists two annual employee responsibilities: completing the online commitment for advancing equity and electronically signing the agreement to use the DHS Equity Analysis Toolkit.",
};

function coversImplementationPartnership(answer: string): boolean {
  const sentences = answer.split(/(?<=[.!?])\s+|\n+/);
  return sentences.some((sentence, i) => {
    const context = sentence + " " + (sentences[i + 1] ?? "");
    return /\bcommittee\b/i.test(context) && /\bequity directors?\b/i.test(context)
      && /\b(?:polic(?:y|ies)|toolkit)\b/i.test(context)
      && /\b(?:implement\w*|partner\w*|joint\w*|together|work(?:s|ing)? with|shar\w* responsibility)\b/i.test(context);
  });
}

/** Retain the relevant agency responsibility even if the answer writer omits it. */
export function completePolicyAnswer(
  answer: string,
  evidence: EvidencePassage[],
  topics: readonly string[],
): { answer: string; evidence: EvidencePassage[] } {
  const policy = evidence.find(p => p.passageId === null && p.sourceUrl?.startsWith(DHS_EQUITY_POLICY_URL + "#page="));
  if (!policy || !answer.trim()) return { answer, evidence };
  const missing: PolicyNote[] = [];
  if (topics.includes("roles") && !coversImplementationPartnership(answer)) missing.push(responsibilities);
  if (topics.includes("training") && !/\b(?:annual (?:staff )?(?:commitment|acknowledg\w*)|(?:electronic|signed) agreement to use (?:the )?(?:Equity Analysis )?Toolkit)\b/i.test(answer)) {
    missing.push(acknowledgement);
  }
  if (!missing.length) return { answer, evidence };
  const completeEvidence = [...evidence];
  const citedNumbers = new Set(Array.from(answer.matchAll(/\[(\d+)\]/g), match => Number(match[1])));
  const notes = missing.map(note => {
    const sourceUrl = DHS_EQUITY_POLICY_URL + "#page=" + note.page;
    const existing = completeEvidence.find(p => p.slug === policy.slug && p.sourceUrl === sourceUrl && p.content.includes(note.excerpt));
    if (existing) return note.content + " [" + existing.n + "]";
    let n = completeEvidence.reduce((max, p) => Math.max(max, p.n), 0) + 1;
    while (citedNumbers.has(n)) n++;
    completeEvidence.push({ ...policy, n, sourceUrl, title: "DHS Equity Policy, page " + note.page, content: note.excerpt });
    return note.content + " [" + n + "]";
  });
  return { answer: [answer.trimEnd(), ...notes].join("\n\n"), evidence: completeEvidence };
}
