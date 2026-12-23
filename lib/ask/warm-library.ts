import "server-only";
import type postgres from "postgres";
import { databaseConfigured, sql } from "@/lib/db";
import { safeError } from "./log-safe";

/**
 * Reads the library's search indexes into memory when someone opens Ask, before they have asked anything.
 *
 * Measured on the live sites, 2026-12-22 and 23: the first question after a quiet spell waited 6 to 11 seconds for the
 * library search while the database's processor was idle, and questions soon after it waited far less. The time went
 * on reading the indexes from disk. No question is involved and nothing is stored: the statements are always the same.
 */
const EVERY_MS = 4 * 60_000;
/** The database stops this work after this long, so it never holds a connection. */
const STATEMENT_MS = 20_000;
let last = 0;

/** Without pg_prewarm: meaning searches from passages spread across the library, so that together they read most of the index. */
const LANES = 3, MOST_PROBES = 60, PROBES_MS = 15_000;
/** Probes this quick, this many times running, mean that the index is already in memory. */
const QUICK_MS = 150, QUICK_IN_A_ROW = 6;
type Warmed = { how: "prewarm" | "scan"; probes: number; first_ms: number; last_ms: number };

/** The order to visit `count` evenly spread places, so that a run cut short has still covered the whole range. */
export const spread = (count: number) => Array.from({ length: count }, (_, i) => ((i * 0.618034) % 1));

export async function readIndexes(db: postgres.Sql): Promise<Warmed> {
  const range = await db.begin("read only", async tx => {
    await tx.unsafe(`set local statement_timeout = ${STATEMENT_MS}`);
    // pg_prewarm reads an index from start to end, which is much quicker than the scattered reads of a search.
    const [{ ready }] = await tx<Array<{ ready: boolean }>>`select to_regproc('pg_prewarm') is not null as ready`;
    if (ready) await tx`select pg_prewarm(c.oid::regclass, 'read') from pg_class c where c.oid in (to_regclass('public.passages_embedding_idx'), to_regclass('public.passages_fts_idx'))`;
    const [ids] = await tx<Array<{ low: string | null; high: string | null }>>`select min(id) as low, max(id) as high from passages`;
    return { ready, low: Number(ids?.low ?? 0), high: Number(ids?.high ?? 0) };
  }) as { ready: boolean; low: number; high: number };
  // The keyword search ranks every matching passage, so it reads their stored word lists.
  const work: Promise<unknown>[] = [db.begin("read only", async tx => {
    await tx.unsafe(`set local statement_timeout = ${STATEMENT_MS}`);
    await tx`select count(*) from passages where ts_rank_cd(fts, to_tsquery('english', 'equity')) > 0`;
  })];
  const result: Warmed = { how: range.ready ? "prewarm" : "scan", probes: 0, first_ms: 0, last_ms: 0 };
  if (!range.ready && range.high) {
    const places = spread(MOST_PROBES), until = Date.now() + PROBES_MS;
    let quick = 0;
    const lane = async () => {
      while (places.length && quick < QUICK_IN_A_ROW && Date.now() < until) {
        const id = Math.round(range.low + places.shift()! * (range.high - range.low)), from = Date.now();
        await db.begin("read only", async tx => {
          await tx.unsafe("set local statement_timeout = 5000; set local hnsw.ef_search = 400").simple();
          await tx`select count(*) from (select id from passages order by embedding <=> (select embedding from passages where id >= ${id} and embedding is not null order by id limit 1) limit 180) nearest`;
        });
        const ms = Date.now() - from;
        result.probes++; result.first_ms ||= ms; result.last_ms = ms;
        quick = ms < QUICK_MS ? quick + 1 : 0;
      }
    };
    for (let i = 0; i < LANES; i++) work.push(lane());
  }
  await Promise.all(work);
  return result;
}

/** Starts the read at most once every four minutes per server, and never fails the page that asked for it. */
export function warmLibrary(now = Date.now(), read: () => Promise<unknown> = () => readIndexes(sql())): Promise<void> | null {
  if (!databaseConfigured() || now - last < EVERY_MS) return null;
  last = now;
  const started = Date.now();
  return read().then(
    done => { console.info(JSON.stringify({ event: "ask_library_warmed", ms: Date.now() - started, ...(done && typeof done === "object" ? done : {}) })); },
    error => { console.warn(JSON.stringify({ event: "ask_library_warm_failed", ms: Date.now() - started, ...safeError(error) })); },
  );
}
/** For tests only. */
export function resetWarm() { last = 0; }
