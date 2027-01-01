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

describe("Library: a single search scope", () => {
  it("includes references by default and preserves collection and search in old links", async () => {
    const q = { collection: "minnesota-communities", q: "access" };
    const current = await render(q);
    expect(current).toContain('name="collection" value="minnesota-communities"');
    expect(current).toContain('value="access"');
    expect(current).toEqual(await render({ ...q, scope: "all" }));
    expect(mocks.searchLibrary).toHaveBeenCalledWith("access", "minnesota-communities", true);
    expect(current).not.toContain("Include program and policy references");
  });
  it("describes the full catalog without an ineffective switch", async () => {
    const html = await render({});
    expect(html).toContain("program information and policy references");
    expect(html).not.toContain("scope=all");
  });
});

describe("Library: a collection that does not exist", () => {
  it("says the collection could not be found instead of silently showing the Library home", async () => {
    const html = await render({ collection: "does-not-exist" });
    expect(html).toContain("That collection could not be found. It may have been renamed. You can choose a collection on this page or search the Library.");
    expect(html).toContain("Browse collections");
    expect(html).not.toContain("scope=all");
  });
  it("does not blame the excluded references once they are included", async () => {
    const html = await render({ collection: "does-not-exist", scope: "all" });
    expect(html).toContain("That collection could not be found. It may have been renamed. You can choose");
  });
  it("shows no such note for a collection that exists or when none was asked for", async () => {
    expect(await render({ collection: "minnesota-communities" })).not.toContain("could not be found");
    expect(await render({})).not.toContain("could not be found");
  });
});

vi.mock("server-only",()=>({}));
