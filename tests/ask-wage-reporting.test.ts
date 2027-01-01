import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ search: vi.fn(), retrieve: vi.fn(), configured: vi.fn() }));
vi.mock("@/lib/ask/openai", () => ({ aiConfigured: mocks.configured, MODELS: {}, respond: vi.fn(), respondStream: vi.fn() }));
vi.mock("@/lib/ask/web-search", async original => ({ ...(await original<typeof import("@/lib/ask/web-search")>()), searchWeb: mocks.search }));
vi.mock("@/lib/ask/retrieve", () => ({ retrieve: mocks.retrieve, relatedFor: async () => [], graphContext: async () => [] }));

import { ask } from "@/lib/ask/ask";
import { wageReportingAnswer } from "@/lib/ask/wage-reporting";
import { askCitationHref } from "@/lib/ask/citation-href";
import { runLiveTool } from "@/lib/ask/live-setup";
import { findingsFrom, googleFindings, openAiFindings } from "@/lib/ask/web-search";

const policy = "Where can I find Minnesota’s annual reporting policy for subminimum wages under 14(c)? I need the policy itself.";
const revisor = "https://www.revisor.mn.gov/statutes/cite/256B.4906";

describe("Minnesota HCBS subminimum wage reporting", () => {
  it.each([true, false])("opens the statute without using web search or a dashboard when AI availability is %s", async available => {
    mocks.configured.mockReturnValue(available);
    const reply = await ask(policy, [], vi.fn(), { screen: { path: "/work/equity-data", title: "Employment First" } });
    expect(reply.outcome).toBe("answered");
    expect(reply.citations).toHaveLength(1);
    expect(askCitationHref(reply.citations[0])).toBe(revisor);
    expect(reply.answer).toContain("256B.4906");
    expect(reply.answer).toMatch(/paragraph \(d\).*annually/i);
    expect(reply.answer).toMatch(/256B\.092 or 256B\.49.*14\(c\).*177\.28.*August 1, 2023/);
    expect(reply.answer).toMatch(/now or paid those wages on that date/);
    expect(reply.answer).toContain("at least 30 calendar days");
    expect(reply.answer).not.toMatch(/DWRS|waiver rate|dashboard/i);
    expect(mocks.search).not.toHaveBeenCalled();
    expect(mocks.retrieve).not.toHaveBeenCalled();
  });

  it.each([
    "Does 256B.4906 cover DWRS cost reporting?",
    "Which providers must report sub-minimum wages in Minnesota?",
    "What's the deadline for HCBS 14c reporting?",
    "Minnesota 14(c) provider reporting requirements",
    "Annual reporting by providers that pay subminimum wages",
  ])("routes policy requests to the Revisor for %s", q => {
    expect(wageReportingAnswer(q)?.citations[0].sourceUrl).toBe(revisor);
  });

  it("addresses fields, privacy and possible consequences only as needed", () => {
    expect(wageReportingAnswer("What data must we submit?", policy)?.answer).toMatch(/race and ethnicity.*private/);
    expect(wageReportingAnswer("What if the report is late?", policy)?.answer).toContain("may delay Medical Assistance reimbursement");
    expect(wageReportingAnswer("When is it due?", policy)?.answer).toContain("commissioner sets the due date");
    const [fields, late] = wageReportingAnswer(policy)!.followUps;
    expect(wageReportingAnswer(fields)?.answer).toContain("disability type");
    expect(wageReportingAnswer(late)?.answer).toContain("may delay Medical Assistance reimbursement");
  });

  it("distinguishes the reporting statute from DWRS and publishes only the sources requested", () => {
    const costs = wageReportingAnswer("Is 256B.4906 about DWRS cost reporting?")!;
    expect(costs.answer).toMatch(/DWRS.*256B\.4914, subdivision 10a/);
    expect(costs.citations.map(askCitationHref)).toEqual([revisor, "https://www.revisor.mn.gov/statutes/cite/256B.4914#stat.256B.4914.10a"]);
    const both = wageReportingAnswer("Which law requires Minnesota 14(c) reporting, and where are the Employment First dashboards?")!;
    expect(both.answer).toContain("county and provider figures");
    expect(both.citations.map(askCitationHref)).toEqual([revisor, expect.stringMatching(/mn\.gov\/dhs\/.*employment-first-data-dashboards\//)]);
    expect(askCitationHref({ ...both.citations[0], sourceUrl: "https://example.com" })).not.toContain("example.com");
  });

  it.each([
    "Where can I compare employment and earnings by county in Employment First? I need the figures.",
    "Find Minnesota annual 14(c) subminimum wage counts by provider.",
    "Download Minnesota’s annual reports of subminimum wages.",
    "14(c) wage reports",
    "Subminimum wages",
    "How do I renew a federal 14(c) certificate?",
    "Who files the federal FLSA 14(c) report?",
    "New topic. Which providers file DWRS cost reports?",
    "What is the deadline for that housing grant?",
    "How does this relate to reasonable accommodation?",
    "How does this page interpret section 256B.4906?",
  ])("leaves other tasks and data lookups to their own sources for %s", q => {
    expect(wageReportingAnswer(q, policy)).toBeUndefined();
  });

  it("gives the live library tool the same authority and no unrelated search results", async () => {
    const result = await runLiveTool("search_one_dhs_library", { query: policy }, { family: null, area: null });
    expect(result.links.map(link => link.href)).toEqual([revisor]);
    expect(result.response.results).toMatchObject([{ page: revisor, summary: expect.stringContaining("annually") }]);
    expect(mocks.retrieve).not.toHaveBeenCalled();
  });
});

describe("source labels for web findings", () => {
  const url = "https://www.dhs.state.mn.us/document.pdf#page=4";
  const text = "The provider agency is the employer in the agency model.";
  const finding = (title: string, pages: { title: string; url: string }[] = []) =>
    findingsFrom(text, [{ title, url, start: 0, end: text.length }], pages)[0];
  it("uses a readable title for the same page or falls back to the publisher", () => {
    expect(finding('<table id="e1">')).toEqual({ title: "www.dhs.state.mn.us", url, text });
    expect(finding("&lt;table id='e1'&gt;", [{ title: "## CFSS models", url }]).title).toBe("CFSS models");
    expect(finding("<th>CFSS &amp; PCA</th>").title).toBe("CFSS & PCA");
    expect(finding("Minnesota Statutes, section 256B.4906").title).toBe("Minnesota Statutes, section 256B.4906");
  });
});

describe("unavailable web sources", () => {
  const retired = "https://mn.gov/olmstead/assets/Minnesota%20Olmstead%20Plan%20-%20September%202026_tcm1143-768001.pdf";
  const target = "https://mn.gov/olmstead/assets/Minnesota%20Olmstead%20Plan%20-%20Plain%20Language%20Version_tcm1143-539438.pdf#page=8";
  const first = "This sentence is supported only by the retired plan.";
  const second = "A different publication supports this separate statement.";

  it.each(["", "#page=75", "?utm_source=openai#page=75", "#:~:text=housing"])("excludes retired document citations including %s", suffix => {
    const reply = googleFindings({
      text: first, chunks: [{ uri: retired + suffix, title: "Old plan" }],
      supports: [{ start: 0, end: first.length, text: first, chunks: [0] }],
    });
    expect(reply.findings).toEqual([]);
    expect(reply.status).toBe("filtered");
  });

  it("keeps each statement with its own source when two links share a line", () => {
    const url = retired + "#page=75";
    const text = first + " ([old](" + url + ")) " + second + " ([new](" + target + "))";
    const reply = openAiFindings({ output: [
      { type: "web_search_call", action: { sources: [{ url, title: "Old plan" }, { url: target, title: "Other plan" }] } },
      { type: "message", content: [{ type: "output_text", text }] },
    ] });
    expect(reply.findings).toEqual([{ url: target, title: "Other plan", text: second }]);
  });

  it("does not reassign a quote to a redirected page", () => {
    const url = "https://mndaily.com/arts-entertainment/aegrocery/02/06/2020/snoadmin/";
    expect(findingsFrom(first, [{ url, title: "Archived article", start: 0, end: first.length }])).toEqual([]);
  });
});
