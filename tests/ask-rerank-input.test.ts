import { describe, expect, it } from "vitest";
import { parseRerank, rerankInput } from "@/lib/ask/compose";

describe("rerank input", () => {
  it("names JSON in the input, as the Responses API requires for json_object output", () => {
    const input = rerankInput("How do I say no?", [{ id: 7, title: "Boundaries", content: "Say no clearly." }]);
    expect(input.toLowerCase()).toContain("json");
    expect(input).toContain("id 7 | Boundaries");
  });

  it("parses scores and clamps them to 0-3", () => {
    const scores = parseRerank('{"scores": {"7": 3, "9": 5, "11": -1}}');
    expect(scores.get(7)).toBe(3);
    expect(scores.get(9)).toBe(3);
    expect(scores.get(11)).toBe(0);
  });
});
