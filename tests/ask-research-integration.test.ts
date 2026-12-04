import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({ configured: vi.fn(), retrieve: vi.fn(), write: vi.fn(), web: vi.fn(), research: vi.fn() }));
vi.mock("@/lib/ask/openai", () => ({ MODELS: { answer: () => "test", rerank: () => "test" }, aiConfigured: m.configured, respond: vi.fn(), respondStream: m.write }));
vi.mock("@/lib/ask/retrieve", () => ({ retrieve: m.retrieve, graphContext: vi.fn(async () => []), relatedFor: vi.fn(async () => []) }));
vi.mock("@/lib/ask/web-search", async original => ({ ...(await original<typeof import("@/lib/ask/web-search")>()), searchWeb: m.web }));
vi.mock("@/lib/ask/openalex", async original => ({ ...(await original<typeof import("@/lib/ask/openalex")>()), searchResearch: m.research }));
import { ask } from "@/lib/ask/ask";
import { askCitationHref } from "@/lib/ask/citation-href";

const passage = { passageId: 11, resourceId: 7, slug: "team-learning", title: "Team learning", parentTitle: null, heading: "", content: "Teams learn when people can raise concerns without penalty.", sourceUrl: null };
const study = { id: "https://openalex.org/W1", title: "Psychological safety and learning behavior in work teams", authors: ["Amy Edmondson"], year: 1999, source: "Administrative Science Quarterly", type: "article", doi: "https://doi.org/10.2307/2666999", url: "https://doi.org/10.2307/2666999", openAccessUrl: "https://example.org/free.pdf", citedBy: 9000, abstract: "A study of 51 work teams in a manufacturing company found that team psychological safety is associated with learning behavior." };
const prompt = () => m.write.mock.calls.at(-1)?.[0] as { instructions: string; input: string };

beforeEach(() => {
  vi.stubEnv("ASK_RESEARCH", "on");
  for (const mock of Object.values(m)) mock.mockReset();
  m.configured.mockReturnValue(true);
  m.retrieve.mockResolvedValue({ passages: [passage], timings: {} });
  m.web.mockResolvedValue([]);
  m.research.mockResolvedValue([study]);
  m.write.mockResolvedValue("People speak up more when concerns carry no penalty [1]. Based on its abstract, one study of work teams found psychological safety associated with learning behavior [2].");
});
afterEach(() => vi.unstubAllEnvs());

describe("Ask adds published research when the person asks for it", () => {
  it("gives the writer the study as a labelled source and returns a DOI citation", async () => {
    const result = await ask("What does the research say about psychological safety in teams?");
    expect(m.research).toHaveBeenCalledTimes(1);
    expect(m.research.mock.calls[0][0]).toBe("psychological safety teams");
    expect(prompt().input).toContain("Research: Psychological safety and learning behavior in work teams");
    expect(prompt().input).toContain("Abstract (the full paper was not read)");
    expect(prompt().instructions).toContain("Only the abstract of each study was read");
    expect(prompt().instructions).toContain("it never overrides a requirement");
    expect(result.citations.map(c => c.slug)).toEqual(["team-learning", "research-1"]);
    expect(askCitationHref(result.citations[1])).toBe("https://doi.org/10.2307/2666999");
    expect(result.citations[1]).toMatchObject({ parentTitle: "Amy Edmondson (1999). Administrative Science Quarterly", openAccessUrl: "https://example.org/free.pdf" });
    expect(result.timings).toMatchObject({ research_requested: 1, research_sources: 1 });
  });
  it("numbers research after library and web sources", async () => {
    m.web.mockResolvedValue([{ title: "Team guidance", url: "https://www.opm.gov/teams", text: "Agencies are encouraged to review team practices each year." }]);
    m.write.mockResolvedValue("Concerns need no penalty [1]. Agencies review practices yearly [2]. One study links safety and learning [3].");
    const result = await ask("What does the research say about psychological safety in teams?");
    expect(result.citations.map(c => c.slug)).toEqual(["team-learning", "web-1", "research-1"]);
  });
  it("answers from research alone when the library and the web have nothing", async () => {
    m.retrieve.mockResolvedValue({ passages: [], timings: {} });
    m.write.mockResolvedValue("Based on its abstract, one study found an association [1].");
    const result = await ask("What does the research say about psychological safety in teams?");
    expect(result.citations.map(c => c.slug)).toEqual(["research-1"]);
  });
  it("does not query research for ordinary, policy or procedure questions", async () => {
    for (const question of ["How do I request an interpreter for a meeting?", "What evidence do I need to submit for an appeal?", "Help me plan a difficult conversation with my team"]) await ask(question);
    expect(m.research).not.toHaveBeenCalled();
    expect(prompt().instructions).not.toContain('"Research:"');
  });
  it("keeps the reviewed DHS policy on its own when the question is about a policy requirement", async () => {
    m.write.mockResolvedValue("The policy sets the conditions.");
    await ask("What does the DHS Equity Policy require for an equity analysis, and what does research say about it?");
    expect(m.research).not.toHaveBeenCalled();
  });
  it("never sends an attachment, the page text or a name to the research index", async () => {
    await ask("What does the research say about this?", [], undefined, { attachment: { title: "notes.txt", text: "Confidential notes about Jordan Rivera and peer support." } });
    expect(m.research).not.toHaveBeenCalled();
    await ask("My colleague Jordan Rivera (jordan.rivera@state.mn.us) is struggling. What does the research say about peer support at work?", [], undefined, { screen: { path: "/r/example", title: "Secret Page Title", text: "Page text about confidential staffing plans." } });
    const sent = m.research.mock.calls.at(-1)?.[0] as string;
    expect(sent).toBe("peer support work");
    expect(JSON.stringify(m.research.mock.calls)).not.toMatch(/jordan|rivera|secret|confidential|staffing|state\.mn/i);
  });
  it("still answers, without claiming research, when the search returns nothing or fails", async () => {
    m.write.mockResolvedValue("Concerns need no penalty [1].");
    m.research.mockResolvedValue([]);
    let result = await ask("What does the research say about psychological safety in teams?");
    expect(result.outcome).toBe("answered");
    expect(prompt().instructions).toContain("Do not say or imply that studies were checked");
    expect(prompt().instructions).not.toContain('"Research:"');
    m.research.mockRejectedValue(new Error("boom"));
    result = await ask("What does the research say about psychological safety in teams?");
    expect(result.citations.map(c => c.slug)).toEqual(["team-learning"]);
  });
  it("does not hold the answer for a slow research search", async () => {
    vi.stubEnv("ASK_RESEARCH_WAIT_MS", "40");
    m.research.mockImplementation(() => new Promise(resolve => setTimeout(() => resolve([study]), 2000)));
    m.write.mockResolvedValue("Concerns need no penalty [1].");
    const started = Date.now();
    const result = await ask("What does the research say about psychological safety in teams?");
    expect(Date.now() - started).toBeLessThan(1500);
    expect(result.timings.research_sources).toBe(0);
  });
  it("respects the switch that turns research off, and needs the answer service", async () => {
    vi.stubEnv("ASK_RESEARCH", "off");
    await ask("What does the research say about psychological safety in teams?");
    vi.stubEnv("ASK_RESEARCH", "on");
    m.configured.mockReturnValue(false);
    await ask("What does the research say about psychological safety in teams?");
    expect(m.research).not.toHaveBeenCalled();
  });
});
