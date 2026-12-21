/**
 * Ask: every stage is bounded and visible. A skipped stage is recorded in the timings and in one log line, the page
 * is told in plain words where the answer is, and the wait for the web is shorter when the library already answers.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const services = vi.hoisted(() => ({
  writer: vi.fn(), retrieve: vi.fn(), graph: vi.fn(), related: vi.fn(), web: vi.fn(),
}));
vi.mock("@/lib/db", () => ({ databaseConfigured: () => true, sql: vi.fn() }));
vi.mock("@/lib/ask/openai", () => ({
  MODELS: { answer: () => "test", rerank: () => "test" },
  aiConfigured: () => true, respondStream: services.writer, respond: vi.fn(),
}));
vi.mock("@/lib/ask/retrieve", () => ({ retrieve: services.retrieve, graphContext: services.graph, relatedFor: services.related }));
vi.mock("@/lib/ask/web-search", () => ({ searchWeb: services.web, webQuestion: (q: string) => q }));
import { POST } from "../app/api/ask/route";
import { bounded, failureOutcome, recordStage, webWaitMs, SETTLED_WEB_WAIT_MS } from "../lib/ask/stage-bounds";
import { stageMessage } from "../lib/ask/stage-messages";
import { asksForCurrentOrOutside, shouldSearchWeb } from "../lib/ask/search-policy";
import { interactiveDbTimeoutMs, inInteractiveDb, isStatementTimeout, withInteractiveDb } from "../lib/db-interactive";
import { readFileSync } from "node:fs";

const passage = (n: number) => ({ passageId: n, resourceId: `r${n}`, slug: `source-${n}`, title: `Source ${n}`, heading: "Practice", parentTitle: null, sourceUrl: null, content: `Guidance ${n} for planning a community meeting with interpreters.` });
const never = <T,>() => new Promise<T>(() => {});

async function askStream(question: string) {
  const response = await POST(new Request("http://test.local/api/ask", {
    method: "POST", headers: { "content-type": "application/json", accept: "application/x-ndjson" }, body: JSON.stringify({ question }),
  }));
  expect(response.status).toBe(200);
  const events = (await response.text()).trim().split("\n").map(line => JSON.parse(line));
  return { events, done: events.at(-1), stages: events.filter(e => e.type === "stage").map(e => e.stage) };
}

let warnings: Array<Record<string, unknown>>;
beforeEach(() => {
  vi.clearAllMocks(); vi.unstubAllEnvs();
  vi.stubEnv("PAC_UNIT", "dhs");
  services.retrieve.mockResolvedValue({ passages: Array.from({ length: 10 }, (_, i) => passage(i + 1)), timings: { embedding_ms: 1, retrieval_db_ms: 2 } });
  services.graph.mockResolvedValue([]);
  services.related.mockResolvedValue([]);
  services.web.mockResolvedValue([]);
  services.writer.mockImplementation(async ({ onDelta }: { onDelta?: (text: string) => void }) => { onDelta?.("Plan the meeting with the interpreter first. [1]"); return "Plan the meeting with the interpreter first. [1]"; });
  warnings = [];
  vi.spyOn(console, "warn").mockImplementation((line: unknown) => { try { warnings.push(JSON.parse(String(line))); } catch { /* not a structured line */ } });
  vi.spyOn(console, "info").mockImplementation(() => {});
});

describe("progress while a person waits", () => {
  it("tells the page each stage before the first word, in order", async () => {
    services.web.mockResolvedValue([{ url: "https://mn.gov/dhs/x", title: "DHS", text: "A current public page about interpreter scheduling for meetings." }]);
    const { events, stages, done } = await askStream("How do I plan a community meeting with interpreters?");
    expect(stages[0]).toBe("library");
    expect(stages.at(-1)).toBe("writing");
    const firstText = events.findIndex(e => e.type === "text");
    expect(events.findIndex(e => e.type === "stage" && e.stage === "writing")).toBeLessThan(firstText);
    expect(done.type).toBe("done");
    expect(done.answer).toContain("Plan the meeting");
  });

  it("says each stage in plain words and ignores a stage it does not know", () => {
    expect(stageMessage("library")).toBe("Searching the program library…");
    expect(stageMessage("sources")).toBe("Checking current sources…");
    expect(stageMessage("writing")).toBe("Writing the answer…");
    expect(stageMessage("something-new")).toBeNull();
    expect(stageMessage(undefined)).toBeNull();
    expect(stageMessage("constructor")).toBeNull();
  });

  it("shows the stage through the Ask box's existing status line, with no new styling", () => {
    const form = readFileSync(new URL("../components/ask-form.tsx", import.meta.url), "utf8");
    expect(form).toContain('else if (event.type === "stage") { const message = stageMessage(event.stage); if (message) setStatus(message); }');
    expect(form).toContain('<span className="ask-sr" role="status" aria-live="polite" aria-atomic="true">{status}</span>');
    expect(form).toContain('<p className="ask-thinking">{status || "Thinking…"}</p>');
  });
});

describe("a stage that is skipped is recorded", () => {
  it("records a library search the database stopped, logs one line and still answers", async () => {
    services.retrieve.mockRejectedValue(Object.assign(new Error("canceling statement due to statement timeout"), { code: "57014" }));
    const { done } = await askStream("How do I plan a community meeting with interpreters?");
    expect(done.type).toBe("done");
    expect(done.answer).toContain("Plan the meeting");
    expect(done.timings.search_timed_out).toBe(1);
    expect(done.timings.search_failed).toBeUndefined();
    expect(warnings.filter(w => w.event === "ask_stage_skipped" && w.stage === "search")).toEqual([expect.objectContaining({ outcome: "timeout" })]);
  });

  it("records a library search that failed for another reason", async () => {
    services.retrieve.mockRejectedValue(new Error("connection refused"));
    const { done } = await askStream("How do I plan a community meeting with interpreters?");
    expect(done.timings.search_failed).toBe(1);
    expect(done.timings.search_timed_out).toBeUndefined();
  });

  it("records the knowledge graph and related resources when they run out of time or fail", async () => {
    services.graph.mockReturnValue(never());
    services.related.mockRejectedValue(new Error("relation missing"));
    const { done } = await askStream("How do I plan a community meeting with interpreters?");
    expect(done.timings.graph_timed_out).toBe(1);
    expect(done.timings.graph_ms).toBeGreaterThanOrEqual(590);
    expect(done.timings.graph_ms).toBeLessThan(2000);
    expect(done.timings.related_failed).toBe(1);
    expect(warnings.map(w => `${w.stage}:${w.outcome}`)).toEqual(expect.arrayContaining(["graph:timeout", "related:failed"]));
    expect(done.answer).toContain("Plan the meeting");
  });

  it("records nothing when every stage finishes", async () => {
    const { done } = await askStream("How do I plan a community meeting with interpreters?");
    for (const key of Object.keys(done.timings)) expect(key).not.toMatch(/_(timed_out|failed)$/);
    expect(warnings.filter(w => w.event === "ask_stage_skipped")).toHaveLength(0);
  });

  it("never logs the question or the answer", async () => {
    services.retrieve.mockRejectedValue(new Error("connection refused"));
    services.graph.mockReturnValue(never());
    await askStream("How do I plan a community meeting with interpreters for the Olmsted office?");
    expect(JSON.stringify(warnings)).not.toMatch(/Olmsted|interpreters|Plan the meeting/);
  });

  it("names the build in the timings", async () => {
    vi.stubEnv("K_REVISION", "one-dsd-2027-00042-abc");
    const { done } = await askStream("How do I plan a community meeting with interpreters?");
    expect(done.timings.build).toBe("one-dsd-2027-00042-abc");
  });
});

describe("how long the answer waits for the web", () => {
  it("does not wait the full allowance when the library already answers and the web was not asked for", async () => {
    vi.stubEnv("ASK_WEB_WAIT_MS", "3000");
    services.web.mockReturnValue(never());
    const started = Date.now();
    const { done, stages } = await askStream("How do I plan a community meeting with interpreters?");
    expect(Date.now() - started).toBeLessThan(6000);
    expect(done.timings.web_wait_ms).toBe(3000);
    expect(done.timings.web_timed_out).toBe(1);
    expect(done.timings.web_sources).toBe(0);
    expect(stages).toContain("sources");
  }, 15_000);

  it("uses the shorter wait for a settled question and the full wait for an explicit or thinly covered one", () => {
    const base = { configuredMs: 8000, requested: true, enoughPassages: 8 };
    expect(webWaitMs({ ...base, explicit: false, libraryPassages: 10 })).toBe(SETTLED_WEB_WAIT_MS);
    expect(webWaitMs({ ...base, explicit: true, libraryPassages: 10 })).toBe(8000);
    expect(webWaitMs({ ...base, explicit: false, libraryPassages: 3 })).toBe(8000);
    expect(webWaitMs({ ...base, explicit: false, libraryPassages: 0 })).toBe(8000);
    expect(webWaitMs({ ...base, requested: false, explicit: true, libraryPassages: 0 })).toBe(0);
    // A shorter configured allowance is never lengthened, and zero still turns the wait off.
    expect(webWaitMs({ ...base, configuredMs: 2000, explicit: false, libraryPassages: 10 })).toBe(2000);
    expect(webWaitMs({ ...base, configuredMs: 0, explicit: true, libraryPassages: 0 })).toBe(0);
    expect(SETTLED_WEB_WAIT_MS).toBeGreaterThanOrEqual(4400);
  });

  it("treats a request for current or outside information as explicit, and keeps the search rules as they were", () => {
    for (const q of ["What is the latest eligibility rule?", "Verify the current funding amount", "Look up the statute", "Search outside sources on interpreters"]) {
      expect(asksForCurrentOrOutside(q)).toBe(true);
      expect(shouldSearchWeb(q)).toBe(true);
    }
    expect(asksForCurrentOrOutside("How do I plan a community meeting with interpreters?")).toBe(false);
    expect(shouldSearchWeb("How do I plan a community meeting with interpreters?")).toBe(true);
    // Source-only requests stay web-free: an attachment, the culture navigator, and "this page" questions.
    expect(shouldSearchWeb("Review this", { attachment: true })).toBe(false);
    expect(shouldSearchWeb("How should I respond?", { pagePath: "/culture-navigator" })).toBe(false);
    expect(shouldSearchWeb("Summarize this page", { pagePath: "/r/community-hmong" })).toBe(false);
    expect(shouldSearchWeb("Verify the latest rule", { attachment: true })).toBe(false);
  });

  it("waits the full allowance when the person asked for current information", async () => {
    vi.stubEnv("ASK_WEB_WAIT_MS", "700");
    services.web.mockImplementation(() => new Promise(resolve => setTimeout(() => resolve([{ url: "https://mn.gov/dhs/x", title: "DHS", text: "A current public page about interpreter scheduling for meetings." }]), 300)));
    const { done } = await askStream("What is the latest guidance on interpreters at community meetings?");
    expect(done.timings.web_wait_ms).toBe(700);
    expect(done.timings.web_sources).toBe(1);
    expect(done.timings.web_timed_out).toBeUndefined();
  });

  it("does not call the web at all for an attached document", async () => {
    const response = await POST(new Request("http://test.local/api/ask", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ question: "Review this for plain language", attachment: { title: "notes.txt", text: "Meeting notes about interpreters." } }) }));
    const body = await response.json();
    expect(services.web).not.toHaveBeenCalled();
    expect(body.timings.web_requested).toBe(0);
    expect(body.timings.web_wait_ms).toBe(0);
    expect(body.timings.web_timed_out).toBeUndefined();
  });
});

describe("the building blocks", () => {
  it("bounded() reports finished, out of time and failed", async () => {
    expect(await bounded(Promise.resolve(5), 50, 0)).toEqual({ value: 5, outcome: "ok" });
    expect(await bounded(never<number>(), 20, -1)).toEqual({ value: -1, outcome: "timeout" });
    const failed = await bounded(Promise.reject(new Error("no")), 50, -1);
    expect(failed).toMatchObject({ value: -1, outcome: "failed" });
    expect((await bounded(Promise.reject(Object.assign(new Error("stopped"), { code: "57014" })), 50, -1)).outcome).toBe("timeout");
    // A finished result wins even with no time left.
    expect((await bounded(Promise.resolve("x"), -5, "late")).value).toBe("x");
  });

  it("recordStage() writes numbers only and one line", () => {
    const timings: Record<string, number> = {};
    recordStage(timings, "web", "ok", 10);
    expect(timings).toEqual({});
    recordStage(timings, "web", "timeout", 5012.4);
    recordStage(timings, "research", "failed", 12, new Error("x".repeat(500)));
    expect(timings).toEqual({ web_timed_out: 1, research_failed: 1 });
    expect(warnings).toHaveLength(2);
    expect(warnings[0]).toEqual({ event: "ask_stage_skipped", stage: "web", outcome: "timeout", ms: 5012 });
    expect(String(warnings[1].error).length).toBeLessThanOrEqual(200);
  });

  it("recognizes a statement the database stopped", () => {
    expect(isStatementTimeout({ code: "57014" })).toBe(true);
    expect(isStatementTimeout(new Error("timeout"))).toBe(false);
    expect(isStatementTimeout(null)).toBe(false);
    expect(failureOutcome({ code: "57014" })).toBe("timeout");
    expect(failureOutcome(new Error("x"))).toBe("failed");
  });

  it("marks work a person is waiting on, and reads the limit from the environment", async () => {
    expect(inInteractiveDb()).toBe(false);
    expect(await withInteractiveDb(async () => { await Promise.resolve(); return inInteractiveDb(); })).toBe(true);
    expect(inInteractiveDb()).toBe(false);
    expect(interactiveDbTimeoutMs()).toBe(10_000);
    vi.stubEnv("ASK_DB_TIMEOUT_MS", "6000"); expect(interactiveDbTimeoutMs()).toBe(6000);
    vi.stubEnv("ASK_DB_TIMEOUT_MS", "0"); expect(interactiveDbTimeoutMs()).toBe(0);
    vi.stubEnv("ASK_DB_TIMEOUT_MS", "nonsense"); expect(interactiveDbTimeoutMs()).toBe(10_000);
    vi.stubEnv("ASK_DB_TIMEOUT_MS", "999999999"); expect(interactiveDbTimeoutMs()).toBe(60_000);
  });

  it("runs the library search inside that mark", async () => {
    let inside = false;
    services.retrieve.mockImplementation(async () => { inside = inInteractiveDb(); return { passages: [passage(1)], timings: { embedding_ms: 0, retrieval_db_ms: 0 } }; });
    await askStream("How do I plan a community meeting with interpreters?");
    expect(inside).toBe(true);
  });
});
