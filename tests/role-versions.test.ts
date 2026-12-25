import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { roleVersionSlugs, trainingRow } from "../lib/learning/role-versions";
import { trainingResources } from "../lib/kb/training-resources";
import { TRAININGS } from "../lib/trainings/catalog.generated";

describe("one row for a training written for every job family", () => {
  const library = trainingResources(TRAININGS).map(resource => resource.slug);
  it("leaves the ten job family versions of each training to the training's page", () => {
    expect(roleVersionSlugs()).toHaveLength(TRAININGS.length * 10);
    for (const slug of roleVersionSlugs()) expect(library, slug).toContain(slug);
  });
  it("keeps one row for each training, which opens the page with every version", () => {
    const rows = library.map(trainingRow).filter(row => row !== undefined);
    expect(rows.map(row => row.title).sort()).toEqual(["Assertive Communication", "Cultural Humility", "Psychological Safety"]);
    for (const row of rows) { expect(row.href).toMatch(/^\/trainings\/[a-z-]+$/); expect(row.roles).toBe(10); }
    expect(trainingRow("training-cultural-humility-managers")).toBeUndefined();
    expect(trainingRow("dc-s83-requesting-a-reasonable-accommodation")).toBeUndefined();
  });
  it("lists the versions themselves once a role, a level or a word is chosen", () => {
    expect(readFileSync("lib/learning/catalog.ts", "utf8")).toContain("filters.q || filters.tier || filters.family ? [] : roleVersionSlugs()");
    for (const page of ["app/learn/dsd-learn.tsx", "app/learn/dhs-learn.tsx"]) expect(readFileSync(page, "utf8")).toContain("const everyRole = !q && !tier && !family;");
  });
});
