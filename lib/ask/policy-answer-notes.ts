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

function coversImplementationPartnership(answer: string): boolean {
  const sentences = answer.split(/(?<=[.!?])\s+|\n+/);
  return sentences.some((sentence, i) => describesPartnership(sentence + " " + (sentences[i + 1] ?? "")));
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
): { answer: string; evidence: EvidencePassage[] } {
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
      if (hasRequestedAdvice && describesPartnership(statement)) pages.push(numberFor(responsibilities));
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
    if (!coversImplementationPartnership(text)) {
      text = text.trimEnd() + "\n\n" + responsibilities.content + " [" + numberFor(responsibilities) + "]";
    }
  }
  if (topics.includes("training") && !/\b(?:annual (?:staff )?(?:commitment|acknowledg\w*)|(?:electronic|signed) agreement to use (?:the )?(?:Equity Analysis )?Toolkit)\b/i.test(text)) {
    text = text.trimEnd() + "\n\n" + acknowledgement.content + " [" + numberFor(acknowledgement) + "]";
  }
  return { answer: text, evidence: completeEvidence.length === evidence.length ? evidence : completeEvidence };
}
