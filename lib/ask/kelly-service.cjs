// Shared by the Ask read-aloud route and the live relay. Credentials stay on the server.
// The private service accepts one sentence per request, and returns mono 24 kHz signed PCM.
const configured = () => Boolean(process.env.KELLY_LIVE_VOICE_URL?.trim());

function connection() {
  const base = new URL(process.env.KELLY_LIVE_VOICE_URL.trim());
  const token = process.env.KELLY_LIVE_VOICE_TOKEN?.trim();
  if (!token || base.username || base.password || base.search || base.hash ||
      !(base.protocol === "https:" || (base.protocol === "http:" && base.hostname.endsWith(".railway.internal")))) {
    throw new Error("Kelly service configuration unavailable");
  }
  base.pathname = base.pathname.replace(/\/(speech\/?)?$/, "") + "/";
  return { base, token };
}

async function ready(signal) {
  try {
    const { base } = connection();
    const response = await fetch(new URL("health", base), {
      redirect: "error", cache: "no-store", signal: AbortSignal.any([signal, AbortSignal.timeout(8000)])
    });
    if (!response.ok) return false;
    const state = await response.json();
    return state.voice === "kelly" && state.ready === true && state.speech === true;
  } catch { return false; }
}

function* sentences(text) {
  for (const {segment} of new Intl.Segmenter("en", {granularity: "sentence"}).segment(text)) {
    let rest = segment.trim();
    while (rest.length > 450) {
      const prefix = rest.slice(0, 451);
      const boundary = Math.max(prefix.lastIndexOf(" "), prefix.lastIndexOf("\n"));
      const cut = boundary > 0 ? boundary : /[\uD800-\uDBFF]/.test(rest[449]) ? 449 : 450;
      yield rest.slice(0, cut);
      rest = rest.slice(cut).trimStart();
    }
    if (rest) yield rest;
  }
}

// Each streamed packet is a complete WAV so existing Web Audio playback, captions and stop controls still work.
function wave(pcm) {
  const header = Buffer.alloc(44);
  header.write("RIFF"); header.writeUInt32LE(pcm.length + 36, 4); header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
  header.writeUInt32LE(24000, 24); header.writeUInt32LE(48000, 28);
  header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
  header.write("data", 36); header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]).toString("base64");
}

async function* packets(text, signal) {
  const {base, token} = connection();
  let sequence = 0;
  for (const sentence of sentences(text)) {
    signal.throwIfAborted();
    const response = await fetch(new URL("speech", base), {
      method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + token },
      body: JSON.stringify({ text: sentence }), redirect: "error", cache: "no-store",
      signal: AbortSignal.any([signal, AbortSignal.timeout(90000)])
    });
    if (!response.ok || !response.body || response.headers.get("x-voice") !== "kelly" ||
        response.headers.get("x-sample-rate") !== "24000" || !/^audio\/pcm(?:;|$)/i.test(response.headers.get("content-type") || "")) {
      await response.body?.cancel();
      throw new Error("Unverified speech response");
    }
    let pcm = Buffer.alloc(0), total = 0;
    for await (const part of response.body) {
      signal.throwIfAborted();
      total += part.length;
      pcm = Buffer.concat([pcm, part]);
      while (pcm.length >= 24000) {
        yield { audio: wave(pcm.subarray(0, 24000)), sequence: sequence++ };
        pcm = pcm.subarray(24000);
      }
    }
    if (!total || pcm.length % 2) throw new Error("Incomplete speech");
    if (pcm.length) yield { audio: wave(pcm), sequence: sequence++ };
  }
  if (!sequence) throw new Error("No audio");
}

// Confirm the speaker before sending text, then check the actual first audio packet before reporting success.
async function speak(text, signal) {
  const failed = () => Response.json({error:"voice unavailable"}, {status: signal.aborted ? 499 : 502});
  if (!await ready(signal)) return failed();
  const controller = new AbortController();
  const iterator = packets(text, AbortSignal.any([signal, controller.signal]));
  const event = obj => new TextEncoder().encode("data: " + JSON.stringify(obj) + "\n\n");
  try {
    const first = await iterator.next();
    if (first.done) return failed();
    return new Response(new ReadableStream({
      start(stream) { stream.enqueue(event(first.value)); },
      async pull(stream) {
        try {
          const next = await iterator.next();
          if (next.done) { stream.enqueue(event({done:true})); stream.close(); }
          else stream.enqueue(event(next.value));
        } catch {
          if (!controller.signal.aborted) { stream.enqueue(event({error:"voice unavailable"})); stream.close(); }
        }
      },
      async cancel() { controller.abort(); await iterator.return(); }
    }), { headers: { "content-type": "text/event-stream", "cache-control": "no-store",
      "x-content-type-options": "nosniff", "x-voice": "kelly", "x-accel-buffering": "no" } });
  } catch { controller.abort(); return failed(); }
}
module.exports = { configured, ready, speak };
