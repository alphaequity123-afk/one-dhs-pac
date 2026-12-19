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

/**
 * Kelly reads a whole answer as one continuous recording. The voice service makes the audio in pieces; playback
 * waits until enough is ready that the rest will arrive before it is needed, so there are no pauses mid-answer.
 */
export class KellySpeaker {
  private context: AudioContext | null = null;
  private sources = new Set<AudioBufferSourceNode>();
  private abort: AbortController | null = null;
  private epoch = 0;
  private speaking = false;
  /** Ask and teaching have distinct voices. A failed stream leaves the written text available. */
  constructor(private onState: (speaking: boolean) => void, private onError: () => void, private voice: "john" | "kelly" = "kelly", private onStart?: () => void) {}

  /** Call from a click or key press so the browser allows sound. */
  unlock() { if (!this.context) this.context = new AudioContext(); void this.context.resume(); }

  stop() {
    this.epoch++;
    try { this.abort?.abort(); } catch { /* stopped */ }
    for (const source of this.sources) { try { source.onended = null; source.stop(); } catch { /* stopped */ } }
    this.sources.clear();
    this.set(false);
  }

  dispose() {
    this.stop();
    void this.context?.close().catch(() => {});
    this.context = null;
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
      const kelly = this.voice === "kelly";
      const chunks: string[] = [];
      let rest = clean;
      while (kelly && rest.length > 600) {
        const end = Math.max(rest.lastIndexOf(". ", 560), rest.lastIndexOf("? ", 560), rest.lastIndexOf("! ", 560));
        let cut = end > 260 ? end + 1 : rest.lastIndexOf(" ", 560);
        if (cut < 1) cut = 560;
        if (/[\uD800-\uDBFF]/.test(rest[cut - 1])) cut--;
        chunks.push(rest.slice(0, cut));
        rest = rest.slice(cut).trimStart();
      }
      if (rest) chunks.push(rest);
      for (const part of chunks) {
        if (epoch !== this.epoch) return;
        const reply = await fetch(kelly ? "/api/toolkit-voice" : "/api/ask/read-aloud", {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ text: part, voice: this.voice }), signal: control.signal,
          cache: "no-store", redirect: "error"
        });
        if (!reply.ok || !reply.body) throw new Error(`voice ${reply.status}`);
        const reader = reply.body.getReader(), decoder = new TextDecoder();
        let buffer = "", sequence = 0, ended = false;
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
            if (packet.done) ended = true;
            if (!packet.audio) continue;
            if (kelly && (packet.verified !== true || packet.sequence !== sequence++ || !packet.audio.startsWith("UklG"))) {
              throw new Error("Unverified audio");
            }
            const bytes = Uint8Array.from(atob(packet.audio), c => c.charCodeAt(0));
            if (kelly && String.fromCharCode(...bytes.subarray(8, 12)) !== "WAVE") throw new Error("Missing WAV");
            const audio = await context.decodeAudioData(bytes.buffer);
            if (epoch !== this.epoch) return;
            if (!firstAt) { firstAt = performance.now(); firstLength = audio.duration; }
            received += audio.duration;
            if (playing) schedule(audio); else { ready.push(audio); maybeStart(); }
          }
        }
        if (kelly && (!sequence || !ended)) throw new Error("Incomplete audio");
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
