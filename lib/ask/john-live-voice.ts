import "server-only";

/**
 * John's quick voice service, which speaks one sentence at a time (services/john-live-voice, owner, 2026-12-22).
 * This is the only file that talks to it. Text and sound pass straight through and nothing is stored; log lines carry
 * an event name and a status, never the words.
 */
export const SPEECH_CONTENT_TYPE = "audio/pcm;rate=24000;channels=1;encoding=s16le";
/** The most the service accepts in one request. The page sends less (lib/ask/spoken-sentences.ts). */
export const MAX_SPEECH_CHARS = 600;

export type VoiceService = { base: string; token: string | null };

/** The service's address, or null when it is not set or is not a plain http(s) address. */
export function johnService(env: Record<string, string | undefined> = process.env): VoiceService | null {
  const raw = env.JOHN_LIVE_VOICE_URL?.trim();
  if (!raw || !URL.canParse(raw)) return null;
  const url = new URL(raw);
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) return null;
  return { base: url.href.replace(/\/+$/, ""), token: env.JOHN_LIVE_VOICE_TOKEN?.trim() || null };
}

/** One reading: no control characters, single spaces, within the limit. */
export function speechText(value: unknown): string {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s{2,}/g, " ").trim().slice(0, MAX_SPEECH_CHARS) : "";
}

/**
 * Asks the service to read `text`. Returns the sound as it is made, or null when the service cannot read it.
 * The service must say that it speaks as John (X-Voice), so a wrong address never puts another voice in his place.
 */
export async function johnSpeech(service: VoiceService, text: string, signal?: AbortSignal, fetcher: typeof fetch = fetch): Promise<ReadableStream<Uint8Array> | null> {
  const reply = await fetcher(`${service.base}/speech`, {
    method: "POST", redirect: "error", signal,
    headers: { "content-type": "application/json", accept: "audio/pcm, application/json", ...(service.token ? { authorization: `Bearer ${service.token}` } : {}) },
    body: JSON.stringify({ text }),
  });
  const voice = reply.headers.get("x-voice")?.trim().toLowerCase() ?? "";
  const sound = reply.ok && reply.body && /^audio\/(pcm|l16)/i.test(reply.headers.get("content-type") ?? "");
  if (sound && voice === "john") return reply.body;
  console.error(JSON.stringify({ event: sound ? "ask_john_wrong_voice" : "ask_john_failed", status: reply.status, ...(sound ? { service_speaks: voice.slice(0, 40) } : {}) }));
  await reply.body?.cancel().catch(() => {});
  return null;
}

/** A ceiling per visitor and for the instance, well above what listening needs; it stops a runaway script. Only arrival times are kept. */
const WINDOW_MS = 10 * 60_000;
export const READINGS = { visitor: 600, instance: 6000 } as const;
const visitors = new Map<string, number[]>();
let everyone: number[] = [];
export function readingAllowed(visitor: string, now = Date.now()): boolean {
  everyone = everyone.filter(at => now - at < WINDOW_MS);
  const times = (visitors.get(visitor) ?? []).filter(at => now - at < WINDOW_MS);
  if (times.length >= READINGS.visitor || everyone.length >= READINGS.instance) return false;
  times.push(now); everyone.push(now); visitors.set(visitor, times);
  if (visitors.size > 10_000) for (const [key, value] of visitors) if (!value.some(at => now - at < WINDOW_MS)) visitors.delete(key);
  return true;
}
/** For tests only. */
export function resetReadings() { visitors.clear(); everyone = []; }

/** The routes are for this application's own pages. */
export function sameOrigin(header: (name: string) => string | null): boolean {
  const origin = header("origin");
  if (!origin) return header("sec-fetch-site") === "same-origin";
  try { return new URL(origin).host === (header("x-forwarded-host") ?? header("host")); } catch { return false; }
}
