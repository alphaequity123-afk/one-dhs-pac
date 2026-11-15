/**
 * Pack the accepted drafts into the file the site loads: data/depth/depths.jsonl.gz.
 *   node scripts/depth/pack.ts
 * Only drafts that passed their checks and still match the current wording of their reading are kept.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const sha = (row: { title: string; summary: string; body: string }) => createHash("sha256").update(JSON.stringify([row.title, row.summary, row.body])).digest("hex");
const current = new Map<string, string>(readFileSync(`${root}data/kb/resources.jsonl`, "utf8").trim().split("\n").map(line => { const row = JSON.parse(line); return [row.slug, sha(row)] as [string, string]; }));
const drafts = `${root}data/depth/work/drafts.jsonl`;
if (!existsSync(drafts)) throw new Error("No drafts yet. Run scripts/depth/draft.ts first.");
const kept = new Map<string, { slug: string; sha: string; brief: string; working: string; model: string }>();
let rejected = 0, stale = 0;
for (const line of readFileSync(drafts, "utf8").split("\n")) {
  if (!line.trim()) continue;
  const row = JSON.parse(line);
  if (row.status !== "accepted") { rejected++; continue; }
  if (current.get(row.slug) !== row.sha) { stale++; continue; }
  kept.set(row.slug, { slug: row.slug, sha: row.sha, brief: row.brief, working: row.working ?? "", model: row.model });
}
const out = [...kept.values()].sort((a, b) => a.slug.localeCompare(b.slug)).map(row => JSON.stringify(row)).join("\n") + "\n";
writeFileSync(`${root}data/depth/depths.jsonl.gz`, gzipSync(out, { level: 9 }));
console.log(JSON.stringify({ kept: kept.size, withWorking: [...kept.values()].filter(row => row.working).length, rejected, stale, bytes: gzipSync(out, { level: 9 }).length }));
