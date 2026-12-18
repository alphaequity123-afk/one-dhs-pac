import { lessonForTopic } from "@/lib/racism/lessons";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ask, type AskProgress } from "@/lib/ask/ask";
import { currentUnit } from "@/lib/unit";
import { policyNavigation } from "@/lib/ask/policy-navigation";
import { databaseConfigured } from "@/lib/db";
import { parseFamily, familyFromCookieHeader } from "@/lib/workforce/family";
import { areaFromCookieHeader } from "@/lib/workforce/areas";
import { moduleById } from "@/lib/leadership/development/modules";

export const maxDuration = 300;

// Room for a whole attached document. Ask's model reads about a million tokens in one request; measured on the
// program's own readings that is about 5.2 million characters, so 4.8 million leaves room for the question,
// the program sources and the answer.
const MAX_ATTACHMENT_CHARACTERS = 4_800_000;
const Body = z.object({
  family: z.string().max(70).optional(),
  program: z.string().trim().max(100).regex(/^[^\u0000-\u001f\u007f]*$/u).optional(),
  decisionId: z.string().max(60).optional(),
  learningTopic: z.string().max(100).refine(value => ["tone-policing", "intercultural-communication", "community-intersectionality", "organizational-culture-dsd"].includes(value) || Boolean(lessonForTopic(value)), "Unknown learning topic").optional(),
  leadershipModule: z.string().max(100).refine(id => Boolean(moduleById(id)), "Unknown leadership module").optional(),
  question: z.string().trim().min(2).max(2000),
  /** Asked by voice: the answer is written to be heard (owner, 2026-11-30). */
  spoken: z.boolean().optional(),
  history: z.array(z.object({ question: z.string().max(2000), answer: z.string().max(12000) })).max(3).default([]),
  screen: z.object({ path: z.string().regex(/^\/\S{0,299}$/), title: z.string().max(300), focus: z.string().max(1500).optional(), text: z.string().max(24000).optional() }).strict().optional(),
  attachment: z.object({ title: z.string().min(1).max(300), text: z.string().trim().min(1).max(MAX_ATTACHMENT_CHARACTERS), note: z.string().max(2000).optional() }).optional(),
});

const STREAM_TYPE = "application/x-ndjson";
const MAX_BODY_BYTES = 24_000_000;

async function readBody(request: Request): Promise<unknown> {
  const length = request.headers.get("content-length");
  if (length && (!/^\d+$/.test(length) || Number(length) > MAX_BODY_BYTES)) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = []; let size = 0;
  try {
    while (true) {
      const part = await reader.read(); if (part.done) break;
      size += part.value.byteLength;
      if (size > MAX_BODY_BYTES) { await reader.cancel(); return null; }
      chunks.push(part.value);
    }
    return JSON.parse(new TextDecoder().decode(Buffer.concat(chunks)));
  } catch { return null; }
  finally { reader.releaseLock(); }
}

export async function POST(request: Request) {
  if (!databaseConfigured()) return NextResponse.json({ error: "Ask isn’t available right now. You can browse the Library or try again later." }, { status: 503 });
  const parsed = Body.safeParse(await readBody(request));
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    const error = field === "question" ? "Please keep your question between 2 and 2,000 characters."
      : field === "attachment" ? "Ask couldn’t use that attachment. Try a shorter file with readable text."
      : "Ask couldn’t read the request. Try sending just your question.";
    return NextResponse.json({ error }, { status: 400 });
  }
  const navigation = policyNavigation(parsed.data.question, parsed.data.history.at(-1)?.question, currentUnit().id);
  const links = navigation.length ? { navigation } : {};
  // The selected family informs source ordering and tentative work context; it does not establish authority.
  const family = parsed.data.family === undefined ? familyFromCookieHeader(request.headers.get("cookie")) : parseFamily(parsed.data.family);
  const area = areaFromCookieHeader(request.headers.get("cookie"));

  // A page that asks for it gets the answer line by line as it is written; anything else gets one finished reply.
  if (request.headers.get("accept")?.includes(STREAM_TYPE)) {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let open = true;
        const send = (line: unknown) => { if (open) { try { controller.enqueue(encoder.encode(JSON.stringify(line) + "\n")); } catch { open = false; } } };
        try {
          const result = await ask(parsed.data.question, parsed.data.history, (event: AskProgress) => send(event), { family, area, program: parsed.data.program, decisionId: parsed.data.decisionId, attachment: parsed.data.attachment, leadershipModule: parsed.data.leadershipModule, learningTopic: parsed.data.learningTopic, screen: parsed.data.screen, spoken: parsed.data.spoken });
          send({ type: "done", ...links, answer: result.answer, citations: result.citations, related: result.related, followUps: result.followUps, outcome: result.outcome, timings: result.timings });
        } catch (error) {
          console.error("ask failed", error);
          send({ type: "error", error: "Ask couldn’t finish the answer. Please try again in a moment." });
        } finally { open = false; try { controller.close(); } catch { /* already closed */ } }
      },
    });
    return new Response(stream, { headers: { "content-type": `${STREAM_TYPE}; charset=utf-8`, "cache-control": "no-store, no-transform", "x-accel-buffering": "no" } });
  }

  try {
    const result = await ask(parsed.data.question, parsed.data.history, undefined, { family, area, program: parsed.data.program, decisionId: parsed.data.decisionId, attachment: parsed.data.attachment, leadershipModule: parsed.data.leadershipModule, learningTopic: parsed.data.learningTopic, screen: parsed.data.screen, spoken: parsed.data.spoken });
    return NextResponse.json({ ...links, answer: result.answer, citations: result.citations, related: result.related, followUps: result.followUps, outcome: result.outcome, timings: result.timings });
  } catch (error) {
    console.error("ask failed", error);
    return NextResponse.json({ error: "Ask couldn’t finish the answer. Please try again in a moment." }, { status: 502 });
  }
}
