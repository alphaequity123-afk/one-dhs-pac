import { NextResponse } from "next/server";
import { z } from "zod";
import { databaseConfigured } from "@/lib/db";
import { retrieve } from "@/lib/ask/retrieve";
import { askLiveEnabled } from "@/lib/ask/live";

export const dynamic = "force-dynamic";

const Body = z.object({ query: z.string().trim().min(2).max(300) });

/**
 * The knowledge base search Gemini Live calls during a conversation. Returns the best passages, trimmed, with their
 * titles and addresses so the voice can name its source and the page can link it. Nothing is stored.
 */
export async function POST(request: Request) {
  if (!askLiveEnabled()) return NextResponse.json({ error: "not-available" }, { status: 404 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "A short search phrase is needed." }, { status: 400 });
  if (!databaseConfigured()) return NextResponse.json({ results: [], note: "The knowledge base is not connected in this preview." });
  try {
    const { passages } = await retrieve(parsed.data.query, { limit: 6 });
    const results = passages.map(p => ({
      title: p.parentTitle ? `${p.parentTitle}: ${p.title}` : p.title,
      section: p.heading,
      href: `/r/${p.slug}`,
      source: p.sourceUrl,
      text: p.content.replace(/\s+/g, " ").slice(0, 1400),
    }));
    return NextResponse.json({ results }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    console.error("ask-live: search", error instanceof Error ? error.message : error);
    return NextResponse.json({ results: [], note: "The search did not finish." }, { status: 200 });
  }
}
