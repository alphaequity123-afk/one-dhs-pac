import { describe, expect, it } from "vitest";
import { workforceProblems } from "../lib/workforce/validate";

describe("workforce import validation", () => {
  it("accepts explicitly agency-wide material", () => {
    expect(workforceProblems(["a"], { a: { competencies: ["leading-self"], written_for: [] } }, { a: [] })).toEqual([]);
  });
  it("distinguishes unreviewed areas from agency-wide material", () => {
    expect(workforceProblems(["a"], { a: { competencies: ["leading-self"], written_for: [] } }, {})).toEqual([expect.stringContaining("area review missing")]);
  });
  it("rejects missing and unknown mappings before an import", () => {
    const issues = workforceProblems(["a", "b"], { a: { competencies: ["not-a-competency"], written_for: ["not-a-family"] } }, { a: ["not-an-area"] });
    expect(issues).toHaveLength(4);
    expect(issues).toContain("b: missing competencies");
  });
});
