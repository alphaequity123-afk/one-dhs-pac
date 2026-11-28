import { NextResponse } from "next/server";
import { bucketConfig, mediaKey, presignGet, TEXT_TYPES } from "@/lib/media/bucket";

export const dynamic = "force-dynamic";

// GET /media/<course>/v<N>/<file>: large files redirect to a short-lived presigned bucket URL (the browser streams
// and seeks from the bucket); captions, transcripts and chapters are returned from this origin.
export async function GET(_request: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const key = mediaKey(path);
  if (!key) return new NextResponse("Not found", { status: 404 });
  const config = bucketConfig();
  if (!config) return new NextResponse("Media storage is not configured.", { status: 503 });
  const ext = key.split(".").pop() ?? "";
  const signed = presignGet(config, key, 3600);
  if (!TEXT_TYPES[ext]) {
    return NextResponse.redirect(signed, { status: 302, headers: { "Cache-Control": "private, max-age=300" } });
  }
  // A storage outage or timeout answers 502 like any other upstream failure, not an unhandled server error.
  let text: string;
  try {
    const upstream = await fetch(signed, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
    if (!upstream.ok) return new NextResponse("Not found", { status: upstream.status === 404 ? 404 : 502 });
    text = await upstream.text();
  } catch (error) {
    console.error("media_fetch_failed", { key, message: error instanceof Error ? error.message.slice(0, 200) : String(error).slice(0, 200) });
    return new NextResponse("Media is temporarily unavailable.", { status: 502 });
  }
  return new NextResponse(text, {
    headers: { "Content-Type": TEXT_TYPES[ext], "Cache-Control": "public, max-age=300" },
  });
}
