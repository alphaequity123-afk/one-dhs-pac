import { describe, expect, it } from "vitest";
import { answerInput } from "@/lib/ask/compose";
import profiles from "@/data/workforce/functional-context.json";
import { JOB_FAMILY_IDS } from "@/lib/workforce/matrix";
describe("functional context for Ask", () => {
  it("covers each existing family and keeps authority conditional", () => {
    expect(Object.keys(profiles).sort()).toEqual([...JOB_FAMILY_IDS].sort());
    for (const profile of Object.values(profiles)) {
      const input = answerInput("A work question", [], [], { functionalContext: profile });
      expect(input).toContain("not a verified position description");
      expect(input).toContain("do not assume the person performs these duties or has authority");
      expect(input).toContain(profile.boundary);
    }
  });
  it("does not insert family context for an unselected family", () => {
    expect(answerInput("A work question", [])).not.toContain("General family context");
  });
});
