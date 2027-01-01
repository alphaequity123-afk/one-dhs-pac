import { createReadStream } from "node:fs";
import { join } from "node:path";
import { Readable } from "node:stream";
import { zoneIdentityToken } from "@/lib/zone-identity";
import { bucketConfig, signedRequest } from "@/lib/media/bucket";
import { ORIGINAL_PREFIX } from "@/lib/media/original-files";
import {
  chunkSize,
  playbackRange,
  recordingOrigin,
  recordings,
} from "@/lib/media/protected-recordings";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };

// One part of a recording, from this application's media bucket when it is configured (the files were copied there
// from the original application, lib/media/original-files.ts), otherwise from the division service. Only these fixed
// source paths are requested. No visitor URLs, cookies, authorization headers or query parameters are forwarded.
async function zonePart(
  path: string,
  size: number,
  start: number,
  end: number,
  signal: AbortSignal,
) {
  const config = bucketConfig();
  let res: Response | null = null;
  if (config) {
    const signed = signedRequest(config, "GET", ORIGINAL_PREFIX + path.slice(1));
    res = await fetch(signed.url, {
      headers: { ...signed.headers, Range: `bytes=${start}-${end}` },
      redirect: "error",
      cache: "no-store",
      signal,
    });
    // Not in the bucket: the original application still supplies it while it runs.
    if ((res.status === 404 || res.status === 403) && recordingOrigin()) {
      await res.body?.cancel();
      console.error("recording_bucket_miss", { path, status: res.status });
      res = null;
    }
  }
  if (!res) {
    const origin = recordingOrigin()!;
    const headers = new Headers({
      Range: `bytes=${start}-${end}`,
      "x-one-dsd-front-door": "1",
    });
    if (process.env.ZONE_AUTH === "google") {
      headers.set(
        "x-serverless-authorization",
        "Bearer " + (await zoneIdentityToken(origin)),
      );
    }
    res = await fetch(new URL(path, origin), {
      headers,
      redirect: "error",
      cache: "no-store",
      signal,
    });
  }
  const expected = `bytes ${start}-${end}/${size}`;
  if (
    res.status !== 206 ||
    res.headers.get("content-range") !== expected ||
    !res.headers.get("content-type")?.startsWith("video/mp4")
  ) {
    await res.body?.cancel();
    throw new Error("Unexpected recording range");
  }
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.length !== end - start + 1)
    throw new Error("Incomplete recording range");
  return bytes;
}

export async function GET(request: Request, { params }: Context) {
  const { id } = await params;
  const item = recordings.find((r) => r.id === id);
  if (!item || (item.id !== "policy" && !item.id.startsWith("local-") && !bucketConfig() && !recordingOrigin()))
    return new Response(null, { status: 404 });
  const headers = new Headers({
    "Content-Type": item.type,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=300",
    "X-Content-Type-Options": "nosniff",
  });
  const range = request.headers.has("if-range")
    ? undefined
    : playbackRange(request.headers.get("range"), item.size);
  if (range === null)
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": "bytes */" + item.size },
    });
  const start = range?.start ?? 0;
  const end = range?.end ?? item.size - 1;
  const status = range ? 206 : 200;
  if (range) headers.set("Content-Range", `bytes ${start}-${end}/${item.size}`);
  if (range || request.method === "HEAD")
    headers.set("Content-Length", String(end - start + 1));
  if (request.method === "HEAD") return new Response(null, { status, headers });
  if (item.id === "policy" || item.id.startsWith("local-")) {
    const source = createReadStream(join(process.cwd(), "public", item.path), {
      start,
      end,
      signal: request.signal,
    });
    return new Response(Readable.toWeb(source) as ReadableStream, {
      status,
      headers,
    });
  }
  const path = item.path,
    size = item.size;
  const part = (pos: number) =>
    zonePart(
      path,
      size,
      pos,
      Math.min(end, pos + chunkSize - 1),
      request.signal,
    );
  try {
    const first = await part(start);
    if (range) return new Response(first, { status, headers });
    async function* fullVideo() {
      yield first;
      for (let pos = start + first.length; pos <= end; pos += chunkSize)
        yield await part(pos);
    }
    return new Response(
      Readable.toWeb(
        Readable.from(fullVideo(), {
          objectMode: false,
          signal: request.signal,
        }),
      ) as ReadableStream,
      { headers },
    );
  } catch {
    return new Response("Recording temporarily unavailable.", { status: 502 });
  }
}
export const HEAD = GET;
