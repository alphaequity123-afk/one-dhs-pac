import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { respond, respondStream } from "@/lib/ask/openai";

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
const options = { model: "test", instructions: "test", input: "test", onDelta: vi.fn() };
function stream(events: unknown[]) {
  vi.stubEnv("OPENAI_API_KEY", "test-key");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(events.map(e => `data: ${JSON.stringify(e)}\n\n`).join(""))));
}
describe("Ask completion boundary", () => {
  it("returns a completed streamed answer", async () => {
    stream([{ type: "response.output_text.delta", delta: "A complete answer." }, { type: "response.completed", response: { status: "completed" } }]);
    await expect(respondStream(options)).resolves.toBe("A complete answer.");
  });
  it("rejects a token-limited partial answer", async () => {
    stream([{ type: "response.output_text.delta", delta: "A partial" }, { type: "response.incomplete", response: { status: "incomplete" } }]);
    await expect(respondStream(options)).rejects.toThrow("output budget");
  });
  it("rejects a disconnected stream even when words arrived", async () => {
    stream([{ type: "response.output_text.delta", delta: "A partial" }]);
    await expect(respondStream(options)).rejects.toThrow("before completion");
  });
  it("keeps the reason a stream error event gives", async () => {
    // A stream "error" event carries its message at the top level, not under response.error.
    stream([{ type: "error", code: "rate_limit_exceeded", message: "Rate limit reached for requests" }]);
    await expect(respondStream(options)).rejects.toThrow("OpenAI stream failed: Rate limit reached for requests");
    stream([{ type: "response.failed", response: { status: "failed", error: { message: "Server overloaded" } } }]);
    await expect(respondStream(options)).rejects.toThrow("OpenAI stream failed: Server overloaded");
  });
  it("rejects an incomplete nonstreaming response", async () => {
    vi.stubEnv("OPENAI_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ status: "incomplete", output_text: "Partial" })));
    await expect(respond(options)).rejects.toThrow("not completed");
  });
});
