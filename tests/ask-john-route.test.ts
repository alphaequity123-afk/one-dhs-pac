/** The quick John service behind /api/ask/john: only John, only this site's pages, nothing stored (owner, 2026-12-22). */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const db = vi.hoisted(() => ({ configured: false }));
vi.mock("@/lib/db", () => ({ databaseConfigured: () => db.configured, sql: vi.fn() }));
import { GET, POST } from "@/app/api/ask/john/route";
import { johnService, READINGS, readingAllowed, resetReadings, speechText } from "@/lib/ask/john-live-voice";
import { resetWarm, spread, warmLibrary } from "@/lib/ask/warm-library";

const page = { origin: "https://site.example", host: "site.example", "content-type": "application/json" };
const read = (body: unknown, headers: Record<string, string> = page) => POST(new Request("https://site.example/api/ask/john", { method: "POST", headers, body: JSON.stringify(body) }) as never);
const sound = (voice: string | null, status = 200) => vi.fn(async () => new Response(new Uint8Array([1, 2]), { status, headers: { "content-type": "audio/pcm;rate=24000", ...(voice ? { "x-voice": voice } : {}) } }));

beforeEach(() => { resetReadings(); vi.stubEnv("JOHN_LIVE_VOICE_URL", "http://john.internal:8080"); vi.stubEnv("JOHN_LIVE_VOICE_TOKEN", "t"); vi.spyOn(console, "error").mockImplementation(() => {}); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("reading a sentence", () => {
  it("streams John's sound back and sends only the text", async () => {
    const fetcher = sound("john"); vi.stubGlobal("fetch", fetcher);
    const reply = await read({ text: "Listen to the person first.", voice: "kelly" });
    expect(reply.status).toBe(200);
    expect(reply.headers.get("x-voice")).toBe("john");
    expect((await reply.arrayBuffer()).byteLength).toBe(2);
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://john.internal:8080/speech");
    expect(JSON.parse(String(init.body))).toEqual({ text: "Listen to the person first." });
  });
  it("refuses a service that speaks in another voice or does not say", async () => {
    for (const voice of ["kelly", null]) { vi.stubGlobal("fetch", sound(voice)); expect((await read({ text: "Listen first." })).status).toBe(503); }
  });
  it("says so when John cannot be reached, without logging the words", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("no route for Listen to the person first."); }));
    expect((await read({ text: "Listen to the person first." })).status).toBe(503);
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("Listen to the person");
  });
  it("tells the page when this site has no quick service, so the earlier John service is used", async () => {
    vi.stubEnv("JOHN_LIVE_VOICE_URL", "");
    expect((await read({ text: "Listen first." })).status).toBe(501);
    expect(await (await GET(new Request("https://site.example/api/ask/john", { headers: { "sec-fetch-site": "same-origin" } }) as never)).json()).toEqual({ voice: "john", quick: false });
  });
  it("serves only this site's own pages, and only text", async () => {
    expect((await read({ text: "x" }, { ...page, origin: "https://elsewhere.example" })).status).toBe(403);
    expect((await read({ text: "  " })).status).toBe(400);
  });
  it("cleans and limits the text and the number of readings", () => {
    expect(speechText("a\u0000\n b")).toBe("a b");
    expect(speechText("x".repeat(900))).toHaveLength(600);
    for (let i = 0; i < READINGS.visitor; i++) expect(readingAllowed("v", 1000)).toBe(true);
    expect(readingAllowed("v", 1000)).toBe(false);
    expect(readingAllowed("v", 1000 + 11 * 60_000)).toBe(true);
    expect(johnService({ JOHN_LIVE_VOICE_URL: "ftp://x" })).toBeNull();
  });
});

describe("getting the library search ready", () => {
  it("runs once every four minutes at most, carries no question, and never fails the page", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {}); vi.spyOn(console, "warn").mockImplementation(() => {});
    resetWarm();
    const run = vi.fn(async () => { throw new Error("busy"); });
    expect(warmLibrary(1_000_000, run)).toBeNull();
    db.configured = true;
    await warmLibrary(1_000_000, run);
    expect(warmLibrary(1_100_000, run)).toBeNull();
    await warmLibrary(1_300_000, run);
    expect(run).toHaveBeenCalledTimes(2);
    db.configured = false;
  });
  it("covers the whole library even when it is cut short", () => {
    const early = spread(60).slice(0, 8).sort((a, b) => a - b);
    expect(early[0]).toBeLessThan(0.15);
    expect(early.at(-1)).toBeGreaterThan(0.8);
    expect(Math.max(...early.slice(1).map((place, i) => place - early[i]))).toBeLessThan(0.25);
  });
});
