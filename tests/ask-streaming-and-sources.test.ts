/**
 * Ask pressure-test findings of December 21, 2026, checked with a mocked writer (no model is called):
 * 1. the answer appears as it is written, a checked sentence at a time, for policy answers too;
 * 2. one source is listed once, and the citation numbers still match;
 * 3. "What are the six ADSA goals?" cites the goals page itself;
 * 4. a team-kit question gets the same grounding fresh and as a follow-up;
 * 6. a team-kit answer has a source for what it says about the kits.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const services = vi.hoisted(() => ({ writer: vi.fn(), retrieve: vi.fn(), web: vi.fn() }));
vi.mock("@/lib/db", () => ({ databaseConfigured: () => true, sql: vi.fn() }));
vi.mock("@/lib/ask/openai", () => ({
  MODELS: { answer: () => "test", rerank: () => "test" },
  aiConfigured: () => true, respondStream: services.writer, respond: vi.fn(),
}));
vi.mock("@/lib/ask/retrieve", () => ({ retrieve: services.retrieve, graphContext: vi.fn(async () => []), relatedFor: vi.fn(async () => []) }));
vi.mock("@/lib/ask/web-search", async original => ({ ...(await original<typeof import("@/lib/ask/web-search")>()), searchWeb: services.web }));
import { ask, type AskProgress } from "@/lib/ask/ask";
import { checkedStream, settledLength, type StreamedEvent } from "@/lib/ask/checked-stream";
import { checkCitations, mergeSameSources, type EvidencePassage } from "@/lib/ask/compose";
import { sitePagePassages } from "@/lib/ask/site-pages";
import { askCitationHref } from "@/lib/ask/citation-href";
import { canonicalHref } from "@/lib/ask/canonical-sources";

const reading = (n: number, slug = `source-${n}`, title = `Source ${n}`) => ({ passageId: n, resourceId: `r${n}`, slug, title, heading: "", parentTitle: null, sourceUrl: null, content: `Guidance ${n} about planning with the people affected.`, score: 1, keywordRank: 1, semanticRank: null, kind: "reading", tier: null, collection: null });

/** A writer that hands over its reply a few characters at a time, yielding between pieces as a real stream does. */
function streamingWriter(reply: string, log?: string[]) {
  return async ({ onDelta }: { onDelta?: (text: string) => void }) => {
    for (const piece of reply.match(/[\s\S]{1,6}/g)!) { onDelta?.(piece); await new Promise(resolve => setTimeout(resolve, 0)); }
    log?.push("writer finished");
    return reply;
  };
}

/** The page's view of the answer: words after the last "start over", and every state it passed through. */
function page() {
  const events: Array<AskProgress | StreamedEvent> = [];
  let text = "";
  const states: string[] = [];
  const onProgress = (event: AskProgress) => {
    events.push(event);
    if (event.type === "restart") text = "";
    if (event.type === "text") { text += event.delta; states.push(text); }
  };
  return { events, onProgress, text: () => text, states };
}

beforeEach(() => {
  vi.clearAllMocks(); vi.unstubAllEnvs();
  vi.stubEnv("PAC_UNIT", "dsd");
  services.retrieve.mockResolvedValue({ passages: Array.from({ length: 8 }, (_, i) => reading(i + 1)), timings: { embedding_ms: 1, retrieval_db_ms: 1 } });
  services.web.mockResolvedValue([]);
});

describe("words on the screen as they are written, each sentence checked first", () => {
  it("settles at the end of a sentence and its citations, or of a line, and stops at the suggested questions", () => {
    expect(settledLength("One sentence. Another is still")).toBe("One sentence. ".length);
    expect(settledLength("One sentence.[1] [2] Next")).toBe("One sentence.[1] [2] ".length);
    // A citation that may still follow a sentence is waited for.
    expect(settledLength("One sentence. [")).toBe(0);
    expect(settledLength("- a list item\n- another")).toBe("- a list item\n".length);
    expect(settledLength("Answer. Done.\n\nQuestions to explore next:\n- How can I")).toBe("Answer. Done.\n\n".length);
    expect(settledLength("3.5 percent is a figure")).toBe(0);
  });

  it("adds only new words while earlier ones stand, and starts over when a check changes what was shown", () => {
    const sent: StreamedEvent[] = [];
    let changed = false;
    const sink = checkedStream(event => sent.push(event), settled => (changed ? settled.replace("First", "Checked") : settled).trim());
    sink({ type: "text", delta: "First sentence. Sec" });
    sink({ type: "text", delta: "ond sentence. Third" });
    expect(sent).toEqual([{ type: "text", delta: "First sentence." }, { type: "text", delta: " Second sentence." }]);
    changed = true;
    sink({ type: "text", delta: " sentence. Fourth" });
    expect(sent.slice(2)).toEqual([{ type: "restart" }, { type: "text", delta: "Checked sentence. Second sentence. Third sentence." }]);
    sink.finish("Checked sentence. Second sentence. Third sentence. Last.");
    expect(sent.at(-1)).toEqual({ type: "text", delta: " Last." });
  });

  it("streams a policy answer before the writer finishes, never shows a figure no source gives, and ends on the checked answer", async () => {
    const log: string[] = [];
    const reply = "A yearlong change a director approves needs the DHS Equity Analysis, an Equity Scan or a customized tool. [1] Plan who will be affected before the decision is settled. [2] Budget $4,500 for interpreters this year. [2] Then review the effects with the people affected. [2]\n\nQuestions to explore next:\n- Who can approve this change?";
    services.writer.mockImplementation(streamingWriter(reply, log));
    const view = page();
    const onProgress = (event: AskProgress) => { if (event.type === "text" && !log.includes("first words")) log.push("first words"); view.onProgress(event); };
    const result = await ask("A director will approve a yearlong service change. What needs to accompany the proposal?", [], onProgress);
    // The first words reached the page while the writer was still writing.
    expect(log).toEqual(["first words", "writer finished"]);
    expect(view.states.length).toBeGreaterThan(2);
    // A figure no source states is never on the screen, at any moment.
    for (const state of view.states) expect(state).not.toContain("4,500");
    expect(view.text()).toBe(result.answer);
    expect(result.answer).not.toContain("Questions to explore next");
    expect(result.followUps).toEqual(["Who can approve this change?"]);
  });

  it("tells the page where the answer is before the first words, and nothing before then is answer text", async () => {
    services.writer.mockImplementation(streamingWriter("Start with the people affected. [1]"));
    const view = page();
    await ask("How can I include people affected while drafting a change?", [], view.onProgress);
    const firstText = view.events.findIndex(event => event.type === "text");
    expect(view.events.slice(0, firstText).every(event => event.type === "stage")).toBe(true);
    expect(view.events.slice(0, firstText).map(event => (event as { stage: string }).stage)).toContain("writing");
  });
});

describe("one source is listed once", () => {
  const toolkit = (n: number): EvidencePassage => ({ n, passageId: 100 + n, slug: "dhs-equity-analysis-toolkit", title: "DHS Equity Analysis Toolkit", parentTitle: null, heading: "", content: `Part ${n} of the toolkit.`, sourceUrl: "https://mn.gov/oeoa/resources/equity-analysis-toolkit/" });
  const policy = (page: number, n: number): EvidencePassage => ({ n, passageId: null, slug: "department-of-human-services-equity-policy-policy-summary", title: "DHS Equity Policy", parentTitle: null, heading: "", content: `Page ${page}.`, sourceUrl: `https://mn.gov/dhs/assets/equity-policy_tcm1053-646921.pdf#page=${page}` });

  it("gives four passages of the toolkit one number, and every marker still points at the right source", () => {
    const checked = checkCitations("It examines a decision.[1][2] It is required.[5] Use it early.[3] It does not replace other processes.[4][1]", [toolkit(1), toolkit(2), toolkit(3), toolkit(4), policy(3, 5)]);
    expect(checked.citations.map(c => [c.n, c.title])).toEqual([[1, "DHS Equity Analysis Toolkit"], [2, "DHS Equity Policy"]]);
    expect(checked.text).toBe("It examines a decision.[1] It is required.[2] Use it early.[1] It does not replace other processes.[1]");
  });

  it("keeps the policy's pages apart, since each opens a different page", () => {
    const checked = checkCitations("A duty.[1] An adviser.[2]", [policy(3, 1), policy(4, 2)]);
    expect(checked.citations).toHaveLength(2);
  });

  it("merges the fallbacks' sources the same way, and leaves a clean list alone", () => {
    const cites = [1, 2, 3].map(n => ({ n, slug: "a", title: "A", parentTitle: null, sourceUrl: null, excerpt: "" }));
    expect(mergeSameSources("One [1]\n\nTwo [2]\n\nThree [3]", cites)).toEqual({ answer: "One [1]\n\nTwo [1]\n\nThree [1]", citations: [cites[0]] });
    const clean = [{ n: 1, slug: "a", title: "A", parentTitle: null, sourceUrl: null }, { n: 2, slug: "b", title: "B", parentTitle: null, sourceUrl: null }];
    expect(mergeSameSources("x [1][2]", clean)).toEqual({ answer: "x [1][2]", citations: clean });
  });

  it("lists a resource once in a finished answer", async () => {
    services.retrieve.mockResolvedValue({ passages: [1, 2, 3, 4].map(n => ({ ...reading(n, "dhs-equity-analysis-toolkit", "DHS Equity Analysis Toolkit"), sourceUrl: "https://mn.gov/oeoa/resources/equity-analysis-toolkit/" })) });
    services.writer.mockImplementation(streamingWriter("It is a structured method.[1][2] It asks who benefits.[3] Use it while choices are open.[4]"));
    const result = await ask("How do teams use a structured method for a decision?", [], page().onProgress);
    expect(result.citations.map(c => c.title)).toEqual(["DHS Equity Analysis Toolkit"]);
    expect(result.answer).toBe("It is a structured method.[1] It asks who benefits.[1] Use it while choices are open.[1]");
  });
});

describe("the application's own pages as sources", () => {
  it.each(["dsd", "dhs"] as const)("answers the six ADSA goals from the goals page on %s, without waiting for the web", async unit => {
    vi.stubEnv("PAC_UNIT", unit);
    services.retrieve.mockResolvedValue({ passages: [reading(9, "putting-three-adsa-equity-goals-into-practice", "Putting Three ADSA Equity Goals into Practice")] });
    services.writer.mockImplementation(streamingWriter("The six goals are Eliminate Disparities, Community Engagement, Hiring and Retention, Learning and Development, Contracts and Procurement, and Communication and Accessibility. [1]"));
    const result = await ask("What are the six ADSA goals?", [], page().onProgress);
    const prompt = services.writer.mock.calls[0][0] as { input: string; instructions: string };
    expect(prompt.input).toMatch(/\[1\] (?:Six equity goals and work plan|ADSA’s six equity goals)/);
    for (const goal of ["Eliminate Disparities", "Community Engagement", "Hiring and Retention", "Learning and Development", "Contracts and Procurement", "Communication and Accessibility"]) expect(prompt.input).toContain(goal);
    expect(prompt.instructions).toContain("describes a page of this application");
    expect(result.citations[0]).toMatchObject({ slug: "site-adsa-equity-goals", title: unit === "dsd" ? "Six equity goals and work plan" : "ADSA’s six equity goals" });
    expect(askCitationHref(result.citations[0])).toBe("/learn/equity-toolkit/goals");
    expect(result.timings.web_requested).toBe(0);
    expect(services.web).not.toHaveBeenCalled();
  });

  it("presents the goals as ADSA's, not as department-wide requirements", () => {
    const [dhs] = sitePagePassages("What are ADSA's equity goals?", "dhs");
    expect(dhs.content).toContain("not department-wide DHS goals");
    const [dsd] = sitePagePassages("Tell me about the six goals", "dsd");
    expect(dsd.content).toContain("not an agency-wide requirement to choose three goals");
    expect(canonicalHref(dsd.slug)).toBe("/learn/equity-toolkit/goals");
  });

  it("still searches the web when the person asks for current information about an application page", async () => {
    services.writer.mockImplementation(streamingWriter("The goals are listed on the page. [1]"));
    await ask("What is the latest news on the ADSA equity goals?", [], page().onProgress);
    expect(services.web).toHaveBeenCalled();
  });

  it.each(["dsd", "dhs"] as const)("grounds a team-kit question the same way fresh and as a follow-up on %s", async unit => {
    vi.stubEnv("PAC_UNIT", unit);
    services.retrieve.mockResolvedValue({ passages: [reading(3, "team-climate-action-plan-template", "Team climate action plan template")] });
    services.writer.mockImplementation(streamingWriter("Pick a kit, read the situation aloud, and let people choose on their own first. [1]"));
    const question = "How can a supervisor use a team kit?";
    const fresh = await ask(question, [], page().onProgress);
    const followUp = await ask(question, [{ question: "What is the Equity Analysis Toolkit?", answer: "A structured method for examining a decision. [1]" }], page().onProgress);
    for (const call of services.writer.mock.calls) {
      const prompt = call[0] as { input: string; instructions: string };
      expect(prompt.input).toContain("[1] Team discussion kits");
      expect(prompt.input).toContain("20-minute conversation for a team meeting");
      expect(prompt.instructions).toContain("do not say the sources do not establish what that page is");
    }
    for (const result of [fresh, followUp]) {
      expect(result.citations[0]).toMatchObject({ slug: "site-team-discussion-kits", title: "Team discussion kits" });
      expect(askCitationHref(result.citations[0])).toBe("/learn/leadership/team-kits");
      expect(result.timings.uncited_sentences).toBe(0);
    }
  });

  it("names every kit and keeps the kits voluntary and free of case details", () => {
    const [kits] = sitePagePassages("What is a discussion kit?", "dhs");
    expect(kits.pinned).toBe(true);
    expect(kits.content).toContain("Keep the discussion voluntary");
    expect(kits.content).toMatch(/one kit for each leadership style: [A-Z]/);
    expect(sitePagePassages("How do I plan a team meeting?", "dhs")).toEqual([]);
  });
});
