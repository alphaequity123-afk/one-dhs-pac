import { expect, it } from "vitest";
import { checkCitations, type EvidencePassage } from "../lib/ask/compose";
import { completePolicyAnswer } from "../lib/ask/policy-answer-notes";
import { DHS_EQUITY_POLICY_SLUG, DHS_EQUITY_POLICY_URL } from "../lib/ask/policy-evidence";

function policy(n: number, page: number, content: string): EvidencePassage {
  return { n, passageId: null, slug: DHS_EQUITY_POLICY_SLUG, title: "DHS Equity Policy", parentTitle: null, heading: "DHS Equity Policy", content, sourceUrl: DHS_EQUITY_POLICY_URL + "#page=" + page };
}
const mixed = policy(1, 3, "Page 3. A formal analysis is required for qualifying decisions. Page 4. If requested, the business area's equity director advises the employees completing an analysis.");
const lesson: EvidencePassage = { ...mixed, n: 2, passageId: 55, slug: "learning", title: "Coaching", sourceUrl: null };
const formal = "It must be accompanied by the DHS Equity Analysis, Equity Scan, or a customized tool developed in consultation with an equity director.[1]";
const advice = "If you are the business area’s equity director, the policy identifies an advisory role when employees request help; it does not make you the operational owner.";
const partnership = "The area equity director and Equity Committee work together to implement the DHS Equity Policy and toolkit.";

it("links the replay's requested-advice sentence to page 4, the formal sentence to page 3 and the implementation partnership to page 1", () => {
  const original = formal + " " + advice + "[1] Operational resources belong with the designated owner.[2]";
  const complete = completePolicyAnswer(original, [mixed, lesson], ["formal", "roles"]);
  const { text, citations, invalidRefs } = checkCitations(complete.answer, complete.evidence);
  expect(invalidRefs).toBe(0);
  expect(text).toContain(formal);
  expect(text).toContain(advice + " [2]");
  expect(text).toContain("designated owner.[3]");
  expect(text).toContain(partnership + " [4]");
  expect(citations.map(c => c.sourceUrl)).toEqual([mixed.sourceUrl, DHS_EQUITY_POLICY_URL + "#page=4", null, DHS_EQUITY_POLICY_URL + "#page=1"]);
  expect(citations[1].excerpt).toMatch(/equity director advises DHS employees completing an equity analysis if requested/i);
  expect(completePolicyAnswer(complete.answer, complete.evidence, ["formal", "roles"])).toEqual(complete);
});

it("keeps the formal citation on a sentence that also explains requested advice", () => {
  const statement = "The proposal requires the Equity Scan, and the equity director advises employees completing the analysis if requested.[1]";
  const result = completePolicyAnswer(statement, [mixed], ["roles"]);
  const { text, citations } = checkCitations(result.answer, result.evidence);
  expect(text.split("\n")[0]).toMatch(/\[1\]\s*\[2\]$/);
  expect(citations.slice(0, 2).map(c => c.sourceUrl)).toEqual([mixed.sourceUrl, DHS_EQUITY_POLICY_URL + "#page=4"]);
});

it("reuses page-specific role evidence and keeps unrelated citations on the same statement", () => {
  const first = completePolicyAnswer(advice + "[1][2] " + partnership + "[1]", [mixed, lesson], ["roles"]);
  const second = completePolicyAnswer(first.answer, first.evidence, ["roles"]);
  expect(second).toEqual(first);
  expect(second.evidence.filter(p => p.sourceUrl?.endsWith("#page=4"))).toHaveLength(1);
  expect(second.evidence.filter(p => p.sourceUrl?.endsWith("#page=1"))).toHaveLength(1);
  expect(second.answer).toContain(advice + "[2]");
});

it("supports the passive construction and a statement without a source number", () => {
  const text = "Employees completing the analysis may seek advice from their area equity director.";
  const result = completePolicyAnswer(text, [mixed], ["roles"]);
  const checked = checkCitations(result.answer, result.evidence);
  expect(checked.text).toContain(text + " [1]");
  expect(checked.citations[0].sourceUrl).toBe(DHS_EQUITY_POLICY_URL + "#page=4");
});

it("keeps the training acknowledgement and requested-advice excerpts separate even though they share a page", () => {
  const result = completePolicyAnswer(advice + "[1]", [mixed], ["roles", "training"]);
  const notes = result.evidence.filter(p => p.sourceUrl?.endsWith("#page=4"));
  expect(notes).toHaveLength(2);
  expect(notes[0].content).toContain("advises DHS employees");
  expect(notes[1].content).toContain("annual employee responsibilities");
});

it("never turns a consultant's practical advice or a custom-tool consultation into the page 4 responsibility", () => {
  const answer = "As an equity professional you could advise the service team if asked.[2] " + formal;
  const result = completePolicyAnswer(answer, [mixed, lesson], ["roles"]);
  expect(result.answer).toContain(answer);
  expect(result.evidence.some(p => p.sourceUrl?.endsWith("#page=4"))).toBe(false);
});

it("preserves non-role answers and answers without verified policy evidence", () => {
  expect(completePolicyAnswer(advice + "[1]", [mixed], ["formal"])).toEqual({ answer: advice + "[1]", evidence: [mixed] });
  expect(completePolicyAnswer(advice, [lesson], ["roles"])).toEqual({ answer: advice, evidence: [lesson] });
});

it("leaves existing role citations alone when there is no requested advice to recite", () => {
  const answer = partnership + " [1]";
  expect(completePolicyAnswer(answer, [mixed], ["roles"])).toEqual({ answer, evidence: [mixed] });
});
