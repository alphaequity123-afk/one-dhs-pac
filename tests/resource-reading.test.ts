import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const fixture = vi.hoisted(() => ({
  resource: { id: "resource", slug: "example", kind: "course", title: "Making a service decision", summary: "An overview of the decision.", body: "Consider the available evidence.\n\nExplain the reason for the next step.", collection_id: "courses", collection_title: "Courses", audience: [], tier: "foundational", source_url: null },
  children: [{ slug: "example-lesson", title: "Apply the evidence", summary: "Practice using a source." }],
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ currentOwner: async () => undefined }));
vi.mock("@/lib/kb/source-links", () => ({ publishedSourceLinks: async () => ({}) }));
vi.mock("@/lib/kb/resources", () => ({ getPublishedResource: async () => fixture.resource, publishedChildren: async () => fixture.children }));
const reader = vi.hoisted(() => ({ cookie: undefined as string | undefined, depths: undefined as { brief: string; working: string } | undefined }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => reader.cookie ? { value: reader.cookie } : undefined }) }));
vi.mock("@/lib/db", () => ({ databaseConfigured: () => true, sql: () => { throw new Error("no database in this test"); } }));
vi.mock("@/lib/depth/depths", async original => ({ ...(await original<typeof import("../lib/depth/depths")>()), readingDepths: async () => reader.depths, briefsFor: async () => new Map() }));
import ResourcePage from "../app/r/[slug]/page";

describe("resource reading structure", () => {
  beforeEach(() => {
    fixture.resource.body = "Consider the available evidence.\n\nExplain the reason for the next step.";
    fixture.children = [{ slug: "example-lesson", title: "Apply the evidence", summary: "Practice using a source." }];
    reader.cookie = undefined; reader.depths = undefined;
  });
  const render = async (query: { depth?: string; part?: string } = {}) => renderToStaticMarkup(await ResourcePage({ params: Promise.resolve({ slug: "example" }), searchParams: Promise.resolve(query) }));
  it("shows a short course whole, with its lessons", async () => {
    const html = await render();
    expect(html).toContain("Consider the available evidence.");
    expect(html).toContain("Explain the reason for the next step.");
    // A short reading is shown whole, followed by its lessons; there is nothing to shorten.
    expect(html).toContain('href="/r/example-lesson"');
    expect(html).not.toContain("depth-switch");
  });
  it("shows a leaf page's full explanation in separate paragraphs", async () => {
    fixture.children = [];
    const html = await render();
    expect(html).not.toContain("<details");
    expect(html).toMatch(/<p[^>]*>Consider the available evidence\.<\/p>/);
    expect(html).toMatch(/<p[^>]*>Explain the reason for the next step\.<\/p>/);
  });
  it("does not print the same summary twice when it is the entire body", async () => {
    fixture.resource.body = fixture.resource.summary;
    expect((await render()).split(fixture.resource.summary)).toHaveLength(2);
  });
  it("shows an exact opening summary once while retaining later teaching paragraphs", async () => {
    fixture.resource.body = `${fixture.resource.summary}\n\nExplain the next step.\n\n${fixture.resource.summary}`;
    const html = await render();
    expect(html.split(fixture.resource.summary)).toHaveLength(3);
    expect(html).toContain("Explain the next step.");
  });
  describe("a longer reading opens at the Brief", () => {
    const long = ["Opening context for the decision.", "Key points", "Weigh the evidence before you decide. ".repeat(60), "Practice and reflection", "Try the approach on a current task. ".repeat(60), "Sources", "A named source."].join("\n\n");
    beforeEach(() => { fixture.resource.body = long; fixture.children = []; reader.depths = { brief: "Weigh the evidence, then decide.", working: "First weigh the evidence. Then explain the reason for the next step." }; });
    it("shows the Brief and the way to more, not the full text", async () => {
      const html = await render();
      expect(html).toContain("Weigh the evidence, then decide.");
      expect(html).toContain('aria-current="page" title="The point and what to do"');
      expect(html).toContain("Read the working version");
      expect(html).toContain("Read the full text");
      expect(html).not.toContain("Try the approach on a current task.");
    });
    it("shows the Working version when asked", async () => {
      const html = await render({ depth: "working" });
      expect(html).toContain("First weigh the evidence.");
      expect(html).not.toContain("Try the approach on a current task.");
    });
    it("opens the Full text one section at a time, with every section reachable and the whole text one link away", async () => {
      const first = await render({ depth: "full" });
      expect(first).toContain("Opening context for the decision.");
      expect(first).not.toContain("Try the approach on a current task.");
      expect(first).toContain("1 of 4");
      expect(first).toContain("depth=full&amp;part=3");
      const third = await render({ depth: "full", part: "3" });
      expect(third).toContain("Try the approach on a current task.");
      const whole = await render({ depth: "full", part: "all" });
      for (const text of ["Opening context for the decision.", "Weigh the evidence before you decide.", "Try the approach on a current task.", "A named source."]) expect(whole).toContain(text);
    });
    it("remembers the chosen depth, and falls back to the summary when no Brief has been written", async () => {
      reader.cookie = "full";
      expect(await render()).toContain("Opening context for the decision.");
      reader.cookie = undefined; reader.depths = undefined;
      const html = await render();
      expect(html).toContain("An overview of the decision.");
      expect(html).not.toContain("Read the working version");
      expect(html).toContain("Read the full text");
    });
  });
  it("treats source markup as text rather than executable page content", async () => {
    fixture.resource.body = '<script>alert("example")</script>';
    const html = await render();
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>alert");
  });
});
