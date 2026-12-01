import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { NEAREST_POOL, fastSearch } from "@/lib/ask/fast-search";
import type postgres from "postgres";

export const dynamic = "force-dynamic";

/**
 * Temporary, read-only speed diagnostic for the preview address only (owner asked for a faster Ask, 2026-12-01).
 * It shows how the database runs the library search. No data is changed and no AI is called. Remove before publishing.
 */
export async function GET(request: Request) {
  const host = (request.headers.get("x-forwarded-host") || request.headers.get("host") || "").toLowerCase();
  if (!host.startsWith("askvoice---")) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const db = sql();
  const out: Record<string, unknown> = {};
  const time = async (name: string, run: () => Promise<unknown>) => { const t = performance.now(); try { out[name] = await run(); } catch (e) { out[name] = String(e); } out[name + "_ms"] = Math.round(performance.now() - t); };
  await time("connect", () => db`select 1 as ok`);
  await time("settings", () => db`select name, setting, unit from pg_settings where name in ('shared_buffers','work_mem','effective_cache_size','random_page_cost','jit','max_connections','hnsw.ef_search','hnsw.iterative_scan','max_parallel_workers_per_gather')`);
  await time("versions", () => db`select extname, extversion from pg_extension`);
  await time("sizes", () => db`select c.relname, pg_size_pretty(pg_total_relation_size(c.oid)) as total, c.reltuples::bigint as rows from pg_class c where c.relname in ('passages','resources','passages_embedding_idx','passages_fts_idx') or c.relname like 'passages%idx%'`);
  await time("indexes", () => db`select indexrelid::regclass::text as index, indisvalid, pg_get_indexdef(indexrelid) as def from pg_index where indrelid = 'passages'::regclass`);
  await time("function", () => db`select pg_get_functiondef('search_passages'::regproc) as def`);
  const [row] = await db`select embedding::text as v from passages where embedding is not null order by id limit 1`;
  const words = "supervisor | employee | workload | conversation | colleague | hard";
  const plan = async () => (await db.unsafe(`explain (analyze, buffers, settings) select * from search_passages($1, $2::vector, 40, null::resource_tier[], null::text[], null::text, null::text[], null::text)`, [words, row.v])).map(r => Object.values(r)[0]);
  await time("plan_first", plan);
  await time("plan_second", plan);
  await time("keyword_matches", () => db`select count(*) from passages where fts @@ to_tsquery('english', ${words})`);
  // Old search against new search on ten stored passages used as questions: same results? how fast?
  const probes = await db`select embedding::text as v, left(content, 60) as about from passages where embedding is not null and id % 6037 = 1 order by id limit 10`;
  const compare: unknown[] = [];
  for (const probe of probes) {
    let t = performance.now();
    const before = await db`select passage_id from search_passages(${words}, ${probe.v}::vector, 40, null::resource_tier[], null::text[], null::text, null::text[], null::text)`;
    const oldMs = Math.round(performance.now() - t);
    t = performance.now();
    const after = await db.begin(async tx => { await tx.unsafe(`set local hnsw.ef_search = ${NEAREST_POOL}`); return fastSearch(tx as unknown as postgres.Sql, words, probe.v, 40, null, null); }) as unknown as Array<{ passage_id: string }>;
    const newMs = Math.round(performance.now() - t);
    const a = before.map(r => String(r.passage_id)), b = after.map(r => String(r.passage_id));
    compare.push({ oldMs, newMs, sameTop8: a.slice(0, 8).filter(id => b.slice(0, 8).includes(id)).length, sameTop40: a.filter(id => b.includes(id)).length, sameOrderTop8: a.slice(0, 8).join() === b.slice(0, 8).join() });
  }
  out.compare = compare;
  return NextResponse.json(out, { headers: { "cache-control": "no-store" } });
}
