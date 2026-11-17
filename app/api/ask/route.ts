import { NextResponse } from "next/server";
import { z } from "zod";
import { ask, type AskProgress } from "@/lib/ask/ask";
import { databaseConfigured } from "@/lib/db";
import { familyFromCookieHeader } from "@/lib/workforce/family";
import { areaFromCookieHeader } from "@/lib/workforce/areas";

export const maxDuration = 120;

const Body = z.object({
  question: z.string().trim().min(2).max(2000),
  history: z.array(z.object({ question: z.string().max(2000), answer: z.string().max(12000) })).max(3).default([]),
});

const STREAM_TYPE = "application/x-ndjson";

export async function POST(request: Request) {
  if (!databaseConfigured()) return NextResponse.json({ error: "Ask is temporarily unavailable. Please try again later or browse the Library." }, { status: 503 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a question of 2 to 2,000 characters." }, { status: 400 });
  // The selected family informs source ordering and tentative work context; it does not establish authority.
  const family = familyFromCookieHeader(request.headers.get("cookie"));
  const area = areaFromCookieHeader(request.headers.get("cookie"));

  // A page that asks for it gets the answer line by line as it is written; anything else gets one finished reply.
  if (request.headers.get("accept")?.includes(STREAM_TYPE)) {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let open = true;
        const send = (line: unknown) => { if (open) { try { controller.enqueue(encoder.encode(JSON.stringify(line) + "\n")); } catch { open = false; } } };
        try {
          const result = await ask(parsed.data.question, parsed.data.history, (event: AskProgress) => send(event), { family, area });
          send({ type: "done", answer: result.answer, citations: result.citations, related: result.related, outcome: result.outcome, timings: result.timings });
        } catch (error) {
          console.error("ask failed", error);
          send({ type: "error", error: "An answer could not be completed. Please try again." });
        } finally { open = false; try { controller.close(); } catch { /* already closed */ } }
      },
    });
    return new Response(stream, { headers: { "content-type": `${STREAM_TYPE}; charset=utf-8`, "cache-control": "no-store, no-transform", "x-accel-buffering": "no" } });
  }

  try {
    const result = await ask(parsed.data.question, parsed.data.history, undefined, { family, area });
    return NextResponse.json({ answer: result.answer, citations: result.citations, related: result.related, outcome: result.outcome, timings: result.timings });
  } catch (error) {
    console.error("ask failed", error);
    return NextResponse.json({ error: "An answer could not be completed. Please try again." }, { status: 502 });
  }
}
