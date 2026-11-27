import { afterEach, describe, expect, it, vi } from "vitest";
import { workplaceEvidence, workplaceResource } from "../lib/workplace/evidence";
describe("Workplace source context", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("provides citable, tagged program guidance without inventing a schedule", () => {
    vi.stubEnv("PAC_UNIT", "dsd");
    const [hit] = workplaceEvidence("How can I take part in Amplify Equity?");
    expect(hit.heading).toContain("all staff");
    expect(hit.heading).toContain("employee-voice");
    expect(hit.sourceUrl).toMatch(/\/one-dsd\/amplify$/);
    expect(workplaceResource(hit.slug)?.body).toBe(hit.content);
    expect(hit.content).toContain("confirmed arrangements");
  });
  it("does not inject local program guidance into unrelated questions or agency scope", () => {
    vi.stubEnv("PAC_UNIT", "dsd");
    expect(workplaceEvidence("How do I calculate a budget variance?")).toEqual([]);
    vi.stubEnv("PAC_UNIT", "dhs");
    expect(workplaceEvidence("One DSD Workplace")[0].slug).toBe("dsd-workplace-overview");
    expect(workplaceEvidence("staff listening session")).toEqual([]);
  });
});
