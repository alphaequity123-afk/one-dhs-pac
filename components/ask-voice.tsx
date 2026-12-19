"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import "./ask-voice.css";
import { askCitationHref } from "@/lib/ask/citation-href";
import { useWorkLens } from "./work-lens";
import { KellySpeaker } from "./ask-speech";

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

export function AskVoice({ onWrite, origin }: { origin?: string; onWrite: (draft: string) => void }) {
  const { lens, unit } = useWorkLens();
  const [speakAnswers, setSpeakAnswers] = useState(true);
  const [note, setNote] = useState<string | null>(null);
  const [written, setWritten] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const writtenRequest = useRef<AbortController | null>(null);
  const [manual, setManual] = useState(false);
  const [textInput, setTextInput] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [lines, setLines] = useState<Line[]>([]);
  const [links, setLinks] = useState<{ title: string; href: string }[]>([]);
  const [muted, setMuted] = useState(false);
  const [micAvailable, setMicAvailable] = useState(true);
  const [notice, setNotice] = useState("");
  const [typed, setTyped] = useState("");
  const [speaker, setSpeaker] = useState(unit === "dsd" ? "One DSD" : "One DHS");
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
  // Live One DSD requests text from the relay. Only the John reader can
  // play the completed answer, just as it does for a typed Ask reply.
  const john = useRef<KellySpeaker | null>(null);
  const spokenText = useRef("");
  const unavailable = () => setNotice("John’s voice is unavailable. The written reply is still here.");
  function prepareJohn() {
    if (unit !== "dsd" || !speakAnswers) return;
    try {
      john.current ??= new KellySpeaker(on => {
        playingRef.current = on;
        if (!on) reopenAt.current = Math.max(reopenAt.current, Date.now() + 700);
        setStatus(was => was === "listening" || was === "responding"
          ? (on || guideSpeakingRef.current ? "responding" : "listening") : was);
      }, unavailable, "john");
      john.current.unlock();
    } catch { unavailable(); }
  }
  function speakReply(text: string) {
    if (unit === "dsd" && speakAnswers && text.trim()) {
      if (!john.current || text.length > 10000) { unavailable(); return; }
      void john.current.speak(text).catch(unavailable);
    }
  }
  function clearAudio() {
    john.current?.stop();
    spokenText.current = "";
    player.current?.node.port.postMessage("clear");
  }
  const mutedRef = useRef(false);
  const lastWho = useRef<"you" | "guide" | null>(null);
  const nextId = useRef(1);
  const typeBox = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const active = status !== "idle" && status !== "ended";

  const add = useCallback((who: "you" | "guide", text: string) => {
    const append = lastWho.current === who;
    lastWho.current = who;
    const id = nextId.current++;
    setLines(current => {
      const last = current.at(-1);
      if (append && last?.who === who) return [...current.slice(0, -1), { ...last, text: last.text + text }];
      return [...current, { id, who, text: text.trimStart() }];
    });
  }, []);

  const teardown = useCallback(() => {
    if (socket.current) { socket.current.onclose = null; socket.current.onmessage = null; socket.current.onerror = null; }
    try { socket.current?.close(); } catch { /* closed */ }
    socket.current = null;
    writtenRequest.current?.abort(); writtenRequest.current = null;
    mic.current?.stream.getTracks().forEach(track => track.stop());
    mic.current?.context.close().catch(() => {});
    mic.current = null;
    john.current?.dispose();
    john.current = null;
    spokenText.current = "";
    player.current?.context.close().catch(() => {});
    player.current = null;
  }, []);
  useEffect(() => teardown, [teardown]);

  const send = (message: unknown) => { if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify(message)); };

  async function openDevices(ws: WebSocket) {
    if (speakAnswers && unit !== "dsd") {
      let playback: AudioContext | undefined;
      try {
        playback = new AudioContext({ sampleRate: 24000 });
        await playback.audioWorklet.addModule("/ask-voice/playback-worklet.js");
        if (ws !== socket.current) { await playback.close(); return; }
        const node = new AudioWorkletNode(playback, "ask-playback");
        node.connect(playback.destination);
        node.port.onmessage = event => {
          playingRef.current = event.data === "playing";
          if (!playingRef.current) reopenAt.current = Math.max(reopenAt.current, Date.now() + 700);
          setStatus(current => (current === "listening" || current === "responding") ? (playingRef.current || guideSpeakingRef.current ? "responding" : "listening") : current);
        };
        player.current = { context: playback, node };
        await playback.resume();
      } catch {
        if (playback && playback.state !== "closed") void playback.close().catch(() => {});
        if (ws === socket.current) setNotice("Read the replies in the transcript. Audio playback is unavailable.");
      }
    }
    if (ws !== socket.current || textInput) return;
    let stream: MediaStream | undefined;
    let context: AudioContext | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (ws !== socket.current) { stream.getTracks().forEach(track => track.stop()); return; }
      context = new AudioContext();
      await context.audioWorklet.addModule("/ask-voice/capture-worklet.js");
      if (ws !== socket.current) { stream.getTracks().forEach(track => track.stop()); void context.close(); return; }
      const capture = new AudioWorkletNode(context, "ask-capture");
      capture.port.onmessage = event => { if (!mutedRef.current && micOpen()) send({ type: "audio", data: toBase64(event.data as ArrayBuffer) }); };
      context.createMediaStreamSource(stream).connect(capture);
      mic.current = { stream, context };
      setMicAvailable(true);
    } catch {
      stream?.getTracks().forEach(track => track.stop()); void context?.close().catch(() => {});
      if (ws === socket.current) { setNotice("Microphone access is unavailable. Type in this conversation to continue."); typeBox.current?.focus(); }
    }
  }

  function start() {
    teardown();
    setWritten(false); setWaiting(false); setLines([]); setLinks([]); setNotice(""); setStatus("connecting"); lastWho.current = null;
    setMicAvailable(false); setMuted(false); mutedRef.current = false;
    guideSpeakingRef.current = false; setGuideSpeaking(false); playingRef.current = false; holdingRef.current = false; setHolding(false);
    prepareJohn();
    let initialized = false;
    const endpoint = new URL("/api/ask/live", origin || location.origin);
    endpoint.protocol = endpoint.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(endpoint);
    socket.current = ws;
    ws.onopen = () => ws.send(JSON.stringify({ type: "start", mode: modeRef.current, family: lens.family, program: lens.program, speakAnswers: unit !== "dsd" && speakAnswers }));
    ws.onmessage = event => {
      let m: { type: string; speaking?: boolean; text?: string; data?: string; speaker?: string; spoken?: boolean; items?: { title: string; href: string }[]; status?: string; reason?: string };
      try { m = JSON.parse(String(event.data)); } catch { return; }
      if (m.type === "ready") {
        if (m.speaker) setSpeaker(m.speaker);
        setStatus("listening");
        if (!initialized) { initialized = true; void openDevices(ws); }
        if (textInput) typeBox.current?.focus();
      }
      else if (m.type === "audio" && unit !== "dsd" && m.data) player.current?.node.port.postMessage(toFloat32(m.data));
      else if (m.type === "turn") {
        guideSpeakingRef.current = Boolean(m.speaking); setGuideSpeaking(Boolean(m.speaking));
        if (m.speaking) setStatus(current => current === "listening" ? "responding" : current);
        else { reopenAt.current = Date.now() + 800; if (!playingRef.current) setStatus(current => current === "responding" ? "listening" : current); }
      }
      else if (m.type === "interrupted") { clearAudio(); lastWho.current = null; }
      else if (m.type === "you" && m.text) add("you", m.text);
      else if (m.type === "guide" && m.text) {
        add("guide", m.text);
        if (unit === "dsd" && speakAnswers) spokenText.current += m.text;
      }
      else if (m.type === "turnComplete") {
        const answer = spokenText.current;
        spokenText.current = "";
        lastWho.current = null;
        speakReply(answer);
      }
      else if (m.type === "links" && m.items) setLinks(current => [...current, ...m.items!.filter(item => !current.some(c => c.href === item.href))].slice(-12));
      else if (m.type === "status" && m.status === "reconnecting") setStatus("reconnecting");
      else if (m.type === "voiceUnavailable") setNotice("The voice could not finish this answer. The written answer is in the conversation below.");
      else if (m.type === "ended") setNotice(m.reason === "limit" ? "This conversation reached its 15-minute limit. You can start a new one at any time." : "Live voice is unavailable. Choose Continue in written Ask to use the same library.");
    };
    ws.onclose = () => {
      teardown(); setWritten(true); setMicAvailable(false); setGuideSpeaking(false); setStatus("listening");
      setNotice("Live voice is unavailable. You can keep typing in this conversation. Your microphone is off.");
    };
    ws.onerror = () => setNotice("The conversation could not connect. Please try again, or type your question below.");
  }

  function end() { setWritten(false); setWaiting(false); holdingRef.current = false; setHolding(false); send({ type: "end" }); setStatus("ended"); teardown(); }
  function chooseMode(next: "hands-free" | "hold") { setMode(next); modeRef.current = next; }
  function talkStart() {
    if (holdingRef.current || !active) return;
    holdingRef.current = true; setHolding(true);
    clearAudio(); lastWho.current = null;
    send({ type: "talkStart" });
  }
  function stopSpeaking() {
    clearAudio(); lastWho.current = null;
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
  function switchToTyping() { if (holdingRef.current) talkEnd(); if (!muted && micAvailable) toggleMute(); typeBox.current?.focus(); }
  async function sendTyped(event: React.FormEvent) {
    event.preventDefault();
    const text = typed.trim(); if (!text || !active || waiting || status === "connecting" || status === "reconnecting") return;
    clearAudio();
    prepareJohn();
    lastWho.current = null; add("you", text); lastWho.current = null;
    if (!written) { send({ type: "text", text }); setTyped(""); return; }
    const controller = new AbortController(); writtenRequest.current = controller;
    const history: { question: string; answer: string }[] = [];
    let preceding = "";
    for (const line of lines) {
      if (line.who === "you") preceding = line.text;
      else if (preceding) { history.push({ question: preceding.slice(0, 2000), answer: line.text.slice(0, 12000) }); preceding = ""; }
    }
    setWaiting(true);
    try {
      const response = await fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, signal: controller.signal,
        body: JSON.stringify({ question: text, family: lens.family, program: lens.program, history: history.slice(-3) }) });
      if (!response.ok) throw new Error();
      const reply = await response.json();
      if (typeof reply.answer !== "string" || !reply.answer.trim()) throw new Error();
      if (controller.signal.aborted) return;
      add("guide", reply.answer); lastWho.current = null; setTyped("");
      speakReply(reply.answer);
      const sources = (reply.citations ?? []).map((item: { slug: string; title: string; sourceUrl?: string | null }) => ({ title: item.title, href: askCitationHref(item) }));
      setLinks(current => [...current, ...sources.filter((item: { href: string }) => !current.some(link => link.href === item.href))].slice(-12));
    } catch {
      if (!controller.signal.aborted) setNotice("The written reply could not be completed. Your question is ready to retry.");
    } finally { if (!controller.signal.aborted) setWaiting(false); }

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
  function clear() { end(); setLines([]); setLinks([]); setTyped(""); setNote(null); lastWho.current = null; }
  function continueWriting() { end(); onWrite(typed); }
  const lastAnswer = [...lines].reverse().find(line => line.who === "guide");

  return <section className="ask-voice" aria-labelledby="ask-voice-title">
    <h2 id="ask-voice-title">Talk through a question</h2>
    <p>Ask a question, correct a detail, or ask for a draft. A written transcript and source links stay on this page.</p>
    <p className="ask-voice-privacy">No sign-in required. Please do not share client names, case numbers, or private personal information.</p>

    {!active ? <fieldset className="ask-voice-mode">
      <legend>How would you like to take your turn?</legend>
      <label><input type="radio" name="ask-voice-mode" checked={!textInput && mode === "hands-free"} onChange={() => { setTextInput(false); setManual(false); chooseMode("hands-free"); }} /> Take turns. Say everything you want to say, then pause. It answers in full, and listens again when it has finished speaking.</label>
      <label><input type="radio" name="ask-voice-mode" checked={!textInput && mode === "hold" && !manual} onChange={() => { setTextInput(false); setManual(false); chooseMode("hold"); }} /> Hold to talk. It listens only while you hold the talk button or the space bar.</label>
      <label><input type="radio" name="ask-voice-mode" checked={!textInput && manual} onChange={() => { setTextInput(false); setManual(true); chooseMode("hold"); }} /> Choose when to finish. Press once to speak and again to send, with time for pauses.</label>
      <label><input type="radio" name="ask-voice-mode" checked={textInput} onChange={() => setTextInput(true)} /> Type each turn. Microphone access stays off.</label>
      <label><input type="checkbox" checked={speakAnswers} onChange={e => setSpeakAnswers(e.target.checked)} /> Play spoken replies</label>
    </fieldset> : null}

    <div className="ask-voice-controls">
      {!active ? <button type="button" className="ask-voice-primary" onClick={start}>{status === "ended" ? "Start a new voice conversation" : "Start voice conversation"}</button> : <>
        {micAvailable && manual ? <button type="button" aria-pressed={holding} onClick={() => holding ? talkEnd() : talkStart()}>{holding ? "Finish and send" : "Start my turn"}</button> : null}
        {micAvailable && mode === "hold" && !manual ? <button type="button" className="ask-voice-primary ask-voice-hold" aria-pressed={holding}
          onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); talkStart(); }}
          onPointerUp={talkEnd} onPointerCancel={talkEnd} onLostPointerCapture={talkEnd}
          onKeyDown={event => { if ((event.key === " " || event.key === "Enter") && !event.repeat) { event.preventDefault(); talkStart(); } }}
          onKeyUp={event => { if (event.key === " " || event.key === "Enter") { event.preventDefault(); talkEnd(); } }}
          onContextMenu={event => event.preventDefault()}>{holding ? "Listening — release when done" : "Hold to talk"}</button> : null}
        {micAvailable && (mode !== "hold" || muted) ? <button type="button" onClick={toggleMute} aria-pressed={muted}>{muted ? "Unmute" : "Mute"}</button> : null}
        {micAvailable ? <button type="button" onClick={switchToTyping}>Switch to typing</button> : null}
        {guideSpeaking || status === "responding" ? <button type="button" onClick={stopSpeaking}>Stop speaking</button> : null}
        <button type="button" onClick={end}>End conversation</button>
      </>}
      {lines.length ? <button type="button" onClick={clear}>Clear conversation</button> : null}
      <span className="ask-voice-status" role="status">{waiting ? "Preparing a written reply" : written ? "Ready for typed input" : status === "listening" && textInput ? "Ready for typed input" : status === "listening" && muted ? "Muted" : status === "listening" && manual ? (holding ? "Listening until you finish" : "Ready for your turn") : status === "listening" && mode === "hold" && !holding ? "Ready — hold the button to talk" : status === "responding" && mode !== "hold" ? "Answering — your microphone is paused" : STATUS_TEXT[status]}</span>
    </div>
    <button type="button" onClick={continueWriting}>Continue in written Ask</button>
    {notice ? <p className="ask-voice-notice" role="alert">{notice}</p> : null}

    {active || lines.length ? <div className="ask-voice-body">
      <ol className="ask-voice-transcript" role="log" aria-live="polite" aria-label="Conversation transcript">
        {lines.map(line => <li key={line.id} className={`ask-voice-line ask-voice-${line.who}`}><strong>{line.who === "you" ? "You" : speaker}</strong> <span>{line.text}</span></li>)}
        {!lines.length ? <li className="ask-voice-empty">{status === "connecting" ? "Getting ready…" : "Say hello, or describe the situation you are working on."}</li> : null}
      </ol>
      {links.length ? <div className="ask-voice-links"><h3>Pages mentioned</h3><ul>{links.map(link => <li key={link.href}>{/^https?:/.test(link.href) ? <a href={link.href}>{link.title}</a> : <Link href={link.href}>{link.title}</Link>}</li>)}</ul></div> : null}
      {active ? <form className="ask-voice-type" onSubmit={sendTyped}>
        <label htmlFor="ask-voice-typed">Type to the conversation</label>
        <div>
          <input id="ask-voice-typed" ref={typeBox} value={typed} onChange={event => setTyped(event.target.value)} maxLength={2000} autoComplete="off" />
          <button type="submit" disabled={waiting || !typed.trim() || status === "connecting" || status === "reconnecting"}>Send</button>
          <input ref={fileInput} type="file" id="ask-voice-file" accept=".pdf,.docx,.pptx,.xlsx,.csv,.tsv,.txt,.md,.rtf,.html,.htm,.json" className="ask-voice-hidden" tabIndex={-1} onChange={event => attach(event.target.files?.[0])} />
          <button type="button" onClick={() => fileInput.current?.click()} disabled={attaching || written} aria-describedby="ask-voice-file-help">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 11.5 12.4 20a5.5 5.5 0 0 1-7.8-7.8l8.9-8.9a3.5 3.5 0 0 1 5 5l-9 9a1.5 1.5 0 0 1-2.1-2.1l8.2-8.2" /></svg>
            {attaching ? " Reading…" : " Attach a document"}
          </button>
        </div>
        <p className="ask-voice-help" id="ask-voice-file-help">{written ? "Continue in written Ask to attach a file." : "Attach a public or de-identified document, up to 20 MB."}</p>
      </form> : null}
    </div> : null}
    {lastAnswer && note === null ? <button type="button" onClick={() => setNote(lastAnswer.text)}>Edit the last answer as a note</button> : null}
    {note !== null ? <label>Your editable note<textarea rows={5} value={note} onChange={e => setNote(e.target.value)} /></label> : null}
  </section>;
}
