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

/** Find the statement that actually assigns the work, so its source can be added in place. */
function implementationStatement(answer: string): RegExpMatchArray | undefined {
  let preceding = "";
  for (const match of answer.matchAll(/[^.!?\n]+(?:[.!?](?:[ \t]*\[\d+\])*)?/g)) {
    const sentence = match[0].replace(/\*/g, "");
    const context = /^\s*(?:they|together,? they|both|these partners)\b/i.test(sentence) ? preceding + " " + sentence : sentence;
    preceding = sentence;
    const parties = /\bcommittees?\b/i.test(context) && /\bequity directors?\b/i.test(context);
    const duty = /\bpolic(?:y|ies)\b/i.test(sentence) && /\b(?:toolkits?|tools?)\b/i.test(sentence)
      && /\bimplement\w*/i.test(sentence);
    const partnership = /\b(?:joint\w*|together|in partnership|partners? with|work\w* (?:with|alongside)|shar\w* (?:the )?responsibility)\b/i.test(context)
      || /\b(?:directors?|committees?)\s+(?:and|&)\s+(?:the |their |area |equity )*(?:directors?|committees?)\b/i.test(context);
    if (parties && duty && partnership && !/\b(?:do not|does not|never|cannot|can’t|don't|doesn't)\s+(?:\w+\s+){0,2}implement/i.test(sentence)) return match;
  }
}

/** Cite a responsibility where the learner reads it. Only add an explanation when it is missing. */
export function completePolicyAnswer(
  answer: string,
  evidence: EvidencePassage[],
  topics: readonly string[],
): { answer: string; evidence: EvidencePassage[] } {
  const policy = evidence.find(p => p.passageId === null && p.sourceUrl?.startsWith(DHS_EQUITY_POLICY_URL + "#page="));
  if (!policy || !answer.trim()) return { answer, evidence };
  const completeEvidence = [...evidence];
  const citedNumbers = new Set(Array.from(answer.matchAll(/\[(\d+)\]/g), match => Number(match[1])));
  const sourceFor = (note: PolicyNote): EvidencePassage => {
    const sourceUrl = DHS_EQUITY_POLICY_URL + "#page=" + note.page;
    const existing = completeEvidence.find(p => p.passageId === null && p.slug === policy.slug && p.sourceUrl === sourceUrl && p.content.includes(note.excerpt));
    if (existing) return existing;
    let n = completeEvidence.reduce((max, p) => Math.max(max, p.n), 0) + 1;
    while (citedNumbers.has(n)) n++;
    const passage = { ...policy, n, sourceUrl, title: "DHS Equity Policy, page " + note.page, content: note.excerpt };
    completeEvidence.push(passage);
    return passage;
  }
  let text = answer;
  if (topics.includes("roles")) {
    const statement = implementationStatement(answer);
    if (statement) {
      const citations = Array.from(statement[0].matchAll(/\[(\d+)\]/g), match => Number(match[1]));
      const pointsToPage = evidence.some(p => p.slug === policy.slug && p.sourceUrl === DHS_EQUITY_POLICY_URL + "#page=1" && citations.includes(p.n));
      if (!pointsToPage) {
        const end = statement.index! + statement[0].length;
        text = answer.slice(0, end) + " [" + sourceFor(responsibilities).n + "]" + answer.slice(end);
      }
    } else {
      text = text.trimEnd() + "\n\n" + responsibilities.content + " [" + sourceFor(responsibilities).n + "]";
    }
  }
  if (topics.includes("training") && !/\b(?:annual (?:staff )?(?:commitment|acknowledg\w*)|(?:electronic|signed) agreement to use (?:the )?(?:Equity Analysis )?Toolkit)\b/i.test(answer)) {
    text = text.trimEnd() + "\n\n" + acknowledgement.content + " [" + sourceFor(acknowledgement).n + "]";
  }
  return { answer: text, evidence: completeEvidence };
}
