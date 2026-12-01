"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Speak a question to Ask (owner, 2026-12-01). One tap starts listening. Ask listens to the whole question and
 * waits for a natural pause of a few seconds, or a second tap, before it does anything. It never answers while
 * someone is speaking and never cuts in. The words go through the same Ask as a typed question.
 */
const SILENCE_AFTER_SPEECH_MS = 2600; // a pause this long, after speaking, ends the question
const NO_SPEECH_MS = 12_000;          // nothing said: stop quietly
const LONGEST_MS = 5 * 60_000;

type State = "idle" | "listening" | "hearing";

function recorderType() {
  if (typeof MediaRecorder === "undefined") return "";
  return ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].find(t => MediaRecorder.isTypeSupported(t)) ?? "";
}

export function VoiceQuestion({ disabled, onHeard, onProblem }: { disabled?: boolean; onHeard: (text: string) => void; onProblem: (message: string) => void }) {
  const [available, setAvailable] = useState(false);
  const [state, setState] = useState<State>("idle");
  const finish = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!recorderType() || !navigator.mediaDevices?.getUserMedia) return;
    fetch("/api/ask/hear", { headers: { accept: "application/json" } }).then(r => r.ok ? r.json() : null).then(c => setAvailable(Boolean(c?.available))).catch(() => {});
  }, []);
  useEffect(() => () => finish.current?.(), []);

  async function start() {
    window.dispatchEvent(new Event("ask:listening")); // stops any answer being read aloud
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
    catch { onProblem("The microphone isn't available in this browser. You can type your question instead."); return; }
    const type = recorderType();
    const recorder = new MediaRecorder(stream, { mimeType: type });
    const chunks: Blob[] = [];
    recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };

    // Listen for the end of the question: speech, then a natural pause.
    const context = new AudioContext();
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    context.createMediaStreamSource(stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    const began = performance.now();
    let floor = 0.006, spoke = false, lastVoice = began, cancelled = false, ended = false;
    const level = () => { analyser.getFloatTimeDomainData(samples); let sum = 0; for (const s of samples) sum += s * s; return Math.sqrt(sum / samples.length); };
    const timer = window.setInterval(() => {
      const now = performance.now(), rms = level();
      if (now - began < 400) { floor = Math.max(floor, rms); return; }       // the room's own sound
      const threshold = Math.max(0.015, floor * 2.2);
      if (rms > threshold) { spoke = true; lastVoice = now; }
      if (spoke && now - lastVoice > SILENCE_AFTER_SPEECH_MS) stop();
      else if (!spoke && now - began > NO_SPEECH_MS) { cancelled = true; stop(); }
      else if (now - began > LONGEST_MS) stop();
    }, 100);

    function stop() {
      if (ended) return;
      ended = true;
      window.clearInterval(timer);
      finish.current = null;
      if (recorder.state !== "inactive") recorder.stop();
      stream.getTracks().forEach(t => t.stop());
      context.close().catch(() => {});
    }
    recorder.onstop = async () => {
      if (cancelled || !spoke || !chunks.length) { setState("idle"); return; }
      setState("hearing");
      try {
        const response = await fetch("/api/ask/hear", { method: "POST", headers: { "content-type": type.split(";")[0] }, body: new Blob(chunks, { type: type.split(";")[0] }) });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || "I couldn't hear that clearly. Please try again.");
        const text = typeof data.text === "string" ? data.text.trim() : "";
        if (text.length < 2) throw new Error("I couldn't hear that clearly. Please try again.");
        onHeard(text);
      } catch (e) { onProblem(e instanceof Error ? e.message : "I couldn't hear that clearly. Please try again."); }
      finally { setState("idle"); }
    };
    // A second tap ends the question; whatever was recorded is used, even softly spoken words.
    finish.current = () => { if (performance.now() - began > 1000) spoke = true; else cancelled = true; stop(); };
    recorder.start(250);
    setState("listening");
  }

  if (!available) return null;
  const listening = state === "listening", hearing = state === "hearing";
  return <button type="button" className="ask-voice" data-state={state} aria-pressed={listening}
    aria-label={listening ? "Finish speaking" : hearing ? "Writing down your question" : "Speak your question"}
    title={listening ? "Finish speaking" : "Speak your question"}
    disabled={disabled || hearing}
    onClick={() => listening ? finish.current?.() : void start()}>
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0" /><path d="M12 18v3" /></svg>
  </button>;
}
