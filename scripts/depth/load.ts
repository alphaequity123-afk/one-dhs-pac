/**
 * Load the packed Brief and Working versions into the database.
 *   node scripts/depth/load.ts
 * Replaces the table's contents with the packed file, so a withdrawn draft disappears on the next deploy.
 */
import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

const file = fileURLToPath(new URL("../../data/depth/depths.jsonl.gz", import.meta.url));
if (!existsSync(file)) { console.log(JSON.stringify({ depths: 0, note: "no packed depths file" })); process.exit(0); }
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set.");
const rows = gunzipSync(readFileSync(file)).toString("utf8").trim().split("\n").filter(Boolean).map(line => JSON.parse(line) as { slug: string; sha: string; brief: string; working: string; model: string });
const db = postgres(url, { max: 1, prepare: false, onnotice: () => {}, ssl: /localhost|127\.0\.0\.1|host=\/tmp|\.railway\.internal|sslmode=disable/.test(url) ? false : "require" });
await db.begin(async tx => {
  await tx`delete from resource_depths`;
  for (let at = 0; at < rows.length; at += 500) {
    const batch = rows.slice(at, at + 500).map(row => ({ slug: row.slug, source_sha256: row.sha, brief: row.brief, working: row.working ?? "", model: row.model ?? null }));
    await tx`insert into resource_depths ${tx(batch, "slug", "source_sha256", "brief", "working", "model")}`;
  }
});
console.log(JSON.stringify({ depths: rows.length }));
await db.end();
