/** John reads Ask answers a sentence at a time, while they are written (owner, 2026-12-22). */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sameStart, sentencesToSpeak, withinLimit } from "@/lib/ask/spoken-sentences";
import { speakable } from "@/components/ask-speech";
import { AskReader, JOHN_ROUTE, PcmDecoder } from "@/components/ask-reader";

type Played = { at: number; stopped: boolean };
let played: Played[], clock: { currentTime: number } | undefined;
class FakeContext {
  state = "running"; destination = {}; currentTime = 0;
  constructor() { clock ??= this; }
  resume() { return Promise.resolve(); }
  createBuffer(_: number, length: number, rate: number) { return { duration: length / rate, getChannelData: () => new Float32Array(length) }; }
  createBufferSource() {
    const source = { at: 0, stopped: false, buffer: null, onended: null, connect() {}, start(at: number) { this.at = at; played.push(this); }, stop() { this.stopped = true; } };
    return source;
  }
}
const settle = (ms = 15) => new Promise(resolve => setTimeout(resolve, ms));
/** A tenth of a second of sound for each reading. */
function reader(status = 200) {
  const said: string[] = [], log: string[] = [], urls: string[] = [];
  const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
    urls.push(url);
    said.push(JSON.parse(String(init?.body)).text);
    return status === 200 ? new Response(new Uint8Array(4800)) : Response.json({}, { status });
  });
  const voice = new AskReader(on => log.push(on ? "speaking" : "silent"), () => log.push("error"), () => log.push("started"), fetcher as unknown as typeof fetch);
  voice.unlock();
  return { voice, said, log, urls };
}

beforeEach(() => {
  played = []; clock = undefined;
  vi.stubGlobal("AudioContext", FakeContext);
  vi.stubGlobal("window", { AudioContext: FakeContext });
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("which sentences are ready to be spoken", () => {
  it("leaves the unfinished end out, and citation numbers and formatting unspoken", () => {
    expect(sentencesToSpeak("Start with the person’s own words. [1] Then ask what", speakable)).toEqual(["Start with the person’s own words."]);
    expect(sentencesToSpeak("Ask the team to check these:\n- **Source:** What policy applies here?\n- x", speakable)).toEqual(["Ask the team to check these:", "Source: What policy applies here?"]);
  });
  it("speaks a finished sentence at the end of the text without waiting for the next one", () => {
    expect(sentencesToSpeak("Start with the person’s own words. [1]", speakable)).toEqual(["Start with the person’s own words."]);
    expect(sentencesToSpeak("Ask the team about the plan with Dr.", speakable)).toEqual([]);
  });
  it("does not stop at a title or join a clipped fragment on its own", () => {
    expect(sentencesToSpeak("Yes. Ask Dr. Lee about the plan first. More", speakable)).toEqual(["Yes. Ask Dr. Lee about the plan first."]);
  });
  it("never reads the suggested questions", () => {
    expect(sentencesToSpeak("The end is near for this one\n\nQuestions to explore next:\n- And then?", speakable, true)).toEqual(["The end is near for this one"]);
  });
  it("gives the same sentences for the same beginning, however much has been written", () => {
    const full = "First, ask the person what they need. Second, write it down plainly. 1. Do this now, please.\nLast one here.";
    let before: string[] = [];
    for (let n = 0; n <= full.length; n++) {
      const now = sentencesToSpeak(full.slice(0, n), speakable);
      expect(sameStart(before, now)).toBe(before.length);
      before = now;
    }
  });
  it("keeps every request within what the voice service accepts", () => {
    expect(withinLimit("word, ".repeat(300)).every(part => part.length > 0 && part.length <= 560)).toBe(true);
    expect(withinLimit("x".repeat(1500)).join("")).toBe("x".repeat(1500));
  });
});

describe("John reads while the answer is written", () => {
  it("starts on the first finished sentence and reads each one once, back to back", async () => {
    const { voice, said, log, urls } = reader();
    voice.begin();
    voice.follow("Ask the person what matters most. Then write down what");
    await settle();
    expect(log).toEqual(["speaking", "started"]);
    voice.finish("Ask the person what matters most. Then write down what they said.");
    await settle();
    expect(said).toEqual(["Ask the person what matters most.", "Then write down what they said."]);
    expect(new Set(urls)).toEqual(new Set([JOHN_ROUTE]));
    expect(played[1].at).toBeCloseTo(played[0].at + 0.1, 3);
    clock!.currentTime = 9;
    await settle(500);
    expect(log.at(-1)).toBe("silent");
  });
  it("goes back to the first sentence that the checks changed", async () => {
    const { voice, said } = reader();
    voice.begin();
    voice.follow("The first sentence stays the same. The second one is wrong here. x");
    await settle();
    voice.follow("The first sentence stays the same. The second one is right here. x");
    await settle();
    expect(played[0].stopped).toBe(false);
    expect(played[1].stopped).toBe(true);
    expect(said).toEqual(["The first sentence stays the same.", "The second one is wrong here.", "The second one is right here."]);
  });
  it("says nothing twice when the page starts the text over with the same words", async () => {
    const { voice, said } = reader();
    voice.begin(); voice.follow("The first sentence stays the same. x"); await settle();
    voice.follow(""); voice.follow("The first sentence stays the same. x"); await settle();
    expect(said).toHaveLength(1);
  });
  it("is silent at once when stopped, whatever is written afterwards", async () => {
    const { voice, said, log } = reader();
    voice.begin(); voice.follow("The first sentence stays the same. x"); await settle();
    voice.stop();
    voice.follow("The first sentence stays the same. The second sentence comes after. x"); voice.finish("Everything is here for the reader."); await settle();
    expect(said).toHaveLength(1);
    expect(played.every(sound => sound.stopped)).toBe(true);
    expect(log.at(-1)).toBe("silent");
  });
  it("reports a voice that cannot be reached and asks no other voice", async () => {
    const { voice, urls, log } = reader(503);
    voice.speak("The first sentence stays the same. The second sentence."); await settle();
    expect(urls).toEqual([JOHN_ROUTE]);
    expect(log).toEqual(["silent", "error"]);
  });
  it("uses the earlier service, also John, for the whole answer where the quick one is not set up", async () => {
    const { voice } = reader(501);
    const whole: string[] = [];
    (voice as unknown as { fallback(): { speak(text: string): Promise<void> } }).fallback().speak = async text => { whole.push(text); };
    voice.begin(); voice.follow("The first sentence stays the same. x"); await settle();
    expect(whole).toEqual([]);
    voice.finish("The first sentence stays the same. The end."); await settle();
    expect(whole).toEqual(["The first sentence stays the same. The end."]);
  });
  it("puts samples back together across uneven packets", () => {
    const decoder = new PcmDecoder();
    expect([...decoder.push(new Uint8Array([0, 0x40, 0]))]).toEqual([0.5]);
    expect([...decoder.push(new Uint8Array([0xc0]))]).toEqual([-0.5]);
  });
});

describe("the page loads this reader", () => {
  it("has no other file of the same name, because the build and the tests would each choose a different one", async () => {
    const { readdirSync } = await import("node:fs");
    expect(readdirSync("components").filter(name => /^ask-reader\.[jt]sx?$/.test(name))).toEqual(["ask-reader.ts"]);
  });
});
