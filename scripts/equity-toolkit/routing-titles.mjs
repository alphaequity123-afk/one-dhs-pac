// Rebuilds data/equity-toolkit/routing-titles.json: the title of every library resource the routing map and the
// program inventory point to, so "Start from a decision" can name a resource without a database. Run after
// `npm run kb:build`. Titles the knowledge base does not hold (the DSD practice pages) are kept from the file.
import { readFileSync, writeFileSync } from "node:fs";

const routing = JSON.parse(readFileSync("data/equity-toolkit/routing.json", "utf8"));
const programs = JSON.parse(readFileSync("data/workforce/programs-services.json", "utf8"));
const file = "data/equity-toolkit/routing-titles.json";
const kept = JSON.parse(readFileSync(file, "utf8"));
const wanted = new Set([
  ...routing.cells.flatMap(c => c.resources),
  ...routing.decisionKinds.flatMap(d => d.resources),
  ...Object.values(routing.families).map(f => f.leadResource),
  ...programs.programs.flatMap(p => p.resources),
]);
const titles = {};
for (const line of readFileSync("data/kb/resources.jsonl", "utf8").split("\n")) {
  if (!line.trim()) continue;
  const r = JSON.parse(line);
  if (wanted.has(r.slug) && r.title) titles[r.slug] = r.title;
}
const missing = [];
for (const slug of [...wanted].sort()) {
  if (!titles[slug] && kept[slug]) titles[slug] = kept[slug];
  if (!titles[slug]) missing.push(slug);
}
if (missing.length) throw new Error("No title for: " + missing.join(", "));
writeFileSync(file, JSON.stringify(Object.fromEntries(Object.entries(titles).sort()), null, 1) + "\n");
console.log(`${Object.keys(titles).length} titles written to ${file}`);
