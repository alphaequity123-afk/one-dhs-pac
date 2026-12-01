import { kellyVoice } from "@/lib/ask/kelly-voice";

export const dynamic = "force-dynamic";
export const maxDuration = 600;

const MAX_SPEAK_CHARACTERS = 10_000;
const noStore = { "cache-control": "no-store" };
const problem = (status: number, error: string) => Response.json({ error }, { status, headers: noStore });

/** A request made by this site's own pages, not by another website. */
function sameOrigin(request: Request) {
  const host = (request.headers.get("x-forwarded-host") || request.headers.get("host") || "").toLowerCase();
  const origin = request.headers.get("origin") || "";
  return Boolean(origin) && origin.split("://")[1]?.toLowerCase() === host;
}

let speaking = 0;

/**
 * Reads an answer aloud in Kelly's approved voice (owner rule: Kelly's own voice, never a stock voice). The voice
 * service streams clips; they are passed through unchanged. Moved here from the separate front-door program
 * (2026-12-01), so the site no longer needs that program in front of it.
 */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return problem(403, "Please use Ask from its page on this site.");
  const body = await request.json().catch(() => ({})) as { text?: unknown };
  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text || text.length > MAX_SPEAK_CHARACTERS) return problem(400, "Only answers of up to 10,000 characters can be read aloud.");
  const kelly = kellyVoice();
  if (!kelly) return problem(503, "Listening is not available yet. The written answer is still here.");
  if (speaking >= 8) return problem(429, "Please wait a moment before listening again.");
  speaking++;
  const release = () => { speaking = Math.max(0, speaking - 1); };
  try {
    const credentials = await kelly.credentials();
    if (!credentials) { release(); return problem(503, "Listening is not available right now, but the written answer is still here."); }
    const signal = AbortSignal.timeout(580_000);
    let response = await fetch(kelly.speechUrl, { method: "POST", redirect: "manual", signal, headers: { ...credentials, "content-type": "application/json" }, body: JSON.stringify({ text }) });
    // A slow start answers 303 to the same address; follow it only there.
    for (let hop = 0; hop < 3 && response.status === 303; hop++) {
      const next = new URL(response.headers.get("location") || "", kelly.speechUrl);
      const base = new URL(kelly.speechUrl);
      if (next.origin !== base.origin || next.pathname !== base.pathname) { release(); return problem(503, "Listening is not available right now, but the written answer is still here."); }
      response = await fetch(next, { redirect: "manual", signal, headers: credentials });
    }
    const type = response.headers.get("content-type") || "";
    if (!response.ok || !response.body || !(type.startsWith("text/event-stream") || type.startsWith("audio/"))) {
      console.warn("Kelly voice service refused the request", response.status);
      release();
      return problem(503, "This answer could not be played, but the written answer is still here.");
    }
    const reader = response.body.getReader();
    const stream = new ReadableStream({
      async pull(controller) {
        try {
          const { done, value } = await reader.read();
          if (done) { release(); controller.close(); } else controller.enqueue(value);
        } catch (error) { release(); controller.error(error); }
      },
      cancel() { release(); void reader.cancel(); },
    });
    return new Response(stream, { headers: { "content-type": type, "cache-control": "no-store, no-transform", "x-accel-buffering": "no", "x-content-type-options": "nosniff" } });
  } catch (error) {
    release();
    console.warn("Kelly voice service did not answer", error instanceof Error ? error.message : error);
    return problem(503, "Listening is not available right now, but the written answer is still here.");
  }
}
