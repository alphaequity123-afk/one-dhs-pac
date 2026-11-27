import { describe, expect, it } from "vitest";
import { repairSourceLinks, repairedSourceUrl, repairResourceSources } from "../lib/kb/external-link-repairs";
import policy from "../data/editorial/external-link-repairs.json";
describe("reviewed external source repairs", () => {
  it("resolves every reviewed URL and retains destination fragments", () => {
    for (const entry of policy.redirects) expect(repairedSourceUrl(entry.from)).toBe(new URL(entry.to).href);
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
