import { NextResponse, type NextRequest } from "next/server";
import { HEARING_UNAVAILABLE, isUtteranceWav, kellyTranscribe, MAX_UTTERANCE_BYTES, sameOrigin, voiceAllowed, voiceService } from "@/lib/ask/kelly-live-voice";
import { visitorKey } from "@/lib/ask/visitor-limit";
import { logFailure } from "@/lib/ask/log-safe";

/**
 * Hears one spoken turn in the live conversation with Ask (owner, 2026-12-21). The page detects when the person
 * starts and stops talking and sends that one utterance here as a 16 kHz mono 16-bit WAV file. It goes to the
 * program's own voice service (docs/KELLY-LIVE-VOICE.md), and the words come back as `{ text }`. The audio is not
 * recorded or kept, and nothing about the words is logged.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const refuse = (status: number, error: string) => NextResponse.json({ error }, { status, headers: { "cache-control": "no-store" } });

export async function POST(request: NextRequest) {
  const header = (name: string) => request.headers.get(name);
  if (!sameOrigin(header)) return new NextResponse(null, { status: 403 });
  const service = voiceService();
  if (!service) return refuse(503, HEARING_UNAVAILABLE);
  if (!voiceAllowed("transcribe", visitorKey(header))) return refuse(429, "Ask is busy. Please wait a moment and try again.");
  if (Number(header("content-length") ?? 0) > MAX_UTTERANCE_BYTES) return refuse(413, "That was too long to hear in one turn. Please say it in shorter parts.");
  const bytes = new Uint8Array(await request.arrayBuffer().catch(() => new ArrayBuffer(0)));
  if (bytes.length > MAX_UTTERANCE_BYTES) return refuse(413, "That was too long to hear in one turn. Please say it in shorter parts.");
  if (!isUtteranceWav(bytes)) return refuse(400, "The recording could not be read.");
  try {
    const text = await kellyTranscribe(service, bytes, request.signal);
    if (text === null) return refuse(503, HEARING_UNAVAILABLE);
    return NextResponse.json({ text }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    if (request.signal.aborted) return new NextResponse(null, { status: 499 });
    logFailure("kelly_live_transcribe_failed", error);
    return refuse(503, HEARING_UNAVAILABLE);
  }
}
