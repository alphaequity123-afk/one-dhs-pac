import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AskSpeaker, encodeWav16k, KellyLivePlayer, KELLY_LIVE_ROUTE, PcmDecoder, spokenPart, takeSentences } from "@/components/kelly-live-player";

/** Talk with Ask (owner, 2026-12-21): a live conversation in Kelly's voice, on the program's own pipeline. */
const read = (path: string) => readFileSync(path, "utf8");

describe("reading Ask's words as they are written", () => {
  it("hands over whole sentences as soon as they are finished and keeps the rest", () => {
    const first = takeSentences("Start with the waiver page. It explains who qualif");
    expect(first.sentences).toEqual(["Start with the waiver page."]);
    expect("Start with the waiver page. It explains who qualif".slice(first.used)).toBe("It explains who qualif");
    const done = takeSentences("It explains who qualifies and how to apply.", true);
    expect(done.sentences).toEqual(["It explains who qualifies and how to apply."]);
  });

  it("speaks clean words: no citation marks, markdown or list markers, and does not split at abbreviations", () => {
    const { sentences } = takeSentences("**Person-centered planning** starts with the person [1]. See e.g. the guide from Dr. Lee.\n- Ask what matters most to them today.\n", true);
    expect(sentences).toEqual(["Person-centered planning starts with the person.", "See e.g. the guide from Dr. Lee.", "Ask what matters most to them today."]);
  });

  it("joins very short pieces so each reading sounds natural", () => {
    expect(takeSentences("Yes. That works well for most teams today.", true).sentences).toEqual(["Yes. That works well for most teams today."]);
    expect(takeSentences("Yes. ").sentences).toEqual([]);
  });

  it("stops before the suggested follow-up questions, which are shown rather than read", () => {
    expect(spokenPart("The answer.\n\nQuestions to explore next:\n- One?")).toBe("The answer.\n\n");
  });
});

describe("the audio formats of the voice service", () => {
  it("encodes an utterance as 16 kHz mono 16-bit PCM WAV", () => {
    const wav = encodeWav16k(new Float32Array([0, 1, -1, 0.5]));
    const view = new DataView(wav.buffer);
    expect(String.fromCharCode(...wav.subarray(0, 4))).toBe("RIFF");
    expect(view.getUint32(24, true)).toBe(16000);
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint16(34, true)).toBe(16);
    expect(view.getInt16(46, true)).toBe(0x7fff);
    expect(view.getInt16(48, true)).toBe(-0x8000);
  });

  it("decodes streamed 16-bit PCM even when a chunk ends in the middle of a sample", () => {
    const decoder = new PcmDecoder();
    const bytes = new Uint8Array(new Int16Array([16384, -16384, 8192]).buffer);
    const a = decoder.push(bytes.subarray(0, 3)), b = decoder.push(bytes.subarray(3));
    expect([...a, ...b]).toEqual([0.5, -0.5, 0.25]);
  });
});

class FakeSource { buffer: { duration: number } | null = null; onended: (() => void) | null = null; started = -1; stopped = false; connect() {} start(at: number) { this.started = at; } stop() { this.stopped = true; } }
class FakeContext {
  static made: FakeContext[] = [];
  currentTime = 0; sources: FakeSource[] = []; destination = {};
  constructor() { FakeContext.made.push(this); }
  resume() { return Promise.resolve(); }
  close() { return Promise.resolve(); }
  createBuffer(_channels: number, length: number, rate: number) { const data = new Float32Array(length); return { duration: length / rate, getChannelData: () => data }; }
  createBufferSource() { const source = new FakeSource(); this.sources.push(source); return source; }
}
const pcm = (seconds: number) => new Response(new Uint8Array(Math.round(seconds * 24000) * 2), { headers: { "content-type": "audio/pcm;rate=24000" } });

describe("Kelly's player", () => {
  afterEach(() => { vi.unstubAllGlobals(); FakeContext.made = []; });

  it("plays readings in order, back to back, fetching the next ones while one plays", async () => {
    vi.stubGlobal("window", { AudioContext: FakeContext });
    const asked: string[] = [];
    const fetcher = vi.fn(async (_url: string, init: RequestInit) => { asked.push(JSON.parse(String(init.body)).text); return pcm(0.5); });
    const idle = vi.fn();
    const player = new KellyLivePlayer({ onIdle: idle }, fetcher as unknown as typeof fetch);
    player.unlock();
    player.enqueue("First sentence of the answer.", "Second sentence of the answer.", "Third sentence.", "Fourth sentence.");
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(fetcher.mock.calls[0][0]).toBe(KELLY_LIVE_ROUTE);
    await vi.waitFor(() => expect(asked).toHaveLength(4));
    const context = FakeContext.made[0];
    await vi.waitFor(() => expect(context.sources.filter(s => s.started >= 0)).toHaveLength(4));
    const starts = context.sources.filter(s => s.started >= 0).map(s => s.started);
    expect(starts).toEqual([0.05, 0.55, 1.05, 1.55].map(n => expect.closeTo(n, 5)));
    expect(asked).toEqual(["First sentence of the answer.", "Second sentence of the answer.", "Third sentence.", "Fourth sentence."]);
  });

  it("stops at once and forgets the queue when the person starts talking", async () => {
    vi.stubGlobal("window", { AudioContext: FakeContext });
    const release: Array<(value: Response) => void> = [];
    const fetcher = vi.fn((_url: string, init: RequestInit) => new Promise<Response>((resolve, reject) => { release.push(resolve); init.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError"))); }));
    const speaking = vi.fn();
    const player = new KellyLivePlayer({ onSpeaking: speaking }, fetcher as unknown as typeof fetch);
    player.unlock();
    player.enqueue("One sentence here please.", "Another sentence here please.");
    release[0](pcm(1));
    await vi.waitFor(() => expect(speaking).toHaveBeenCalledWith(true));
    player.stop();
    expect(player.busy).toBe(false);
    expect(FakeContext.made[0].sources.filter(s => s.started >= 0 && s.buffer && s.buffer.duration > 0.01).every(s => s.stopped)).toBe(true);
    expect(speaking).toHaveBeenLastCalledWith(false);
    expect((fetcher.mock.calls[1][1] as RequestInit).signal?.aborted).toBe(true);
  });

  it("tells the reader when Kelly's voice is not available, with no other voice", async () => {
    vi.stubGlobal("window", { AudioContext: FakeContext });
    const fetcher = vi.fn(async () => Response.json({ error: "Kelly’s voice is not available right now." }, { status: 503 }));
    const unavailable = vi.fn();
    const player = new KellyLivePlayer({ onUnavailable: unavailable }, fetcher as unknown as typeof fetch);
    player.unlock();
    player.enqueue("Hello there, how can I help?");
    await vi.waitFor(() => expect(unavailable).toHaveBeenCalledWith("Kelly’s voice is not available right now."));
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(player.busy).toBe(false);
  });

  it("reads a written answer aloud sentence by sentence through the same route", async () => {
    vi.stubGlobal("window", { AudioContext: FakeContext });
    const fetcher = vi.fn(async () => pcm(0.2));
    vi.stubGlobal("fetch", fetcher);
    const speaker = new AskSpeaker(() => {}, () => {}, "ask", () => {});
    speaker.unlock();
    await speaker.speak("The first point is planning. The second point is follow-through.\n\nQuestions to explore next:\n- What else?");
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
    expect(fetcher.mock.calls.map(call => JSON.parse(String((call as unknown as [string, RequestInit])[1].body)).text)).toEqual(["The first point is planning.", "The second point is follow-through."]);
  });
});

describe("Talk with Ask on the page", () => {
  const live = read("components/ask-live.tsx");

  it("sits in every Ask panel with one clear control and one plain line about the microphone", () => {
    const form = read("components/ask-form.tsx");
    expect(form).toContain("<AskLive screenContext={screenContext} leadershipModule={leadershipModule} learningTopic={learningTopic} />");
    expect(live).toContain(">{ended ? \"Talk with Ask again\" : \"Talk with Ask\"}</button>");
    expect(live).toContain("Your browser will ask to use your microphone. Choose Allow, then talk the way you would with a colleague.");
  });

  it("captions both sides in a polite log, and the answer being written is not announced word by word", () => {
    expect(live).toContain('role="log" aria-live="polite" aria-relevant="additions"');
    expect(live).toMatch(/ask-live-draft" aria-hidden="true"/);
    expect(live).toContain('role="status" aria-live="polite"');
  });

  it("listens hands-free until Stop or Escape, and the person's voice interrupts Kelly", () => {
    expect(live).toContain(`if (event.key === "Escape" && !event.defaultPrevented) { event.preventDefault(); end(); }`);
    expect(live).toContain("onSpeechRealStart: interrupt");
    expect(live).toMatch(/const interrupt = useCallback\(\(\) => \{[\s\S]*?player\.current\?\.stop\(\);[\s\S]*?request\.current\.abort\(\)/);
    expect(live).toContain('onIdle: () => { if (phaseRef.current === "speaking") { go("listening"); quietAgain(); } }');
  });

  it("asks the same Ask as typed questions, with the page and the conversation so far", () => {
    expect(live).toContain('fetch("/api/ask", {');
    expect(live).toContain("history: history.current.slice(-3)");
    expect(live).toContain("screen = screenContext ?? captureScreen()");
    expect(live).toContain('fetch("/api/ask/transcribe-live"');
  });

  it("loads the listening files from this application, never another site", () => {
    expect(live).toContain('const VAD_BASE = "/ask-live/vad/";');
    expect(live).not.toMatch(/https?:\/\/(cdn|unpkg|jsdelivr)/);
    const sums = read("public/ask-live/vad/README.md").match(/^[0-9a-f]{64}  \S+$/gm)!;
    expect(sums).toHaveLength(6);
    for (const line of sums) {
      const [hash, name] = line.split("  ");
      expect(createHash("sha256").update(readFileSync(`public/ask-live/vad/${name}`)).digest("hex"), name).toBe(hash);
    }
  });

  it("never names a cost, IT, or a sign-in reassurance on screen", () => {
    for (const text of [live, read("components/kelly-live-player.ts"), read("docs/KELLY-LIVE-VOICE.md")]) {
      expect(text).not.toMatch(/\bcost|\bprice|per minute|sign-in required|no sign-in/i);
      expect(text).not.toMatch(/\bIT\b/);
    }
  });
});
