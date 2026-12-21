/**
 * Spoken Ask in the single conversation window (owner, 2026-11-30): the person talks, pauses, and the answer is
 * written and then read aloud. Turn-taking: the microphone pauses while the answer is spoken.
 * The voice follows the area being read (lib/voice-areas.ts): John for Ask, Kelly for every other read-aloud.
 */
import { VOICE_BY_AREA, type LiveVoiceArea } from "@/lib/voice-areas";

/** Text fit for speaking: no citation marks, markdown or link syntax. */
export function speakable(text: string): string {
  return text
    .replace(/\[(\d+(?:\s*,\s*\d+)*)\]/g, "")
    // Removing a citation mark must not leave a space before the punctuation that followed it.
    .replace(/[ \t]+([,.;:!?])/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/^\s*[-*•]\s+/gm, "")
    .replace(/^\s*\d+\.\s+/gm, "")
    .replace(/[*_`>|]/g, "")
    .replace(/\s+\n/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

/** Splits text that has arrived so far into whole sentences ready to speak, and the unfinished remainder. */
export function readySentences(text: string): { ready: string; rest: string } {
  const cut = Math.max(text.lastIndexOf(". "), text.lastIndexOf("? "), text.lastIndexOf("! "), text.lastIndexOf(".\n"), text.lastIndexOf("\n\n"));
  if (cut < 0) return { ready: "", rest: text };
  return { ready: text.slice(0, cut + 1), rest: text.slice(cut + 1) };
}

/**
 * Whether a voice's own service can be reached (GET /api/ask/speak), asked once every two minutes at most. When the
 * route cannot say, the reading is tried as before. Usability re-measure, 2026-12-21: every Ask answer on One DSD
 * began with a reading request that failed while John's service was unreachable.
 */
const reachability = new Map<string, { at: number; answer: Promise<boolean> }>();
export function voiceReachable(voice: "john" | "kelly", ask: typeof fetch = (...args) => fetch(...args)): Promise<boolean> {
  const known = reachability.get(voice);
  if (known && Date.now() - known.at < 120_000) return known.answer;
  const answer = ask(`/api/ask/speak?voice=${voice}`, { headers: { accept: "application/json" }, cache: "no-store" })
    .then(reply => reply.ok ? reply.json() as Promise<{ available?: unknown }> : null)
    .then(body => body?.available !== false)
    .catch(() => true);
  reachability.set(voice, { at: Date.now(), answer });
  return answer;
}

/**
 * Reads a whole answer as one continuous recording. The voice service makes the audio in pieces; playback
 * waits until enough is ready that the rest will arrive before it is needed, so there are no pauses mid-answer.
 */
export class KellySpeaker {
  private context: AudioContext | null = null;
  private sources = new Set<AudioBufferSourceNode>();
  private abort: AbortController | null = null;
  private epoch = 0;
  private speaking = false;
  private voice: "john" | "kelly";
  /** `area` says what is being read; the voice comes from the owner's table and cannot be chosen here. */
  constructor(private onState: (speaking: boolean) => void, private onError: () => void, area: LiveVoiceArea, private onStart?: () => void) { this.voice = VOICE_BY_AREA[area]; }

  /** Call from a click or key press so the browser allows sound. */
  unlock() { if (!this.context) this.context = new AudioContext(); void this.context.resume(); }

  stop() {
    this.epoch++;
    try { this.abort?.abort(); } catch { /* stopped */ }
    for (const source of this.sources) { try { source.onended = null; source.stop(); } catch { /* stopped */ } }
    this.sources.clear();
    this.set(false);
  }

  /** Holds the reading where it is; `resume` carries on from the same word. */
  pause() { void this.context?.suspend(); }
  resume() { void this.context?.resume(); }

  private set(on: boolean) { if (this.speaking !== on) { this.speaking = on; this.onState(on); } }

  async speak(text: string) {
    const clean = speakable(text);
    this.stop();
    if (!clean) { this.onError(); return; }
    const epoch = this.epoch;
    if (!this.context) this.context = new AudioContext();
    const context = this.context;
    const control = new AbortController(); this.abort = control;
    this.set(true);
    // About 2.5 words a second at Kelly's pace.
    const expected = Math.max(2, clean.split(/\s+/).length / 2.5);
    const ready: AudioBuffer[] = [];
    let received = 0, firstAt = 0, firstLength = 0, playing = false, playUntil = 0, finished = false;
    const schedule = (audio: AudioBuffer) => {
      const source = context.createBufferSource();
      source.buffer = audio; source.connect(context.destination);
      const start = Math.max(context.currentTime + 0.08, playUntil);
      source.start(start); playUntil = start + audio.duration;
      this.sources.add(source);
      source.onended = () => { this.sources.delete(source); if (epoch === this.epoch && finished && !this.sources.size) this.set(false); };
    };
    const maybeStart = () => {
      if (playing) return;
      let go = finished;
      if (!go && ready.length >= 2) {
        const rate = (received - firstLength) / Math.max(0.2, (performance.now() - firstAt) / 1000);
        go = rate > 0 && ((expected - received) / rate) * 1.15 <= received;
      }
      if (!go) return;
      playing = true;
      if (epoch === this.epoch) this.onStart?.();
      for (const audio of ready.splice(0)) schedule(audio);
    };
    try {
      const request = { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: clean, voice: this.voice }), signal: control.signal };
      // The voice is always named, and both routes refuse a voice they cannot produce, so a reading is never
      // answered in another voice.
      // The voice's own service is asked for the reading only when it can be reached, so a reading never starts with
      // a request that fails. When it cannot, Kelly's reading stops here and the written answer stays.
      let reply = await voiceReachable(this.voice) ? await fetch("/api/ask/speak", request) : new Response(null, { status: 503 });
      if (epoch !== this.epoch) return;
      // John can also be reached through the division program's voice route, which knows him by name. Kelly has no
      // second route: that program's unnamed voice is not confirmed to be hers.
      if (this.voice === "john" && !reply.ok && epoch === this.epoch && !control.signal.aborted) reply = await fetch("/api/ask/read-aloud", request);
      if (!reply.ok || !reply.body) throw new Error(`voice ${reply.status}`);
      const reader = reply.body.getReader(), decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (epoch !== this.epoch) return;
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let at: number;
        // One packet per line: "data: {...}" from this app's voice route, plain "{...}" from the division program's.
        while ((at = buffer.indexOf("\n")) >= 0) {
          const line = buffer.slice(0, at).replace(/^data:\s*/, "").trim(); buffer = buffer.slice(at + 1);
          if (!line.startsWith("{")) continue;
          const packet = JSON.parse(line);
          if (packet.error) throw new Error("voice could not finish");
          if (!packet.audio) continue;
          const bytes = Uint8Array.from(atob(packet.audio), c => c.charCodeAt(0));
          const audio = await context.decodeAudioData(bytes.buffer);
          if (epoch !== this.epoch) return;
          if (!firstAt) { firstAt = performance.now(); firstLength = audio.duration; }
          received += audio.duration;
          if (playing) schedule(audio); else { ready.push(audio); maybeStart(); }
        }
      }
      if (!received || context.state === "suspended") throw new Error("No playable audio");
      finished = true;
      maybeStart();
      if (!this.sources.size) this.set(false);
    } catch (error) {
      if (epoch === this.epoch && !control.signal.aborted) { this.stop(); this.onError(); console.warn("Ask voice", error); }
    }
  }
}

type Recognition = {
  continuous: boolean; interimResults: boolean; lang: string;
  onresult: ((event: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null; onerror: ((event: { error: string }) => void) | null;
  start(): void; stop(): void; abort(): void;
};

export function speechRecognitionAvailable() {
  return typeof window !== "undefined" && Boolean((window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition || (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition);
}

/**
 * Listens until the person has finished: after a pause of about two and a half seconds with something said,
 * the whole statement is handed over at once.
 */
export class Listener {
  private recognition: Recognition | null = null;
  private active = false;
  private finalText = "";
  private timer: ReturnType<typeof setTimeout> | null = null;
  constructor(private onText: (text: string) => void, private onDone: (text: string) => void, private onProblem: (message: string) => void, private pauseMs = 2000) {}

  start() {
    const Impl = (window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }).SpeechRecognition
      ?? (window as unknown as { webkitSpeechRecognition?: new () => Recognition }).webkitSpeechRecognition;
    if (!Impl) { this.onProblem("Voice input isn't available in this browser. Chrome or Edge supports it."); return; }
    this.active = true; this.finalText = "";
    const recognition = new Impl();
    recognition.continuous = true; recognition.interimResults = true; recognition.lang = navigator.language || "en-US";
    recognition.onresult = event => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) this.finalText += result[0].transcript; else interim += result[0].transcript;
      }
      this.onText((this.finalText + interim).trim());
      if (this.timer) clearTimeout(this.timer);
      this.timer = setTimeout(() => this.finish(), this.pauseMs);
    };
    recognition.onerror = event => { if (event.error === "not-allowed" || event.error === "service-not-allowed") { this.active = false; this.onProblem("Allow microphone access for this site to talk to Ask."); } };
    // Browsers end recognition after a while; keep listening until the person's turn is done.
    recognition.onend = () => { if (this.active && this.recognition === recognition) { try { recognition.start(); } catch { /* restarted */ } } };
    this.recognition = recognition;
    try { recognition.start(); } catch { /* already started */ }
  }

  private finish() {
    const text = this.finalText.trim();
    if (!text) return;
    this.pause();
    this.onDone(text);
  }

  /** Stops listening for now (while Kelly answers). */
  pause() {
    this.active = false;
    if (this.timer) clearTimeout(this.timer); this.timer = null;
    const recognition = this.recognition; this.recognition = null;
    try { recognition?.abort(); } catch { /* stopped */ }
    this.finalText = "";
  }
  get listening() { return this.active; }
}
