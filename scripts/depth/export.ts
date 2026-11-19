// Exports published readings of 700+ words (slug, kind, title, summary, body, sha256) to a local JSONL work file. Read-only.
import postgres from "postgres";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
const db = postgres((process.env.DATABASE_PUBLIC_URL || process.env.DATABASE_URL)!, { max: 1, ssl: false });
const rows = await db`select slug, kind, title, summary, body from resources where status = 'published' and array_length(regexp_split_to_array(trim(body), '\s+'), 1) >= 700 order by slug`;
writeFileSync(process.argv[2], rows.map(r => JSON.stringify({ ...r, sha256: createHash("sha256").update(r.body).digest("hex") })).join("\n") + "\n");
console.log("exported", rows.length);
await db.end();
