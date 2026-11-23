import { describe, expect, it } from "vitest";
import { ANSWER_INSTRUCTIONS, GENERAL_ANSWER_INSTRUCTIONS, splitFollowUps } from "../lib/ask/compose";

describe("Ask suggests questions to explore next", () => {
  it("asks for inferred, situation-specific next questions in both kinds of answer", () => {
    for (const rules of [ANSWER_INSTRUCTIONS, GENERAL_ANSWER_INSTRUCTIONS]) {
      expect(rules).toContain("Questions to explore next:");
      expect(rules).toContain("reasoning about the person's situation");
    }
  });
  it("takes the questions out of the answer and keeps up to three", () => {
    const { answer, followUps } = splitFollowUps("Start with the person's goals [1].\n\nQuestions to explore next:\n- How can I invite people with disabilities to review the draft?\n- What should I consider when choosing a meeting format? [2]\n- Who decides whether the timeline can change?\n- One more question that should be dropped?");
    expect(answer).toBe("Start with the person's goals [1].");
    expect(followUps).toEqual(["How can I invite people with disabilities to review the draft?", "What should I consider when choosing a meeting format?", "Who decides whether the timeline can change?"]);
  });
  it("handles a bold heading and numbered items, and leaves an answer without suggestions untouched", () => {
    expect(splitFollowUps("Answer.\n**Questions to explore next:**\n1. How do I start this conversation with my team?").followUps).toEqual(["How do I start this conversation with my team?"]);
    expect(splitFollowUps("Just an answer.")).toEqual({ answer: "Just an answer.", followUps: [] });
  });
});
