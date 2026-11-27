import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const mocks = vi.hoisted(() => ({ configured: vi.fn(), courses: vi.fn() }));
vi.mock("@/lib/db", () => ({ databaseConfigured: mocks.configured }));
vi.mock("@/lib/workplace/resources", () => ({ workplaceResources: mocks.courses }));
import WorkplacePage from "../app/one-dsd/workplace/page";

describe("Workplace discovery", () => {
  afterEach(() => vi.unstubAllEnvs());
  beforeEach(() => { vi.stubEnv("PAC_UNIT", "dsd"); mocks.configured.mockReturnValue(true); mocks.courses.mockReset(); });
  it("uses the shared catalog title and excludes resources the catalog did not return", async () => {
    mocks.courses.mockResolvedValue([{ slug: "dc-t12-psychological-safety-for-team-members", title: "Current shared catalog title" }]);
    const html = renderToStaticMarkup(await WorkplacePage());
    expect(html).toContain("Current shared catalog title");
    expect(html).toContain('href="/r/dc-t12-psychological-safety-for-team-members"');
    expect(html).not.toContain('href="/r/dc-t13-creating-psychological-safety-as-a-leader"');
    expect(html).toContain('href="/one-dsd/amplify"');
    expect(html).toContain('href="/one-dsd/team"');
    expect(mocks.courses).toHaveBeenCalledTimes(1);
  });
  it("keeps participation routes usable when catalog retrieval fails", async () => {
    mocks.courses.mockRejectedValue(new Error("database unavailable"));
    const html = renderToStaticMarkup(await WorkplacePage());
    expect(html).toContain("learning catalog is temporarily unavailable");
    expect(html).toContain('href="/one-dsd/amplify"');
    expect(html).not.toContain('href="/r/dc-t');
    expect(html).toContain('href="/r/dsd-workplace-listening"');
  });
  it("keeps the DHS hub native while identifying division participation routes", async () => {
    vi.stubEnv("PAC_UNIT", "dhs");
    mocks.courses.mockResolvedValue([]);
    const html = renderToStaticMarkup(await WorkplacePage());
    expect(html).toContain('href="/areas/dsd"');
    expect(html).toContain('href="/one-dsd/workplace/project-practice"');
    expect(html).toContain('href="https://dsd-web-production-3080eb48.up.railway.app/one-dsd/amplify"');
    expect(html).toContain("part of DHS");
    expect(html).not.toContain('href="/one-dsd/amplify"');
  });

});
