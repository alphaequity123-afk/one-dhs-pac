import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({ configured: vi.fn(), retrieve: vi.fn(), write: vi.fn(), web: vi.fn(), research: vi.fn() }));
vi.mock("@/lib/ask/openai", () => ({ MODELS: { answer: () => "test", rerank: () => "test" }, aiConfigured: m.configured, respond: vi.fn(), respondStream: m.write }));
vi.mock("@/lib/ask/retrieve", () => ({ retrieve: m.retrieve, graphContext: vi.fn(async () => []), relatedFor: vi.fn(async () => []) }));
vi.mock("@/lib/ask/web-search", async original => ({ ...(await original<typeof import("@/lib/ask/web-search")>()), searchWeb: m.web }));
vi.mock("@/lib/ask/openalex", async original => ({ ...(await original<typeof import("@/lib/ask/openalex")>()), searchResearch: m.research }));
import { ask } from "@/lib/ask/ask";
import { searched } from "@/lib/ask/search-status";

const passage = { passageId: 11, resourceId: 7, slug: "team-learning", title: "Team learning", parentTitle: null, heading: "", content: "Teams learn when people can raise concerns without penalty.", sourceUrl: null };
const finding = { title: "Poverty Guidelines", url: "https://aspe.hhs.gov/poverty-guidelines", text: "The 2026 guideline for a household of four is $33,000." };
const prompt = () => m.write.mock.calls.at(-1)?.[0] as { instructions: string; input: string };
const VERIFY = "What is the current federal poverty guideline for a household of four? Please verify with a current source.";
const RESEARCH = "What does published research say about the effect of interpreter use on health outcomes?";

beforeEach(() => {
  vi.stubEnv("ASK_RESEARCH", "on");
  for (const mock of Object.values(m)) mock.mockReset();
  m.configured.mockReturnValue(true);
  m.retrieve.mockResolvedValue({ passages: [passage], timings: {} });
  m.web.mockResolvedValue(searched([], "no_results"));
  m.research.mockResolvedValue(searched([], "no_results"));
  m.write.mockResolvedValue("People speak up more when concerns carry no penalty [1].");
});
afterEach(() => vi.unstubAllEnvs());

describe("Ask reports how its outside searches went", () => {
  it("puts the web status and the retry in the timings, and has the answer say the check did not happen", async () => {
    m.web.mockResolvedValue(searched([], "not_reachable", true));
    const result = await ask(VERIFY);
    expect(result.timings).toMatchObject({ web_requested: 1, web_sources: 0, web_status: "not_reachable", web_retried: 1, research_status: "not_requested" });
    expect(prompt().instructions).toContain("I could not complete a web search for this just now");
    expect(prompt().instructions).toContain("Do not claim that current facts were verified");
  });
  it("says a search that ran found nothing it could cite", async () => {
    m.web.mockResolvedValue(searched([], "filtered"));
    const result = await ask(VERIFY);
    expect(result.timings).toMatchObject({ web_status: "filtered", web_retried: 0 });
    expect(prompt().instructions).toContain("A web search for this did not return a source I could cite");
  });
  it("reports sources found as ok and gives no such sentence", async () => {
    m.web.mockResolvedValue(searched([finding], "ok"));
    m.write.mockResolvedValue("The guideline is $33,000 [2].");
    const result = await ask(VERIFY);
    expect(result.timings).toMatchObject({ web_status: "ok", web_sources: 1 });
    expect(prompt().instructions).not.toContain("could not complete a web search");
    expect(result.citations.map(c => c.slug)).toContain("web-1");
  });
  it("does not add the sentence when the person did not ask for an outside check", async () => {
    await ask("How can I open a team meeting so quieter people speak?");
    expect(prompt().instructions).toContain("Do not claim that current facts were verified");
    expect(prompt().instructions).not.toContain("Begin the answer with this one sentence");
  });
  it("tells a research search that could not run from one that found no studies", async () => {
    m.research.mockResolvedValue(searched([], "not_reachable"));
    let result = await ask(RESEARCH);
    expect(result.timings).toMatchObject({ research_requested: 1, research_sources: 0, research_status: "not_reachable" });
    expect(prompt().instructions).toContain("I could not search published research just now");
    expect(prompt().instructions).toContain("Do not say or imply that studies were checked");
    m.research.mockResolvedValue(searched([], "no_results"));
    result = await ask(RESEARCH);
    expect(result.timings).toMatchObject({ research_status: "no_results" });
    expect(prompt().instructions).toContain("A search of published research did not return studies I could cite");
  });
  it("reads a search that outlasted the wait as a timeout", async () => {
    vi.stubEnv("ASK_WEB_WAIT_MS", "20");
    m.web.mockReturnValue(new Promise(() => {}));
    const result = await ask(VERIFY);
    expect(result.timings).toMatchObject({ web_status: "timeout", web_sources: 0 });
  });
  it("marks a search that was not called for, and one that cannot run without the answer service", async () => {
    let result = await ask("Summarize this lesson for me", [], undefined, { screen: { path: "/r/example", title: "Example lesson" } });
    expect(result.timings).toMatchObject({ web_requested: 0, web_status: "not_requested", research_status: "not_requested" });
    m.configured.mockReturnValue(false);
    result = await ask(VERIFY);
    expect(result.timings).toMatchObject({ web_status: "not_requested" });
    expect(m.web).not.toHaveBeenCalled();
  });
});
