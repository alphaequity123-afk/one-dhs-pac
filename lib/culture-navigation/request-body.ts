/** Read at most limit bytes, including chunked and dishonest-length requests. */
export async function readBoundedBody(request: Request, limit: number): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = []; let size = 0;
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) { void reader.cancel().catch(() => {}); return null; }
      chunks.push(value);
    }
    return new TextDecoder("utf-8", {fatal: true}).decode(Buffer.concat(chunks, size));
  } finally { reader.releaseLock(); }
}
