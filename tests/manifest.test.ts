import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { ManifestSchema, TaxonomySchema, validateManifests, type Manifest } from "../lib/kb/manifest";

const dir = fileURLToPath(new URL("../data/blocks/", import.meta.url));
const taxonomy = TaxonomySchema.parse(JSON.parse(readFileSync(dir + "_taxonomy.json", "utf8")));
const manifests: Manifest[] = readdirSync(dir).filter(f => f.endsWith(".json") && !f.startsWith("_")).map(f => ManifestSchema.parse(JSON.parse(readFileSync(dir + f, "utf8"))));
const copy = (m: Manifest): Manifest => JSON.parse(JSON.stringify(m));
const sample = () => copy(manifests.find(m => m.id === "decks-foundational")!);

describe("block manifests", () => {
  it("every block in data/blocks is valid and nothing sits alone", () => {
    expect(manifests.length).toBeGreaterThan(70);
    expect([...validateManifests(manifests, taxonomy)]).toEqual([]);
  });
  it("rejects only the block with the problem", () => {
    const bad = sample();
    bad.items[0].topic = "no-such-topic";
    const problems = validateManifests(manifests.map(m => (m.id === bad.id ? bad : m)), taxonomy);
    expect([...problems.keys()]).toEqual([bad.id]);
  });
  it("rejects an item with no competency outside Miscellaneous", () => {
    const bad = sample();
    bad.items[0].competency = null;
    expect(validateManifests([bad], taxonomy).get(bad.id)!.some(p => p.includes("has no competency"))).toBe(true);
  });
  it("rejects an item connected to nothing", () => {
    const bad = sample();
    bad.items = [{ ...bad.items[0], links: [] }];
    expect(validateManifests([bad], taxonomy).get(bad.id)!.some(p => p.includes("connected to nothing"))).toBe(true);
  });
  it("rejects a course, deck or book without a learning level", () => {
    const bad = sample();
    bad.items[0].level = "reference";
    expect(validateManifests(manifests.map(m => (m.id === bad.id ? bad : m)), taxonomy).get(bad.id)!.some(p => p.includes("needs a level"))).toBe(true);
  });
  it("rejects an unknown field", () => {
    expect(ManifestSchema.safeParse({ ...sample(), extra: 1 }).success).toBe(false);
  });
});
