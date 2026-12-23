/**
 * John reading Ask's answers (owner, 2026-12-20: John is the voice of Ask; 2026-12-22: he starts within seconds).
 *
 * Until now the page waited for the whole answer, sent all of it to the voice in one request and then waited until
 * enough sound was in hand. Now each sentence is sent as soon as it is written and checked, and it plays as its first
 * sound arrives; the next one is fetched while it plays. `follow` takes the answer written so far, `finish` the
 * finished one, `speak` a finished answer when the person selects Listen.
 *
 * When the checks change words that were already queued, the queue is corrected and John goes back to the first
 * sentence that changed, so what is heard is what the page shows.
 *
 * Where the quick service is not set up, the earlier service reads the finished answer, also as John
 * (components/ask-speech.ts). When John cannot be reached the reader is told. Another voice never stands in.
 */
import { VOICE_BY_AREA } from "@/lib/voice-areas";
import { sameStart, sentencesToSpeak } from "@/lib/ask/spoken-sentences";
import { KellySpeaker, speakable } from "./ask-speech";

export const JOHN_ROUTE = "/api/ask/john";
const SAMPLE_RATE = 24_000;
/** Sound is scheduled this far ahead, so a late packet does not click. */
const LEAD_SECONDS = 0.08;

/** Turns a stream of 16-bit little-endian PCM bytes into samples, carrying an odd byte to the next chunk. */
export class PcmDecoder {
  private odd: number | null = null;
  push(chunk: Uint8Array): Float32Array {
    let bytes = chunk;
    if (this.odd !== null) { const joined = new Uint8Array(chunk.length + 1); joined[0] = this.odd; joined.set(chunk, 1); bytes = joined; this.odd = null; }
    if (bytes.length % 2) { this.odd = bytes[bytes.length - 1]; bytes = bytes.subarray(0, bytes.length - 1); }
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const samples = new Float32Array(bytes.length / 2);
    for (let i = 0; i < samples.length; i++) samples[i] = view.getInt16(i * 2, true) / 0x8000;
    return samples;
  }
}

/** The quick service is not set up on this site. Not a failure: the earlier service reads instead, also as John. */
class NotSetUp extends Error {}

type Reading = { text: string; control: AbortController; sources: Set<AudioBufferSourceNode> };

export class AskReader {
  private context: AudioContext | null = null;
  private readings: Reading[] = [];
  /** The next reading to fetch. Readings before it were fetched, and are playing or played. */
  private next = 0;
  private fetching = false;
  private playUntil = 0;
  private epoch = 0;
  private open = false;
  private complete = false;
  private started = false;
  private finalText = "";
  private quick: boolean | null = null;
  private endTimer: ReturnType<typeof setTimeout> | null = null;
  private earlier: KellySpeaker | null = null;

  constructor(private onState: (speaking: boolean) => void, private onError: () => void, private onStart?: () => void, private fetcher: typeof fetch = (...args) => fetch(...args)) {}

  /** Call from a click or key press so the browser allows sound (iPhone Safari requires it). */
  unlock() {
    if (!this.context) {
      const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.context = new Context();
    }
    void this.context.resume();
    if (this.quick !== true) this.fallback().unlock();
  }

  /** Asks the server to get John and the library search ready, so the first question after a quiet spell is not slower. */
  warm() {
    void this.fetcher(JOHN_ROUTE, { cache: "no-store" })
      .then(reply => reply.ok ? reply.json() as Promise<{ quick?: unknown }> : null)
      .then(body => { if (typeof body?.quick === "boolean") this.quick = body.quick; })
      .catch(() => { /* The reading itself reports a voice that cannot be reached. */ });
  }

  /** Whether John has started this reading. */
  get heard() { return this.started; }

  /** Begins a new reading. `follow` and `finish` give it the words. */
  begin() { this.silence(); this.open = true; }

  /** The answer written so far. Sentences that are complete are read; the unfinished end waits. */
  follow(text: string) { if (this.open && this.quick !== false) this.take(sentencesToSpeak(text, speakable)); }

  /** The finished answer. */
  finish(text: string) {
    if (!this.open) return;
    this.finalText = text; this.complete = true;
    if (this.quick === false) { this.readWithEarlierService(); return; }
    this.take(sentencesToSpeak(text, speakable, true));
    if (!this.readings.length) this.fail();
    else this.endWhenSilent();
  }

  /** Reads a finished answer from the top. */
  speak(text: string) { this.begin(); this.finish(text); }

  /** Stops at once and forgets everything queued. */
  stop() { this.silence(); this.onState(false); }

  private silence() {
    this.epoch++;
    this.cutFrom(0);
    this.open = false; this.complete = false; this.started = false; this.finalText = ""; this.playUntil = 0; this.fetching = false;
    if (this.endTimer) clearTimeout(this.endTimer);
    this.endTimer = null;
    this.earlier?.stop();
  }

  private fail() { this.silence(); this.onState(false); this.onError(); }

  private fallback() { return this.earlier ??= new KellySpeaker(on => this.onState(on), () => this.fail(), "ask", () => this.onStart?.()); }
  private readWithEarlierService() { void this.fallback().speak(this.finalText); }

  /** Drops the readings from `index` on, playing or not. */
  private cutFrom(index: number) {
    for (const reading of this.readings.splice(index)) {
      reading.control.abort();
      for (const source of reading.sources) { try { source.onended = null; source.stop(); } catch { /* stopped */ } }
      reading.sources.clear();
    }
    this.next = Math.min(this.next, index);
  }

  private take(sentences: string[]) {
    const said = this.readings.map(reading => reading.text);
    const kept = sameStart(said, sentences);
    // While the answer is being written, a shorter text only means that less of it is settled.
    if (kept < said.length && (kept < sentences.length || this.complete)) {
      this.cutFrom(kept);
      this.playUntil = 0;
      for (const reading of this.readings) for (const source of reading.sources) this.playUntil = Math.max(this.playUntil, (source as AudioBufferSourceNode & { endsAt?: number }).endsAt ?? 0);
    }
    if (this.readings.length === kept) for (const text of sentences.slice(kept)) this.readings.push({ text, control: new AbortController(), sources: new Set() });
    void this.pump(this.epoch);
  }

  /** Fetches one reading at a time, in order: the service makes sound about twice as fast as it plays. */
  private async pump(epoch: number) {
    if (this.fetching) return;
    this.fetching = true;
    try {
      while (epoch === this.epoch && this.next < this.readings.length) {
        const reading = this.readings[this.next++];
        try { await this.read(reading); }
        catch (error) {
          if (epoch !== this.epoch) return;
          if (reading.control.signal.aborted) continue;
          if (error instanceof NotSetUp) { this.quick = false; this.cutFrom(0); if (this.complete) this.readWithEarlierService(); return; }
          console.warn("Ask voice", error);
          this.fail();
          return;
        }
      }
    } finally { if (epoch === this.epoch) this.fetching = false; }
    this.endWhenSilent();
  }

  private async read(reading: Reading) {
    const { signal } = reading.control;
    const reply = await this.fetcher(JOHN_ROUTE, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: reading.text }), signal });
    if (reply.status === 501) throw new NotSetUp();
    if (!reply.ok || !reply.body) throw new Error(`voice ${reply.status}`);
    this.quick = true;
    const reader = reply.body.getReader(), decoder = new PcmDecoder();
    let heard = false;
    for (;;) {
      const { done, value } = await reader.read();
      if (signal.aborted) return;
      if (done) break;
      const samples = decoder.push(value);
      if (samples.length) { this.play(reading, samples); heard = true; }
    }
    if (!heard) throw new Error("No playable audio");
  }

  private play(reading: Reading, samples: Float32Array) {
    const context = this.context;
    if (!context || context.state === "closed") throw new Error("Sound is not available");
    const buffer = context.createBuffer(1, samples.length, SAMPLE_RATE);
    buffer.getChannelData(0).set(samples);
    const source = context.createBufferSource() as AudioBufferSourceNode & { endsAt?: number };
    source.buffer = buffer; source.connect(context.destination);
    const at = Math.max(context.currentTime + LEAD_SECONDS, this.playUntil);
    source.start(at);
    this.playUntil = source.endsAt = at + buffer.duration;
    reading.sources.add(source);
    source.onended = () => { reading.sources.delete(source); };
    if (!this.started) { this.started = true; this.onState(true); this.onStart?.(); }
  }

  /** Reports the end once the finished answer has been fetched and heard. */
  private endWhenSilent() {
    if (this.endTimer) clearTimeout(this.endTimer);
    this.endTimer = null;
    if (!this.complete || !this.started || this.fetching || this.next < this.readings.length) return;
    const epoch = this.epoch, left = this.context ? this.playUntil - this.context.currentTime : 0;
    this.endTimer = setTimeout(() => {
      if (epoch !== this.epoch) return;
      if (this.context && this.playUntil - this.context.currentTime > 0.02) this.endWhenSilent();
      else this.stop();
    }, Math.max(0, left) * 1000 + 30);
  }
}

/** Ask's voice comes from the owner's table and cannot be chosen by a page (lib/voice-areas.ts). */
export const ASK_VOICE: "john" = VOICE_BY_AREA.ask;
