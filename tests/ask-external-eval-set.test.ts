import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { researchQuery, shouldSearchResearch, shouldSearchWeb } from "@/lib/ask/search-policy";
import { policyEvidence, policyQuestion } from "@/lib/ask/policy-evidence";

type Case = { id: string; group: "research" | "web" | "none"; question: string; screen?: { path: string; title: string }; why: string;
  expect: { research_requested?: 0 | 1; web_requested?: 0 | 1; min_research_citations?: number; min_web_citations?: number; no_external_citations?: boolean; no_research_citations?: boolean } };
const cases: Case[] = readFileSync(new URL("../evals/ask/external-research.jsonl", import.meta.url), "utf8").split("\n").filter(line => line.trim()).map(line => JSON.parse(line));

/** What lib/ask/ask.ts decides for a question with no attachment and no earlier turn. */
function decides(entry: Case) {
  const options = { attachment: false, pagePath: entry.screen?.path };
  const research = !policyEvidence(policyQuestion(entry.question)) && shouldSearchResearch(entry.question, options) && researchQuery(entry.question) ? 1 : 0;
  return { web: shouldSearchWeb(entry.question, options) ? 1 : 0, research };
}

describe("the external-research acceptance set", () => {
  it("holds at least thirty synthetic cases, ten or more in each group, with unique ids", () => {
    expect(cases.length).toBeGreaterThanOrEqual(30);
    for (const group of ["research", "web", "none"]) expect(cases.filter(entry => entry.group === group).length).toBeGreaterThanOrEqual(10);
    expect(new Set(cases.map(entry => entry.id)).size).toBe(cases.length);
    for (const entry of cases) {
      expect(entry.why.length).toBeGreaterThan(10);
      // Synthetic only: no contact details or identifiers.
      expect(entry.question).not.toMatch(/@|\d{3}[-. ]\d{3}[-. ]\d{4}|\d{3}-\d{2}-\d{4}/);
    }
  });
  it.each(cases.map(entry => [entry.id, entry] as const))("%s matches what Ask decides before any search runs", (_id, entry) => {
    const decided = decides(entry);
    if (entry.expect.research_requested !== undefined) expect(decided.research).toBe(entry.expect.research_requested);
    if (entry.expect.web_requested !== undefined) expect(decided.web).toBe(entry.expect.web_requested);
    if (entry.group === "research") expect(entry.expect.min_research_citations).toBeGreaterThanOrEqual(1);
    if (entry.group === "web") expect(entry.expect.min_web_citations).toBeGreaterThanOrEqual(1);
    if (entry.group === "none") expect(entry.expect.no_external_citations || entry.expect.no_research_citations).toBe(true);
  });
});
