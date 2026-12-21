/**
 * How data/community-outreach was made (2026-12-21): a copy of the original application's lib/content/hub data, with
 * the owner rules applied. Kept for the record; the copy in data/ is now the source and is edited directly.
 *
 *   node scripts/community-outreach/copy-hub-data.ts <original repository>/lib/content/hub
 *
 * Owner rules applied: no source-check dates ("checked" fields and record dates that only say when a page was
 * checked); the case management working group is never named; the word "pilot" is not used.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { neutralWorkingGroupName } from "../../lib/kb/working-group-wording.ts";
if (!process.argv[2]) throw new Error("Give the original application's lib/content/hub folder.");
const SRC = process.argv[2].replace(/\/?$/, "/");
const OUT = fileURLToPath(new URL("../../data/community-outreach/", import.meta.url));
const read = (f: string) => JSON.parse(readFileSync(SRC + f, "utf8"));
const changes: string[] = [];
function clean(value: unknown, path: string): unknown {
  if (Array.isArray(value)) return value.map((v, i) => clean(v, `${path}[${i}]`));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (k === "checked" || k === "builtOn") { changes.push(`dropped ${path}.${k}`); continue; }
      if (k === "date" && typeof v === "string" && /^(checked|accessed|retrieved|verified)\b/i.test(v.trim())) { changes.push(`dropped ${path}.${k} (${v})`); continue; }
      out[k] = clean(v, `${path}.${k}`);
    }
    return out;
  }
  if (typeof value === "string") {
    let s = neutralWorkingGroupName(value);
    s = s.replace(/\ba pilot project to reach\b/g, "a project to reach").replace(/\bworked together on a pilot to reach\b/g, "worked together on a project to reach").replace(/\bGrants may pilot and evaluate\b/g, "Grants may test and evaluate");
    if (s !== value) changes.push(`text ${path}: ${value.slice(0, 80)} -> ${s.slice(0, 80)}`);
    return s;
  }
  return value;
}
const files: Array<[string, string]> = [
  ["dsd-policies.json", "policies.json"], ["county-agencies.json", "county-agencies.json"], ["county-data.json", "county-data.json"],
  ["mn-county-shapes.json", "county-shapes.json"], ["official-providers.json", "providers.json"], ["organizations.json", "organizations.json"],
  ["system-connections.json", "system-connections.json"], ["sourcing.json", "sourcing.json"],
];
for (const [from, to] of files) {
  const data = clean(read(from), to);
  writeFileSync(OUT + to, JSON.stringify(data) + "\n");
}
console.log(changes.filter(c => !c.startsWith("dropped")).join("\n"));
console.log(changes.filter(c => c.startsWith("dropped")).length, "checked fields dropped");
for (const c of changes.filter(c => c.startsWith("dropped")).filter(c => !/\[\d+\]\.checked$/.test(c))) console.log(c);
