import { databaseConfigured, sql } from "@/lib/db";
import { ensurePageCountTables } from "./page-count-tables";

/**
 * Visits are added up in memory and written as monthly totals about once a minute, so a single visit is never written
 * on its own and the database sees one small write a minute at most. Only page addresses and counts are held.
 */
const pending = new Map<string, number>();
let timer: ReturnType<typeof setTimeout> | undefined;
const FLUSH_MS = 60_000;
const MAX_PAGES = 5_000;

export function recordVisit(unit: "dsd" | "dhs", target: string) {
  const key = `${unit} ${target}`;
  if (!pending.has(key) && pending.size >= MAX_PAGES) return;
  pending.set(key, (pending.get(key) ?? 0) + 1);
  timer ??= setTimeout(() => { timer = undefined; void flushVisits(); }, FLUSH_MS);
}

export async function flushVisits(): Promise<number> {
  if (!pending.size || !databaseConfigured()) return 0;
  const rows = [...pending].map(([key, visits]) => { const [unit, target] = key.split(" "); return { unit, target, visits }; });
  pending.clear();
  try {
    const db = sql();
    await ensurePageCountTables(db);
    await db.begin(async (tx) => {
      for (const row of rows) await tx`insert into page_visits(month,unit,target,visits) values(date_trunc('month',current_date)::date,${row.unit},${row.target},${row.visits})
        on conflict(month,unit,target) do update set visits=page_visits.visits+excluded.visits`;
      // Kept for 24 months.
      await tx`delete from page_visits where month < (date_trunc('month',current_date) - interval '24 months')::date`;
    });
    return rows.length;
  } catch (error) {
    console.error(JSON.stringify({ event: "page_visit_totals_failed", pages: rows.length, error: error instanceof Error ? error.message.slice(0, 120) : "unknown" }));
    return 0;
  }
}

/** For tests only. */
export function pendingVisits() { return new Map(pending); }
export function clearPendingVisits() { pending.clear(); if (timer) { clearTimeout(timer); timer = undefined; } }
