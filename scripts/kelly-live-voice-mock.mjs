// A stand-in for Kelly's live voice service, following docs/KELLY-LIVE-VOICE.md: /speech streams a soft tone as
// 24 kHz mono 16-bit PCM (about 50 ms per character, up to 6 seconds), /transcribe answers a fixed transcript.
// For tests and local checks only. Run: KELLY_MOCK_PORT=8931 node scripts/kelly-live-voice-mock.mjs
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";

/**
 * @param {{ port?: number, token?: string | null, transcript?: string, voice?: string, fail?: "speech" | "transcribe" | null }} options
 */
export function startKellyMock(options = {}) {
  const state = { speech: 0, transcribe: 0, cancelled: 0, transcript: options.transcript ?? "What does this page offer?", fail: options.fail ?? null };
  const server = createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const body = Buffer.concat(chunks);
    const refuse = (status, error) => { response.writeHead(status, { "content-type": "application/json" }); response.end(JSON.stringify({ error })); };
    if (options.token && request.headers.authorization !== `Bearer ${options.token}`) return refuse(401, "Not allowed.");
    if (request.method === "GET" && request.url === "/health") { response.writeHead(200, { "content-type": "application/json" }); return response.end(JSON.stringify({ voice: options.voice ?? "kelly" })); }
    if (request.method === "POST" && request.url === "/speech") {
      state.speech++;
      if (state.fail === "speech") return refuse(503, "Voice unavailable.");
      let text = "";
      try { text = JSON.parse(body.toString("utf8")).text ?? ""; } catch { return refuse(400, "Bad request."); }
      if (!text) return refuse(400, "Text required.");
      const seconds = Math.min(6, Math.max(0.3, text.length * 0.05));
      const total = Math.round(seconds * 24000);
      response.writeHead(200, { "content-type": "audio/pcm;rate=24000;channels=1;encoding=s16le", "x-voice": options.voice ?? "kelly" });
      let sent = 0, stopped = false;
      response.on("close", () => { if (sent < total) { stopped = true; state.cancelled++; } });
      // Odd-sized pieces, as a real stream may send them.
      while (sent < total && !stopped) {
        const n = Math.min(2401, total - sent);
        const pcm = Buffer.alloc(n * 2);
        for (let i = 0; i < n; i++) pcm.writeInt16LE(Math.round(Math.sin(((sent + i) / 24000) * 2 * Math.PI * 220) * 3000), i * 2);
        response.write(pcm.subarray(0, pcm.length - (sent + n < total ? 1 : 0)));
        if (sent + n < total) response.write(pcm.subarray(pcm.length - 1));
        sent += n;
        await new Promise(resolve => setTimeout(resolve, 20));
      }
      return response.end();
    }
    if (request.method === "POST" && request.url === "/transcribe") {
      state.transcribe++;
      if (state.fail === "transcribe") return refuse(503, "Hearing unavailable.");
      const ok = body.length > 44 && body.toString("ascii", 0, 4) === "RIFF" && body.readUInt32LE(24) === 16000;
      if (!ok) return refuse(400, "Unreadable audio.");
      response.writeHead(200, { "content-type": "application/json" });
      return response.end(JSON.stringify({ text: state.transcript }));
    }
    refuse(404, "Not found.");
  });
  return new Promise(resolve => server.listen(options.port ?? 0, "127.0.0.1", () => {
    const { port } = server.address();
    resolve({ url: `http://127.0.0.1:${port}`, state, close: () => new Promise(done => { server.closeAllConnections?.(); server.close(() => done()); }) });
  }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mock = await startKellyMock({ port: Number(process.env.KELLY_MOCK_PORT || 8931), token: process.env.KELLY_LIVE_VOICE_TOKEN || null, transcript: process.env.KELLY_MOCK_TRANSCRIPT });
  console.log(`Kelly live voice mock at ${mock.url}`);
}
