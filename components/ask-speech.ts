/**
 * Spoken Ask in the single conversation window (owner, 2026-11-30): the person talks, pauses, and the answer is
 * written and then read aloud in the approved Kelly voice. Turn-taking: the microphone pauses while Kelly speaks.
 */

/** Text fit for speaking: no citation marks, markdown or link syntax. */
export function speakable(text: string): string {
  return text
    .replace(/\[(\d+(?:\s*,\s*\d+)*)\]/g, "")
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

export class KellySpeaker {
  private queue: string[] = [];
  private busy = false;
  private context: AudioContext | null = null;
  private sources = new Set<AudioBufferSourceNode>();
  private playUntil = 0;
  private abort: AbortController | null = null;
  private epoch = 0;
  private finished = false;
  constructor(private onState: (speaking: boolean) => void, private onError: () => void) {}

  /** Call from a click or key press so the browser allows sound. */
  unlock() { if (!this.context) this.context = new AudioContext(); void this.context.resume(); }

  say(text: string) {
    const clean = speakable(text);
    if (!clean) return;
    this.finished = false;
    this.queue.push(clean);
    this.onState(true);
    void this.pump();
  }
  /** No more text is coming for this answer. */
  done() { this.finished = true; this.checkIdle(); }

  stop() {
    this.epoch++; this.queue = []; this.finished = true;
    try { this.abort?.abort(); } catch { /* stopped */ }
    for (const source of this.sources) { try { source.stop(); } catch { /* stopped */ } }
    this.sources.clear(); this.playUntil = 0; this.busy = false;
    this.onState(false);
  }

  private async pump() {
    if (this.busy) return;
    const text = this.queue.shift();
    if (!text) { this.checkIdle(); return; }
    this.busy = true;
    const epoch = this.epoch;
    const control = new AbortController(); this.abort = control;
    try {
      const reply = await fetch("/api/ask/speak", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }), signal: control.signal });
      if (!reply.ok || !reply.body) throw new Error(`voice ${reply.status}`);
      const reader = reply.body.getReader(), decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done || epoch !== this.epoch) break;
        buffer += decoder.decode(value, { stream: true });
        let at: number;
        while ((at = buffer.indexOf("\n\n")) >= 0) {
          const line = buffer.slice(0, at).split("\n").find(l => l.startsWith("data: ")); buffer = buffer.slice(at + 2);
          if (!line) continue;
          const packet = JSON.parse(line.slice(6));
          if (packet.audio) await this.play(packet.audio, epoch);
          else if (packet.error) throw new Error("voice could not finish");
        }
      }
    } catch (error) {
      if (epoch === this.epoch && !control.signal.aborted) { this.queue = []; this.onError(); console.warn("Ask voice", error); }
    } finally {
      this.busy = false;
      if (epoch === this.epoch) void this.pump();
    }
  }

  private async play(base64: string, epoch: number) {
    if (!this.context) this.context = new AudioContext();
    const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
    const audio = await this.context.decodeAudioData(bytes.buffer);
    if (epoch !== this.epoch) return;
    const source = this.context.createBufferSource();
    source.buffer = audio; source.connect(this.context.destination);
    const start = Math.max(this.context.currentTime + 0.05, this.playUntil);
    source.start(start); this.playUntil = start + audio.duration;
    this.sources.add(source);
    source.onended = () => { this.sources.delete(source); this.checkIdle(); };
  }

  private checkIdle() {
    if (this.finished && !this.busy && !this.queue.length && !this.sources.size) this.onState(false);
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
  constructor(private onText: (text: string) => void, private onDone: (text: string) => void, private onProblem: (message: string) => void, private pauseMs = 2500) {}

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
