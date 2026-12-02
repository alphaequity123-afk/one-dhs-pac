import { NextResponse, type NextRequest } from "next/server";
import { AttachmentError, readAttachment } from "@/lib/ask/read-attachment";

/**
 * Reads a document attached to Ask (owner, 2026-11-30). The file is read in memory and its text returned to
 * the page that sent it; nothing is stored. Same-origin only, 20 MB per file, and a short per-visitor limit.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const MAX_BYTES = 20 * 1024 * 1024;
const headers = { "cache-control": "private, no-store, max-age=0", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" };
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers });

const recent = new Map<string, number[]>();
function allowed(request: NextRequest): boolean {
  const who = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const times = (recent.get(who) ?? []).filter(at => now - at < 10 * 60_000);
  if (times.length >= 30) return false;
  times.push(now); recent.set(who, times);
  if (recent.size > 5000) recent.clear();
  return true;
}
let active = 0;

function sameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return request.headers.get("sec-fetch-site") === "same-origin";
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try { return new URL(origin).host === host; } catch { return false; }
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: "Attach documents from the Ask page." }, 403);
  if (!allowed(request)) return json({ error: "Several documents were attached in a short time. Please wait a few minutes and try again." }, 429);
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BYTES + 64 * 1024) return json({ error: "Choose a document no larger than 20 MB." }, 413);
  if (active >= 4) return json({ error: "Other documents are being read right now. Please attach the file again in a moment." }, 429);
  active++;
  try {
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) return json({ error: "Choose a document to attach." }, 400);
    if (!file.size || file.size > MAX_BYTES) return json({ error: "Choose a nonempty document no larger than 20 MB." }, 413);
    const name = (file.name.split(/[\\/]/).pop() ?? "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 200);
    const source = await readAttachment(name, new Uint8Array(await file.arrayBuffer()));
    return json({ source: { title: source.title, text: source.text }, ...(source.note ? { note: source.note } : {}) });
  } catch (error) {
    if (error instanceof AttachmentError) return json({ error: error.message }, error.status);
    console.error("ask attachment could not be read", error instanceof Error ? error.message : error);
    return json({ error: "This file could not be read. Try saving it again, or as a PDF, and attach it once more." }, 422);
  } finally { active--; }
}
