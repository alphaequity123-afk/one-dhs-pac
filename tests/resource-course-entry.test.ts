import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import ResourcePage from "../app/r/[slug]/page";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ databaseConfigured: () => true }));
vi.mock("@/lib/auth", () => ({ currentOwner: async () => null }));
vi.mock("@/lib/kb/source-links", () => ({ publishedSourceLinks: async () => ({}) }));
vi.mock("@/lib/learning/catalog", () => ({ pathwayCourses: async () => [] }));
vi.mock("@/lib/kb/resources", () => ({
  getPublishedResource: async (slug: string) => ({
    slug, id: slug, kind: slug === "first" ? "lesson" : "course",
    title: "Working together", summary: "Consider another perspective.", body: "What might you ask?",
    collection_id: "courses", collection_title: "Courses", audience: [],
  }),
  publishedChildren: async (id: string) => id === "first" ? [] : [
    { slug: "first", title: "Listening", summary: "Consider the question.", kind: "lesson" },
    { slug: "second", title: "Planning", summary: "Make a plan.", kind: "lesson" },
  ],
  publishedChildrenWithText: async () => [
    { slug: "community-latino-one", title: "Local perspectives", summary: "First reading.", body: "First story." },
    { slug: "community-latino-two", title: "Local perspectives", summary: "Another reading.", body: "Second story." },
  ],
}));

const render = async (slug: string) => renderToStaticMarkup(await ResourcePage({
  params: Promise.resolve({ slug }), searchParams: Promise.resolve({ path: "team", family: "staff" }),
}));

it("opens the first published lesson with its pathway and family before secondary tools", async () => {
  const html = await render("working-together");
  expect(html).toContain('href="/r/first?path=team&amp;family=staff">Start the first lesson');
  expect(html.indexOf("Start the first lesson")).toBeLessThan(html.indexOf('id="course-tools"'));
  expect(html).toContain('href="#course-practice"');
  expect(html).toContain('id="course-practice"');
  expect(html).toContain("Download or share this course");
});

it("opens the reading directly on a page without children", async () => {
  const html = await render("first");
  expect(html).toContain('href="#lesson-reading"');
  expect(html).toContain('id="lesson-reading"');
  expect(html).not.toContain("Start the first lesson");
});

it("keeps the full brief, conversation practice and every related reading together", async () => {
  const html = await render("community-latino");
  expect(html).toContain('id="full-brief"');
  expect(html).toContain("What might you ask?");
  expect(html).toContain('href="#brief-conversation"');
  expect(html).toContain('id="brief-conversation"');
  expect(html).toContain('id="related-readings"');
  expect(html).toContain("Meet Alex");
  expect(html).toContain("Related readings (2)");
  expect(html).toContain("/r/community-latino-one?path=team&amp;family=staff");
  expect(html).toContain("/r/community-latino-two?path=team&amp;family=staff");
  expect(html).not.toContain("pac-band--text-only");
});

it("retains the dedicated toolkit sequence and practice route", async () => {
  const html = await render("dhs-equity-analysis-toolkit");
  expect(html).toContain("Toolkit lesson navigation");
  expect(html).toContain('href="/r/first?path=team&amp;family=staff"');
  expect(html).toContain('href="/learn/equity-toolkit/practice#try-a-practice-decision"');
  expect(html.indexOf("Listening")).toBeLessThan(html.indexOf("Planning"));
});
