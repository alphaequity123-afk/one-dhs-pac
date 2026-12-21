import { NextResponse } from "next/server";
import { databaseConfigured, sql } from "@/lib/db";
import { buildId } from "@/lib/build-id";
import { currentUnit } from "@/lib/unit";
import { bounded } from "@/lib/ask/stage-bounds";
import { indexHealth, parseSlugs, slugHealth, MAX_SLUGS, type IndexHealth, type Run, type SlugHealth } from "@/lib/kb/index-health";

export const dynamic = "force-dynamic";

/** Each statement may run this long; the database stops it after that. */
const STATEMENT_MS = 2500;
/** The whole check may take this long before the reply says it could not finish. */
const TOTAL_MS = 8000;
/** A finished check is reused for five minutes, and a failed one for thirty seconds, so the check itself never loads the database. */
const KEEP_MS = 5 * 60_000, KEEP_FAILED_MS = 30_000, KEEP_SLUG_LISTS = 20;

type Kept<T> = { at: number; value: T | null };
let keptIndex: Kept<IndexHealth> | undefined;
let running: Promise<Kept<IndexHealth>> | undefined;
const keptSlugs = new Map<string, Kept<SlugHealth[]>>();

const fresh = <T,>(kept: Kept<T> | undefined): kept is Kept<T> => Boolean(kept) && Date.now() - kept!.at < (kept!.value ? KEEP_MS : KEEP_FAILED_MS);

/** Read-only, and every statement limited, whatever the connection's own settings are. */
async function limited<T>(work: (run: Run) => Promise<T>): Promise<T | null> {
  const started = Date.now();
  const result = await bounded(sql().begin("read only", async tx => {
    await tx.unsafe(`set local statement_timeout = ${STATEMENT_MS}`);
    const run: Run = (text, params = []) => tx.unsafe(text, params as never[]) as never;
    return work(run);
  }) as Promise<T>, TOTAL_MS, null as T | null);
  if (result.outcome !== "ok") console.warn(JSON.stringify({ event: "index_health_skipped", outcome: result.outcome, ms: Date.now() - started }));
  return result.outcome === "ok" ? result.value : null;
}

/**
 * GET /api/health/index — is the knowledge base completely indexed, and which build is answering?
 * Counts only: no titles, text or anything about people. Optional ?slugs=a,b,c (up to 80) reports, for each
 * named resource, whether it is published and how many of its passages are indexed.
 */
export async function GET(request: Request) {
  const slugs = parseSlugs(new URL(request.url).searchParams.get("slugs"));
  if (slugs === null) return NextResponse.json({ error: `Give up to ${MAX_SLUGS} resource slugs separated by commas (lowercase letters, numbers and hyphens).` }, { status: 400 });
  const base = { build: buildId(), unit: currentUnit().id, quality_automation: process.env.QUALITY_AUTOMATION === "off" ? "off" : "on", database_configured: databaseConfigured() };
  const headers = { "cache-control": "no-store" };
  if (!databaseConfigured()) return NextResponse.json({ ...base, status: "unavailable", index: null }, { status: 503, headers });

  if (!fresh(keptIndex)) {
    // Requests that arrive together share one check.
    running ??= limited(indexHealth).then(value => ({ at: Date.now(), value }), () => ({ at: Date.now(), value: null })).finally(() => { running = undefined; });
    keptIndex = await running;
  }
  let resources: SlugHealth[] | null | undefined;
  if (slugs.length) {
    const key = slugs.join(",");
    let kept = keptSlugs.get(key);
    if (!fresh(kept)) {
      kept = { at: Date.now(), value: await limited(run => slugHealth(run, slugs)).catch(() => null) };
      if (keptSlugs.size >= KEEP_SLUG_LISTS) keptSlugs.delete(keptSlugs.keys().next().value!);
      keptSlugs.set(key, kept);
    }
    resources = kept.value;
  }
  const index = keptIndex.value;
  const complete = index ? index.published_resources > 0 && index.published_resources_without_passages === 0 && index.passages_without_embedding === 0 : null;
  return NextResponse.json({
    ...base,
    status: index ? (complete ? "complete" : "incomplete") : "unavailable",
    measured_at: new Date(keptIndex.at).toISOString(),
    index,
    ...(slugs.length ? { resources: resources ?? null } : {}),
  }, { status: index ? 200 : 503, headers });
}
