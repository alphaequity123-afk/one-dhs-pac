import type { EvidencePassage } from "./compose";
import { DHS_EQUITY_POLICY_URL } from "./policy-evidence";

type PolicyNote = { page: number; content: string; excerpt: string };

const responsibilities: PolicyNote = {
  page: 1,
  content: "The area equity director and Equity Committee work together to implement the DHS Equity Policy and toolkit.",
  excerpt: "Page 1 assigns successful implementation of the policy and tool to DHS equity directors in partnership with the administration or area’s Equity Committee.",
};
const advisoryRole: PolicyNote = {
  page: 4,
  content: "The business area’s equity director advises employees completing an equity analysis when they request that help.",
  excerpt: "Page 4 says the business area’s equity director advises DHS employees completing an equity analysis if requested.",
};
const acknowledgement: PolicyNote = {
  page: 4,
  content: "DHS also requires an annual staff commitment to advancing equity and an electronic agreement to use the toolkit. These are separate from the assigned training on your learning record.",
  excerpt: "Page 4 lists two annual employee responsibilities: completing the online commitment for advancing equity and electronically signing the agreement to use the DHS Equity Analysis Toolkit.",
};

function describesPartnership(text: string): boolean {
  return /\bcommittee\b/i.test(text) && /\bequity directors?\b/i.test(text)
    && /\b(?:polic(?:y|ies)|toolkit)\b/i.test(text)
    && /\b(?:implement\w*|partner\w*|joint\w*|together|work(?:s|ing)? with|shar\w* responsibility)\b/i.test(text);
}

/** The first sentence saying the equity director and the Equity Committee implement the policy and toolkit together (from One DSD, 2026-11-24). */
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

function describesRequestedAdvice(text: string): boolean {
  const requested = /\b(?:request(?:s|ed|ing)?|ask(?:s|ed|ing)?|sought|seek(?:s|ing)?)\b/i;
  const directorAdvises = /\bequity directors?\b.{0,150}\badvi(?:s\w*|ce)\b|\badvi(?:ce|sed)\b.{0,40}\b(?:from|by)\b.{0,45}\bequity director\b/i;
  return requested.test(text) && directorAdvises.test(text);
}

/** Retain the relevant agency responsibility and cite the page supporting each role. */
export function completePolicyAnswer(
  answer: string,
  evidence: EvidencePassage[],
  topics: readonly string[],
  options: { appendMissing?: boolean } = {},
): { answer: string; evidence: EvidencePassage[] } {
  // While the answer is still being written, a note that would be added at its end waits for the end (lib/ask/checked-stream.ts).
  const appendMissing = options.appendMissing ?? true;
  const policy = evidence.find(p => p.passageId === null && p.sourceUrl?.startsWith(DHS_EQUITY_POLICY_URL + "#page="));
  if (!policy || !answer.trim()) return { answer, evidence };
  const completeEvidence = [...evidence];
  const reservedNumbers = new Set(Array.from(answer.matchAll(/\[(\d+)\]/g), match => Number(match[1])));

  const numberFor = (note: PolicyNote): number => {
    const sourceUrl = DHS_EQUITY_POLICY_URL + "#page=" + note.page;
    const existing = completeEvidence.find(p => p.slug === policy.slug && p.sourceUrl === sourceUrl && p.content.includes(note.excerpt));
    if (existing) return existing.n;
    let n = completeEvidence.reduce((max, p) => Math.max(max, p.n), 0) + 1;
    while (reservedNumbers.has(n)) n++;
    completeEvidence.push({ ...policy, n, sourceUrl, title: "DHS Equity Policy, page " + note.page, content: note.excerpt });
    return n;
  };

  let text = answer;
  if (topics.includes("roles")) {
    // Keep markers after a sentence's punctuation with the claim they support.
    const statements = /[^.!?\n]+(?:[.!?]+(?:[ \t]*\[\d+\])*)?/g;
    const hasRequestedAdvice = Array.from(text.matchAll(statements), ([statement]) => statement).some(describesRequestedAdvice);
    text = text.replace(statements, statement => {
      const pages: number[] = [];
      if (describesRequestedAdvice(statement)) pages.push(numberFor(advisoryRole));
      if (hasRequestedAdvice && (describesPartnership(statement) || implementationStatement(statement))) pages.push(numberFor(responsibilities));
      if (!pages.length) return statement;

      // A single sentence can describe both the p.3 formal instrument and the p.4 advisory role.
      const alsoCitesProcedure = /\b(?:equity scan|customi[sz]ed tool|must be accompanied|formal (?:equity )?analysis is required|engagement during formation)\b/i.test(statement);
      const corrected = statement.replace(/\[(\d+)\]/g, (marker, raw: string) => {
        const n = Number(raw);
        const passage = completeEvidence.find(p => p.n === n);
        if (passage?.passageId !== null || passage.slug !== policy.slug || pages.includes(n)) return marker;
        if (alsoCitesProcedure && passage.sourceUrl === DHS_EQUITY_POLICY_URL + "#page=3") return marker;
        return "";
      }).replace(/[ \t]+([.,;:])/g, "$1");
      const missing = pages.filter(n => !corrected.includes("[" + n + "]"));
      return missing.length ? corrected.trimEnd() + " " + missing.map(n => "[" + n + "]").join("") : corrected;
    });
    const statement = implementationStatement(text);
    if (!statement) {
      if (appendMissing) text = text.trimEnd() + "\n\n" + responsibilities.content + " [" + numberFor(responsibilities) + "]";
    } else if (!/\[\d+\]/.test(statement[0])) {
      // Cite the partnership where the learner reads it when the sentence has no citation of its own (from One DSD).
      const end = statement.index! + statement[0].length;
      text = text.slice(0, end).trimEnd() + " [" + numberFor(responsibilities) + "]" + text.slice(end);
    }
  }
  if (appendMissing && topics.includes("training") && !/\b(?:annual (?:staff )?(?:commitment|acknowledg\w*)|(?:electronic|signed) agreement to use (?:the )?(?:Equity Analysis )?Toolkit)\b/i.test(text)) {
    text = text.trimEnd() + "\n\n" + acknowledgement.content + " [" + numberFor(acknowledgement) + "]";
  }
  return { answer: text, evidence: completeEvidence.length === evidence.length ? evidence : completeEvidence };
}
