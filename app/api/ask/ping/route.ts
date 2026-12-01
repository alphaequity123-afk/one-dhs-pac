export const dynamic = "force-dynamic";

/** A free check that answers reach the reader line by line through every address (no AI, no database). */
export function GET() {
  const encoder = new TextEncoder();
  const line = (n: number) => encoder.encode(JSON.stringify({ line: n, at: Date.now() }) + "\n");
  const body = new ReadableStream({
    async start(controller) {
      controller.enqueue(line(1));
      await new Promise(resolve => setTimeout(resolve, 2000));
      controller.enqueue(line(2));
      controller.close();
    },
  });
  return new Response(body, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store, no-transform", "x-accel-buffering": "no" } });
}
