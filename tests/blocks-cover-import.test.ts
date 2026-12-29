import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";

/**
 * The pre-deploy step (scripts/deploy-prepare.ts → kb:blocks) fails when a top-level resource is in no block, or a
 * block item has no workforce tags or area review. One DHS's deploy of 2026-12-21 stopped there after one-codebase
 * step 4 imported 55 courses and 8 policy summaries; this checks the same rule against the import file before a deploy.
 */
const resourcesFile = "data/kb/resources.jsonl";
describe.runIf(existsSync(resourcesFile))("every top-level resource sits in a block", () => {
  const records = readFileSync(resourcesFile, "utf8").split("\n").filter(Boolean).map(line => JSON.parse(line) as { slug: string; legacy_id: string; parent_slug: string | null; status: string });
  const items = readdirSync("data/blocks").filter(name => name.endsWith(".json") && !name.startsWith("_"))
    .flatMap(name => (JSON.parse(readFileSync(`data/blocks/${name}`, "utf8")) as { items: Array<{ id: string; legacy_id?: string }> }).items);
  const bySlug = new Set(items.map(item => item.id)), byLegacy = new Set(items.flatMap(item => item.legacy_id ? [item.legacy_id] : []));

  it("covers each one, by slug or by its original identifier", () => {
    // The practice companion's job aids are placed in their own block when they are published (scripts/kb/publish-manual-companion.ts).
    const outside = records.filter(r => !r.parent_slug && r.status !== "archived" && !r.legacy_id.startsWith("manual-companion:")
      && !bySlug.has(r.slug) && !byLegacy.has(r.legacy_id));
    expect(outside.map(r => r.slug)).toEqual([]);
  });

  it("gives each block item its workforce tags and area review", () => {
    const tags = JSON.parse(readFileSync("data/workforce/tags.json", "utf8")).items as Record<string, { competencies: string[] }>;
    const areas = JSON.parse(readFileSync("data/workforce/areas.json", "utf8")).items as Record<string, string[]>;
    const added = items.filter(item => item.legacy_id?.startsWith("added-pack:") || item.legacy_id?.startsWith("community-outreach-policy:"));
    // 55 courses and 8 policy summaries from one-codebase step 4, and the course written here (lib/kb/authored-courses.ts).
    expect(added).toHaveLength(64);
    for (const item of added) {
      expect(tags[item.id]?.competencies.length, item.id).toBeGreaterThan(0);
      expect(Array.isArray(areas[item.id]), item.id).toBe(true);
    }
  });
});
