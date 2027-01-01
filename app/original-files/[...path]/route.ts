import { bucketConfig, signedRequest } from "@/lib/media/bucket";
import { recordingOrigin } from "@/lib/media/protected-recordings";
import {
  boundedRange,
  cacheControlFor,
  isRecording,
  ORIGINAL_FILE_HEADERS,
  ORIGINAL_PREFIX,
  originalFileKey,
  typeFor,
} from "@/lib/media/original-files";
import { withoutSourceDatesInFile } from "@/lib/source-dates";
import { zoneIdentityToken } from "@/lib/zone-identity";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ path: string[] }> };

const PASSED = ["content-type", "content-length", "content-range", "etag", "last-modified"];

/**
 * Files the original One DSD application used to serve (lib/media/original-files.ts), answered at their own addresses
 * from this application's media bucket. They reach this route through `afterFiles` rewrites in next.config.ts.
 *
 * - From the bucket when MEDIA_BUCKET_* is set. A file missing there is fetched from the original application while it
 *   still runs (DHS_DSD_ZONE_ORIGIN), so a gap in the copy never shows a reader a broken page; the miss is logged.
 * - A service without the bucket (Google Cloud, local development) keeps fetching from the original application.
 * - Bytes always pass through this site, so pages, captions and data load from the same origin as before.
 * - Recordings are answered in parts of at most 8 MiB, and a whole-file download streams without a fixed length,
 *   because the hosted site refuses large single responses (smoke report 2026-12-20).
 * - Pages and data files are read before they are sent, so the dates of sources come out (owner rule, January 1, 2027).
 *   They are always sent whole and never as "unchanged", because the stored copy still holds the dates.
 */
async function serve(request: Request, { params }: Context): Promise<Response> {
  const { path } = await params;
  const address = "/" + path.join("/");
  const key = originalFileKey(address);
  if (!key) return new Response("Not found", { status: 404 });
  const recording = isRecording(key);
  const readable = request.method !== "HEAD" && /\.(?:html|json)$/i.test(key);
  const forwarded: Record<string, string> = {};
  const range = request.headers.get("range");
  if (range && !readable) forwarded.Range = recording ? boundedRange(range) : range;
  for (const name of ["if-none-match", "if-modified-since"]) {
    const value = request.headers.get(name);
    if (value && !readable) forwarded[name] = value;
  }
  const method = request.method === "HEAD" ? "HEAD" : "GET";
  let upstream: Response | null = null;
  try {
    const config = bucketConfig();
    if (config) {
      const signed = signedRequest(config, method, key);
      upstream = await fetch(signed.url, { method, headers: { ...signed.headers, ...forwarded }, cache: "no-store", signal: request.signal });
      if (upstream.status === 404 || upstream.status === 403) {
        await upstream.body?.cancel();
        console.error("original_file_bucket_miss", { key, status: upstream.status });
        upstream = null;
      }
    }
    if (!upstream) {
      // Local One DHS previews have no media bucket. Stream only the CLAS walkthrough
      // and its captions from the original course, preserving the player's range requests.
      const previewWalkthrough = process.env.NODE_ENV === "development"
        && process.env.PAC_LOCAL_PGLITE === "1" && !config
        && /^\/learning\/clas-curriculum\/0[1-9]\/walkthrough\.(mp3|vtt)$/.test(address);
      const previewReview = process.env.NODE_ENV === "development" && process.env.PAC_LOCAL_PGLITE === "1" && !config && ["/library/equity-review-tools/DSD_HCBS_Equity_Policy_Analysis_Tool.html", "/library/equity-review-tools/DSD_Equity_Policy_Analysis_Tool.html", "/standalone-shell.js", "/standalone-shell.css"].includes(address);
      const origin = recordingOrigin() || ((previewWalkthrough || previewReview) ? "https://one-dhs-pac-rust-7c6egz2m3q-uc.a.run.app" : undefined);
      if (!origin) return new Response(config ? "Not found" : "Media storage is not configured.", { status: config ? 404 : 503 });
      upstream = await fromOriginal(origin, key, method, forwarded, request.signal);
    }
  } catch (error) {
    if (request.signal.aborted) return new Response(null, { status: 499 });
    console.error("original_file_fetch_failed", { key, message: error instanceof Error ? error.message.slice(0, 200) : String(error).slice(0, 200) });
    return new Response("This file is temporarily unavailable.", { status: 502 });
  }
  if (upstream.status === 416) {
    await upstream.body?.cancel();
    const outside = upstream.headers.get("content-range");
    return new Response(null, { status: 416, headers: outside ? { "Content-Range": outside } : undefined });
  }
  if (upstream.status !== 200 && upstream.status !== 206 && upstream.status !== 304) {
    await upstream.body?.cancel();
    return new Response(upstream.status === 404 ? "Not found" : "This file is temporarily unavailable.", { status: upstream.status === 404 ? 404 : 502 });
  }
  const headers = new Headers({ ...ORIGINAL_FILE_HEADERS, "Accept-Ranges": "bytes", "Cache-Control": cacheControlFor(key), "X-Content-Type-Options": "nosniff" });
  for (const name of PASSED) {
    // A whole recording streams without a fixed length (see above).
    if (name === "content-length" && recording && method === "GET" && upstream.status === 200) continue;
    if (readable && name !== "content-type") continue;
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (!headers.has("content-type") && upstream.status !== 304) headers.set("Content-Type", typeFor(key));
  if (readable && upstream.status === 200) return new Response(withoutSourceDatesInFile(await upstream.text()), { headers });
  return new Response(method === "HEAD" || upstream.status === 304 ? null : upstream.body, { status: upstream.status, headers });
}

/** The original application's copy of a file: only the fixed address, never the visitor's cookies or query. */
async function fromOriginal(origin: string, key: string, method: "GET" | "HEAD", forwarded: Record<string, string>, signal: AbortSignal) {
  const address = key.slice(ORIGINAL_PREFIX.length).split("/").map(encodeURIComponent).join("/");
  const headers = new Headers({ ...forwarded, "x-one-dsd-front-door": "1", "Accept-Encoding": "identity" });
  if (process.env.ZONE_AUTH === "google") headers.set("x-serverless-authorization", "Bearer " + (await zoneIdentityToken(origin)));
  return fetch(new URL("/" + address, origin), { method, headers, redirect: "manual", cache: "no-store", signal });
}

export const GET = serve;
export const HEAD = serve;
