import { NextResponse } from "next/server";
import { databaseConfigured } from "@/lib/db";
import { retrieve } from "@/lib/ask/retrieve";
import { canonicalHref } from "@/lib/ask/canonical-sources";
/** Complete-corpus suggestions use keyword search without paid per-keystroke calls. */
export async function GET(request: Request) {
 const q = new URL(request.url).searchParams.get("q")?.trim().slice(0, 300) ?? "";
 if (q.length < 2) return NextResponse.json({ results: [] });
 if (!databaseConfigured()) return NextResponse.json({ error: "Search is temporarily unavailable. Please try again." }, { status: 503 });
 try {
  let { passages, canonical } = await retrieve(q, { limit: 40, semantic: false, keywordMode: "all" });
  // A canonical source the search names is listed first. When it is all that matched every word, the search is
  // widened to any word so the rest of the list is still filled; the canonical source keeps its place.
  const distinct = () => new Set(passages.map(r => r.resourceId)).size;
  if (!passages.length || (canonical.length && distinct() < 8)) ({ passages, canonical } = await retrieve(q, { limit: 40, semantic: false }));
  const seen = new Set<string>();
  const rows = passages.filter(r => !seen.has(r.resourceId) && seen.add(r.resourceId)).slice(0, 8);
  return NextResponse.json({ results: rows.map(r => ({ id: r.slug, title: r.parentTitle ? `${r.parentTitle}: ${r.title}` : r.title, href: canonicalHref(r.slug), excerpt: r.content.slice(0, 240) })) }, { headers: { "cache-control": "private, no-store" } });
 } catch { return NextResponse.json({ error: "Search could not finish. Please try again." }, { status: 503 }); }
}
