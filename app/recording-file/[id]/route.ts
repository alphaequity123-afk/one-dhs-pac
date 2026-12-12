import { createReadStream } from "node:fs";
import { join } from "node:path";
import { Readable } from "node:stream";
import { zoneIdentityToken } from "@/lib/zone-identity";
import {
  chunkSize,
  playbackRange,
  recordings,
} from "@/lib/media/protected-recordings";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };

// Only these fixed source paths may use the division service. No visitor URLs,
// cookies, authorization headers or query parameters are forwarded to it.
async function zonePart(
  path: string,
  size: number,
  start: number,
  end: number,
  signal: AbortSignal,
) {
  const origin = process.env.DHS_DSD_ZONE_ORIGIN!;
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
  const res = await fetch(new URL(path, origin), {
    headers,
    redirect: "error",
    cache: "no-store",
    signal,
  });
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
  if (!item || (item.id !== "policy" && !process.env.DHS_DSD_ZONE_ORIGIN))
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
  if (item.id === "policy") {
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
