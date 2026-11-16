import { readFileSync, readdirSync } from "node:fs";
import { workforceProblems } from "../../lib/workforce/validate.ts";

const root = new URL("../../", import.meta.url);
const blocks = readdirSync(new URL("data/blocks/", root)).filter(name => name.endsWith(".json") && !name.startsWith("_"));
const ids = blocks.flatMap(name => JSON.parse(readFileSync(new URL(`data/blocks/${name}`, root), "utf8")).items.map((item: { id: string }) => item.id));
const tags = JSON.parse(readFileSync(new URL("data/workforce/tags.json", root), "utf8")).items;
const areas = JSON.parse(readFileSync(new URL("data/workforce/areas.json", root), "utf8")).items;
const problems = workforceProblems(ids, tags, areas);
if (problems.length) {
  console.error(problems.join("\n"));
  throw new Error(`Workforce validation failed for ${problems.length} mappings.`);
} else console.log(`Verified workforce and area mappings for ${ids.length} block items.`);
