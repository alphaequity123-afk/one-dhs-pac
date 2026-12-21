"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import "./ask-live.css";
import { captureScreen } from "@/lib/ask/screen-context";
import { askCitationHref } from "@/lib/ask/citation-href";
import { plainAnswerText } from "@/lib/ask/answer-display";
import { encodeWav16k, KellyLivePlayer, spokenPart, takeSentences } from "./kelly-live-player";

/**
 * Talk with Ask (owner, 2026-12-21): a live spoken conversation, the way a live assistant on a phone works. The
 * person presses one button and talks; Ask answers out loud in Kelly's voice, keeps listening when it has finished,
 * and stops speaking the moment the person starts talking again. It knows the page the person is on.
 *
 * The whole pipeline belongs to the program:
 * - listening: Silero voice activity detection runs in the browser (public/ask-live/vad, served by this app), so the
 *   page knows when the person starts and stops talking;
 * - hearing: each finished utterance goes to /api/ask/transcribe-live (the program's own voice service);
 * - thinking: the words go to the same Ask as a typed question (/api/ask), with the page and the conversation so far;
 * - speaking: Ask's words are read by Kelly a sentence at a time as they are written (/api/ask/kelly-live).
 * Live captions show both sides. Nothing is recorded or kept; the conversation lives only in this tab.
 */
type Phase = "idle" | "starting" | "listening" | "hearing" | "thinking" | "speaking";
type Source = { title: string; href: string };
type Line = { id: number; who: "you" | "ask"; text: string; sources?: Source[]; stopped?: boolean };
type Citation = { slug: string; title: string; parentTitle: string | null; sourceUrl: string | null };

const VAD_BASE = "/ask-live/vad/";
/** A conversation ends after 15 minutes, or after three minutes with nothing said. Starting again takes one press. */
export const LIVE_LIMIT_MS = 15 * 60_000;
export const QUIET_LIMIT_MS = 3 * 60_000;

const PHASE_TEXT: Record<Phase, string> = {
  idle: "",
  starting: "Getting ready…",
  listening: "Listening",
  hearing: "Hearing you",
  thinking: "Thinking",
  speaking: "Speaking. Talk at any time to interrupt.",
};

type VadInstance = { start(): Promise<void>; pause(): Promise<void>; destroy(): Promise<void>; setOptions(update: Record<string, number>): void };
type VadLibrary = { MicVAD: { new: (options: Record<string, unknown>) => Promise<VadInstance> } };

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const found = document.querySelector<HTMLScriptElement>(`script[data-ask-live="${src}"]`);
    if (found?.dataset.loaded) { resolve(); return; }
    const script = found ?? Object.assign(document.createElement("script"), { src, async: true });
    script.dataset.askLive = src;
    script.addEventListener("load", () => { script.dataset.loaded = "1"; resolve(); }, { once: true });
    script.addEventListener("error", () => reject(new Error(`Could not load ${src}`)), { once: true });
    if (!found) document.head.append(script);
  });
}

/** Loads the voice activity detector from this application's own files, once per page. */
async function loadVad(): Promise<VadLibrary> {
  const w = window as unknown as { ort?: unknown; vad?: VadLibrary };
  if (!w.ort) await loadScript(`${VAD_BASE}ort.wasm.min.js`);
  if (!w.vad) await loadScript(`${VAD_BASE}bundle.min.js`);
  if (!w.vad?.MicVAD) throw new Error("Voice activity detection did not load");
  return w.vad;
}

function microphoneProblem(error: unknown): string {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "The microphone is blocked for this site, so Ask can’t hear you. Allow the microphone in your browser’s site settings, or type your question above.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "No microphone was found. Connect one and try again, or type your question above.";
  if (name === "NotReadableError") return "Another app is using the microphone. Close it and try again, or type your question above.";
  return "The microphone could not start. Try again, or type your question above.";
}

const LISTEN = { positiveSpeechThreshold: 0.5, negativeSpeechThreshold: 0.35 };
// While Kelly is speaking, a little more certainty is needed before her own voice could count as the person's.
const LISTEN_WHILE_SPEAKING = { positiveSpeechThreshold: 0.7, negativeSpeechThreshold: 0.5 };

export function AskLive({ screenContext, leadershipModule, learningTopic }: { screenContext?: { path: string; title: string; text: string }; leadershipModule?: string; learningTopic?: string }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [lines, setLines] = useState<Line[]>([]);
  const [draft, setDraftState] = useState("");
  const draftRef = useRef("");
  const setDraft = useCallback((text: string) => { draftRef.current = text; setDraftState(text); }, []);
  // Words the person said that Ask has not started answering yet. If they carry on talking after a pause, the
  // next utterance is added to them, so nothing they said is lost.
  const unanswered = useRef("");
  const [notice, setNotice] = useState("");
  const [ended, setEnded] = useState(false);
  const phaseRef = useRef<Phase>("idle");
  const vad = useRef<VadInstance | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const context = useRef<AudioContext | null>(null);
  const player = useRef<KellyLivePlayer | null>(null);
  const request = useRef<AbortController | null>(null);
  const history = useRef<Array<{ question: string; answer: string }>>([]);
  const voiceOff = useRef(false);
  const turn = useRef(0);
  const nextId = useRef(1);
  const timers = useRef<{ limit?: ReturnType<typeof setTimeout>; quiet?: ReturnType<typeof setTimeout> }>({});
  const section = useRef<HTMLElement>(null);
  const active = phase !== "idle";
  // Keyboard: the button pressed to start goes away, so focus moves to Stop, and back to the start button at the end.
  // Escape ends the conversation from anywhere on the page while it is open.
  const wasActive = useRef(false);
  useEffect(() => {
    const focusInside = () => !document.activeElement || document.activeElement === document.body || section.current?.contains(document.activeElement);
    if (active && !wasActive.current && focusInside()) section.current?.querySelector<HTMLButtonElement>(".ask-live-stop")?.focus();
    if (!active && wasActive.current && focusInside()) section.current?.querySelector<HTMLButtonElement>(".ask-live-start")?.focus();
    wasActive.current = active;
  }, [active]);
  const go = useCallback((next: Phase) => { phaseRef.current = next; setPhase(next); }, []);
  const add = useCallback((line: Omit<Line, "id">) => setLines(current => [...current, { ...line, id: nextId.current++ }].slice(-40)), []);

  const end = useCallback((message = "") => {
    turn.current++;
    request.current?.abort(); request.current = null;
    clearTimeout(timers.current.limit); clearTimeout(timers.current.quiet);
    const listening = vad.current; vad.current = null;
    void listening?.destroy().catch(() => {});
    stream.current?.getTracks().forEach(track => track.stop()); stream.current = null;
    player.current?.close(false); player.current = null;
    void context.current?.close().catch(() => {}); context.current = null;
    setDraft("");
    if (message) setNotice(message);
    if (phaseRef.current !== "idle") setEnded(true);
    go("idle");
  }, [go]);
  useEffect(() => () => end(), [end]);

  const quietAgain = useCallback(() => {
    clearTimeout(timers.current.quiet);
    timers.current.quiet = setTimeout(() => end("Ask stopped listening after three quiet minutes. Select Talk with Ask to start again."), QUIET_LIMIT_MS);
  }, [end]);

  /** The person started talking: Kelly stops at once, and an answer still being written is dropped. */
  const interrupt = useCallback(() => {
    if (!vad.current) return;
    player.current?.stop();
    if (request.current) { request.current.abort(); request.current = null; }
    turn.current++;
    if (draftRef.current.trim()) add({ who: "ask", text: draftRef.current.trim(), stopped: true });
    setDraft("");
    clearTimeout(timers.current.quiet);
    go("hearing");
  }, [add, go, setDraft]);

  /** Sends the person's words to Ask and reads the answer as it is written. */
  const answer = useCallback(async (question: string, mine: number) => {
    const controller = new AbortController();
    request.current = controller;
    unanswered.current = question;
    go("thinking");
    let written = "", used = 0;
    const speak = (text: string, final: boolean) => {
      if (voiceOff.current || !player.current || mine !== turn.current) return;
      const spoken = spokenPart(text);
      const { sentences, used: took } = takeSentences(spoken.slice(used), final);
      used += took;
      if (sentences.length) player.current.enqueue(...sentences);
    };
    try {
      let screen; try { screen = screenContext ?? captureScreen(); } catch { screen = undefined; }
      const reply = await fetch("/api/ask", {
        method: "POST", signal: controller.signal,
        headers: { "content-type": "application/json", accept: "application/x-ndjson" },
        body: JSON.stringify({ question, spoken: true, history: history.current.slice(-3), ...(leadershipModule ? { leadershipModule } : {}), ...(learningTopic ? { learningTopic } : {}), ...(screen ? { screen } : {}) }),
      });
      if (!reply.ok || !reply.body) {
        const data = await reply.json().catch(() => ({})) as { error?: string };
        throw new Error(data.error || "Ask couldn’t answer that just now. Please try again, or type your question above.");
      }
      const reader = reply.body.getReader(), decoder = new TextDecoder();
      let pending = "", finished = false;
      const handle = (raw: string) => {
        if (!raw.trim() || mine !== turn.current) return;
        const event = JSON.parse(raw) as { type: string; delta?: string; answer?: string; error?: string; citations?: Citation[] };
        if (event.type === "text" && typeof event.delta === "string") { unanswered.current = ""; written += event.delta; setDraft(plainAnswerText(spokenPart(written))); speak(written, false); }
        else if (event.type === "restart") { written = ""; used = 0; player.current?.stop(); setDraft(""); }
        else if (event.type === "done" && typeof event.answer === "string") {
          finished = true;
          const finalText = spokenPart(event.answer);
          // The finished answer replaces what was streamed. Read on from where the reading got to.
          const said = spokenPart(written).slice(0, used);
          if (finalText.startsWith(said)) { written = finalText; speak(finalText, true); }
          else speak(written, true);
          const sources = (event.citations ?? []).slice(0, 6).map(c => ({ title: c.parentTitle ? `${c.parentTitle} › ${c.title}` : c.title, href: askCitationHref(c as Parameters<typeof askCitationHref>[0]) }));
          unanswered.current = "";
          add({ who: "ask", text: plainAnswerText(finalText), sources });
          setDraft("");
          history.current.push({ question, answer: finalText.trim() });
        } else if (event.type === "error") throw new Error(event.error || "Ask couldn’t answer that just now. Please try again, or type your question above.");
      };
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        pending += decoder.decode(value, { stream: true });
        let at: number;
        while ((at = pending.indexOf("\n")) >= 0) { handle(pending.slice(0, at)); pending = pending.slice(at + 1); }
      }
      if (pending.trim()) handle(pending);
      if (!finished && mine === turn.current) throw new Error("Ask couldn’t finish that answer. Please ask again.");
      if (mine !== turn.current) return;
      request.current = null;
      if (player.current?.busy) go("speaking"); else { go("listening"); quietAgain(); }
    } catch (error) {
      if (controller.signal.aborted || mine !== turn.current) return;
      request.current = null;
      setDraft("");
      setNotice(error instanceof Error ? error.message : "Ask couldn’t answer that just now. Please try again.");
      go("listening"); quietAgain();
    }
  }, [add, go, learningTopic, leadershipModule, quietAgain, screenContext, setDraft]);

  /** One finished utterance: hear the words, show them, and ask. */
  const hear = useCallback(async (audio: Float32Array) => {
    if (!vad.current) return;
    const mine = ++turn.current;
    go("thinking");
    try {
      const reply = await fetch("/api/ask/transcribe-live", { method: "POST", headers: { "content-type": "audio/wav" }, body: encodeWav16k(audio) as unknown as BodyInit });
      const data = await reply.json().catch(() => ({})) as { text?: string; error?: string };
      if (mine !== turn.current) {
        // The person carried on talking while this was being heard: keep the words for the next turn.
        const late = (data.text ?? "").trim();
        if (reply.ok && late) { add({ who: "you", text: late }); unanswered.current = `${unanswered.current} ${late}`.trim(); }
        return;
      }
      if (reply.status === 503) { end(`${data.error || "Ask can’t hear spoken questions right now."} You can type your question above.`); return; }
      if (!reply.ok) throw new Error(data.error || "Ask couldn’t hear that. Please say it again.");
      const words = (data.text ?? "").trim();
      if (!words) { if (!unanswered.current) { go("listening"); quietAgain(); return; } }
      else { setNotice(""); add({ who: "you", text: words }); }
      const question = `${unanswered.current} ${words}`.trim();
      unanswered.current = "";
      await answer(question, mine);
    } catch (error) {
      if (mine !== turn.current) return;
      setNotice(error instanceof Error && error.message !== "Failed to fetch" ? error.message : "The connection dropped. Please say that again, or type your question above.");
      go("listening"); quietAgain();
    }
  }, [add, answer, end, go, quietAgain]);

  async function start() {
    setNotice(""); setEnded(false); voiceOff.current = false; turn.current++; unanswered.current = "";
    go("starting");
    // Sound must be allowed inside the press itself (iPhone Safari), so the audio is set up before anything waits.
    let shared: AudioContext;
    try {
      const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      shared = new Context(); context.current = shared;
      const voice = new KellyLivePlayer({
        onSpeaking: on => {
          vad.current?.setOptions(on ? LISTEN_WHILE_SPEAKING : LISTEN);
          if (on && phaseRef.current === "thinking") go("speaking");
        },
        onIdle: () => { if (phaseRef.current === "speaking") { go("listening"); quietAgain(); } },
        onUnavailable: message => {
          voiceOff.current = true;
          setNotice(`${message.replace(/\.$/, "")}. Ask’s answers appear in writing below, and you can keep talking.`);
          if (phaseRef.current === "speaking") { go("listening"); quietAgain(); }
        },
      });
      voice.unlock(shared);
      player.current = voice;
    } catch {
      end("Talk with Ask isn’t supported in this browser. You can type your question above.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) { end("This browser can’t use a microphone here. You can type your question above."); return; }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (error) { end(microphoneProblem(error)); return; }
    try {
      const library = await loadVad();
      const listening = await library.MicVAD.new({
        model: "v5",
        baseAssetPath: VAD_BASE,
        onnxWASMBasePath: VAD_BASE,
        audioContext: shared,
        startOnLoad: false,
        getStream: async () => stream.current,
        pauseStream: async () => {},
        resumeStream: async () => stream.current,
        ortConfig: (ort: { env: { logLevel: string; wasm: { numThreads: number } } }) => { ort.env.logLevel = "error"; ort.env.wasm.numThreads = 1; },
        ...LISTEN,
        redemptionMs: 900,
        preSpeechPadMs: 400,
        minSpeechMs: 300,
        onSpeechRealStart: interrupt,
        onSpeechEnd: (audio: Float32Array) => { void hear(audio); },
        onVADMisfire: () => { if (phaseRef.current === "hearing") { go(player.current?.busy ? "speaking" : "listening"); quietAgain(); } },
      });
      if (!stream.current) { void listening.destroy(); return; }
      vad.current = listening;
      await listening.start();
    } catch {
      end("Talk with Ask couldn’t start in this browser. You can type your question above.");
      return;
    }
    go("listening");
    timers.current.limit = setTimeout(() => end("This conversation reached its 15-minute limit. Select Talk with Ask to start a new one."), LIVE_LIMIT_MS);
    quietAgain();
  }

  function stopSpeaking() {
    player.current?.stop();
    if (request.current) { request.current.abort(); request.current = null; turn.current++; unanswered.current = ""; if (draftRef.current.trim()) add({ who: "ask", text: draftRef.current.trim(), stopped: true }); setDraft(""); }
    go("listening"); quietAgain();
  }

  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && !event.defaultPrevented) { event.preventDefault(); end(); } };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [active, end]);

  return <section className="ask-live" ref={section} aria-labelledby="ask-live-title" data-phase={phase}>
    <p id="ask-live-title" className="ask-live-title"><strong>Talk with Ask</strong></p>
    {!active ? <>
      <p className="ask-live-help" id="ask-live-help">Your browser will ask to use your microphone. Choose Allow, then talk the way you would with a colleague.</p>
      <button type="button" className="ask-live-start" onClick={() => void start()} aria-describedby="ask-live-help">{ended ? "Talk with Ask again" : "Talk with Ask"}</button>
    </> : <div className="ask-live-controls">
      <span className="ask-live-state" aria-hidden="true" />
      <span className="ask-live-status" role="status" aria-live="polite">{PHASE_TEXT[phase]}</span>
      {phase === "speaking" || phase === "thinking" ? <button type="button" onClick={stopSpeaking}>Stop speaking</button> : null}
      <button type="button" className="ask-live-stop" onClick={() => end()} aria-keyshortcuts="Escape">Stop</button>
    </div>}
    {notice ? <p className="ask-live-notice" role="alert">{notice}</p> : null}
    {active || lines.length ? <div className="ask-live-captions">
      <ol role="log" aria-live="polite" aria-relevant="additions" aria-label="Conversation captions">
        {lines.map(line => <li key={line.id} className={`ask-live-line ask-live-${line.who}`}>
          <strong>{line.who === "you" ? "You" : "Ask"}</strong> <span>{line.text}</span>{line.stopped ? <em> (stopped)</em> : null}
          {line.sources?.length ? <ul className="ask-live-sources" aria-label="Sources">{line.sources.map(source => <li key={source.href}>{/^https?:/.test(source.href) ? <a href={source.href}>{source.title}</a> : <Link href={source.href}>{source.title}</Link>}</li>)}</ul> : null}
        </li>)}
      </ol>
      {/* Ask's words as they are written. Screen readers hear the finished answer once, from the captions above. */}
      {draft.trim() ? <p className="ask-live-line ask-live-ask ask-live-draft" aria-hidden="true"><strong>Ask</strong> <span>{draft}</span></p> : null}
      {active && !lines.length && !draft ? <p className="ask-live-empty">{phase === "starting" ? "Getting ready…" : "Say hello, or ask about the page you are on."}</p> : null}
    </div> : null}
  </section>;
}
