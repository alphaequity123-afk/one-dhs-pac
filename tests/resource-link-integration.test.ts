import { describe, expect, it, vi } from "vitest";
const fixture = vi.hoisted(() => ({ rows: [{ slug: "primewest", title: "PrimeWest", body: "Website: https://www.primewest.org", source_url: "https://www.primewest.org/" }] }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ sql: () => async () => fixture.rows }));
vi.mock("@/lib/ask/openai", () => ({ embed: vi.fn(), aiConfigured: () => false }));
vi.mock("../lib/kb/reindex", () => ({ reindexResource: vi.fn() }));
import { getPublishedResource, getResourceById } from "../lib/kb/resources";
describe("published resource link repair integration", () => {
  it("repairs the record used by the reading and download routes, leaving the editor original intact", async () => {
    const published = await getPublishedResource("primewest");
    expect(published?.body).toContain("https://www.primewest.org/eligibility-benefits/programs");
    expect(published?.source_url).toBe("https://www.primewest.org/eligibility-benefits/programs");
    expect((await getResourceById("original"))?.body).toBe("Website: https://www.primewest.org");
    expect(fixture.rows[0].source_url).toBe("https://www.primewest.org/");
  });
});
