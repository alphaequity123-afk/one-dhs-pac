import { describe, expect, it } from "vitest";
import { ANSWER_INSTRUCTIONS, GENERAL_ANSWER_INSTRUCTIONS, answerFromPassages } from "@/lib/ask/compose";

const passage = (n: number, content: string) => ({ n, passageId: n, slug: `s${n}`, title: `Title ${n}`, parentTitle: n === 1 ? "Course" : null, heading: "", content, sourceUrl: null });

describe("Ask always answers", () => {
  it("asks for useful guidance while making unsupported requirements and uncertainty clear", () => {
    for (const text of [ANSWER_INSTRUCTIONS, GENERAL_ANSWER_INSTRUCTIONS]) {
      expect(text).toMatch(/always respond .*helpfully/i);
      expect(text).toMatch(/say what remains uncertain/i);
      expect(text).toMatch(/never invent an answer or imply an unsupported requirement/i);
    }
    expect(ANSWER_INSTRUCTIONS).not.toContain("Use only the numbered passages");
  });

  it("answers from the library's own words, with sources, when nothing can be written", () => {
    const result = answerFromPassages([
      passage(1, "Arrange a qualified interpreter before the meeting starts. Confirm the language and any dialect with the person. short."),
      passage(2, "fragment without a sentence"),
    ]);
    expect(result.text).toBe("Course: Title 1. Arrange a qualified interpreter before the meeting starts. Confirm the language and any dialect with the person. [1]");
    expect(result.citations.map(c => c.n)).toEqual([1]);
  });
});
