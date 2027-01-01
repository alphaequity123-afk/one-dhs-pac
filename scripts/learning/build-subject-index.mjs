/** Rebuild after changing course, reading or deck classifications. No database needed. */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { strict as assert } from "node:assert";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const root = fileURLToPath(new URL("../../", import.meta.url));
const data = name => JSON.parse(readFileSync(resolve(root, "data", name), "utf8"));
const examples = data("discovery/applied-examples.json");
const index = new Map();
for (const topic of data("discovery/topics.json")) {
  assert(Object.hasOwn(examples, topic.id), "Missing example for " + topic.id);
}
for (const file of readdirSync(resolve(root, "data/blocks")).sort()) {
  if (!file.endsWith(".json")) continue;
  for (const item of data("blocks/" + file).items ?? []) {
    if (!["course", "book", "deck"].includes(item.kind)) continue;
    const id = item.kind === "book" ? item.legacy_id : item.id;
    assert(id && Object.hasOwn(examples, item.topic), "Missing subject for " + item.id);
    assert(!index.has(id) || index.get(id) === item.topic, "Conflicting subject for " + id);
    index.set(id, item.topic);
  }
}
const output = resolve(root, "data/discovery/subject-index.json");
const content = JSON.stringify(Object.fromEntries([...index].sort(([a],[b])=>a < b ? -1 : a > b ? 1 : 0)),null,2) + "\n";
if (process.argv.includes("--check")) {
  assert(readFileSync(output, "utf8") === content, "Run node scripts/learning/build-subject-index.mjs");
} else {
  writeFileSync(output, content);
}
console.log(index.size + " catalog subjects indexed");
