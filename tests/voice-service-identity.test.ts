import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Owner rule, 2026-12-20: a voice is never replaced by another. The speak route proves it before any text is read. */
const post = async (voice: string, who: string) => {
  const { POST } = await import("@/app/api/ask/speak/route");
  return POST(new Request("https://site.example/api/ask/speak", { method: "POST",
    headers: { "content-type": "application/json", origin: "https://site.example", host: "site.example", "x-forwarded-for": who },
    body: JSON.stringify({ text: "A short reading.", voice }) }) as never);
};

describe("the speak route confirms whose voice a service speaks in", () => {
  const calls: string[] = [];
  let healthVoice: Record<string, unknown> = {};
  beforeEach(() => {
    vi.resetModules(); calls.length = 0;
    process.env.LIVE_VOICE_KEY = "k"; process.env.LIVE_VOICE_SECRET = "s";
    // The mistake found on one hosting site: the old shared setting pointed at John's service.
    process.env.LIVE_VOICE_URL = "https://john.example/speech";
    process.env.KELLY_VOICE_URL = "https://kelly.example/speech"; process.env.JOHN_VOICE_URL = "https://john.example/speech";
    vi.stubGlobal("fetch", vi.fn(async (input: string | URL) => {
      const url = String(input); calls.push(url);
      if (url.endsWith("/health")) return Response.json(healthVoice[new URL(url).host] ?? { ready: true });
      return new Response('data: {"audio":"AAAA","sequence":0}\n\ndata: {"done":true}\n\n', { headers: { "content-type": "text/event-stream" } });
    }));
  });
  afterEach(() => { vi.unstubAllGlobals(); for (const name of ["LIVE_VOICE_KEY", "LIVE_VOICE_SECRET", "LIVE_VOICE_URL", "KELLY_VOICE_URL", "JOHN_VOICE_URL"]) delete process.env[name]; });

  it("reads in Kelly's voice from Kelly's own service and John's from John's", async () => {
    healthVoice = { "kelly.example": { voice: "kelly" }, "john.example": { voice: "john" } };
    expect((await post("kelly", "10.0.0.1")).status).toBe(200);
    expect((await post("john", "10.0.0.2")).status).toBe(200);
    expect(calls).toEqual(["https://kelly.example/health", "https://kelly.example/speech", "https://john.example/health", "https://john.example/speech"]);
  });

  it("refuses, and sends no text, when the service at Kelly's address says it is John", async () => {
    healthVoice = { "kelly.example": { voice: "john" } };
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const reply = await post("kelly", "10.0.0.3");
    expect(reply.status).toBe(502);
    expect(await reply.json()).toEqual({ error: "voice unavailable" });
    expect(calls).toEqual(["https://kelly.example/health"]);
    expect(String(quiet.mock.calls[0][0])).toContain("ask_speak_wrong_voice");
    quiet.mockRestore();
  });

  it("never uses the old shared address for Kelly", async () => {
    healthVoice = { "kelly.example": { voice: "kelly" } };
    await post("kelly", "10.0.0.4");
    expect(calls.some(url => url.startsWith("https://john.example"))).toBe(false);
  });

  it("still reads, and says so in the log, when a service cannot name its voice", async () => {
    healthVoice = {};
    const noted = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect((await post("john", "10.0.0.5")).status).toBe(200);
    expect(String(noted.mock.calls[0][0])).toContain("ask_speak_voice_unconfirmed");
    noted.mockRestore();
  });

  it("refuses any voice that is not Kelly or John", async () => {
    const reply = await post("geffen", "10.0.0.6");
    expect(reply.status).toBe(400);
    expect(calls).toEqual([]);
  });
});
