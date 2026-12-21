import { NextResponse, type NextRequest } from "next/server";
import { kellySpeech, sameOrigin, SPEECH_FORMAT, speechText, voiceAllowed, voiceService, VOICE_UNAVAILABLE } from "@/lib/ask/kelly-live-voice";
import { visitorKey } from "@/lib/ask/visitor-limit";
import { logFailure } from "@/lib/ask/log-safe";

/**
 * Ask's words in Kelly's voice (owner, 2026-12-21), one sentence or a few at a time, for the live conversation and
 * for reading a written answer aloud. The text goes to the program's own voice service (docs/KELLY-LIVE-VOICE.md) and
 * the audio streams straight back: 24 kHz mono 16-bit PCM. When the service is not set or cannot read, the answer is
 * 503 with a plain message; another voice never stands in. Nothing is stored.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const refuse = (status: number, error: string) => NextResponse.json({ error }, { status, headers: { "cache-control": "no-store" } });

export async function POST(request: NextRequest) {
  const header = (name: string) => request.headers.get(name);
  if (!sameOrigin(header)) return new NextResponse(null, { status: 403 });
  const service = voiceService();
  if (!service) return refuse(503, VOICE_UNAVAILABLE);
  if (!voiceAllowed("speech", visitorKey(header))) return refuse(429, "Ask is busy. Please wait a moment and try again.");
  const body = await request.json().catch(() => null) as { text?: unknown } | null;
  const text = speechText(body?.text);
  if (!text) return refuse(400, "Text to read is required.");
  try {
    const audio = await kellySpeech(service, text, request.signal);
    if (!audio) return refuse(503, VOICE_UNAVAILABLE);
    return new Response(audio, { headers: { "content-type": SPEECH_FORMAT.contentType, "cache-control": "no-store", "x-content-type-options": "nosniff", "x-voice": "kelly" } });
  } catch (error) {
    if (request.signal.aborted) return new NextResponse(null, { status: 499 });
    logFailure("kelly_live_speech_failed", error, text);
    return refuse(503, VOICE_UNAVAILABLE);
  }
}
