/** Someone who is listening hears the opening from the library while the web search finishes (owner, 2026-12-22). */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const services = vi.hoisted(() => ({ writer: vi.fn(), retrieve: vi.fn(), web: vi.fn() }));
vi.mock("@/lib/db", () => ({ databaseConfigured: () => true, sql: vi.fn() }));
vi.mock("@/lib/ask/openai", () => ({ MODELS: { answer: () => "test", rerank: () => "test" }, aiConfigured: () => true, respondStream: services.writer, respond: vi.fn() }));
vi.mock("@/lib/ask/retrieve", () => ({ retrieve: services.retrieve, graphContext: async () => [], relatedFor: async () => [] }));
vi.mock("@/lib/ask/web-search", () => ({ searchWeb: services.web, webQuestion: (q: string) => q }));
import { POST } from "@/app/api/ask/route";
import { resetAskLimits } from "@/lib/ask/visitor-limit";

const passage = (n: number) => ({ passageId: n, resourceId: `r${n}`, slug: `source-${n}`, title: `Source ${n}`, heading: "Practice", parentTitle: null, sourceUrl: null, content: `Guidance ${n} for planning a community meeting with interpreters.` });
const QUESTION = "How do I plan a community meeting with interpreters?";
const OPENING = "Book the interpreter before you set the agenda. [1]", REST = "Then share the materials with the interpreter early. [9]";
const isOpening = (call: { instructions: string }) => call.instructions.includes("Write only the opening of the answer now");
async function ask(body: Record<string, unknown>) {
  const reply = await POST(new Request("http://test.local/api/ask", { method: "POST", headers: { "content-type": "application/json", accept: "application/x-ndjson" }, body: JSON.stringify({ question: QUESTION, ...body }) }));
  const events = (await reply.text()).trim().split("\n").map(line => JSON.parse(line));
  return { events, done: events.at(-1), calls: services.writer.mock.calls.map(([call]) => call as { instructions: string; input: string }) };
}

let webDone = false, spokenBeforeWeb = false;
beforeEach(() => {
  vi.clearAllMocks(); vi.unstubAllEnvs(); vi.stubEnv("PAC_UNIT", "dsd"); resetAskLimits();
  webDone = false; spokenBeforeWeb = false;
  services.retrieve.mockResolvedValue({ passages: Array.from({ length: 10 }, (_, i) => passage(i + 1)), timings: { embedding_ms: 1, retrieval_db_ms: 2 } });
  services.web.mockImplementation(() => new Promise(resolve => setTimeout(() => { webDone = true; resolve([{ url: "https://mn.gov/x", title: "Interpreter services", text: "Share materials with the interpreter early." }]); }, 150)));
  services.writer.mockImplementation(async (call: { instructions: string; onDelta?: (text: string) => void }) => {
    const text = isOpening(call) ? OPENING : REST;
    if (isOpening(call)) spokenBeforeWeb = !webDone;
    call.onDelta?.(text);
    return text;
  });
  vi.spyOn(console, "info").mockImplementation(() => {}); vi.spyOn(console, "warn").mockImplementation(() => {}); vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("an answer that is read aloud", () => {
  it("opens from the library before the web has replied, then continues with every source", async () => {
    const { events, done, calls } = await ask({ aloud: true });
    expect(spokenBeforeWeb).toBe(true);
    expect(calls).toHaveLength(2);
    expect(calls[0].input).not.toContain("Interpreter services");
    expect(calls[1].input).toContain("Interpreter services");
    expect(calls[1].input).toContain(OPENING);
    expect(calls[1].instructions).toContain("Do not repeat, reword or refer to the opening");
    expect(events.find(event => event.type === "text").delta).toContain("Book the interpreter");
    expect(done.answer).toContain("Book the interpreter before you set the agenda.");
    expect(done.answer).toContain("Then share the materials");
    // Both parts keep their own source.
    expect(done.citations.map((c: { title: string }) => c.title)).toEqual(["Source 1", "Web: Interpreter services"]);
    expect(done.timings.opening).toBe(1);
    expect(events.some(event => event.type === "restart")).toBe(false);
  });
  it("is written in one piece when the opening fails", async () => {
    services.writer.mockImplementation(async (call: { instructions: string; onDelta?: (text: string) => void }) => {
      if (isOpening(call)) { call.onDelta?.("Half a "); throw new Error("stopped"); }
      call.onDelta?.(REST); return REST;
    });
    const { done, calls } = await ask({ aloud: true });
    expect(calls[1].input).not.toContain("Opening already given");
    expect(done.answer).toContain("Then share the materials with the interpreter early.");
    expect(done.answer).not.toContain("Half a");
    expect(done.timings.opening).toBe(0);
  });
  it("keeps the opening when the rest has to be written again", async () => {
    let tries = 0;
    services.writer.mockImplementation(async (call: { instructions: string; onDelta?: (text: string) => void }) => {
      if (isOpening(call)) { call.onDelta?.(OPENING); return OPENING; }
      if (!tries++) { call.onDelta?.("A wrong start is made here. Next"); throw new Error("stopped"); }
      call.onDelta?.(REST); return REST;
    });
    const { events, done } = await ask({ aloud: true });
    let page = "";
    for (const event of events) { if (event.type === "restart") page = ""; if (event.type === "text") page += event.delta; }
    expect(page).toBe(done.answer);
    expect(done.answer).toContain("Book the interpreter");
    expect(done.answer).not.toContain("wrong start");
  });
});

describe("every other answer is written in one piece, as before", () => {
  it.each([
    ["not read aloud", {}],
    ["asks for current information", { aloud: true, question: "What is the latest guidance this year on interpreters at community meetings?" }],
    ["a Tribal matter", { aloud: true, question: "How do I plan a meeting with a Tribal Nation about consultation?" }],
    ["with an attachment", { aloud: true, attachment: { title: "plan.txt", text: "A plan for a meeting." } }],
  ])("%s", async (_, body) => {
    const { calls, done } = await ask(body);
    expect(calls.filter(isOpening)).toHaveLength(0);
    expect(done.type).toBe("done");
  });
  it("when the library holds too little to answer from", async () => {
    services.retrieve.mockResolvedValue({ passages: [passage(1)], timings: { embedding_ms: 1, retrieval_db_ms: 2 } });
    expect((await ask({ aloud: true })).calls.filter(isOpening)).toHaveLength(0);
  });
});
