import { NextResponse, type NextRequest } from "next/server";
import { johnService, johnSpeech, readingAllowed, sameOrigin, SPEECH_CONTENT_TYPE, speechText } from "@/lib/ask/john-live-voice";
import { visitorKey } from "@/lib/ask/visitor-limit";
import { warmLibrary } from "@/lib/ask/warm-library";
import { logFailure } from "@/lib/ask/log-safe";

/**
 * Ask's answers in John's voice, one sentence at a time (owner, 2026-12-20 and 2026-12-22). The sound streams straight
 * back as 24 kHz mono 16-bit PCM. 501 means that this site has no quick service, and the page then uses the earlier
 * one, also John. 503 means that John cannot be reached; another voice never stands in. Nothing is stored.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const reply = (status: number, body: Record<string, unknown>) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });

/** Asked when Ask opens: says whether the quick service is set up, and gets the library search ready. */
export async function GET(request: NextRequest) {
  if (!sameOrigin(name => request.headers.get(name))) return new NextResponse(null, { status: 403 });
  void warmLibrary();
  return reply(200, { voice: "john", quick: Boolean(johnService()) });
}

export async function POST(request: NextRequest) {
  const header = (name: string) => request.headers.get(name);
  if (!sameOrigin(header)) return new NextResponse(null, { status: 403 });
  const service = johnService();
  if (!service) return reply(501, { error: "The quick voice is not set up here." });
  if (!readingAllowed(visitorKey(header))) return reply(429, { error: "Ask is busy. Please wait a moment and try again." });
  const body = await request.json().catch(() => null) as { text?: unknown } | null;
  const text = speechText(body?.text);
  if (!text) return reply(400, { error: "Text to read is required." });
  try {
    const sound = await johnSpeech(service, text, request.signal);
    if (!sound) return reply(503, { error: "John’s voice is not available right now." });
    return new Response(sound, { headers: { "content-type": SPEECH_CONTENT_TYPE, "cache-control": "no-store", "x-content-type-options": "nosniff", "x-voice": "john" } });
  } catch (error) {
    if (request.signal.aborted) return new NextResponse(null, { status: 499 });
    logFailure("ask_john_failed", error, text);
    return reply(503, { error: "John’s voice is not available right now." });
  }
}
