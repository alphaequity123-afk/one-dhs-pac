/**
 * Spoken Ask relay (owner, 2026-11-30). Starts the normal Next.js standalone server unchanged and adds one
 * WebSocket address, /api/ask/live, that connects a browser to Google's live voice model on Vertex AI.
 *
 * Credentials never reach the browser: this process signs in with the Cloud Run service's own identity.
 * The instructions and library lookups come from /api/ask/live-internal, guarded by a secret made here.
 * No audio or transcript is written anywhere; errors are logged without conversation content.
 *
 * Next.js standalone output cannot be combined with a custom server, so this file wraps it instead:
 * it intercepts only WebSocket upgrades for /api/ask/live and passes everything else through untouched.
 */
"use strict";
const http = require("node:http");
const crypto = require("node:crypto");
const path = require("node:path");
const { WebSocketServer, WebSocket } = require("ws");

process.env.LIVE_RELAY_SECRET = process.env.LIVE_RELAY_SECRET || crypto.randomBytes(32).toString("hex");
const SECRET = process.env.LIVE_RELAY_SECRET;
const PATH = "/api/ask/live";
const LIMIT_MS = Math.max(1, Number(process.env.GEMINI_LIVE_SESSION_MINUTES || 15)) * 60_000;
const MAX_SESSIONS = Number(process.env.GEMINI_LIVE_MAX_SESSIONS || 40);
const MAX_DOCUMENT = 200_000;
let active = 0;

// The program's own voice (owner, 2026-11-30): the guide's words are spoken only through the hosted Qwen voice.
// Google's voice is never played. Without the voice settings, or if the voice fails, answers stay in writing;
// it never switches to another voice.
const KELLY_VOICE_URL = "https://alphaequity123-afk--one-dsd-kelly-live-voice-kellyvoice-web.modal.run/speech";
// The Kelly voice accepts only this app's own Google service identity, so no shared keys are stored.
function ownVoice() {
  const url = process.env.LIVE_VOICE_URL || KELLY_VOICE_URL;
  const key = process.env.LIVE_VOICE_KEY, secret = process.env.LIVE_VOICE_SECRET;
  if (key && secret) return { url, headers: async () => ({ "Modal-Key": key, "Modal-Secret": secret }) };
  const audience = new URL(url).origin;
  return { url, headers: () => identityHeader(audience) };
}
let identity = null;
async function identityHeader(audience) {
  if (!identity || identity.audience !== audience || identity.expires < Date.now()) {
    const reply = await fetch("http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity?format=full&audience=" + encodeURIComponent(audience),
      { headers: { "Metadata-Flavor": "Google" }, signal: AbortSignal.timeout(5000) });
    if (!reply.ok) throw new Error("Service identity unavailable");
    identity = { audience, token: (await reply.text()).trim(), expires: Date.now() + 45 * 60_000 };
  }
  return { Authorization: "Bearer " + identity.token };
}
/** 16-bit PCM from a WAV file: the bytes of its "data" chunk. */
function wavToPcm(wav) {
  if (wav.length < 12 || wav.toString("ascii", 0, 4) !== "RIFF") return wav;
  let offset = 12;
  while (offset + 8 <= wav.length) {
    const id = wav.toString("ascii", offset, offset + 4), size = wav.readUInt32LE(offset + 4);
    if (id === "data") return wav.subarray(offset + 8, Math.min(wav.length, offset + 8 + size));
    offset += 8 + size + (size % 2);
  }
  return Buffer.alloc(0);
}

const wss = new WebSocketServer({ noServer: true, maxPayload: 4 * 1024 * 1024 });

let cachedToken;
async function accessToken() {
  if (process.env.VERTEX_ACCESS_TOKEN) return process.env.VERTEX_ACCESS_TOKEN;
  if (cachedToken && cachedToken.expires > Date.now()) return cachedToken.token;
  const reply = await fetch("http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token", { headers: { "Metadata-Flavor": "Google" }, signal: AbortSignal.timeout(5000) });
  if (!reply.ok) throw new Error(`sign-in failed (${reply.status})`);
  const body = await reply.json();
  cachedToken = { token: body.access_token, expires: Date.now() + Math.max(0, (body.expires_in || 300) - 120) * 1000 };
  return body.access_token;
}
let cachedProject;
async function projectId() {
  if (cachedProject) return cachedProject;
  const fromEnv = process.env.VERTEX_PROJECT || process.env.GOOGLE_CLOUD_PROJECT;
  if (fromEnv) return (cachedProject = fromEnv);
  const reply = await fetch("http://metadata.google.internal/computeMetadata/v1/project/project-id", { headers: { "Metadata-Flavor": "Google" }, signal: AbortSignal.timeout(5000) });
  if (!reply.ok) throw new Error(`project lookup failed (${reply.status})`);
  return (cachedProject = (await reply.text()).trim());
}
async function internal(body) {
  const reply = await fetch(`http://127.0.0.1:${process.env.PORT || 3000}/api/ask/live-internal`, {
    method: "POST", headers: { "content-type": "application/json", "x-live-relay": SECRET }, body: JSON.stringify(body), signal: AbortSignal.timeout(30_000),
  });
  if (!reply.ok) throw new Error(`internal ${reply.status}`);
  return reply.json();
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  if (!origin || !host) return false;
  try { return new URL(origin).host === String(host).split(",")[0].trim() || origin === process.env.COMBINED_VOICE_CLIENT_ORIGIN; } catch { return false; }
}

function session(client, req) {
  active++;
  let family, program;
  let screen = null, started = false, mode = "hands-free", nowSaying = "", overHeard = "", guideTurn = false, turnDone = false;
  let voice = null;
  let spoken = "", sayQueue = [], saying = false, sayAbort = null, sayEpoch = 0;
  let upstream = null, closed = false, ready = false, withSearch = true, triedPlain = false, resumeHandle = null, reconnects = 0, speaker = "One DHS";
  const pending = [];
  const send = message => { if (client.readyState === WebSocket.OPEN) client.send(JSON.stringify(message)); };
  const up = message => { if (upstream && upstream.readyState === WebSocket.OPEN) upstream.send(JSON.stringify(message)); };
  const end = reason => {
    if (closed) return; closed = true; active--; clearTimeout(timer); stopVoice();
    if (reason) send({ type: "ended", reason });
    try { upstream?.close(); } catch { /* already closed */ }
    try { client.close(); } catch { /* already closed */ }
  };
  const timer = setTimeout(() => end("limit"), LIMIT_MS);

  function echoOnly(text) {
    if (!(saying || sayQueue.length)) return false;
    const words = text.toLowerCase().match(/[a-z']{2,}/g) || [];
    const own = new Set((nowSaying.toLowerCase().match(/[a-z']{2,}/g) || []));
    return words.length > 0 && words.every(word => own.has(word));
  }
  function endTurn() { if (guideTurn || turnDone) { guideTurn = false; turnDone = false; send({ type: "turn", speaking: false }); } }
  function stopVoice() { sayEpoch++; sayQueue = []; spoken = ""; overHeard = ""; nowSaying = ""; try { sayAbort?.abort(); } catch { /* done */ } sayAbort = null; }
  function addWords(text) {
    spoken += text; let match;
    while ((match = spoken.match(/^([\s\S]*?[.!?])(\s+)([\s\S]*)$/))) { sayQueue.push(match[1].trim()); spoken = match[3]; }
    say();
  }
  function finishWords() { if (spoken.trim()) sayQueue.push(spoken.trim()); spoken = ""; say(); }
  async function say() {
    if (!voice || saying || !sayQueue.length) return;
    saying = true;
    const epoch = sayEpoch, control = new AbortController(); sayAbort = control;
    let text = ""; while (sayQueue.length && (text + " " + sayQueue[0]).length < 600) text = `${text} ${sayQueue.shift()}`.trim();
    if (!text) text = sayQueue.shift();
    nowSaying = `${nowSaying} ${text}`.slice(-4000); overHeard = "";
    try {
      let reply = await fetch(voice.url, { method: "POST", headers: { ...(await voice.headers()), "content-type": "application/json" }, body: JSON.stringify({ text }), signal: control.signal, redirect: "manual" });
      for (let hops = 0; reply.status === 303 && hops < 3; hops++) {
        const next = reply.headers.get("location"); if (!next) break;
        reply = await fetch(new URL(next, voice.url), { headers: await voice.headers(), signal: control.signal, redirect: "manual" });
      }
      if (!reply.ok || !reply.body) throw new Error(`voice ${reply.status}`);
      const reader = reply.body.getReader(), decoder = new TextDecoder(); let buffer = "";
      stream: while (true) {
        const { done, value } = await reader.read(); if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let cut;
        while ((cut = buffer.indexOf("\n\n")) >= 0) {
          const line = buffer.slice(0, cut).split("\n").find(l => l.startsWith("data: ")); buffer = buffer.slice(cut + 2);
          if (!line) continue;
          const packet = JSON.parse(line.slice(6));
          if (epoch !== sayEpoch) break stream;
          if (packet.audio) { const pcm = wavToPcm(Buffer.from(packet.audio, "base64")); if (pcm.length) send({ type: "audio", data: pcm.toString("base64") }); }
          else if (packet.error) throw new Error("voice could not finish");
          else if (packet.done) break stream;
        }
      }
    } catch (error) {
      if (epoch === sayEpoch && !control.signal.aborted) { console.error("own voice failed", error.message); sayQueue = []; send({ type: "voiceUnavailable" }); endTurn(); }
    } finally {
      if (sayAbort === control) sayAbort = null;
      saying = false;
      if (epoch === sayEpoch) { say(); if (!saying && !sayQueue.length) { nowSaying = ""; overHeard = ""; if (turnDone) endTurn(); } }
    }
  }

  function forward(m) {
    if (voice && (m.type === "text" || m.type === "document")) stopVoice();
    if (m.type === "audio" && typeof m.data === "string" && m.data.length < 400_000) up({ realtimeInput: { audio: { data: m.data, mimeType: "audio/pcm;rate=16000" } } });
    else if (m.type === "audioEnd") { if (mode !== "hold") up({ realtimeInput: { audioStreamEnd: true } }); }
    else if (m.type === "stopSpeaking") { if (voice) stopVoice(); send({ type: "interrupted" }); endTurn(); }
    else if (m.type === "talkStart" && mode === "hold") { if (voice) stopVoice(); send({ type: "interrupted" }); up({ realtimeInput: { activityStart: {} } }); }
    else if (m.type === "talkEnd" && mode === "hold") up({ realtimeInput: { activityEnd: {} } });
    else if (m.type === "text" && typeof m.text === "string" && m.text.trim()) up({ clientContent: { turns: [{ role: "user", parts: [{ text: m.text.trim().slice(0, 4000) }] }], turnComplete: true } });
    else if (m.type === "document" && typeof m.text === "string" && m.text.trim()) {
      const title = typeof m.title === "string" ? m.title.replace(/[\u0000-\u001f\u007f"]/g, " ").slice(0, 200) : "a document";
      up({ clientContent: { turns: [{ role: "user", parts: [{ text: `I attached a public or de-identified document titled "${title}" so we can talk it through. Read all of it. Then, in your own words and without quoting or reading it back, tell me what it is, what it is trying to accomplish, the few ideas that matter most, and what it could mean for my work. Close by offering two or three ways we could use it.\n\n${m.text.slice(0, MAX_DOCUMENT)}` }] }], turnComplete: true } });
    }
  }

  async function tools(call) {
    const calls = Array.isArray(call.functionCalls) ? call.functionCalls : [];
    // Several lookups in one turn run side by side.
    const functionResponses = await Promise.all(calls.slice(0, 6).map(async fc => {
      let result;
      try { result = await internal({ op: "tool", family, program, cookie: req.headers.cookie || "", name: String(fc.name || ""), args: fc.args || {} }); }
      catch (error) { console.error("live lookup failed", error.message); result = { response: { error: "The library could not be searched just now." }, links: [] }; }
      if (Array.isArray(result.links) && result.links.length) send({ type: "links", items: result.links.slice(0, 6) });
      return { id: fc.id, name: fc.name, response: result.response || {} };
    }));
    if (functionResponses.length) up({ toolResponse: { functionResponses } });
  }

  function onUpstream(raw) {
    let m; try { m = JSON.parse(raw.toString()); } catch { return; }
    if (m.setupComplete) {
      ready = true; reconnects = 0;
      send({ type: "ready", speaker, spoken: Boolean(voice) });
      while (pending.length) forward(pending.shift());
    }
    const content = m.serverContent;
    if (content) {
      if (content.interrupted) { if (voice) stopVoice(); send({ type: "interrupted" }); endTurn(); }
      if (content.inputTranscription?.text) {
        const heard = content.inputTranscription.text;
        // Turn-taking (owner, 2026-11-30): the person speaks, then the guide answers in full. Talking does not cut the
        // voice off; the page pauses the microphone while the guide speaks and offers a Stop button instead.
        if (!echoOnly(heard)) send({ type: "you", text: heard });
      }
      if (content.outputTranscription?.text) {
        if (!guideTurn) { guideTurn = true; turnDone = false; send({ type: "turn", speaking: true }); }
        send({ type: "guide", text: content.outputTranscription.text }); if (voice) addWords(content.outputTranscription.text);
      }
      // Google's own voice is never played (owner, 2026-11-30); only the program's own voice speaks.
      if (content.turnComplete) {
        send({ type: "turnComplete" });
        if (voice && guideTurn) { turnDone = true; finishWords(); if (!saying && !sayQueue.length) endTurn(); } else endTurn();
      }
    }
    if (m.toolCall) tools(m.toolCall).catch(error => console.error("live lookups failed", error.message));
    if (m.sessionResumptionUpdate?.resumable && m.sessionResumptionUpdate.newHandle) resumeHandle = m.sessionResumptionUpdate.newHandle;
    if (m.goAway) { try { upstream.close(4000, "go away"); } catch { /* reconnect below */ } }
  }

  async function connect() {
    const project = await projectId();
    const config = await internal({ op: "setup", family, program, cookie: req.headers.cookie || "", project, search: withSearch, screen, mode });
    speaker = config.speaker || speaker;
    const setup = { ...config.setup, ...(resumeHandle ? { sessionResumption: { handle: resumeHandle } } : {}) };
    const socket = new WebSocket(config.url, { headers: { Authorization: `Bearer ${await accessToken()}` } });
    if (closed) { socket.on("error", () => {}); socket.terminate(); return; }
    upstream = socket;
    socket.on("open", () => socket.send(JSON.stringify({ setup })));
    socket.on("message", onUpstream);
    socket.on("error", error => console.error("live connection error", error.message));
    socket.on("close", (code, reason) => {
      if (closed || socket !== upstream) return;
      const why = String(reason || "").slice(0, 300);
      if (!ready && withSearch && !triedPlain) { triedPlain = true; withSearch = false; console.error("live setup closed; retrying without web search", code, why); return void connect().catch(fail); }
      if (ready && reconnects < 3) { reconnects++; ready = false; send({ type: "status", status: "reconnecting" }); return void connect().catch(fail); }
      console.error("live connection closed", code, why);
      end("error");
    });
  }
  const fail = error => { console.error("live session failed", error.message); end("error"); };

  client.on("message", raw => {
    let m; try { m = JSON.parse(raw.toString()); } catch { return; }
    if (m.type === "end") return end();
    if (m.type === "start") {
      if (started) return; started = true;
      family = typeof m.family === "string" ? m.family.slice(0, 70) : undefined;
      program = typeof m.program === "string" ? m.program.slice(0, 100) : undefined;
      mode = m.mode === "hold" ? "hold" : "hands-free";
      if (m.screen && typeof m.screen === "object") screen = { path: String(m.screen.path || "").slice(0, 300), title: String(m.screen.title || "").slice(0, 300), focus: String(m.screen.focus || "").slice(0, 1500), text: String(m.screen.text || "").slice(0, 6000) };
      voice = process.env.PAC_UNIT === "dsd" || m.speakAnswers === false ? null : ownVoice();
      if (voice) voice.headers().then((headers) => fetch(voice.url.replace(/\/speech$/, "/health"), { headers, signal: AbortSignal.timeout(170_000) })).catch(() => {});
      return void connect().catch(fail);
    }
    if (!ready) { if (pending.length < 400) pending.push(m); return; }
    forward(m);
  });
  client.on("close", () => end());
  client.on("error", () => end());
  // The page sends "start" (with the screen the person came from) as soon as it connects.
  setTimeout(() => { if (!started && !closed) { started = true; connect().catch(fail); } }, 3000);
}

const createServer = http.createServer;
http.createServer = function (...args) {
  const server = createServer.apply(this, args);
  // Node only treats a request as an upgrade when an "upgrade" listener exists, so register one; upgrades for
  // other paths still reach any listener Next.js adds, and are closed if there is none.
  const placeholder = () => {};
  server.on("upgrade", placeholder);
  const emit = server.emit;
  server.emit = function (event, req, socket, head) {
    if (event === "upgrade" && req.url && req.url.split("?")[0] === PATH) {
      if (!sameOrigin(req) || active >= MAX_SESSIONS) { socket.write(`HTTP/1.1 ${active >= MAX_SESSIONS ? "503 Service Unavailable" : "403 Forbidden"}\r\nConnection: close\r\n\r\n`); socket.destroy(); return true; }
      wss.handleUpgrade(req, socket, head, client => session(client, req));
      return true;
    }
    if (event === "upgrade" && server.listeners("upgrade").every(listener => listener === placeholder)) { socket.destroy(); return true; }
    return emit.apply(this, arguments);
  };
  return server;
};

require(path.join(__dirname, ".next", "standalone", "server.js"));

// Lightweight deployment checks for the isolated One DSD review only.
// Never inherit app credentials or read visitor requests. A maintainer can
// request the 20 synthetic questions explicitly in a review commit message.
if (process.env.RAILWAY_SERVICE_NAME === "one-dsd-essentials-review" &&
    process.env.PAC_UNIT === "dsd" && process.env.COMBINED_REVIEW === "1") {
  const args = [path.join(__dirname, "scripts/smoke/one-dsd-review.mjs"), "--local"];
  if (process.env.RAILWAY_GIT_COMMIT_MESSAGE?.includes("[check-ask-20]")) args.push("--ask20");
  if (process.env.RAILWAY_GIT_COMMIT_MESSAGE?.includes("[recheck-ask]")) args.push("--recheck");
  const smoke = require("node:child_process").spawn(process.execPath, args, {
    env: { PORT: process.env.PORT || "3000" }, stdio: ["ignore", "inherit", "inherit"],
    timeout: 1200000
  });
  smoke.on("error", () => console.error("DSD_REVIEW could not start smoke checks"));
  smoke.on("exit", code => { if(code !== 0) console.error("DSD_REVIEW inspect smoke checks",code); });
}
