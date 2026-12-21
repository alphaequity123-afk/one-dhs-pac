import type postgres from "postgres";

/**
 * The page visit totals table (supabase/migrations/0023_page_visit_totals.sql, kept identical here). The application
 * adds it itself the first time it is needed, because not every deployment runs migrations on start. It takes the same
 * lock as scripts/db/migrate.ts and records the migration as applied, so a later migration run skips it.
 */
export const PAGE_COUNT_MIGRATION = "0023_page_visit_totals.sql";
export const PAGE_COUNT_TABLE = `create table if not exists page_visits (
  month date not null check(month=date_trunc('month',month)::date),
  unit text not null check(unit in ('dsd','dhs')),
  target text not null check(length(target) between 1 and 240),
  visits integer not null check(visits>0),
  primary key(month,unit,target)
);`;

let ready: Promise<void> | undefined;

export function ensurePageCountTables(db: postgres.Sql): Promise<void> {
  ready ??= db
    .begin(async (tx) => {
      // Where the table was added by the database owner, the application's own user may not be allowed to create
      // tables, and PostgreSQL checks that even for CREATE TABLE IF NOT EXISTS. So look first.
      const [found] = await tx<Array<{ ready: boolean }>>`select to_regclass('page_visits') is not null as ready`;
      if (found?.ready) return;
      await tx`select pg_advisory_xact_lock(hashtext('one-dhs-schema-migrations'))`;
      await tx.unsafe(PAGE_COUNT_TABLE);
      await tx`create table if not exists app_migrations (name text primary key, applied_at timestamptz not null default now())`;
      await tx`insert into app_migrations (name) values (${PAGE_COUNT_MIGRATION}) on conflict do nothing`;
    })
    .then(() => undefined)
    .catch((error) => { ready = undefined; console.error("page count table is not available:", error instanceof Error ? error.message : error); throw error; });
  return ready;
}
