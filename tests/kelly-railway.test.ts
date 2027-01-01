import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const service = "http://kelly-live-voice.railway.internal:8080";
const origin = "https://site.example";
const pcm = new Uint8Array(960);
for (let i = 0; i < pcm.length; i++) pcm[i] = i % 251;

async function available() {
  const { GET } = await import("@/app/api/ask/speak/route");
  return GET(new Request(origin + "/api/ask/speak?voice=kelly", {
    headers: { origin, host: "site.example" },
  }) as never);
}

async function read(text: string, signal?: AbortSignal) {
  const { POST } = await import("@/app/api/ask/speak/route");
  return POST(new Request(origin + "/api/ask/speak", {
    method: "POST", signal,
    headers: { origin, host: "site.example", "content-type": "application/json" },
    body: JSON.stringify({ text, voice: "kelly" }),
  }) as never);
}

async function audioPackets(response: Response) {
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("text/event-stream");
  expect(response.headers.get("cache-control")).toContain("no-store");
  const packets = (await response.text()).split(/\r?\n/).filter(line => line.startsWith("data:"))
    .map(line => JSON.parse(line.slice(5)) as { audio?: string; done?: boolean; error?: string });
  expect(packets.at(-1)?.done).toBe(true);
  expect(packets.filter(p => p.done)).toHaveLength(1);
  expect(packets.some(p => p.error)).toBe(false);
  return packets.flatMap(p => p.audio ? [Buffer.from(p.audio, "base64")] : []);
}

describe("Kelly speech through the Railway service", () => {
  let health: Record<string, unknown>;
  let speaker: string;
  const calls: string[] = [];
  const spoken: string[] = [];
  const authorized: boolean[] = [];

  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("KELLY_LIVE_VOICE_URL", service);
    vi.stubEnv("KELLY_LIVE_VOICE_TOKEN", "test-token");
    calls.length = spoken.length = authorized.length = 0;
    health = { voice: "kelly", ready: true, speech: true };
    speaker = "kelly";
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      const path = new URL(request.url).pathname;
      calls.push(request.method + " " + path);
      if (request.url === service + "/health" && request.method === "GET") return Response.json(health);
      if (request.url !== service + "/speech" || request.method !== "POST") throw new Error("Unexpected voice request");
      authorized.push(request.headers.get("authorization") === "Bearer test-token");
      spoken.push((await request.json()).text);
      return new Response(pcm.slice(), { headers: {
        "Content-Type": "audio/pcm;rate=24000", "X-Voice": speaker, "X-Sample-Rate": "24000",
      } });
    }));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("checks Kelly before sending text and returns her original mono PCM in a playable WAV stream", async () => {
    const healthReply = await available();
    expect(healthReply.status).toBe(200);
    expect(await healthReply.json()).toMatchObject({ available: true, voice: "kelly" });
    expect(calls).toEqual(["GET /health"]);
    const packets = await audioPackets(await read("Check this example."));
    expect(calls.at(-1)).toBe("POST /speech");
    expect(authorized).toEqual([true]);
    expect(spoken).toEqual(["Check this example."]);
    expect(packets).toHaveLength(1);
    const [wav] = packets;
    expect(wav.toString("ascii", 0, 4)).toBe("RIFF");
    expect(wav.readUInt32LE(4)).toBe(wav.length - 8);
    expect(wav.toString("ascii", 8, 16)).toBe("WAVEfmt ");
    expect(wav.readUInt16LE(20)).toBe(1);
    expect(wav.readUInt16LE(22)).toBe(1);
    expect(wav.readUInt32LE(24)).toBe(24000);
    expect(wav.readUInt16LE(34)).toBe(16);
    expect(wav.toString("ascii", 36, 40)).toBe("data");
    expect(wav.readUInt32LE(40)).toBe(pcm.length);
    expect(wav.subarray(44)).toEqual(Buffer.from(pcm));
  });

  it("splits a long answer into ordered authenticated requests without losing or repeating words", async () => {
    const text = Array.from({ length: 28 }, (_, i) => `Step ${i + 1}. Compare the two results before sharing them.`).join(" ");
    const packets = await audioPackets(await read(text));
    expect(calls[0]).toBe("GET /health");
    expect(spoken.length).toBeGreaterThan(1);
    expect(spoken.every(s => s.trim().length > 0 && s.length <= 600)).toBe(true);
    expect(spoken.join("").replace(/\s/g, "")).toBe(text.replace(/\s/g, ""));
    expect(authorized.every(Boolean)).toBe(true);
    expect(packets).toHaveLength(spoken.length);
  });

  it.each(["john", undefined])("refuses health identity %s before sending any text", async voice => {
    health = { voice, ready: true, speech: true };
    expect(await (await available()).json()).toMatchObject({ available: false });
    expect((await read("This should stay on the application server.")).status).toBe(502);
    expect(calls.every(call => call === "GET /health")).toBe(true);
    expect(spoken).toHaveLength(0);
  });

  it("rejects a conflicting X-Voice on the first speech request before starting the stream", async () => {
    speaker = "john";
    const result = await read("Only Kelly may read this example.");
    expect(result.status).toBe(502);
    expect(result.headers.get("content-type")).not.toContain("text/event-stream");
    expect(calls).toEqual(["GET /health", "POST /speech"]);
  });

  it("propagates a listener cancellation to the speech request and stops before the next chunk", async () => {
    const controller = new AbortController();
    const requests: Request[] = [];
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      const request = new Request(input, init);
      if (request.url === service + "/health") return Response.json(health);
      requests.push(request);
      controller.abort();
      throw new DOMException("Listener stopped playback", "AbortError");
    });
    const response = await read("A sentence for the listener. ".repeat(50), controller.signal);
    expect(requests).toHaveLength(1);
    expect(requests[0].url).toBe(service + "/speech");
    expect(requests[0].signal.aborted).toBe(true);
    expect(response.ok).toBe(false);
  });
});
