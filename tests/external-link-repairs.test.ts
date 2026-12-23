import { describe, expect, it } from "vitest";
import { SOURCE_REPAIRS, repairSourceLinks, repairedSourceUrl, repairResourceSources } from "../lib/kb/external-link-repairs";
import policy from "../data/editorial/external-link-repairs.json";
describe("reviewed external source repairs", () => {
  it("resolves every reviewed URL and retains destination fragments", () => {
    for (const entry of SOURCE_REPAIRS) expect(repairedSourceUrl(entry.from)).toBe(new URL(entry.to).href);
    expect(repairedSourceUrl("https://education.wayne.edu/chw/c3-competencies-checklist.pdf#checklist")).toContain("#checklist");
  });
  it("retires reviewed missing and owner-selected destinations", () => {
    for (const url of policy.unavailable) expect(repairedSourceUrl(url)).toBeNull();
    expect(repairedSourceUrl("https://example.org/unknown?q=1#here")).toBe("https://example.org/unknown?q=1#here");
  });
  it("retains historical attribution and surrounding sentences without a dead link", () => {
    const old = "https://www.kscmn.org/35th-anniversary";
    expect(repairSourceLinks(`See [anniversary announcement](${old}). Events continue.`)).toBe("See anniversary announcement. Events continue.");
    expect(repairSourceLinks(`Anniversary: ${old}. Events continue.`)).toBe("Anniversary: [historical source]. Events continue.");
  });
  it("does not mutate original records or unrelated text", () => {
    const original = {body:"Facts. https://archive.mpr.org/search.q=bosnian",source_url:"https://www.primewest.org/",title:"Approved title"};
    const repaired = repairResourceSources(original);
    expect(repaired.body).toBe("Facts. https://archive.mpr.org/search?q=bosnian");
    expect(repaired.source_url).toContain("/eligibility-benefits/programs");
    expect(original.body).toContain("search.q="); expect(repaired.title).toBe(original.title);
  });
});

describe("Culture Calendar source links", () => {
  it("serves the publisher's current address or the source name without a link, never a dead address", async () => {
    const { vi } = await import("vitest");
    vi.doMock("server-only", () => ({}));
    vi.doMock("@/lib/communities/briefs", () => ({ NATIVE_DEFERENCE_COMMUNITY_IDS: [], publishedCommunities: async () => [] }));
    const { CALENDAR_ENTRIES } = await import("../lib/communities/cultural-calendar");
    const links = CALENDAR_ENTRIES.flatMap(entry => [...entry.sources, ...entry.events.map(event => ({ title: event.name, href: event.href }))]);
    const hrefs = links.map(link => link.href).filter(Boolean).join("\n");
    for (const dead of ["archive.mpr.org/stories/2007/07/09/new-cambodian-buddhist-temple-opens-hampton", "mnstatefair.org/schedule/hmong-mn-day-at-dan-patch-park", "dish-events/old-town-mankato-day-of-the-dead", "nass.usda.gov/Publications/Todays_Reports/reports/tuky0925.pdf"]) expect(hrefs).not.toContain(dead);
    expect(hrefs).toContain("https://www.mprnews.org/story/2007/07/08/temple");
    expect(hrefs).toContain("https://esmis.nal.usda.gov/sites/default/release-files/0g354f23n/m326p196b/cj82n825c/tuky0925.pdf");
    // The entries and the names of their sources stay; only the address that no longer answers is gone.
    expect(links.filter(link => link.title === "Hmong MN Day at Dan Patch Park, Minnesota State Fair").map(link => link.href)).toEqual([null]);
    expect(links.filter(link => /Minnesota State (University, )?Mankato/.test(link.title) && link.href === null).length).toBeGreaterThanOrEqual(2);
    expect(links.filter(link => link.title === "Old Town Mankato Day of the Dead").map(link => link.href)).toEqual([null]);
    for (const entry of policy.redirects) expect(hrefs).not.toContain(`${entry.from}\n`);
  });
});
