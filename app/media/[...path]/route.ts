import { NextResponse } from "next/server";
import { bucketConfig, mediaKey, presignGet, TEXT_TYPES } from "@/lib/media/bucket";
import { createReadStream, statSync } from "node:fs";
import { Readable } from "node:stream";

export const dynamic = "force-dynamic";

// Browsers often request the remainder of the 8K video. They use Content-Range
// to request the following part as playback advances or the viewer seeks.
const WELCOME_VIDEO_PART_BYTES = 8 * 1024 * 1024;

function welcomeVideoRange(range: string): string {
  const match = /^bytes=(\d+)-(\d*)$/i.exec(range);
  if (!match) return range;
  const start = Number(match[1]);
  const end = match[2] ? Number(match[2]) : Infinity;
  if (!Number.isSafeInteger(start) || start + WELCOME_VIDEO_PART_BYTES > Number.MAX_SAFE_INTEGER || end < start) return range;
  return `bytes=${start}-${Math.min(end, start + WELCOME_VIDEO_PART_BYTES - 1)}`;
}

// GET /media/<course>/v<N>/<file>: large files redirect to a short-lived presigned bucket URL (the browser streams
// and seeks from the bucket); captions, transcripts and chapters are returned from this origin.
export async function GET(request: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const key = mediaKey(path);
  if (!key) return new NextResponse("Not found", { status: 404 });
  if (process.env.COMBINED_REVIEW === "1" && process.env.COMBINED_MEDIA_ORIGIN) {
    return NextResponse.redirect(new URL("/media/" + key, process.env.COMBINED_MEDIA_ORIGIN), 307);
  }
  if (process.env.COMBINED_LOCAL_PREVIEW === "1" && ["localhost", "127.0.0.1"].includes(new URL(request.url).hostname)) {
    return NextResponse.redirect(new URL("/media/" + key, "https://dsd.peopleaccessculture.com"), 307);
  }
  if (process.env.NODE_ENV === "development" && key === "one-dsd-welcome/v1/video.mp4" && process.env.LOCAL_DSD_WELCOME_VIDEO) {
    const file = process.env.LOCAL_DSD_WELCOME_VIDEO;
    const size = statSync(file).size;
    const match = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get("range") ?? "");
    const start = match ? Number(match[1]) : 0;
    const end = match?.[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
    if (start >= size || end < start) return new NextResponse(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    const headers = new Headers({ "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "Content-Length": String(end - start + 1) });
    if (match) headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
    return new NextResponse(Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream, { status: match ? 206 : 200, headers });
  }
  const googleBucket = key === "one-dsd-welcome/v1/video.mp4"
    ? process.env.GOOGLE_DSD_WELCOME_BUCKET || process.env.GOOGLE_MEDIA_BUCKET
    : process.env.GOOGLE_MEDIA_BUCKET;
  if (googleBucket) {
    try {
      const metadata = await fetch("http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token", {
        headers: { "Metadata-Flavor": "Google" }, cache: "no-store", signal: AbortSignal.timeout(5000),
      });
      if (!metadata.ok) throw new Error("Service identity unavailable");
      const token: { access_token: string } = await metadata.json();
      const headers: Record<string, string> = { Authorization: `Bearer ${token.access_token}` };
      const range = request.headers.get("range");
      const welcomeVideo = key === "one-dsd-welcome/v1/video.mp4";
      if (range) headers.Range = welcomeVideo ? welcomeVideoRange(range) : range;
      const url = `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(googleBucket)}/o/${encodeURIComponent(key)}?alt=media`;
      const upstream = await fetch(url, { method: request.method, headers, cache: "no-store", signal: request.signal });
      if (!upstream.ok) {
        await upstream.body?.cancel();
        if (upstream.status === 416) {
          const outside = upstream.headers.get("content-range");
          return new NextResponse(null, { status: 416, headers: outside ? { "Content-Range": outside } : undefined });
        }
        return new NextResponse("Media is temporarily unavailable.", { status: upstream.status === 404 ? 404 : 502 });
      }
      const responseHeaders = new Headers({ "Cache-Control": "private, max-age=300" });
      for (const name of ["content-type", "content-length", "content-range", "accept-ranges", "etag", "last-modified"]) {
        // A whole-file GET must stream on Cloud Run, including downloads.
        if (welcomeVideo && request.method === "GET" && upstream.status === 200 && name === "content-length") continue;
        const value = upstream.headers.get(name);
        if (value) responseHeaders.set(name, value);
      }
      return new NextResponse(upstream.body, { status: upstream.status, headers: responseHeaders });
    } catch (error) {
      console.error("google_media_fetch_failed", { key, message: error instanceof Error ? error.message.slice(0, 200) : String(error).slice(0, 200) });
      return new NextResponse("Media is temporarily unavailable.", { status: 502 });
    }
  }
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
