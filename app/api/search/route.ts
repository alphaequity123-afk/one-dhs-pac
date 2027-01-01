import { staffDestination } from "@/lib/search/staff-destinations";
import {quickWork} from "@/lib/search/connected";
import { NextResponse } from "next/server";
import { databaseConfigured } from "@/lib/db";
import { withInteractiveDb } from "@/lib/db-interactive";
import { retrieve } from "@/lib/ask/retrieve";
import { canonicalHref } from "@/lib/ask/canonical-sources";
import { bounded } from "@/lib/ask/stage-bounds";
import { bestBets } from "@/lib/search/best-bets";
import { byUnit } from "@/lib/unit";

type Result = { id: string; title: string; href: string; excerpt: string };

/** How long a person waits for suggestions before being told to try again. The database stops the statement itself a little later (lib/db-interactive.ts). */
const SEARCH_WAIT_MS = 4000;
/**
 * The same words return the same published results for everyone: the search uses no cookie, role or sign-in.
 * So a result is kept for one minute, keyed on the words alone, and nothing about who asked is kept at all.
 */
const KEEP_MS = 60_000;
const KEEP_ENTRIES = 200;
const kept = new Map<string, { at: number; results: Result[] }>();

const normalized=(q:string)=>q.toLowerCase().replace(/[’']/g,"").replace(/[^a-z0-9]+/g," ").trim();
function includeWork(rows:Result[],q:string){
 const hits=quickWork(q);
 const exact=hits.filter(h=>normalized(h.title)===normalized(q)).slice(0,1);
 const named=hits.filter(h=>h.id.startsWith("/") && !(rows.length && /^mnchoices$/i.test(q)));
 // Keep the official record for bare acronyms at the top of the resource list.
 const canonical=rows.length && /^(ltss|cfss|mnchoices)$/i.test(q);
 const all=canonical ? [...rows.slice(0,1),...hits,...rows.slice(1)] : [...exact,...named,...rows.slice(0,3),...hits,...rows.slice(3)];
 const seen=new Set<string>();
 return all.filter(h=>!seen.has(h.href)&&seen.add(h.href)).slice(0,8);
}
async function search(q: string): Promise<Result[]> {
  let { passages, canonical = [] } = await retrieve(q, { limit: 40, semantic: false, localOnly:true, keywordMode: "all" });
  // A canonical source the search names is listed first. When it is all that matched every word, the search is
  // widened to any word so the rest of the list is still filled; the canonical source keeps its place.
  const distinct = () => new Set(passages.map(r => r.resourceId)).size;
  if (!passages.length || (canonical.length && distinct() < 8)) ({ passages, canonical = [] } = await retrieve(q, { limit: 40, semantic: false, localOnly:true }));
  const seen = new Set<string>();
  const rows = passages.filter(r => !seen.has(r.resourceId) && seen.add(r.resourceId)).slice(0, 8);
  return rows.map(r => ({ id: r.slug, title: r.parentTitle ? `${r.parentTitle}: ${r.title}` : r.title, href: canonicalHref(r.slug), excerpt: r.content.slice(0, 240) }));
}

/**
 * Complete-corpus suggestions use keyword search without paid per-keystroke calls. A program acronym ("CADI") also
 * finds its full name and places that program's own record first (lib/search/acronyms.ts, through retrieve). `pages`
 * lists this site's own pages that answer the search directly, such as the HCBS pages for "waiver"
 * (data/search/best-bets.json); they are kept apart from `results` so the ranked library list is unchanged.
 */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q")?.trim().slice(0, 300) ?? "";
  if (q.length < 2) return NextResponse.json({ results: [] });
  const suggested = bestBets(q, byUnit<"dsd" | "dhs">({ dsd: "dsd", dhs: "dhs" }));
  const direct = staffDestination(q);
  const pages = direct ? [
    { title: direct.title, href: direct.href, description: direct.excerpt, group: "Your work" },
    ...suggested.filter(page => page.href !== direct.href),
  ].slice(0, 3) : suggested;
  if (!databaseConfigured() && quickWork(q).length) return NextResponse.json({results:includeWork([],q),pages});
  if (!databaseConfigured()) return NextResponse.json({ error: "Search is temporarily unavailable. Please try again." }, { status: 503 });
  const key = q.toLowerCase().replace(/\s+/g, " ");
  const headers = { "cache-control": "private, max-age=60" };
  const hit = kept.get(key);
  if (hit && Date.now() - hit.at < KEEP_MS) return NextResponse.json({ results: hit.results, pages }, { headers });
  const started = Date.now();
  const found = await bounded(withInteractiveDb(() => search(q)), SEARCH_WAIT_MS, [] as Result[]);
  
  if (found.outcome !== "ok") {
    const related=includeWork([],q);
    console.warn(JSON.stringify({ event: "search_skipped", outcome: found.outcome, ms: Date.now() - started }));
    return NextResponse.json({ results: related, pages, error: found.outcome === "timeout" ? "Search is taking longer than usual. Please try again in a moment, or browse the Library." : "Search could not finish. Please try again." }, { status: 503, headers: { "cache-control": "no-store" } });
  }
  if (kept.size >= KEEP_ENTRIES) for (const [old, entry] of kept) { if (kept.size < KEEP_ENTRIES / 2 && Date.now() - entry.at < KEEP_MS) break; kept.delete(old); }
  const results=includeWork(found.value,q);
  kept.set(key, { at: Date.now(), results });
  return NextResponse.json({ results, pages }, { headers });
}
