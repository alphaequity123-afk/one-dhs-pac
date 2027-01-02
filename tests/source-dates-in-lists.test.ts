import { describe, expect, it, vi } from "vitest";
const row = { slug: "a-record", title: "Support plan page (updated May 2, 2025)", summary: "A report from the Subcabinet, dated November 27, 2023 and accepted January 17, 2024, sets the steps.", kind: "course", n: 1, total: 1, source_name: "Steele and Aronson (1995): Stereotype threat", legacy_id: null, legacy_href: null, source_url: null };
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => {
  const db = Object.assign(() => Promise.resolve([{ ...row }]), { unsafe: () => Promise.resolve([]) });
  return { sql: () => db, databaseConfigured: () => true };
});
import { browse } from "@/lib/kb/resources";
import { relatedFor } from "@/lib/ask/retrieve";
import { topicResources } from "@/lib/discovery/resources";
import { learningCatalog, pathwayCourses } from "@/lib/learning/catalog";
import { areaResources, crossFamilyResources, familyResources } from "@/lib/workforce/resources";
import { workplaceResources } from "@/lib/workplace/resources";

describe("every list of library records leaves out when its source was updated or dated (owner rule, January 1, 2027)", () => {
  const lists: [string, () => Promise<Array<{ title: string; summary?: string }>>][] = [
    ["a Library collection", () => browse({ collection: "any" })],
    ["a topic page", () => topicResources("plain-language", "all", 1).then(found => found.resources)],
    ["a work area", () => areaResources("adsa", null)],
    ["a job family", () => familyResources("supervisors")],
    ["work from other job families", () => crossFamilyResources("supervisors")],
    ["the course list", () => learningCatalog({ q: "plan" }).then(found => found.courses)],
    ["a learning path", () => pathwayCourses(["a-record"])],
    ["the workplace guide", () => workplaceResources()],
    ["what Ask suggests next", () => relatedFor(["id"], null)],
  ];
  it.each(lists)("%s", async (_name, load) => {
    const [first] = await load();
    expect(first.title).toBe("Support plan page");
    if (first.summary !== undefined) expect(first.summary).toBe("A report from the Subcabinet sets the steps.");
  });

  it("keeps the year of a publication", async () => {
    expect((await areaResources("adsa", null))[0]).toMatchObject({ source_name: "Steele and Aronson (1995): Stereotype threat" });
  });
});
