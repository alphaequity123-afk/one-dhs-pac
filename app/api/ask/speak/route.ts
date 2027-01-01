import { NextResponse, type NextRequest } from "next/server";
import * as kelly from "@/lib/ask/kelly-service.cjs";
import { chooseVoice } from "@/lib/ask/voices";
import { logFailure } from "@/lib/ask/log-safe";

/**
 * Ask uses Kelly. The existing explicitly named readers keep their own routes.
 * A voice that cannot be reached is an error the page reports. Another voice never stands in.
 * Nothing is stored. Same-origin only, with a short per-visitor limit.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Each voice has its own address. LIVE_VOICE_URL is not read: on one hosting site it was pointed at John's service
// while this route called it Kelly's, so every "Kelly" reading was spoken by John (measured 2026-12-20).
const VOICE_URLS = {
  kelly: () => process.env.KELLY_VOICE_URL || "https://alphaequity123-afk--one-dsd-kelly-live-voice-kellyvoice-web.modal.run/speech",
  john: () => process.env.JOHN_VOICE_URL || "https://alphaequity123-afk--one-dsd-john-live-voice-johnvoice-web.us-east.modal.run/speech",
} as const;

/**
 * Asks the voice service whose voice it speaks in (its /health reply names it) before any text is read.
 * A service that names another voice is refused, so a wrong address can never put one voice in another's place.
 * A service that cannot confirm Kelly may never read an Ask answer.
 */
const confirmed = new Map<string, { voice: string | null; until: number }>();
async function serviceVoice(VOICE_URL: string, headers: Record<string, string>): Promise<string | null> {
  const known = confirmed.get(VOICE_URL);
  if (known && known.until > Date.now()) return known.voice;
  let voice: string | null = null;
  try {
    let reply = await fetch(new URL("health", VOICE_URL), { headers, redirect: "manual", signal: AbortSignal.timeout(8000) });
    for (let hops = 0; reply.status === 303 && hops < 4; hops++) {
      const next = reply.headers.get("location"); if (!next) break;
      reply = await fetch(new URL(next, VOICE_URL), { headers, redirect: "manual", signal: AbortSignal.timeout(8000) });
    }
    const body = reply.ok ? await reply.json().catch(() => null) as { voice?: unknown } | null : null;
    voice = typeof body?.voice === "string" ? body.voice.trim().toLowerCase() : null;
  } catch { voice = null; }
  // A named voice is trusted for half an hour; "could not say" is asked again soon.
  confirmed.set(VOICE_URL, { voice, until: Date.now() + (voice ? 30 : 2) * 60_000 });
  return voice;
}
const identities = new Map<string, { token: string; expires: number }>();

async function identityHeader(VOICE_URL: string): Promise<Record<string, string>> {
  let identity = identities.get(VOICE_URL) ?? null;
  if (process.env.LIVE_VOICE_KEY && process.env.LIVE_VOICE_SECRET) return { "Modal-Key": process.env.LIVE_VOICE_KEY, "Modal-Secret": process.env.LIVE_VOICE_SECRET };
  if (!identity || identity.expires < Date.now()) {
    const audience = new URL(VOICE_URL).origin;
    const reply = await fetch(`http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity?format=full&audience=${encodeURIComponent(audience)}`,
      { headers: { "Metadata-Flavor": "Google" }, signal: AbortSignal.timeout(5000) });
    if (!reply.ok) throw new Error("service identity unavailable");
    identity = { token: (await reply.text()).trim(), expires: Date.now() + 45 * 60_000 };
    identities.set(VOICE_URL, identity);
  }
  return { Authorization: `Bearer ${identity.token}` };
}

const recent = new Map<string, number[]>();
function allowed(request: NextRequest) {
  const who = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown", now = Date.now();
  const times = (recent.get(who) ?? []).filter(at => now - at < 60_000);
  if (times.length >= 40) return false;
  times.push(now); recent.set(who, times); if (recent.size > 5000) recent.clear();
  return true;
}
function sameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin) return request.headers.get("sec-fetch-site") === "same-origin";
  try { return new URL(origin).host === (request.headers.get("x-forwarded-host") ?? request.headers.get("host")); } catch { return false; }
}

/**
 * Whether a voice's own service can be reached right now (usability re-measure, 2026-12-21). Ask checks this before it
 * reads an answer aloud, so an answer never starts with a request that fails. It always answers 200 with
 * `{ available }`; it reads no text and plays nothing. A service that names another voice counts as not available.
 * The answer is kept for a few minutes, so the voice service is asked at most that often.
 */
const reachable = new Map<string, { available: boolean; until: number }>();
export async function GET(request: NextRequest) {
  if (!sameOrigin(request)) return new NextResponse(null, { status: 403 });
  if (!allowed(request)) return NextResponse.json({ error: "busy" }, { status: 429 });
  const voice = chooseVoice(new URL(request.url).searchParams.get("voice"), ["kelly", "john"]);
  if (!voice.ok) return NextResponse.json({ error: voice.error }, { status: 400 });
  const VOICE_URL = VOICE_URLS[voice.voice as "kelly" | "john"]();
  const noStore = { "cache-control": "no-store" };
  if (voice.voice === "kelly" && kelly.configured()) {
    return NextResponse.json({ voice: "kelly", available: await kelly.ready(request.signal) }, { headers: noStore });
  }
  const known = reachable.get(VOICE_URL);
  if (known && known.until > Date.now()) return NextResponse.json({ voice: voice.voice, available: known.available }, { headers: noStore });
  let available = false;
  try {
    const headers = await identityHeader(VOICE_URL);
    let reply = await fetch(new URL("health", VOICE_URL), { headers, redirect: "manual", signal: AbortSignal.timeout(8000) });
    for (let hops = 0; reply.status === 303 && hops < 4; hops++) {
      const next = reply.headers.get("location"); if (!next) break;
      reply = await fetch(new URL(next, VOICE_URL), { headers, redirect: "manual", signal: AbortSignal.timeout(8000) });
    }
    const body = reply.ok ? await reply.json().catch(() => null) as { voice?: unknown } | null : null;
    const speaks = typeof body?.voice === "string" ? body.voice.trim().toLowerCase() : null;
    available = reply.ok && (speaks === voice.voice || (!speaks && voice.voice === "john"));
  } catch { available = false; }
  reachable.set(VOICE_URL, { available, until: Date.now() + (available ? 5 : 2) * 60_000 });
  if (!available) console.warn(JSON.stringify({ event: "ask_speak_voice_unreachable", voice: voice.voice }));
  return NextResponse.json({ voice: voice.voice, available }, { headers: noStore });
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return new NextResponse(null, { status: 403 });
  if (!allowed(request)) return NextResponse.json({ error: "busy" }, { status: 429 });
  const body = await request.json().catch(() => null) as { text?: unknown; voice?: unknown } | null;
  // Kelly and John each have their own voice service. Any other voice is refused plainly, never read by one of them.
  const voice = chooseVoice(body?.voice, ["kelly", "john"]);
  if (!voice.ok) return NextResponse.json({ error: voice.error }, { status: 400 });
  const VOICE_URL = VOICE_URLS[voice.voice as "kelly" | "john"]();
  const text = typeof body?.text === "string" ? body.text.replace(/[\u0000-\u0008\u000b-\u001f]/g, " ").trim().slice(0, 10_000) : "";
  if (!text) return NextResponse.json({ error: "text required" }, { status: 400 });
  if (voice.voice === "kelly" && kelly.configured()) return kelly.speak(text, request.signal);
  try {
    const headers = await identityHeader(VOICE_URL);
    const speaks = await serviceVoice(VOICE_URL, headers);
    if (speaks && speaks !== voice.voice) {
      console.error(JSON.stringify({ event: "ask_speak_wrong_voice", asked: voice.voice, service_speaks: speaks }));
      return NextResponse.json({ error: "voice unavailable" }, { status: 502 });
    }
    if (!speaks && voice.voice === "kelly") return NextResponse.json({ error: "voice unavailable" }, { status: 502 });
    if (!speaks) console.warn(JSON.stringify({ event: "ask_speak_voice_unconfirmed", asked: voice.voice }));
    let reply = await fetch(VOICE_URL, { method: "POST", headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify({ text }), redirect: "manual", signal: request.signal });
    // The voice service answers a cold start with a redirect to wait on.
    for (let hops = 0; reply.status === 303 && hops < 4; hops++) {
      const next = reply.headers.get("location"); if (!next) break;
      reply = await fetch(new URL(next, VOICE_URL), { headers, redirect: "manual", signal: request.signal });
    }
    if (!reply.ok || !reply.body) { console.error(JSON.stringify({ event: "ask_speak_voice_service", voice: voice.voice, status: reply.status })); return NextResponse.json({ error: "voice unavailable" }, { status: 502 }); }
    return new Response(reply.body, { headers: { "content-type": "text/event-stream", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
  } catch (error) {
    if (request.signal.aborted) return new NextResponse(null, { status: 499 });
    logFailure("ask_speak_failed", error, text);
    return NextResponse.json({ error: "voice unavailable" }, { status: 502 });
  }
}
