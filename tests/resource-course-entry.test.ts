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

it("retains the dedicated toolkit sequence and practice route", async () => {
  const html = await render("dhs-equity-analysis-toolkit");
  expect(html).toContain("Toolkit lesson navigation");
  expect(html).toContain('href="/r/first?path=team&amp;family=staff"');
  expect(html).toContain('href="/learn/equity-toolkit/practice#try-a-practice-decision"');
  expect(html.indexOf("Listening")).toBeLessThan(html.indexOf("Planning"));
});
