import { describe, expect, it } from "vitest";
import { ANSWER_INSTRUCTIONS, GENERAL_ANSWER_INSTRUCTIONS, answerFromPassages } from "@/lib/ask/compose";

const passage = (n: number, content: string) => ({ n, passageId: n, slug: `s${n}`, title: `Title ${n}`, parentTitle: n === 1 ? "Course" : null, heading: "", content, sourceUrl: null });

describe("Ask always answers", () => {
  it("tells the writer to answer every question and never to send a stock notice", () => {
    for (const text of [ANSWER_INSTRUCTIONS, GENERAL_ANSWER_INSTRUCTIONS]) {
      expect(text).toContain("Always answer the question");
      expect(text).toContain("Never reply that you cannot answer");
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
