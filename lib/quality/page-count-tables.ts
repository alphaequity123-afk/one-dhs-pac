import type postgres from "postgres";

/**
 * The two tables for anonymous page counts (supabase/migrations/0017_anonymous_page_counts.sql, kept identical
 * here). The application adds them itself the first time they are needed, because deployments here do not run
 * migrations on start. It takes the same lock as scripts/db/migrate.ts and records the migration as applied, so
 * a later migration run skips it. Nothing else in the database is changed.
 */
export const PAGE_COUNT_MIGRATION = "0017_anonymous_page_counts.sql";
export const PAGE_COUNT_TABLES = "-- Anonymous page counts and the optional \"How useful was this for your work?\" question (owner decision 2026-12-02).\n-- These count pages, never people: no names, accounts, IP addresses, cookies, device IDs, progress, completions,\n-- downloads, questions or lesson answers. Counts are kept by calendar month, not by day, so a single visit cannot be\n-- matched to a person's known activity, and the owner report shows no count under 10.\ncreate table if not exists page_visits (\n  month date not null check(month=date_trunc('month',month)::date),\n  unit text not null check(unit in ('dsd','dhs')),\n  target text not null check(length(target) between 1 and 240),\n  visits integer not null check(visits>0),\n  primary key(month,unit,target)\n);\n\ncreate table if not exists page_pulse (\n  month date not null check(month=date_trunc('month',month)::date),\n  unit text not null check(unit in ('dsd','dhs')),\n  target text not null check(length(target) between 1 and 240),\n  answer text not null check(answer in ('very','somewhat','not_yet')),\n  responses integer not null check(responses>0),\n  primary key(month,unit,target,answer)\n);\n";

let ready: Promise<void> | undefined;

export function ensurePageCountTables(db: postgres.Sql): Promise<void> {
  ready ??= db
    .begin(async (tx) => {
      // Where the tables were added by the database owner, the application's own user may have no right to create
      // tables at all, and PostgreSQL checks that right even for CREATE TABLE IF NOT EXISTS. So look first.
      const [found] = await tx<Array<{ ready: boolean }>>`select to_regclass('page_visits') is not null and to_regclass('page_pulse') is not null as ready`;
      if (found?.ready) return;
      await tx`select pg_advisory_xact_lock(hashtext('one-dhs-schema-migrations'))`;
      await tx.unsafe(PAGE_COUNT_TABLES);
      await tx`create table if not exists app_migrations (name text primary key, applied_at timestamptz not null default now())`;
      await tx`insert into app_migrations (name) values (${PAGE_COUNT_MIGRATION}) on conflict do nothing`;
    })
    .then(() => undefined)
    .catch((error) => { ready = undefined; console.error("page count tables are not available:", error instanceof Error ? error.message : error); throw error; });
  return ready;
}
