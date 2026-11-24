import { describe, it, expect } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { MODULES, moduleById, moduleHref } from "../lib/leadership/development/modules";
import { STAGES, ORIENTATIONS } from "../lib/leadership/development/framework";
import { developmentGraph, developmentContext, selectedDevelopmentModules, moduleText } from "../lib/leadership/development/graph";
import { developmentResources, developmentResourceHref } from "../lib/kb/development-resources";
import { COMPETENCIES } from "../lib/workforce/matrix";
import source from "../data/leadership/source.json";
import styles from "../lib/leadership/styles/guide.json";
import photos from "../lib/leadership/collection/photos.json";
import { ManifestSchema, TaxonomySchema, validateManifests } from "../lib/kb/manifest";

describe("inclusive leadership development sequence", () => {
  it("provides a complete, connected progression with valid learning and media destinations", () => {
    expect(MODULES).toHaveLength(24);
    expect(new Set(MODULES.map(m => m.id)).size).toBe(MODULES.length);
    expect(new Set(MODULES.flatMap(m => m.styles))).toEqual(new Set(styles.styles.map(s => s.slug)));
    for (const stage of STAGES) expect(MODULES.filter(m => m.stage === stage.id)).toHaveLength(4);
    for (const m of MODULES) {
      expect(source.pages.some(p => p.id === m.reading), m.id).toBe(true);
      for (const id of m.competencies) expect(COMPETENCIES.some(c => c.id === id), `${m.id}: ${id}`).toBe(true);
      for (const id of m.styles) expect(styles.styles.some(s => s.slug === id), `${m.id}: ${id}`).toBe(true);
      const photo = (photos as Record<string, {src:string;alt:string}>)[m.photo];
      expect(photo.alt.length).toBeGreaterThan(10);
      expect(existsSync(`public${photo.src}`), photo.src).toBe(true);
      expect(m.lenses).toHaveLength(ORIENTATIONS.length);
      expect(new Set(m.lenses).size).toBe(5);
      expect(m.tool.fields).toHaveLength(5);
      expect(m.choices).toHaveLength(3);
      expect(m.review.length).toBeGreaterThan(40);
      expect(moduleText(m)).not.toMatch(/\bMMB\b|Minnesota Management and Budget/);
    }
  });
  it("preserves case-specific relationships and searchable routes for every practice", () => {
    const resources = developmentResources();
    for (const [i, m] of MODULES.entries()) {
      const edges = developmentGraph.filter(e => e.from === m.id);
      expect(edges.filter(e => e.relation === "examines")).toHaveLength(5);
      expect(edges.find(e => e.relation === "produces")?.explanation).toBe(m.tool.title);
      expect(edges.find(e => e.relation === "reviews")?.explanation).toBe(m.review);
      expect(developmentResourceHref(resources[i].slug)).toBe(moduleHref(m.id));
      expect(resources[i].body).toContain(m.reveal);
      expect(resources[i].body).toContain(m.advanced);
    }
    expect(developmentResourceHref("untrusted")).toBeUndefined();
    const intersectionality = resources.find(r => r.slug === "community-intersectionality-disability");
    expect(intersectionality?.links.map(l => l.to_slug)).toContain("community-somali");
    expect(developmentResourceHref("community-intersectionality-disability")).toBe("/learn/leadership/development/community-intersectionality");
    expect(moduleById("../../admin")).toBeUndefined();
  });
  it("uses explicit learning context without assigning the questioner an orientation", () => {
    const m = MODULES[8];
    expect(selectedDevelopmentModules("Could we try a different response?", m.id)).toEqual([m]);
    expect(developmentContext("Could we try a different response?", m.id)).toContain(m.rehearsal);
    expect(developmentContext("Explain the IDI orientations")).toContain("Minimization");
    expect(developmentContext("How can I respond to tone policing?")).toContain("/tone-policing");
    expect(developmentContext("What should I ask next?", undefined, "community-intersectionality")).toContain("/community-intersectionality");
    expect(developmentContext("How do I book a room?")).toBe("");
    expect(developmentContext("How do I book a room?", "bogus")).toBe("");
  });
  it("joins the catalog graph without orphaned or invalid metadata", () => {
    const manifests = readdirSync("data/blocks").filter(n => n.endsWith(".json") && !n.startsWith("_")).map(n => ManifestSchema.parse(JSON.parse(readFileSync(`data/blocks/${n}`, "utf8"))));
    const taxonomy = TaxonomySchema.parse(JSON.parse(readFileSync("data/blocks/_taxonomy.json", "utf8")));
    expect(validateManifests(manifests, taxonomy).get("inclusive-leadership-practice")).toBeUndefined();
  });
});
