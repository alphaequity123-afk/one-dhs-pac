/**
 * PRD: "Nothing about a question or an answer is stored." The server log is storage, so no log line written while
 * Ask answers may carry the question or the answer: only counts, stage names and an error's class and message.
 * Each case runs ask() with a fake model, captures everything written to the console, and looks for the question
 * and the answer in it, including in failures whose error objects carry them (a database error keeps the
 * statement's parameters; a model provider's error can echo its input).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { inspect } from "node:util";

vi.mock("server-only", () => ({}));
const fake = vi.hoisted(() => ({ write: vi.fn(), respond: vi.fn(), retrieve: vi.fn() }));
vi.mock("@/lib/db", () => ({ sql: () => vi.fn(async () => []), databaseConfigured: () => true }));
vi.mock("@/lib/ask/openai", () => ({ MODELS: { answer: () => "test", rerank: () => "test" }, aiConfigured: () => true, embed: vi.fn(), respond: fake.respond, respondStream: fake.write }));
vi.mock("@/lib/ask/retrieve", () => ({ retrieve: fake.retrieve, graphContext: vi.fn(async () => []), relatedFor: vi.fn(async () => []) }));
vi.mock("@/lib/ask/web-search", async original => ({ ...(await original<typeof import("@/lib/ask/web-search")>()), searchWeb: vi.fn(async () => []) }));
vi.mock("@/lib/ask/openalex", async original => ({ ...(await original<typeof import("@/lib/ask/openalex")>()), researchEnabled: () => false, searchResearch: vi.fn(async () => []) }));

import { ask } from "@/lib/ask/ask";
import { safeError } from "@/lib/ask/log-safe";

const QUESTION = "How should my supervisor Marisol prepare the quarterly listening session with Ojibwe elders?";
const ANSWER = "Open the quarterly listening session with a plain welcome and the agenda in advance [1].";
const SECRET_ANSWER_PART = "plain welcome and the agenda in advance";

const passage = {
  passageId: "p1", resourceId: "r1", slug: "meeting-practice", title: "Planning a listening session", parentTitle: null, heading: "Before the session",
  content: "Share the agenda before a listening session, and open it with a welcome.", sourceUrl: null, kind: "guide", tier: null, score: 1,
};

let lines: string[] = [];
beforeEach(() => {
  lines = [];
  for (const method of ["log", "info", "warn", "error", "debug"] as const)
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => { lines.push(args.map(arg => typeof arg === "string" ? arg : inspect(arg, { depth: 6 })).join(" ")); });
  fake.write.mockReset(); fake.respond.mockReset(); fake.retrieve.mockReset();
  vi.stubEnv("ASK_RERANK_BUDGET_MS", "");
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

const leaks = () => lines.filter(line => line.includes(QUESTION) || line.includes(SECRET_ANSWER_PART) || line.includes("Marisol") || line.includes("37 percent"));

describe("what Ask writes to the log", () => {
  it("logs no question or answer text on an ordinary answer, including when unsupported figures are taken out", async () => {
    fake.retrieve.mockResolvedValue({ passages: [passage], timings: { embedding_ms: 0 } });
    fake.write.mockResolvedValue(`${ANSWER} About 37 percent of sessions skip this step [1].\n\nQuestions to explore next:\n- What should the agenda say?`);
    const result = await ask(QUESTION);
    expect(result.answer).toContain(SECRET_ANSWER_PART);
    expect(lines.some(line => line.includes("ask_dropped_unsupported"))).toBe(true);
    expect(lines.length).toBeGreaterThan(0);
    expect(leaks()).toEqual([]);
  });

  it("logs only the class and message when re-ordering fails with an error that echoes the question", async () => {
    vi.stubEnv("ASK_RERANK_BUDGET_MS", "500");
    fake.retrieve.mockResolvedValue({ passages: [passage], timings: {} });
    fake.respond.mockRejectedValue(Object.assign(new Error(`Bad request for input: ${QUESTION}`), { input: QUESTION }));
    fake.write.mockResolvedValue(ANSWER);
    await ask(QUESTION);
    expect(lines.some(line => line.includes("ask_rerank_skipped"))).toBe(true);
    expect(leaks()).toEqual([]);
  });

  it("logs only the class and message when every writing attempt fails with errors that carry the question", async () => {
    fake.retrieve.mockResolvedValue({ passages: [passage], timings: {} });
    fake.write.mockRejectedValue(Object.assign(new Error(`upstream refused: ${QUESTION}`), { request: { input: QUESTION } }));
    const result = await ask(QUESTION);
    expect(result.timings.answer_failed).toBe(1);
    expect(lines.some(line => line.includes("ask_answer_writing_failed"))).toBe(true);
    expect(leaks()).toEqual([]);
  });

  it("logs only the stage and outcome when the library search fails with the statement's parameters attached", async () => {
    fake.retrieve.mockRejectedValue(Object.assign(new Error("canceling statement due to statement timeout"), { code: "57014", query: "select … where q = $1", parameters: [QUESTION] }));
    fake.write.mockResolvedValue(ANSWER);
    await ask(QUESTION);
    expect(lines.some(line => line.includes("ask_stage_skipped") && line.includes('"stage":"search"'))).toBe(true);
    expect(leaks()).toEqual([]);
  });
});

describe("the Ask route's failure log", () => {
  it("logs the error's class and message without the question, streamed or not", async () => {
    vi.resetModules();
    vi.doMock("@/lib/ask/ask", () => ({ ask: vi.fn(async (question: string) => { throw Object.assign(new TypeError(`could not answer "${question}"`), { question, parameters: [question] }); }) }));
    const { POST } = await import("@/app/api/ask/route");
    const request = (stream: boolean) => new Request("http://test.local/api/ask", { method: "POST", headers: { "content-type": "application/json", ...(stream ? { accept: "application/x-ndjson" } : {}) }, body: JSON.stringify({ question: QUESTION }) });
    expect((await POST(request(false))).status).toBe(502);
    await (await POST(request(true))).text();
    const failures = lines.filter(line => line.includes("ask_failed"));
    expect(failures).toHaveLength(2);
    for (const line of failures) expect(JSON.parse(line)).toMatchObject({ event: "ask_failed", error_class: "TypeError" });
    expect(leaks()).toEqual([]);
    vi.doUnmock("@/lib/ask/ask");
  });
});

describe("safeError", () => {
  it("keeps a short message and the class, and withholds named text", () => {
    expect(safeError(new RangeError(`no room for ${QUESTION}`), QUESTION)).toEqual({ error_class: "RangeError", error_message: "no room for [withheld]" });
    expect(safeError({ question: QUESTION })).toEqual({ error_class: "object", error_message: "" });
    expect(safeError(new Error("x".repeat(500))).error_message).toHaveLength(200);
  });
});
