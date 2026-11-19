import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { resourceDocument, textBlocks } from "@/lib/downloads/resource";
import { findAddedCourse } from "@/lib/kb/added-courses";
import type { ResourceRow } from "@/lib/kb/resources";

const row = (over: Partial<ResourceRow>): ResourceRow => ({
  id: "1", slug: "x", kind: "lesson", title: "A title", summary: "A summary.", body: "", collection_id: null, collection_title: null,
  parent_id: null, parent_slug: null, parent_title: null, tier: null, outcome_area_id: null, outcome_title: null, audience: [],
  source_url: null, source_name: null, status: "published", updated_at: new Date(), legacy_id: null, legacy_href: null, origin_unit: null, ...over,
});

describe("course and resource downloads", () => {
  it("reads headings, lists and paragraphs from a reading", () => {
    const blocks = textBlocks("## Why it matters\nPeople notice.\n\n- one\n- two\n\nPlain words.");
    expect(blocks.map(b => b.kind)).toEqual(["heading", "paragraph", "list", "paragraph"]);
  });

  it("builds the Assertive Communication part with its key points and chapters, and every format opens", async () => {
    const added = findAddedCourse("assertive-communication--part-1");
    expect(added?.part).toBeTruthy();
    const doc = resourceDocument(row({ slug: "assertive-communication--part-1", title: "Part 1" }), [], added!, "https://example.test/r/assertive-communication--part-1");
    expect(doc.sections[0].heading).toBe("Key points");
    expect(doc.sections.length).toBeGreaterThan(5);
    expect(doc.sources?.length).toBeGreaterThan(0);
    const [{ renderDocx }, { renderXlsx }, { renderPptx }, { renderPdf }] = await Promise.all([
      import("@/lib/downloads/exporters/docx"), import("@/lib/downloads/exporters/xlsx"), import("@/lib/downloads/exporters/pptx"), import("@/lib/downloads/exporters/pdf"),
    ]);
    const zip = (b: Buffer) => b.subarray(0, 2).toString("latin1");
    expect(zip(await renderDocx(doc))).toBe("PK");
    expect(zip(await renderXlsx(doc))).toBe("PK");
    expect(zip(await renderPptx(doc))).toBe("PK");
    expect((await renderPdf(doc)).subarray(0, 5).toString("latin1")).toBe("%PDF-");
  }, 60_000);

  it("never includes anything about the person downloading", () => {
    const doc = resourceDocument(row({ body: "Text." }), [], null, "https://example.test/r/x");
    expect(JSON.stringify(doc)).not.toMatch(/user|email|session/i);
  });
});

describe("training downloads", () => {
  it("builds every training version, and each format opens", async () => {
    const { trainings, versionFor } = await import("@/lib/trainings/catalog");
    const { trainingDocument } = await import("@/lib/downloads/training");
    const { renderDocx } = await import("@/lib/downloads/exporters/docx");
    const { renderPdf } = await import("@/lib/downloads/exporters/pdf");
    const { renderPptx } = await import("@/lib/downloads/exporters/pptx");
    const { renderXlsx } = await import("@/lib/downloads/exporters/xlsx");
    let versions = 0;
    for (const t of trainings()) for (const s of t.simulations) {
      const sim = versionFor(t, null, s.version);
      expect(sim.version).toBe(s.version);
      const doc = trainingDocument(t, sim, s.version, `https://example.test/trainings/${t.id}`);
      expect(doc.sections.some(x => x.heading?.startsWith("Decision"))).toBe(true);
      expect((await renderDocx(doc)).subarray(0, 2).toString("latin1")).toBe("PK");
      versions++;
    }
    expect(versions).toBeGreaterThanOrEqual(11);
    const t = trainings()[0];
    const doc = trainingDocument(t, versionFor(t, null, "all-staff"), "All staff", "https://example.test/x");
    expect((await renderPdf(doc)).subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect((await renderPptx(doc)).subarray(0, 2).toString("latin1")).toBe("PK");
    expect((await renderXlsx(doc)).subarray(0, 2).toString("latin1")).toBe("PK");
  }, 120_000);
});
