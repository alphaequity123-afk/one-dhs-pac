import { describe, expect, it } from "vitest";
import { ANSWER_INSTRUCTIONS, GENERAL_ANSWER_INSTRUCTIONS } from "@/lib/ask/compose";
describe("staff-facing Ask purpose", () => {
  for (const instructions of [ANSWER_INSTRUCTIONS, GENERAL_ANSWER_INSTRUCTIONS]) {
    it("supports relevant cultural application without assigning a person's orientation", () => {
      expect(instructions).toMatch(/examine assumptions, seek the perspectives of people affected/i);
      expect(instructions).toMatch(/without diagnosing, scoring, or assigning an intercultural orientation/i);
      expect(instructions).toMatch(/do not equate a completed activity with a change in culture/i);
      expect(instructions).toMatch(/or force an unrelated cultural lesson/i);
    });
  }
});
