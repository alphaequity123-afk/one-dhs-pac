/**
 * Writes data/reference-pages/legacy-links.json: for every course, lesson, reading and library address linked from
 * the moved reference and hub pages, the one published catalog record that answers it (`/r/<slug>`).
 *
 *   npm run kb:build && node scripts/reference-pages/build-legacy-links.ts
 *
 * The same rule as lib/kb/source-link-paths.ts: an address maps only when exactly one published record carries it
 * (a course before its lessons when a course and its lessons share the address). Anything else keeps its address.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { legacyLinkMap, referencePageFiles, type CatalogRow } from "./legacy-links-lib.ts";

const root = new URL("../../", import.meta.url);
const rows: CatalogRow[] = readFileSync(new URL("data/kb/resources.jsonl", root), "utf8").split("\n").filter(Boolean)
  .map(line => { const r = JSON.parse(line); return { legacy_href: r.legacy_href, slug: r.slug, status: r.status, parent_slug: r.parent_slug }; });
const docs = referencePageFiles(new URL("data/reference-pages/", root)).map(file => JSON.parse(readFileSync(file, "utf8")));
const map = legacyLinkMap(docs, rows);
writeFileSync(new URL("data/reference-pages/legacy-links.json", root), JSON.stringify(map, null, 1) + "\n");
console.log(`${Object.keys(map).length} addresses open a 2027 page`);
