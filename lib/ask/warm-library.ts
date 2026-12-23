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

export async function readIndexes(db: postgres.Sql): Promise<"prewarm" | "scan"> {
  return db.begin("read only", async tx => {
    await tx.unsafe(`set local statement_timeout = ${STATEMENT_MS}`);
    // pg_prewarm reads an index from start to end, which is much quicker than the scattered reads of a search.
    const [{ ready }] = await tx<Array<{ ready: boolean }>>`select to_regproc('pg_prewarm') is not null as ready`;
    if (ready) await tx`select pg_prewarm(c.oid::regclass, 'read') from pg_class c where c.oid in (to_regclass('public.passages_embedding_idx'), to_regclass('public.passages_fts_idx'))`;
    // The keyword search ranks every matching passage, so it reads their stored word lists.
    await tx`select count(*) from passages where ts_rank_cd(fts, to_tsquery('english', 'equity')) > 0`;
    return ready ? "prewarm" : "scan";
  }) as Promise<"prewarm" | "scan">;
}

/** Starts the read at most once every four minutes per server, and never fails the page that asked for it. */
export function warmLibrary(now = Date.now(), read: () => Promise<unknown> = () => readIndexes(sql())): Promise<void> | null {
  if (!databaseConfigured() || now - last < EVERY_MS) return null;
  last = now;
  const started = Date.now();
  return read().then(
    how => { console.info(JSON.stringify({ event: "ask_library_warmed", how, ms: Date.now() - started })); },
    error => { console.warn(JSON.stringify({ event: "ask_library_warm_failed", ms: Date.now() - started, ...safeError(error) })); },
  );
}
/** For tests only. */
export function resetWarm() { last = 0; }
