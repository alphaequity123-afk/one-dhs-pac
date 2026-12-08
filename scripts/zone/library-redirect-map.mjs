#!/usr/bin/env node
// Writes data/library/legacy-ids.json: each original One DSD library item id (/library/<id>, /resources/<id>) and the
// slug of the published resource that carries it here (/r/<slug>). Reads the generated catalog data/kb/resources.jsonl
// (run `npm run kb:build` first). Only top-level published resources whose legacy address is exactly /library/<id>
// are mapped, and only when the id is unique. No database or network is used.
//
//   node scripts/zone/library-redirect-map.mjs           write the file
//   node scripts/zone/library-redirect-map.mjs --check   exit 1 if the file is out of date
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const catalog = path.join(root, "data/kb/resources.jsonl");
const target = path.join(root, "data/library/legacy-ids.json");
if (!existsSync(catalog)) { console.error("data/kb/resources.jsonl is missing; run `npm run kb:build` first."); process.exit(2); }

const found = new Map();
for (const line of readFileSync(catalog, "utf8").split("\n")) {
  if (!line.trim()) continue;
  const resource = JSON.parse(line);
  const id = /^\/library\/([a-z0-9-]+)$/.exec(resource.legacy_href ?? "")?.[1];
  if (!id || resource.status !== "published" || resource.parent_slug) continue;
  found.set(id, found.has(id) ? null : resource.slug);
}
const map = Object.fromEntries([...found].filter(([, slug]) => slug).sort(([a], [b]) => a.localeCompare(b)));
const text = JSON.stringify(map, null, 1) + "\n";
if (process.argv.includes("--check")) {
  const current = existsSync(target) ? readFileSync(target, "utf8") : "";
  if (current !== text) { console.error("data/library/legacy-ids.json is out of date; run node scripts/zone/library-redirect-map.mjs"); process.exit(1); }
  console.log(`data/library/legacy-ids.json is current (${Object.keys(map).length} items).`);
} else {
  writeFileSync(target, text);
  console.log(`Wrote ${Object.keys(map).length} library items to data/library/legacy-ids.json.`);
}
