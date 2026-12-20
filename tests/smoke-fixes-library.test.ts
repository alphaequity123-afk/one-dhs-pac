import { describe, expect, it, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
const mocks = vi.hoisted(() => ({ browse: vi.fn(), searchLibrary: vi.fn() }));
vi.mock("@/lib/db", () => ({ databaseConfigured: () => true, sql: () => async () => [{ id: "minnesota-communities", title: "Minnesota communities", count: 94 }] }));
vi.mock("@/lib/kb/resources", () => ({ browse: mocks.browse }));
vi.mock("@/lib/kb/library-search", () => ({ searchLibrary: mocks.searchLibrary }));
vi.mock("@/lib/kb/staff-visibility", () => ({ staffVisible: () => true }));
vi.mock("@/components/leadership-search-results", () => ({ LeadershipSearchResults: () => null }));
import LibraryPage from "../app/library/page";
const render = async (query: Record<string, string | string[]>) => renderToStaticMarkup(await LibraryPage({ searchParams: Promise.resolve(query) }));
beforeEach(() => {
  vi.clearAllMocks();
  mocks.browse.mockResolvedValue([{ id: "1", slug: "resource-1", title: "Resource 1", kind: "guide", tier: null, summary: "Guidance." }]);
  mocks.searchLibrary.mockResolvedValue([]);
});

describe("Library search with no match", () => {
  it("does not let meaning-based search fill the list when no passage contains any of the words", () => {
    const source = readFileSync(new URL("../lib/kb/library-search.ts", import.meta.url), "utf8");
    const semantics = source.slice(source.indexOf("semantics as ("), source.indexOf("scored as ("));
    expect(semantics).toContain("and exists (select 1 from keywords)");
  });
  it("says plainly that nothing matched and offers the next steps", async () => {
    const html = await render({ q: "zxqvkwjj" });
    expect(html).toContain("No Library resources matched “zxqvkwjj”");
    expect(html).not.toContain("Top matching resources");
    expect(html).toContain("Check the spelling, or try a broader topic, a work task or a program name.");
    expect(html).toContain('<a href="/ask?draft=zxqvkwjj">bring it to Ask</a>');
    expect(html).not.toContain('<ul class="list">');
  });
  it("offers a search of all collections when the search was limited to one", async () => {
    const html = await render({ q: "zxqvkwjj", collection: "minnesota-communities" });
    expect(html).toContain('<a href="/library?q=zxqvkwjj">Search across all collections</a>');
  });
});

describe("Library: including program and policy references", () => {
  it("keeps the selected collection", async () => {
    const html = await render({ collection: "minnesota-communities" });
    expect(html).toContain('<a href="/library?collection=minnesota-communities&amp;scope=all">Include program and policy references</a>');
  });
  it("keeps the collection and the search, in both directions", async () => {
    mocks.searchLibrary.mockResolvedValue([{ passageId: 1, resourceId: "one", slug: "one", title: "Meeting guidance", kind: "guide", content: "Useful guidance", tier: null }]);
    expect(await render({ collection: "minnesota-communities", q: "access", page: "3" })).toContain('<a href="/library?collection=minnesota-communities&amp;q=access&amp;scope=all">Include program and policy references</a>');
    expect(await render({ collection: "minnesota-communities", q: "access", scope: "all" })).toContain('<a href="/library?collection=minnesota-communities&amp;q=access">Show staff learning and practice</a>');
  });
  it("links to the plain Library address when nothing is selected", async () => {
    expect(await render({ scope: "all" })).toContain('<a href="/library">Show staff learning and practice</a>');
    expect(await render({})).toContain('<a href="/library?scope=all">Include program and policy references</a>');
  });
});
