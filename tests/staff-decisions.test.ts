import { describe, expect, it } from "vitest";
import { asksForProgramSource, programReading } from "../lib/ask/program-evidence";
import { decisions, PROGRAMS } from "../lib/staff-decisions";
import { decisionForQuestion, practiceRecommendation } from "../lib/ask/decision-guidance";
import { LEARNING_PATHS } from "../lib/learning/paths";
describe("staff decision comparison", () => {
  it("connects each walk-through to one existing learning path and a complete note", () => {
    for (const task of decisions) {
      expect(LEARNING_PATHS.some(path => path.id === task.path)).toBe(true);
      expect(task.labels).toHaveLength(task.steps.length);
      expect(decisionForQuestion("Review this draft", task.id)).toBe(task);
    }
  });
  it("gives policy and data staff different actions for the same case", () => {
    const task = decisionForQuestion("Should we add a required field?")!;
    expect(task.id).toBe("review-change");
    expect(practiceRecommendation(task,"policy-program","CADI")).toContain("governing instruction");
    expect(practiceRecommendation(task,"data-research","CADI")).toContain("denominator");
    expect(practiceRecommendation(task,null,"CADI")).toContain("confirm");
  });
  it("prefers an attributed reading naming the program and ignores accidental word fragments", () => {
    const p = { passageId: 1, title: "Guidance", parentTitle: null, content: "An example for CADI.", sourceUrl: "https://mn.gov/example" };
    expect(programReading("Community Access for Disability Inclusion Waiver (CADI)", [p])).toBe(p);
    expect(programReading("MA", [{ ...p, content: "mandate" }])).toBeUndefined();
    expect(programReading("CADI", [{ ...p, sourceUrl: null }])).toBeUndefined();
    expect(asksForProgramSource("What source can I check before revising a notice?")).toBe(true);
    expect(asksForProgramSource("Compare the two sources and propose a change.")).toBe(false);
  });
  it("keeps unrelated questions direct and separates the two sets of program suggestions", () => {
    expect(decisionForQuestion("Where are the books?", "unknown")).toBeUndefined();
    expect(PROGRAMS.dsd.some(x => x.includes("CADI"))).toBe(true);
    expect(PROGRAMS.dhs).toContain("MinnesotaCare");
  });
});
