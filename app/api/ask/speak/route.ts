import { NextResponse, type NextRequest } from "next/server";
import { chooseVoice } from "@/lib/ask/voices";

/**
 * Speaks an Ask answer in the approved Kelly voice (owner, 2026-11-30). The text goes to the program's own voice
 * service, which accepts only this app's Google service identity; the audio streams straight back to the page.
 * Nothing is stored. Same-origin only, with a short per-visitor limit.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const VOICE_URL = process.env.LIVE_VOICE_URL || "https://alphaequity123-afk--one-dsd-kelly-live-voice-kellyvoice-web.modal.run/speech";
let identity: { token: string; expires: number } | null = null;

async function identityHeader(): Promise<Record<string, string>> {
  if (process.env.LIVE_VOICE_KEY && process.env.LIVE_VOICE_SECRET) return { "Modal-Key": process.env.LIVE_VOICE_KEY, "Modal-Secret": process.env.LIVE_VOICE_SECRET };
  if (!identity || identity.expires < Date.now()) {
    const audience = new URL(VOICE_URL).origin;
    const reply = await fetch(`http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity?format=full&audience=${encodeURIComponent(audience)}`,
      { headers: { "Metadata-Flavor": "Google" }, signal: AbortSignal.timeout(5000) });
    if (!reply.ok) throw new Error("service identity unavailable");
    identity = { token: (await reply.text()).trim(), expires: Date.now() + 45 * 60_000 };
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

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return new NextResponse(null, { status: 403 });
  if (!allowed(request)) return NextResponse.json({ error: "Please wait a moment and try Read aloud again." }, { status: 429 });
  const body = await request.json().catch(() => null) as { text?: unknown; voice?: unknown } | null;
  // This route's voice service reads only in Kelly's voice. Any other voice is refused plainly rather than read as
  // Kelly; John and Geffen are read by /api/ask/read-aloud (owner, 2026-12-04).
  const voice = chooseVoice(body?.voice, ["kelly"]);
  if (!voice.ok) return NextResponse.json({ error: voice.error }, { status: 400 });
  const text = typeof body?.text === "string" ? body.text.replace(/[\u0000-\u0008\u000b-\u001f]/g, " ").trim().slice(0, 10_000) : "";
  if (!text) return NextResponse.json({ error: "Choose an answer to hear it read aloud." }, { status: 400 });
  try {
    const headers = await identityHeader();
    let reply = await fetch(VOICE_URL, { method: "POST", headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify({ text }), redirect: "manual", signal: request.signal });
    // The voice service answers a cold start with a redirect to wait on.
    for (let hops = 0; reply.status === 303 && hops < 4; hops++) {
      const next = reply.headers.get("location"); if (!next) break;
      reply = await fetch(new URL(next, VOICE_URL), { headers, redirect: "manual", signal: request.signal });
    }
    if (!reply.ok || !reply.body) { console.error("ask speak: voice service", reply.status); return NextResponse.json({ error: "Audio isn’t available right now. You can read the answer on the page." }, { status: 502 }); }
    return new Response(reply.body, { headers: { "content-type": "text/event-stream", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
  } catch (error) {
    if (request.signal.aborted) return new NextResponse(null, { status: 499 });
    console.error("ask speak failed", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Audio isn’t available right now. You can read the answer on the page." }, { status: 502 });
  }
}
