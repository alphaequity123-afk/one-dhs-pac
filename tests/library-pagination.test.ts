import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const mocks = vi.hoisted(() => ({ browse: vi.fn(), searchLibrary: vi.fn() }));
vi.mock("@/lib/db", () => ({ databaseConfigured: () => true, sql: () => async () => [{ id: "community-organizations", title: "Community organizations", count: 926 }] }));
vi.mock("@/lib/kb/resources", () => ({ browse: mocks.browse }));
vi.mock("@/lib/kb/library-search", () => ({ searchLibrary: mocks.searchLibrary }));
vi.mock("@/lib/kb/staff-visibility", () => ({ staffVisible: () => true }));
vi.mock("@/components/leadership-search-results", () => ({ LeadershipSearchResults: () => null }));
import LibraryPage from "../app/library/page";
const render = async (query: Record<string, string | string[]>) => renderToStaticMarkup(await LibraryPage({ searchParams: Promise.resolve(query) }));
beforeEach(() => {
  vi.clearAllMocks();
  mocks.browse.mockImplementation(async ({ limit, offset }) => Array.from({ length: Math.min(limit, 926 - offset) }, (_, n) => ({ id: String(offset + n), slug: `resource-${offset + n}`, title: `Resource ${offset + n}`, kind: "guide", tier: null, summary: "Guidance." })));
  mocks.searchLibrary.mockResolvedValue([{ passageId: 1, resourceId: "one", slug: "one", title: "Meeting guidance", kind: "guide", content: "Useful guidance", tier: null }]);
});
describe("Library collection navigation", () => {
  it("shows the first range and a collection-preserving next link without searching", async () => {
    const html = await render({ collection: "community-organizations" });
    expect(html).toContain("Showing 1–24 of 926 resources");
    expect(html).toContain('href="/library?collection=community-organizations&amp;page=2#collection-results"');
    expect(html).not.toContain('rel="prev"');
    expect(mocks.browse).toHaveBeenCalledWith({ staffFacing: true, includeReferences: false, collection: "community-organizations", limit: 24, offset: 0 });
    expect(mocks.searchLibrary).not.toHaveBeenCalled();
  });
  it("reaches resources past the former 300 item limit", async () => {
    const html = await render({ collection: "community-organizations", page: "14" });
    expect(html).toContain("Showing 313–336 of 926 resources");
    expect(mocks.browse).toHaveBeenCalledWith({ staffFacing: true, includeReferences: false, collection: "community-organizations", limit: 24, offset: 312 });
    expect(html).toContain("page=13#collection-results");
    expect(html).toContain("page=15#collection-results");
  });
  it("clamps excessive page numbers to the final partial page", async () => {
    const html = await render({ collection: "community-organizations", page: "999999" });
    expect(html).toContain("Showing 913–926 of 926 resources");
    expect(html).not.toContain('rel="next"');
  });
  it.each(["-1", "abc", "0", ["2", "3"]])("handles invalid or repeated page values %s", async page => {
    expect(await render({ collection: "community-organizations", page })).toContain("Showing 1–24 of 926 resources");
  });
  it("preserves a scoped search when broadening and does not paginate ranked matches", async () => {
    const html = await render({ collection: "community-organizations", q: "access & meetings", page: "14" });
    expect(html).toContain("Top matching resources");
    expect(html).toContain('href="/library?q=access%20%26%20meetings"');
    expect(html).toContain("Searching within:");
    expect(html).not.toContain('aria-label="Collection pages"');
    expect(mocks.browse).not.toHaveBeenCalled();
    expect(mocks.searchLibrary).toHaveBeenCalledWith("access & meetings", "community-organizations", false);
  });
  it("lists a course once, with its first matching lessons under it and the rest one step away", async () => {
    const lesson = (n: number) => ({ passageId: 10 + n, resourceId: `lesson-${n}`, parentId: "course", parentTitle: "Plain language basics", slug: `basics--${n}`, title: `Lesson ${n}`, kind: "lesson", content: "Lesson text", tier: null });
    mocks.searchLibrary.mockResolvedValue([lesson(1), { passageId: 2, resourceId: "course", parentId: null, parentTitle: null, slug: "basics", title: "Plain language basics", kind: "course", content: "Course text", tier: null }, lesson(2), lesson(3), lesson(4), lesson(5)]);
    const html = await render({ q: "plain language" });
    expect(html).toContain("Showing 1 top match,");
    expect(html.match(/href="\/r\/basics"><strong>Plain language basics<\/strong>/g)).toHaveLength(1);
    expect(html.indexOf('href="/r/basics"')).toBeLessThan(html.indexOf('href="/r/basics--1"'));
    expect(html).toContain('role="group" aria-label="Matches inside Plain language basics"');
    expect(html).toContain("<summary>Show 2 more in Plain language basics</summary>");
    expect(html.indexOf('href="/r/basics--3"')).toBeLessThan(html.indexOf("<summary>"));
    expect(html.indexOf('href="/r/basics--4"')).toBeGreaterThan(html.indexOf("<summary>"));
  });
});

vi.mock("server-only",()=>({}));
