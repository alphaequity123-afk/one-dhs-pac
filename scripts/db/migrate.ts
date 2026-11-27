/** Apply SQL files in supabase/migrations in name order, once each. */
import { fileURLToPath } from "node:url";
import postgres from "postgres";
import { readdirSync, readFileSync } from "node:fs";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set.");
const db = postgres(url, { max: 1, prepare: false, onnotice: () => {}, ssl: /localhost|127\.0\.0\.1|host=\/tmp|\.railway\.internal|sslmode=disable/.test(url) ? false : "require" });
const dir = fileURLToPath(new URL("../../supabase/migrations/", import.meta.url));
await db`create table if not exists app_migrations (name text primary key, applied_at timestamptz not null default now())`;
for (const name of readdirSync(dir).filter(f => f.endsWith(".sql")).sort()) {
  const applied = await db.begin(async tx => {
    // Both application deployments share this database. Recheck after acquiring the lock,
    // so a second deployment cannot run the same migration from a stale startup snapshot.
    await tx`select pg_advisory_xact_lock(hashtext('one-dhs-schema-migrations'))`;
    const [existing] = await tx`select name from app_migrations where name = ${name}`;
    if (existing) return false;
    await tx.unsafe(readFileSync(dir + name, "utf8"));
    await tx`insert into app_migrations (name) values (${name})`;
    return true;
  });
  if (applied) console.log("applied", name);
}
await db.end();
