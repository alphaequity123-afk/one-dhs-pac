import { NextResponse } from "next/server";
import { vertexConfigured, vertexSelected, vertexTranscribe } from "@/lib/ask/vertex";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_AUDIO_BYTES = 12_000_000; // about ten minutes of compressed speech
const TYPES: Record<string, string> = { "audio/webm": "audio/webm", "audio/ogg": "audio/ogg", "audio/mp4": "audio/mp4", "audio/mpeg": "audio/mpeg", "audio/wav": "audio/wav", "audio/x-m4a": "audio/mp4", "audio/aac": "audio/aac" };

const available = () => vertexSelected() && vertexConfigured();
const noStore = { "cache-control": "no-store" };

/** Whether spoken questions work on this site. */
export function GET() {
  return NextResponse.json({ available: available() }, { headers: noStore });
}

/** Writes down a spoken question. The words are returned to the page, which asks them like a typed question. */
export async function POST(request: Request) {
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || "";
  const origin = request.headers.get("origin") || "";
  if (!origin || origin.split("://")[1]?.toLowerCase() !== host.toLowerCase()) return NextResponse.json({ error: "Please use Ask from its page on this site." }, { status: 403, headers: noStore });
  if (!available()) return NextResponse.json({ error: "Speaking is not available here. You can type your question." }, { status: 503, headers: noStore });
  const type = TYPES[(request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase()];
  if (!type) return NextResponse.json({ error: "That recording could not be read. Please try again." }, { status: 415, headers: noStore });
  const audio = Buffer.from(await request.arrayBuffer());
  if (!audio.length || audio.length > MAX_AUDIO_BYTES) return NextResponse.json({ error: "That recording could not be read. Please try again." }, { status: 413, headers: noStore });
  try {
    const text = (await vertexTranscribe(audio.toString("base64"), type)).slice(0, 2000);
    return NextResponse.json({ text }, { headers: noStore });
  } catch (error) {
    console.error("ask hear failed", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "I couldn't hear that clearly. Please try again." }, { status: 502, headers: noStore });
  }
}
