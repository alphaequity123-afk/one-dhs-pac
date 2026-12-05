import { beforeEach, describe, expect, it, vi } from "vitest";
// One DHS behaviour: One DSD sends its own /areas/dsd to Begin with equity instead.
beforeEach(() => { vi.stubEnv("PAC_UNIT", "dhs"); });
import { AREAS } from "../lib/workforce/areas";
import { LEGACY_DOMAIN_AREAS, legacyDomainDestination } from "../lib/workforce/legacy-domains";
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NOT_FOUND"); }, permanentRedirect: (href: string) => { throw new Error(`REDIRECT:${href}`); } }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/db", () => ({ databaseConfigured: () => false }));
vi.mock("@/lib/workforce/resources", () => ({ areaCollections: async () => [], areaResources: async () => [] }));
import AreaPage from "../app/areas/[id]/page";

describe("cached legacy domain bookmarks in the agency namespace", () => {
  it.each(Object.entries(LEGACY_DOMAIN_AREAS))("redirects %s with query context even without a database", async (id, area) => {
    expect(AREAS.some(current => current.id === id)).toBe(false);
    const target = `/areas/work/${area}?learningPath=support-team&family=supervisors&tag=one&tag=two`;
    const query = { learningPath: "support-team", family: "supervisors", tag: ["one", "two"] };
    expect(legacyDomainDestination(id, query)).toBe(target);
    await expect(AreaPage({ params: Promise.resolve({ id }), searchParams: Promise.resolve(query) })).rejects.toThrow(`REDIRECT:${target}`);
    expect(legacyDomainDestination(area)).toBeUndefined();
  });
  it("keeps valid agency area IDs out of the compatibility map", async () => {
    for (const area of AREAS) {
      expect(legacyDomainDestination(area.id)).toBeUndefined();
      await expect(AreaPage({ params: Promise.resolve({ id: area.id }) })).resolves.toBeTruthy();
    }
  });
  it("retains not-found behavior for unknown IDs rather than redirecting them", async () => {
    for (const id of ["unknown", "__proto__", "constructor"])
      await expect(AreaPage({ params: Promise.resolve({ id }) })).rejects.toThrow("NOT_FOUND");
  });
});
