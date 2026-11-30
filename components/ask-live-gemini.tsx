"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/**
 * Talk with Ask through Gemini Live. The browser streams the microphone to Gemini over one WebSocket and plays
 * Gemini's voice as it arrives. When Gemini needs facts it calls search_knowledge_base, which this page answers
 * from the program's own knowledge base (/api/ask-live/search). Nothing is recorded or kept.
 */

type Line = { who: "you" | "ask"; text: string };
type Source = { title: string; href: string };
type Status = "idle" | "starting" | "listening" | "ended" | "error";

const LIVE_URL = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained";

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

function fromBase64(data: string): Uint8Array {
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Float microphone samples at the context's rate, resampled to 16 kHz 16-bit PCM for Gemini. */
function toPcm16(input: Float32Array, fromRate: number): Uint8Array {
  const ratio = fromRate / 16000;
  const length = Math.floor(input.length / ratio);
  const out = new DataView(new ArrayBuffer(length * 2));
  for (let i = 0; i < length; i++) {
    const s = Math.max(-1, Math.min(1, input[Math.floor(i * ratio)]));
    out.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Uint8Array(out.buffer);
}

export function AskLiveGemini() {
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [sources, setSources] = useState<Source[]>([]);
  const socket = useRef<WebSocket | null>(null);
  const mic = useRef<{ stream: MediaStream; context: AudioContext; node: ScriptProcessorNode; source: MediaStreamAudioSourceNode } | null>(null);
  const speaker = useRef<{ context: AudioContext; at: number; playing: AudioBufferSourceNode[] } | null>(null);

  function addText(who: Line["who"], text: string) {
    if (!text) return;
    setLines(current => {
      const last = current[current.length - 1];
      if (last && last.who === who) return [...current.slice(0, -1), { who, text: last.text + text }];
      return [...current, { who, text }];
    });
  }

  function stopSpeaking() {
    const out = speaker.current;
    if (!out) return;
    out.playing.forEach(node => { try { node.stop(); } catch { /* already stopped */ } });
    out.playing = [];
    out.at = out.context.currentTime;
  }

  function play(pcm: Uint8Array, rate: number) {
    if (!speaker.current) {
      const context = new AudioContext({ sampleRate: rate });
      speaker.current = { context, at: context.currentTime, playing: [] };
    }
    const out = speaker.current;
    const view = new DataView(pcm.buffer, pcm.byteOffset, pcm.byteLength);
    const samples = new Float32Array(pcm.byteLength / 2);
    for (let i = 0; i < samples.length; i++) samples[i] = view.getInt16(i * 2, true) / 0x8000;
    const buffer = out.context.createBuffer(1, samples.length, rate);
    buffer.copyToChannel(samples, 0);
    const node = out.context.createBufferSource();
    node.buffer = buffer;
    node.connect(out.context.destination);
    const startAt = Math.max(out.at, out.context.currentTime);
    node.start(startAt);
    out.at = startAt + buffer.duration;
    out.playing.push(node);
    node.onended = () => { out.playing = out.playing.filter(n => n !== node); };
  }

  async function search(query: string): Promise<unknown> {
    const response = await fetch("/api/ask-live/search", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ query }) });
    const data = await response.json().catch(() => ({ results: [] })) as { results?: Array<{ title: string; href: string }>; note?: string };
    if (data.results?.length) setSources(current => {
      const seen = new Set(current.map(s => s.href));
      return [...current, ...data.results!.filter(r => !seen.has(r.href)).map(r => ({ title: r.title, href: r.href }))];
    });
    return data;
  }

  function end(next: Status = "ended") {
    socket.current?.close();
    socket.current = null;
    if (mic.current) {
      mic.current.node.disconnect();
      mic.current.source.disconnect();
      mic.current.stream.getTracks().forEach(track => track.stop());
      void mic.current.context.close();
      mic.current = null;
    }
    stopSpeaking();
    if (speaker.current) { void speaker.current.context.close(); speaker.current = null; }
    setStatus(next);
  }

  useEffect(() => () => end("ended"), []);

  async function start() {
    setStatus("starting"); setMessage(""); setLines([]); setSources([]);
    try {
      const tokenResponse = await fetch("/api/ask-live/token", { method: "POST" });
      const session = await tokenResponse.json() as { token?: string; model?: string; instructions?: string; error?: string };
      if (!tokenResponse.ok || !session.token) throw new Error(session.error || "Live voice could not start.");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });

      const ws = new WebSocket(`${LIVE_URL}?access_token=${encodeURIComponent(session.token)}`);
      socket.current = ws;
      ws.onopen = () => ws.send(JSON.stringify({
        setup: {
          model: `models/${session.model}`,
          generationConfig: { responseModalities: ["AUDIO"] },
          systemInstruction: { parts: [{ text: session.instructions }] },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          tools: [{ functionDeclarations: [{
            name: "search_knowledge_base",
            description: "Search this program's knowledge base: courses, readings, policy summaries, community briefs, tools and leadership guidance. Returns passages with titles.",
            parameters: { type: "OBJECT", properties: { query: { type: "STRING", description: "A short search phrase" } }, required: ["query"] },
          }] }],
        },
      }));

      ws.onmessage = async event => {
        const raw = typeof event.data === "string" ? event.data : await (event.data as Blob).text();
        let msg: {
          setupComplete?: unknown;
          serverContent?: { modelTurn?: { parts?: Array<{ inlineData?: { data: string; mimeType?: string } }> }; interrupted?: boolean; inputTranscription?: { text?: string }; outputTranscription?: { text?: string } };
          toolCall?: { functionCalls?: Array<{ id: string; name: string; args?: { query?: string } }> };
        };
        try { msg = JSON.parse(raw); } catch { return; }
        if (msg.setupComplete !== undefined) {
          const context = new AudioContext();
          const source = context.createMediaStreamSource(stream);
          const node = context.createScriptProcessor(4096, 1, 1);
          node.onaudioprocess = audio => {
            if (ws.readyState !== WebSocket.OPEN) return;
            const pcm = toPcm16(audio.inputBuffer.getChannelData(0), context.sampleRate);
            ws.send(JSON.stringify({ realtimeInput: { audio: { data: toBase64(pcm), mimeType: "audio/pcm;rate=16000" } } }));
          };
          source.connect(node); node.connect(context.destination);
          mic.current = { stream, context, node, source };
          setStatus("listening");
        }
        const content = msg.serverContent;
        if (content?.interrupted) stopSpeaking();
        if (content?.inputTranscription?.text) addText("you", content.inputTranscription.text);
        if (content?.outputTranscription?.text) addText("ask", content.outputTranscription.text);
        for (const part of content?.modelTurn?.parts ?? []) {
          if (part.inlineData?.data) {
            const rate = Number(/rate=(\d+)/.exec(part.inlineData.mimeType ?? "")?.[1] ?? 24000);
            play(fromBase64(part.inlineData.data), rate);
          }
        }
        if (msg.toolCall?.functionCalls?.length) {
          const functionResponses = await Promise.all(msg.toolCall.functionCalls.map(async call => ({
            id: call.id, name: call.name,
            response: call.name === "search_knowledge_base" && call.args?.query ? { result: await search(call.args.query) } : { result: { results: [] } },
          })));
          if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ toolResponse: { functionResponses } }));
        }
      };
      ws.onerror = () => { setMessage("The voice connection had a problem."); end("error"); };
      ws.onclose = event => { if (event.code !== 1000 && socket.current) { setMessage(event.reason || "The conversation ended."); end("ended"); } };
    } catch (error) {
      setMessage(error instanceof Error && error.name === "NotAllowedError" ? "Allow the microphone to talk with Ask." : error instanceof Error ? error.message : "Live voice could not start.");
      end("error");
    }
  }

  const active = status === "starting" || status === "listening";
  return <section className="ask-live" aria-labelledby="ask-live-heading">
    <h2 id="ask-live-heading">Talk with Ask</h2>
    <p className="reading">Ask by voice and hear the answer spoken, drawn from this program&rsquo;s own courses, readings and tools.</p>
    <p>
      {active
        ? <button type="button" className="button secondary" onClick={() => end("ended")}>End conversation</button>
        : <button type="button" className="button" onClick={() => void start()}>Start talking</button>}
    </p>
    <p className="meta" role="status" aria-live="polite">{status === "starting" ? "Connecting…" : status === "listening" ? "Listening. Go ahead." : message}</p>
    {lines.length ? <div className="answer" aria-live="polite">{lines.map((line, i) => <p key={i}><strong>{line.who === "you" ? "You" : "Ask"}:</strong> {line.text}</p>)}</div> : null}
    {sources.length ? <div className="sources"><h3>Sources</h3><ul>{sources.map(s => <li key={s.href}><Link href={s.href}>{s.title}</Link></li>)}</ul></div> : null}
  </section>;
}
