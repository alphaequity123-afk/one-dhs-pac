import "server-only";

/**
 * Ask's live voice (owner, 2026-12-21): Kelly speaks Ask's answers and the program's own voice service hears the
 * person, so the whole spoken conversation runs on services the program owns. The contract is in
 * docs/KELLY-LIVE-VOICE.md. This file is the only place the 2027 application talks to that service.
 *
 * Nothing said is stored: text and audio pass straight through, and log lines carry an event name, a class and a
 * short message only (never the words).
 */

/** The audio format the service returns from /speech and this application plays: 24 kHz, mono, 16-bit little-endian PCM. */
export const SPEECH_FORMAT = { contentType: "audio/pcm;rate=24000;channels=1;encoding=s16le", sampleRate: 24000 } as const;
/** Longest piece of text sent for one reading. Ask sends one sentence or a few at a time. */
export const MAX_SPEECH_CHARS = 1200;
/** Largest utterance accepted for transcription: about 60 seconds of 16 kHz mono 16-bit WAV. */
export const MAX_UTTERANCE_BYTES = 2_000_000;

export const VOICE_UNAVAILABLE = "Kelly’s voice is not available right now.";
export const HEARING_UNAVAILABLE = "Ask can’t hear spoken questions right now.";

export type VoiceService = { base: string; token: string | null };

/** The service address, or null when it is not set or not a plain http(s) address. */
export function voiceService(env: Record<string, string | undefined> = process.env): VoiceService | null {
  const raw = env.KELLY_LIVE_VOICE_URL?.trim();
  if (!raw || !URL.canParse(raw)) return null;
  const url = new URL(raw);
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) return null;
  return { base: url.href.replace(/\/+$/, ""), token: env.KELLY_LIVE_VOICE_TOKEN?.trim() || null };
}

function headers(service: VoiceService, extra: Record<string, string>): Record<string, string> {
  return { ...extra, ...(service.token ? { authorization: `Bearer ${service.token}` } : {}) };
}

/** Cleans text for one reading: no control characters, collapsed spaces, within the length limit. */
export function speechText(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, " ").replace(/[ \t]{2,}/g, " ").trim().slice(0, MAX_SPEECH_CHARS);
}

/**
 * Asks the service to read `text` in Kelly's voice. Returns the streamed audio, or null when the service cannot.
 * A service that says it speaks in another voice (its X-Voice header) is refused, so a wrong address can never put
 * another voice in Kelly's place.
 */
export async function kellySpeech(service: VoiceService, text: string, signal?: AbortSignal, fetcher: typeof fetch = fetch): Promise<ReadableStream<Uint8Array> | null> {
  const reply = await fetcher(`${service.base}/speech`, {
    method: "POST", redirect: "error", signal,
    headers: headers(service, { "content-type": "application/json", accept: "audio/pcm, application/json" }),
    body: JSON.stringify({ text }),
  });
  const voice = reply.headers.get("x-voice")?.trim().toLowerCase();
  if (voice && voice !== "kelly") {
    console.error(JSON.stringify({ event: "kelly_live_wrong_voice", service_speaks: voice.slice(0, 40) }));
    await reply.body?.cancel().catch(() => {});
    return null;
  }
  const type = reply.headers.get("content-type") ?? "";
  if (!reply.ok || !reply.body || !/^audio\/(pcm|l16)/i.test(type)) {
    console.error(JSON.stringify({ event: "kelly_live_speech_failed", status: reply.status, type: type.slice(0, 60) }));
    await reply.body?.cancel().catch(() => {});
    return null;
  }
  return reply.body;
}

/** Whether a body is a 16 kHz, mono, 16-bit PCM WAV file, the only format the service is asked to hear. */
export function isUtteranceWav(bytes: Uint8Array): boolean {
  if (bytes.length < 44 + 320) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (at: number) => String.fromCharCode(...bytes.subarray(at, at + 4));
  return tag(0) === "RIFF" && tag(8) === "WAVE" && tag(12) === "fmt " && view.getUint16(20, true) === 1
    && view.getUint16(22, true) === 1 && view.getUint32(24, true) === 16000 && view.getUint16(34, true) === 16;
}

/** Sends one utterance to the service and returns what the person said (possibly empty), or null when it cannot. */
export async function kellyTranscribe(service: VoiceService, wav: Uint8Array, signal?: AbortSignal, fetcher: typeof fetch = fetch): Promise<string | null> {
  const reply = await fetcher(`${service.base}/transcribe`, {
    method: "POST", redirect: "error", signal,
    headers: headers(service, { "content-type": "audio/wav", accept: "application/json" }),
    body: wav as unknown as BodyInit,
  });
  const body = reply.ok ? await reply.json().catch(() => null) as { text?: unknown } | null : null;
  if (!body || typeof body.text !== "string") {
    console.error(JSON.stringify({ event: "kelly_live_transcribe_failed", status: reply.status }));
    return null;
  }
  return body.text.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 2000);
}

/**
 * Limits for the live voice routes, in memory per server instance, well above what a person talking needs. They
 * stop a runaway script, not a conversation. Only arrival times are kept.
 *   - transcribe: 90 utterances per visitor and 1,500 for the instance in 10 minutes;
 *   - speech: 600 readings per visitor and 6,000 for the instance in 10 minutes (Ask reads a sentence or two at a time).
 */
const WINDOW_MS = 10 * 60_000;
export const VOICE_LIMITS = { transcribe: { visitor: 90, instance: 1500 }, speech: { visitor: 600, instance: 6000 } } as const;
type Kind = keyof typeof VOICE_LIMITS;
const seen: Record<Kind, { visitors: Map<string, number[]>; all: number[] }> = {
  transcribe: { visitors: new Map(), all: [] },
  speech: { visitors: new Map(), all: [] },
};

export function voiceAllowed(kind: Kind, visitor: string, now = Date.now()): boolean {
  const state = seen[kind], limit = VOICE_LIMITS[kind];
  state.all = state.all.filter(at => now - at < WINDOW_MS);
  const times = (state.visitors.get(visitor) ?? []).filter(at => now - at < WINDOW_MS);
  if (times.length >= limit.visitor || state.all.length >= limit.instance) { state.visitors.set(visitor, times); return false; }
  times.push(now); state.all.push(now); state.visitors.set(visitor, times);
  if (state.visitors.size > 10_000) for (const [key, value] of state.visitors) if (!value.some(at => now - at < WINDOW_MS)) state.visitors.delete(key);
  return true;
}

/** For tests only. */
export function resetVoiceLimits() { for (const kind of Object.keys(seen) as Kind[]) { seen[kind].visitors.clear(); seen[kind].all = []; } }

/** Same-origin requests only: the routes are for this application's own pages. */
export function sameOrigin(header: (name: string) => string | null): boolean {
  const origin = header("origin");
  if (!origin) return header("sec-fetch-site") === "same-origin";
  try { return new URL(origin).host === (header("x-forwarded-host") ?? header("host")); } catch { return false; }
}
