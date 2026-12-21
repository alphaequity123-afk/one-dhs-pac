/**
 * Kelly's voice for Ask (owner, 2026-12-21), in the browser: Ask's words are read a sentence or a few at a time
 * through /api/ask/kelly-live, which streams 24 kHz mono 16-bit PCM from the program's own voice service. The
 * first sentence plays as soon as its first audio arrives, the next ones are fetched while it plays, and they are
 * scheduled back to back so there are no gaps. `stop()` silences everything at once and forgets the queue: that is
 * how the person interrupts by talking.
 *
 * Used by the live conversation (components/ask-live.tsx) and by "Listen" on a written answer (AskSpeaker below).
 * When the voice cannot be reached the reader is told; another voice never stands in.
 */
import { speakable } from "./ask-speech";

export const KELLY_LIVE_ROUTE = "/api/ask/kelly-live";
const SAMPLE_RATE = 24000;
/** Readings fetched ahead of the one playing. */
const PREFETCH = 2;

/** Text before the suggested follow-up questions, which are shown as choices rather than read. */
export const spokenPart = (text: string) => text.split(/^[ \t]*[*_#]*[ \t]*Questions to explore next/im)[0];

const ABBREVIATION = /(?:^|\s)(?:[A-Z]|e\.g|i\.e|Mr|Mrs|Ms|Dr|St|vs|etc|No|U\.S|Minn|Jan|Feb|Mar|Apr|Aug|Sept|Oct|Nov|Dec)\.$/;

/**
 * Splits text that has arrived so far into whole sentences, cleaned for speaking. `used` is how many characters of
 * `text` they came from; the rest is still being written. A sentence ends at . ! or ? followed by a space or a line
 * break, or at a line break (a heading or list item). Very short pieces are joined to the next one so each reading
 * sounds natural. With `final`, everything is used.
 */
export function takeSentences(text: string, final = false): { sentences: string[]; used: number } {
  const pieces: Array<{ text: string; end: number }> = [];
  let start = 0;
  const boundary = /([.!?]["'”’)\]]*)(\s+)|(\n+)/g;
  for (let m: RegExpExecArray | null; (m = boundary.exec(text));) {
    const candidate = text.slice(start, m.index + (m[1]?.length ?? 0));
    if (m[1] && ABBREVIATION.test(candidate.trimEnd())) continue;
    start = m.index + m[0].length;
    pieces.push({ text: candidate, end: start });
  }
  if (final && text.slice(start).trim()) pieces.push({ text: text.slice(start), end: text.length });
  const sentences: string[] = [];
  let carry = "", used = 0;
  for (const piece of pieces) {
    const spoken = speakable(piece.text).replace(/\s+/g, " ").trim();
    if (/[\p{L}\p{N}]/u.test(spoken)) carry = carry ? `${carry} ${spoken}` : spoken;
    if (!carry || carry.length >= 25) { if (carry) sentences.push(carry); carry = ""; used = piece.end; }
  }
  if (carry && final) { sentences.push(carry); used = text.length; }
  return { sentences, used: final ? text.length : used };
}

/** 16 kHz mono samples in [-1, 1] as a 16-bit PCM WAV file, the format the voice service hears. */
export function encodeWav16k(samples: Float32Array): Uint8Array {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const text = (at: number, value: string) => { for (let i = 0; i < value.length; i++) bytes[at + i] = value.charCodeAt(i); };
  text(0, "RIFF"); view.setUint32(4, 36 + samples.length * 2, true); text(8, "WAVE");
  text(12, "fmt "); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, 16000, true); view.setUint32(28, 32000, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, "data"); view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return bytes;
}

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

type Reading = {
  text: string;
  chunks: Float32Array[];
  done: boolean;
  failed: string | null;
  started: boolean;
  wake: (() => void) | null;
  control: AbortController;
};

export type PlayerEvents = {
  /** Kelly started or stopped making sound. */
  onSpeaking?: (speaking: boolean) => void;
  /** Kelly's voice could not be reached or could not play. The message is for the reader. */
  onUnavailable?: (message: string) => void;
  /** Everything queued has been read. */
  onIdle?: () => void;
};

/** Plays queued readings in order, back to back, with the next ones fetched while one plays. */
export class KellyLivePlayer {
  private context: AudioContext | null = null;
  private queue: Reading[] = [];
  private sources = new Set<AudioBufferSourceNode>();
  private playUntil = 0;
  private epoch = 0;
  private running = false;
  private speaking = false;
  private closed = false;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private events: PlayerEvents = {}, private fetcher: typeof fetch = (...args) => fetch(...args)) {}

  /** Call from a click or key press so the browser allows sound (iPhone Safari requires it). */
  unlock(shared?: AudioContext) {
    if (shared && this.context !== shared) this.context = shared;
    if (!this.context) {
      const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.context = new Context();
    }
    void this.context.resume();
    // A silent moment started inside the gesture keeps iPhone Safari's audio route open.
    try { const silent = this.context.createBuffer(1, 1, SAMPLE_RATE); const source = this.context.createBufferSource(); source.buffer = silent; source.connect(this.context.destination); source.start(); } catch { /* optional */ }
  }

  get busy() { return this.queue.length > 0 || this.speaking; }

  /** Adds readings to the end of the queue. */
  enqueue(...texts: string[]) {
    if (this.closed) return;
    for (const text of texts) if (text.trim()) this.queue.push({ text, chunks: [], done: false, failed: null, started: false, wake: null, control: new AbortController() });
    this.prefetch();
    if (!this.running) void this.run(this.epoch);
  }

  /** Stops at once and forgets everything queued. */
  stop() {
    this.epoch++;
    for (const reading of this.queue) reading.control.abort();
    this.queue = [];
    for (const source of this.sources) { try { source.onended = null; source.stop(); } catch { /* stopped */ } }
    this.sources.clear();
    this.playUntil = 0;
    this.running = false;
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.setSpeaking(false);
  }

  /** Stops for good. A context passed to `unlock` belongs to the caller and is left open. */
  close(ownsContext = true) { this.stop(); this.closed = true; if (ownsContext) void this.context?.close().catch(() => {}); this.context = null; }

  private setSpeaking(on: boolean) { if (this.speaking !== on) { this.speaking = on; this.events.onSpeaking?.(on); } }

  private prefetch() {
    for (const reading of this.queue.slice(0, PREFETCH + 1)) if (!reading.started) void this.fetchReading(reading);
  }

  private async fetchReading(reading: Reading) {
    reading.started = true;
    const notify = () => { const wake = reading.wake; reading.wake = null; wake?.(); };
    try {
      const reply = await this.fetcher(KELLY_LIVE_ROUTE, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: reading.text }), signal: reading.control.signal });
      if (!reply.ok || !reply.body) {
        const body = await reply.json().catch(() => null) as { error?: unknown } | null;
        throw new Error(typeof body?.error === "string" ? body.error : "Kelly’s voice is not available right now.");
      }
      const reader = reply.body.getReader(), decoder = new PcmDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const samples = decoder.push(value);
        if (samples.length) { reading.chunks.push(samples); notify(); }
      }
    } catch (error) {
      if (!reading.control.signal.aborted) reading.failed = error instanceof Error && error.message ? error.message : "Kelly’s voice is not available right now.";
    }
    reading.done = true;
    notify();
  }

  private schedule(samples: Float32Array) {
    const context = this.context!;
    const buffer = context.createBuffer(1, samples.length, SAMPLE_RATE);
    buffer.getChannelData(0).set(samples);
    const source = context.createBufferSource();
    source.buffer = buffer; source.connect(context.destination);
    const at = Math.max(context.currentTime + 0.05, this.playUntil);
    source.start(at); this.playUntil = at + buffer.duration;
    this.sources.add(source);
    source.onended = () => { this.sources.delete(source); };
    this.setSpeaking(true);
  }

  private async run(epoch: number) {
    this.running = true;
    if (!this.context) this.unlock();
    while (epoch === this.epoch && this.queue.length) {
      const reading = this.queue[0];
      let used = 0;
      for (;;) {
        while (used < reading.chunks.length) this.schedule(reading.chunks[used++]);
        if (reading.done) break;
        await new Promise<void>(resolve => { reading.wake = resolve; });
        if (epoch !== this.epoch) return;
      }
      if (reading.failed && !used) {
        const message = reading.failed;
        this.stop();
        this.events.onUnavailable?.(message);
        return;
      }
      this.queue.shift();
      this.prefetch();
    }
    if (epoch !== this.epoch) return;
    this.running = false;
    this.waitForSilence(epoch);
  }

  private waitForSilence(epoch: number) {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    const left = this.context ? Math.max(0, this.playUntil - this.context.currentTime) : 0;
    this.idleTimer = setTimeout(() => {
      if (epoch !== this.epoch || this.running || this.queue.length) return;
      if (this.context && this.playUntil - this.context.currentTime > 0.02) { this.waitForSilence(epoch); return; }
      this.setSpeaking(false);
      this.events.onIdle?.();
    }, left * 1000 + 30);
  }
}

/**
 * Reads a written Ask answer aloud in Kelly's voice, sentence by sentence (owner, 2026-12-21). The same shape as the
 * earlier reader, so Ask's answer controls use it unchanged: `unlock()` in the click, then `speak(text)`.
 * `area` is always "ask": Ask's voice comes from the owner's table (lib/voice-areas.ts) and cannot be chosen here.
 */
export class AskSpeaker {
  private player: KellyLivePlayer;
  constructor(private onState: (speaking: boolean) => void, private onError: () => void, area: "ask", private onStart?: () => void) {
    void area;
    let started = false;
    this.player = new KellyLivePlayer({
      onSpeaking: on => { if (on && !started) { started = true; this.onStart?.(); } if (on) this.onState(true); },
      onIdle: () => { started = false; this.onState(false); },
      onUnavailable: () => { started = false; this.onState(false); this.onError(); },
    });
  }
  unlock() { this.player.unlock(); }
  stop() { this.player.stop(); this.onState(false); }
  pause() { /* Readings are short; stopping and listening again starts from the top. */ }
  resume() { /* See pause. */ }
  async speak(text: string) {
    this.player.stop();
    const { sentences } = takeSentences(spokenPart(text), true);
    if (!sentences.length) { this.onError(); return; }
    this.player.enqueue(...sentences);
  }
}
