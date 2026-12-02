"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import "./ask-voice.css";
import { captureScreen } from "@/lib/ask/screen-context";

/**
 * Spoken Ask (owner, 2026-11-30): a live conversation with the program's guide. People can talk or type,
 * interrupt at any time, and read every word in the transcript. The conversation lives only in this tab.
 * Text buttons only; the one permitted icon is the paperclip on the attach control.
 */
type Line = { id: number; who: "you" | "guide"; text: string };
type Status = "idle" | "connecting" | "listening" | "responding" | "reconnecting" | "ended";

const STATUS_TEXT: Record<Status, string> = {
  idle: "",
  connecting: "Connecting",
  listening: "Listening",
  responding: "Responding",
  reconnecting: "Connection paused — reconnecting",
  ended: "Conversation ended",
};

function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer); let text = "";
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}
function toFloat32(base64: string): Float32Array {
  const raw = atob(base64); const samples = new Float32Array(raw.length >> 1);
  for (let i = 0; i < samples.length; i++) { const v = raw.charCodeAt(2 * i) | (raw.charCodeAt(2 * i + 1) << 8); samples[i] = (v >= 0x8000 ? v - 0x10000 : v) / 0x8000; }
  return samples;
}

export function AskVoice() {
  const [status, setStatus] = useState<Status>("idle");
  const [lines, setLines] = useState<Line[]>([]);
  const [links, setLinks] = useState<{ title: string; href: string }[]>([]);
  const [muted, setMuted] = useState(false);
  const [micAvailable, setMicAvailable] = useState(true);
  const [notice, setNotice] = useState("");
  const [typed, setTyped] = useState("");
  const [speaker, setSpeaker] = useState("One DHS");
  const [attaching, setAttaching] = useState(false);
  const [mode, setMode] = useState<"hands-free" | "hold">("hands-free");
  const [holding, setHolding] = useState(false);
  const modeRef = useRef<"hands-free" | "hold">("hands-free");
  const holdingRef = useRef(false);
  // Take turns (owner, 2026-11-30): the microphone pauses while the guide answers, then opens again.
  const [guideSpeaking, setGuideSpeaking] = useState(false);
  const guideSpeakingRef = useRef(false);
  const playingRef = useRef(false);
  const reopenAt = useRef(0);
  const micOpen = () => modeRef.current === "hold" ? holdingRef.current : !guideSpeakingRef.current && !playingRef.current && Date.now() > reopenAt.current;
  const socket = useRef<WebSocket | null>(null);
  const mic = useRef<{ stream: MediaStream; context: AudioContext } | null>(null);
  const player = useRef<{ context: AudioContext; node: AudioWorkletNode } | null>(null);
  const mutedRef = useRef(false);
  const lastWho = useRef<"you" | "guide" | null>(null);
  const nextId = useRef(1);
  const typeBox = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLOListElement>(null);
  const active = status !== "idle" && status !== "ended";

  const add = useCallback((who: "you" | "guide", text: string) => {
    setLines(current => {
      if (lastWho.current === who && current.length) {
        const last = current[current.length - 1];
        return [...current.slice(0, -1), { ...last, text: `${last.text}${text}` }];
      }
      lastWho.current = who;
      return [...current, { id: nextId.current++, who, text: text.replace(/^\s+/, "") }];
    });
  }, []);

  useEffect(() => { log.current?.lastElementChild?.scrollIntoView({ block: "nearest" }); }, [lines]);

  const teardown = useCallback(() => {
    try { socket.current?.close(); } catch { /* closed */ }
    socket.current = null;
    mic.current?.stream.getTracks().forEach(track => track.stop());
    mic.current?.context.close().catch(() => {});
    mic.current = null;
    player.current?.context.close().catch(() => {});
    player.current = null;
  }, []);
  useEffect(() => teardown, [teardown]);

  const send = (message: unknown) => { if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify(message)); };

  async function start() {
    setNotice(""); setStatus("connecting"); lastWho.current = null;
    try {
      const playback = new AudioContext({ sampleRate: 24000 });
      await playback.audioWorklet.addModule("/ask-voice/playback-worklet.js");
      const node = new AudioWorkletNode(playback, "ask-playback");
      node.connect(playback.destination);
      node.port.onmessage = event => {
        playingRef.current = event.data === "playing";
        if (!playingRef.current) reopenAt.current = Math.max(reopenAt.current, Date.now() + 700);
        setStatus(current => (current === "listening" || current === "responding") ? (event.data === "playing" || guideSpeakingRef.current ? "responding" : "listening") : current);
      };
      player.current = { context: playback, node };
    } catch {
      setNotice("Spoken answers are not supported in this browser. Please use Chrome or Edge, or type your question below.");
      setStatus("idle"); teardown(); return;
    }

    let haveMic = false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      const context = new AudioContext();
      await context.audioWorklet.addModule("/ask-voice/capture-worklet.js");
      const capture = new AudioWorkletNode(context, "ask-capture");
      capture.port.onmessage = event => { if (!mutedRef.current && micOpen()) send({ type: "audio", data: toBase64(event.data as ArrayBuffer) }); };
      context.createMediaStreamSource(stream).connect(capture);
      mic.current = { stream, context };
      haveMic = true;
    } catch {
      setNotice("Your microphone isn't available, so you can type to the conversation instead.");
    }
    setMicAvailable(haveMic);

    const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/ask/live`);
    socket.current = ws;
    ws.onopen = () => { let screen; try { screen = captureScreen(); } catch { screen = undefined; } ws.send(JSON.stringify({ type: "start", mode: modeRef.current, screen: screen ?? null })); };
    ws.onmessage = event => {
      let m: { type: string; speaking?: boolean; text?: string; data?: string; speaker?: string; spoken?: boolean; items?: { title: string; href: string }[]; status?: string; reason?: string };
      try { m = JSON.parse(String(event.data)); } catch { return; }
      if (m.type === "ready") { if (m.speaker) setSpeaker(m.speaker); setStatus("listening"); if (!haveMic) typeBox.current?.focus(); if (m.spoken === false) setNotice("Answers appear in writing for now; spoken answers start once the program's voice is connected."); }
      else if (m.type === "audio" && m.data) player.current?.node.port.postMessage(toFloat32(m.data));
      else if (m.type === "turn") {
        guideSpeakingRef.current = Boolean(m.speaking); setGuideSpeaking(Boolean(m.speaking));
        if (m.speaking) setStatus(current => current === "listening" ? "responding" : current);
        else { reopenAt.current = Date.now() + 800; if (!playingRef.current) setStatus(current => current === "responding" ? "listening" : current); }
      }
      else if (m.type === "interrupted") { player.current?.node.port.postMessage("clear"); lastWho.current = null; }
      else if (m.type === "you" && m.text) add("you", m.text);
      else if (m.type === "guide" && m.text) add("guide", m.text);
      else if (m.type === "turnComplete") lastWho.current = null;
      else if (m.type === "links" && m.items) setLinks(current => [...current, ...m.items!.filter(item => !current.some(c => c.href === item.href))].slice(-12));
      else if (m.type === "status" && m.status === "reconnecting") setStatus("reconnecting");
      else if (m.type === "voiceUnavailable") setNotice("The voice could not finish this answer. The written answer is in the conversation below.");
      else if (m.type === "ended") setNotice(m.reason === "limit" ? "This conversation reached its 15-minute limit. You can start a new one at any time." : "The conversation stopped unexpectedly. Please start it again, or type your question below.");
    };
    ws.onclose = () => { setStatus(current => current === "idle" ? current : "ended"); teardown(); };
    ws.onerror = () => setNotice("The conversation could not connect. Please try again, or type your question below.");
  }

  function end() { holdingRef.current = false; setHolding(false); send({ type: "end" }); setStatus("ended"); teardown(); }
  function chooseMode(next: "hands-free" | "hold") { setMode(next); modeRef.current = next; }
  function talkStart() {
    if (holdingRef.current || !active) return;
    holdingRef.current = true; setHolding(true);
    player.current?.node.port.postMessage("clear"); lastWho.current = null;
    send({ type: "talkStart" });
  }
  function stopSpeaking() {
    player.current?.node.port.postMessage("clear"); lastWho.current = null;
    guideSpeakingRef.current = false; setGuideSpeaking(false); playingRef.current = false; reopenAt.current = Date.now() + 300;
    send({ type: "stopSpeaking" }); setStatus(current => current === "responding" ? "listening" : current);
  }
  function talkEnd() {
    if (!holdingRef.current) return;
    holdingRef.current = false; setHolding(false);
    send({ type: "talkEnd" });
  }
  function toggleMute() {
    const next = !muted; setMuted(next); mutedRef.current = next;
    mic.current?.stream.getAudioTracks().forEach(track => { track.enabled = !next; });
    if (next) send({ type: "audioEnd" });
  }
  function switchToTyping() { if (!muted && micAvailable) toggleMute(); typeBox.current?.focus(); }
  function sendTyped(event: React.FormEvent) {
    event.preventDefault();
    const text = typed.trim(); if (!text || !active) return;
    player.current?.node.port.postMessage("clear");
    lastWho.current = null; add("you", text); lastWho.current = null;
    send({ type: "text", text }); setTyped("");
  }
  async function attach(file: File | undefined) {
    if (!file) return;
    if (!file.size || file.size > 20 * 1024 * 1024) { setNotice("Choose a nonempty file no larger than 20 MB."); return; }
    setAttaching(true); setNotice("");
    try {
      const body = new FormData(); body.append("file", file);
      const reply = await fetch("/api/ask-attachment?for=ask", { method: "POST", body });
      const data = await reply.json().catch(() => ({}));
      if (!reply.ok || typeof data.source?.text !== "string" || !data.source.text.trim()) throw new Error(data.error || "That file could not be read. Try another file.");
      lastWho.current = null; add("you", `Attached: ${data.source.title || file.name}`); lastWho.current = null;
      send({ type: "document", title: data.source.title || file.name, text: data.source.text });
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "That file could not be read. Try another file.");
    } finally { setAttaching(false); if (fileInput.current) fileInput.current.value = ""; }
  }
  function clear() { setLines([]); setLinks([]); lastWho.current = null; }

  return <section className="ask-voice" aria-labelledby="ask-voice-title">
    <h2 id="ask-voice-title">Talk through a question</h2>
    <p>Have a spoken conversation, the way you would with a colleague. Every word appears as text below.</p>
    <p className="ask-voice-privacy">No sign-in required. Please do not share client names, case numbers, or private personal information.</p>

    {!active ? <fieldset className="ask-voice-mode">
      <legend>How should it listen?</legend>
      <label><input type="radio" name="ask-voice-mode" checked={mode === "hands-free"} onChange={() => chooseMode("hands-free")} /> Take turns. Say everything you want to say, then pause. It answers in full, and listens again when it has finished speaking.</label>
      <label><input type="radio" name="ask-voice-mode" checked={mode === "hold"} onChange={() => chooseMode("hold")} /> Hold to talk. It listens only while you hold the talk button or the space bar.</label>
    </fieldset> : null}

    <div className="ask-voice-controls">
      {!active ? <button type="button" className="ask-voice-primary" onClick={start}>{status === "ended" ? "Start a new voice conversation" : "Start voice conversation"}</button> : <>
        {micAvailable && mode === "hold" ? <button type="button" className="ask-voice-primary ask-voice-hold" aria-pressed={holding}
          onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); talkStart(); }}
          onPointerUp={talkEnd} onPointerCancel={talkEnd} onLostPointerCapture={talkEnd}
          onKeyDown={event => { if ((event.key === " " || event.key === "Enter") && !event.repeat) { event.preventDefault(); talkStart(); } }}
          onKeyUp={event => { if (event.key === " " || event.key === "Enter") { event.preventDefault(); talkEnd(); } }}
          onContextMenu={event => event.preventDefault()}>{holding ? "Listening — release when done" : "Hold to talk"}</button> : null}
        {micAvailable && mode !== "hold" ? <button type="button" onClick={toggleMute} aria-pressed={muted}>{muted ? "Unmute" : "Mute"}</button> : null}
        {micAvailable ? <button type="button" onClick={switchToTyping}>Switch to typing</button> : null}
        {guideSpeaking || status === "responding" ? <button type="button" onClick={stopSpeaking}>Stop speaking</button> : null}
        <button type="button" onClick={end}>End conversation</button>
      </>}
      {lines.length ? <button type="button" onClick={clear}>Clear conversation</button> : null}
      <span className="ask-voice-status" role="status">{status === "listening" && muted ? "Muted" : status === "listening" && mode === "hold" && !holding ? "Ready — hold the button to talk" : status === "responding" && mode !== "hold" ? "Answering — your microphone is paused" : STATUS_TEXT[status]}</span>
    </div>
    {notice ? <p className="ask-voice-notice" role="alert">{notice}</p> : null}

    {active || lines.length ? <div className="ask-voice-body">
      <ol className="ask-voice-transcript" ref={log} role="log" aria-live="polite" aria-label="Conversation transcript">
        {lines.map(line => <li key={line.id} className={`ask-voice-line ask-voice-${line.who}`}><strong>{line.who === "you" ? "You" : speaker}</strong> <span>{line.text}</span></li>)}
        {!lines.length ? <li className="ask-voice-empty">{status === "connecting" ? "Getting ready…" : "Say hello, or describe the situation you are working on."}</li> : null}
      </ol>
      {links.length ? <div className="ask-voice-links"><h3>Pages mentioned</h3><ul>{links.map(link => <li key={link.href}>{/^https?:/.test(link.href) ? <a href={link.href}>{link.title}</a> : <Link href={link.href}>{link.title}</Link>}</li>)}</ul></div> : null}
      {active ? <form className="ask-voice-type" onSubmit={sendTyped}>
        <label htmlFor="ask-voice-typed">Type to the conversation</label>
        <div>
          <input id="ask-voice-typed" ref={typeBox} value={typed} onChange={event => setTyped(event.target.value)} maxLength={2000} autoComplete="off" />
          <button type="submit">Send</button>
          <input ref={fileInput} type="file" id="ask-voice-file" accept=".pdf,.docx,.pptx,.xlsx,.csv,.tsv,.txt,.md,.rtf,.html,.htm,.json" className="ask-voice-hidden" tabIndex={-1} onChange={event => attach(event.target.files?.[0])} />
          <button type="button" onClick={() => fileInput.current?.click()} disabled={attaching} aria-describedby="ask-voice-file-help">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 11.5 12.4 20a5.5 5.5 0 0 1-7.8-7.8l8.9-8.9a3.5 3.5 0 0 1 5 5l-9 9a1.5 1.5 0 0 1-2.1-2.1l8.2-8.2" /></svg>
            {attaching ? " Reading…" : " Attach a document"}
          </button>
        </div>
        <p className="ask-voice-help" id="ask-voice-file-help">Attach a Word, PowerPoint, Excel, PDF or text file (up to 20 MB) to talk it through. Please use only public or de-identified material.</p>
      </form> : null}
    </div> : null}
  </section>;
}
