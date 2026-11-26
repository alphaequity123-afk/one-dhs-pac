import { describe, expect, it } from "vitest";
import { COMPETENCY_IDS, JOB_FAMILY_IDS, MATRIX, familyDepths } from "../lib/workforce/matrix";
import { familyFromCookieHeader, parseFamily } from "../lib/workforce/family";

describe("the job family by competency matrix", () => {
  it("has eleven families and eleven competencies, every cell filled", () => {
    expect(JOB_FAMILY_IDS).toHaveLength(11);
    expect(COMPETENCY_IDS).toHaveLength(11);
    for (const f of JOB_FAMILY_IDS) for (const c of COMPETENCY_IDS) expect(["deep", "practice", "awareness"]).toContain(MATRIX[f][c]);
  });
  it("matches the brief's cells", () => {
    // Spot checks from section 6 of the brief.
    expect(MATRIX.executive["tribes-community"]).toBe("deep");
    expect(MATRIX.executive["digital-access"]).toBe("awareness");
    expect(MATRIX.supervisors["leading-others"]).toBe("deep");
    expect(MATRIX["eligibility-public"]["language-access"]).toBe("deep");
    expect(MATRIX["eligibility-public"]["equity-analysis"]).toBe("awareness");
    expect(MATRIX["data-research"]["digital-access"]).toBe("deep");
    expect(MATRIX["admin-support"]["getting-work-done"]).toBe("deep");
    // The owner's change to the brief's grid (2026-11-15).
    expect(MATRIX["admin-support"]["language-access"]).toBe("deep");
    expect(MATRIX["admin-support"]["digital-access"]).toBe("practice");
  });
  it("puts Leading Self at practice for every family, so no one is ranked by rank", () => {
    for (const f of JOB_FAMILY_IDS) expect(MATRIX[f]["leading-self"]).toBe("practice");
  });
});

describe("a resource's depth for each family", () => {
  it("comes from its main competency", () => {
    const d = familyDepths(["language-access"]);
    expect(d["eligibility-public"]).toBe("deep");
    expect(d.executive).toBe("awareness");
  });
  it("a second competency lifts awareness to practice, never to deep", () => {
    const d = familyDepths(["digital-access", "tribes-community"]);
    expect(d.executive).toBe("practice");
    expect(familyDepths(["digital-access", "leading-self"]).executive).toBe("practice");
    expect(familyDepths(["leading-self", "leading-others"]).supervisors).toBe("practice");
  });
  it("is deep for a family the resource is written for", () => {
    expect(familyDepths(["leading-self"], ["supervisors"]).supervisors).toBe("deep");
    expect(familyDepths(["leading-self"], ["supervisors"]).managers).toBe("practice");
  });
  it("never puts a lookup entry first unless it is written for the family", () => {
    expect(familyDepths(["tribes-community"], [], { lookup: true }).executive).toBe("practice");
    expect(familyDepths(["tribes-community"], ["executive"], { lookup: true }).executive).toBe("deep");
  });
  it("needs a competency", () => {
    expect(() => familyDepths([])).toThrow();
  });
});

describe("the reader's job family", () => {
  it("accepts only known families", () => {
    expect(parseFamily("supervisors")).toBe("supervisors");
    expect(parseFamily("everyone")).toBeNull();
    expect(parseFamily(undefined)).toBeNull();
  });
  it("is read from the Cookie header", () => {
    expect(familyFromCookieHeader("reading-depth=brief; job-family=eligibility-public")).toBe("eligibility-public");
    expect(familyFromCookieHeader("job-family=nope")).toBeNull();
    expect(familyFromCookieHeader(null)).toBeNull();
  });
});
