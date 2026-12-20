import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Marks work a person is waiting on (Ask, search suggestions, the index-health check). Inside it, sql() in
 * lib/db.ts hands out connections whose statements the database itself stops after a time limit, so one slow
 * search cannot hold a person, or the small shared database, for half a minute. Maintenance scripts under
 * scripts/ open their own connections and are never limited by this.
 */
const scope = new AsyncLocalStorage<true>();

/**
 * The limit for one statement, in milliseconds. Default 10 seconds: twice the slowest library search measured on a
 * quiet system on 2026-12-20 (5.2 s), and well under the 11 to 39 s seen when two test runs overlapped.
 * ASK_DB_TIMEOUT_MS=0 turns the limit off.
 */
export function interactiveDbTimeoutMs(): number {
  const raw = process.env.ASK_DB_TIMEOUT_MS;
  if (raw === undefined || raw.trim() === "") return 10_000;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? Math.min(60_000, Math.floor(value)) : 10_000;
}

export function withInteractiveDb<T>(work: () => Promise<T>): Promise<T> {
  return scope.run(true, work);
}

export function inInteractiveDb(): boolean {
  return scope.getStore() === true;
}

/** PostgreSQL reports a statement it stopped for running too long as 57014 (query_canceled). */
export function isStatementTimeout(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: unknown }).code === "57014";
}
