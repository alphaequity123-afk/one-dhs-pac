import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { NextRequest } from "next/server";
import { POST as speech } from "@/app/api/ask/kelly-live/route";
import { POST as transcribe } from "@/app/api/ask/transcribe-live/route";
import { isUtteranceWav, resetVoiceLimits, VOICE_LIMITS, voiceService } from "@/lib/ask/kelly-live-voice";
import { encodeWav16k, PcmDecoder } from "@/components/kelly-live-player";
// @ts-expect-error The stand-in service is plain JavaScript.
import { startKellyMock } from "../scripts/kelly-live-voice-mock.mjs";

/** Owner, 2026-12-21: Kelly is Ask's voice, through the program's own live voice service (docs/KELLY-LIVE-VOICE.md). */
type Mock = { url: string; state: { speech: number; transcribe: number; transcript: string; fail: string | null }; close: () => Promise<void> };
let mock: Mock;
beforeAll(async () => { mock = await startKellyMock({ token: "shared-test-token" }); });
afterAll(async () => { await mock.close(); });
beforeEach(() => {
  resetVoiceLimits();
  mock.state.fail = null;
  vi.stubEnv("KELLY_LIVE_VOICE_URL", mock.url);
  vi.stubEnv("KELLY_LIVE_VOICE_TOKEN", "shared-test-token");
});
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

const site = { host: "dsd.example", origin: "https://dsd.example", "x-forwarded-for": "10.0.0.1" };
const speak = (text: unknown, headers: Record<string, string> = site) => speech(new NextRequest("https://dsd.example/api/ask/kelly-live", { method: "POST", headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify({ text }) }));
const hear = (body: Uint8Array, headers: Record<string, string> = site) => transcribe(new NextRequest("https://dsd.example/api/ask/transcribe-live", { method: "POST", headers: { ...headers, "content-type": "audio/wav" }, body: body as unknown as BodyInit }));
const second = () => { const samples = new Float32Array(16000); for (let i = 0; i < samples.length; i++) samples[i] = Math.sin(i / 10) * 0.3; return samples; };

describe("Kelly's live voice route", () => {
  it("streams 24 kHz mono 16-bit PCM in Kelly's voice from the program's own service", async () => {
    const reply = await speak("Here is the first sentence of the answer.");
    expect(reply.status).toBe(200);
    expect(reply.headers.get("content-type")).toBe("audio/pcm;rate=24000;channels=1;encoding=s16le");
    expect(reply.headers.get("x-voice")).toBe("kelly");
    const bytes = new Uint8Array(await reply.arrayBuffer());
    expect(bytes.length).toBeGreaterThan(24000);
    const samples = new PcmDecoder().push(bytes);
    expect(Math.max(...samples.slice(0, 2000).map(Math.abs))).toBeGreaterThan(0.01);
  });

  it("says plainly that Kelly's voice is not available when the service is not set, and never uses another voice", async () => {
    vi.stubEnv("KELLY_LIVE_VOICE_URL", "");
    const reply = await speak("Hello.");
    expect(reply.status).toBe(503);
    expect(await reply.json()).toEqual({ error: "Kelly’s voice is not available right now." });
  });

  it("reports a failing service as unavailable", async () => {
    mock.state.fail = "speech";
    const reply = await speak("Hello there, this is a test.");
    expect(reply.status).toBe(503);
    expect((await reply.json()).error).toBe("Kelly’s voice is not available right now.");
  });

  it("refuses a service that says it speaks in another voice", async () => {
    const other = await startKellyMock({ voice: "john" });
    vi.stubEnv("KELLY_LIVE_VOICE_URL", other.url);
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const reply = await speak("Hello there, this is a test.");
    expect(reply.status).toBe(503);
    expect(errors.mock.calls.flat().join(" ")).toContain("kelly_live_wrong_voice");
    await other.close();
  });

  it("sends the shared token, and a wrong token gets no audio", async () => {
    vi.stubEnv("KELLY_LIVE_VOICE_TOKEN", "wrong");
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await speak("Hello there, this is a test.")).status).toBe(503);
  });

  it("serves this site's own pages only, and needs text", async () => {
    expect((await speak("Hello.", { host: "dsd.example", origin: "https://elsewhere.example" })).status).toBe(403);
    expect((await speak("   ")).status).toBe(400);
  });

  it("limits a runaway script per visitor", async () => {
    const fetcher = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(new Uint8Array(4), { headers: { "content-type": "audio/pcm;rate=24000" } }));
    for (let i = 0; i < VOICE_LIMITS.speech.visitor; i++) expect((await speak("Hi.")).status).toBe(200);
    expect((await speak("Hi.")).status).toBe(429);
    expect((await speak("Hi.", { ...site, "x-forwarded-for": "10.0.0.2" })).status).toBe(200);
    fetcher.mockRestore();
  });

  it("logs no words when the service fails", async () => {
    vi.stubEnv("KELLY_LIVE_VOICE_URL", "http://127.0.0.1:9");
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await speak("A private sentence about a person.")).status).toBe(503);
    expect(errors.mock.calls.flat().join(" ")).not.toContain("private sentence");
  });
});

describe("hearing a spoken turn", () => {
  it("sends one 16 kHz mono 16-bit WAV utterance to the service and returns the words", async () => {
    const wav = encodeWav16k(second());
    expect(isUtteranceWav(wav)).toBe(true);
    const reply = await hear(wav);
    expect(reply.status).toBe(200);
    expect(await reply.json()).toEqual({ text: "What does this page offer?" });
  });

  it("refuses anything that is not the agreed WAV format, and over-long turns", async () => {
    expect((await hear(new Uint8Array(2000))).status).toBe(400);
    const big = encodeWav16k(new Float32Array(1_100_000));
    expect((await hear(big)).status).toBe(413);
  });

  it("says plainly when Ask cannot hear, so typed Ask stays the way in", async () => {
    mock.state.fail = "transcribe";
    vi.spyOn(console, "error").mockImplementation(() => {});
    const reply = await hear(encodeWav16k(second()));
    expect(reply.status).toBe(503);
    expect((await reply.json()).error).toBe("Ask can’t hear spoken questions right now.");
    vi.stubEnv("KELLY_LIVE_VOICE_URL", "");
    expect((await hear(encodeWav16k(second()))).status).toBe(503);
  });
});

describe("the voice service setting", () => {
  it("accepts a plain http(s) base address and drops a trailing slash", () => {
    expect(voiceService({ KELLY_LIVE_VOICE_URL: "https://voice.example/kelly/", KELLY_LIVE_VOICE_TOKEN: "t" })).toEqual({ base: "https://voice.example/kelly", token: "t" });
    expect(voiceService({ KELLY_LIVE_VOICE_URL: "https://user:pw@voice.example" })).toBeNull();
    expect(voiceService({ KELLY_LIVE_VOICE_URL: "ftp://voice.example" })).toBeNull();
    expect(voiceService({})).toBeNull();
  });
});
