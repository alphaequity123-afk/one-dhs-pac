import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
nvi.mock("server-only", () => ({}));

const fixture = vi.hoisted(() => ({
  resource: { id: "resource", slug: "example", kind: "course", title: "Making a service decision", summary: "An overview of the decision.", body: "Consider the available evidence.\n\nExplain the reason for the next step.", collection_id: "courses", collection_title: "Courses", audience: [], tier: "foundational", source_url: null },
  children: [{ slug: "example-lesson", title: "Apply the evidence", summary: "Practice using a source." }],
}));
vi.mock("@/lib/db", () => ({ databaseConfigured: () => true }));
vi.mock("@/lib/learning/catalog", () => ({ pathwayCourses: async () => [] }));
vi.mock("@/lib/auth", () => ({ currentOwner: async () => undefined }));
vi.mock("@/lib/kb/source-links", () => ({ publishedSourceLinks: async () => ({}) }));
vi.mock("@/lib/kb/resources", () => ({ getPublishedResource: async () => fixture.resource, publishedChildren: async () => fixture.children }));
import ResourcePage from "../app/r/[slug]/page";

describe("resource reading structure", () => {
  beforeEach(() => {
    fixture.resource.body = "Consider the available evidence.\n\nExplain the reason for the next step.";
    fixture.children = [{ slug: "example-lesson", title: "Apply the evidence", summary: "Practice using a source." }];
  });
  const render = async () => renderToStaticMarkup(await ResourcePage({ params: Promise.resolve({ slug: "example" }) }));
  it("keeps parent context available without burying lesson navigation", async () => {
    const html = await render();
    expect(html).toContain("Consider the available evidence.");
    expect(html).toContain("Explain the reason for the next step.");
    expect(html.indexOf('href="/r/example-lesson"')).toBeLessThan(html.indexOf("Read the course overview and context"));
    expect(html).toContain('class="transcript resource-context"');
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
  it("treats source markup as text rather than executable page content", async () => {
    fixture.resource.body = '<script>alert("example")</script>';
    const html = await render();
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>alert");
  });
});
