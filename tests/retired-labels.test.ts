import { describe, expect, it } from "vitest";
import { withoutRetiredLabels } from "../lib/kb/retired-labels";

describe("retired leadership labels in imported text", () => {
  it("rewords the course sentences in the program's own terms", () => {
    expect(withoutRetiredLabels("Explain why, drawing on the State's Leading Self competency.")).toBe("Explain why, drawing on the State's leader competency on self-awareness and growth.");
    expect(withoutRetiredLabels("The guide places Leading Self first among the State's five leader competencies.")).toBe("The guide places self-awareness and growth first among the State's five leader competencies.");
    expect(withoutRetiredLabels("Supports lesson 2's Leading the Organization stages, plus the Leading Others item on norms.")).toBe("Supports lesson 2's direction-setting stages, plus the developing-people item on norms.");
    expect(withoutRetiredLabels("Its expert description for leading others adds disrupting norms.")).toBe("Its expert description for developing people adds disrupting norms.");
    expect(withoutRetiredLabels("Prompt\n\nLeading Self\n\nExplanation")).toBe("Prompt\n\nSelf-awareness and growth\n\nExplanation");
  });

  it("leaves other text untouched", () => {
    const text = "Leading a team well takes practice.";
    expect(withoutRetiredLabels(text)).toBe(text);
  });
});
