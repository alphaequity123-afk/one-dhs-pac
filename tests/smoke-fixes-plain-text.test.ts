import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { plainAnswerText } from "../lib/ask/answer-display";
import { speakable } from "../components/ask-speech";

describe("Copied and shared Ask answers", () => {
  it("carry no formatting syntax or citation marks", () => {
    const answer = "## First steps\n\n**Listen first:** ask what the person *prefers* [1].\n\n- Use _plain_ words [2, 3].\n* Check `understanding`\n\n1. Follow up.\n\n> Keep notes. See [the guide](https://example.org/guide).";
    expect(plainAnswerText(answer)).toBe("First steps\n\nListen first: ask what the person prefers.\n\n\u2022 Use plain words.\n\u2022 Check understanding\n\n1. Follow up.\n\nKeep notes. See the guide (https://example.org/guide).");
  });
  it("leave ordinary punctuation and names alone", () => {
    expect(plainAnswerText("Use the snake_case_name field; 2 * 3 * 4 is 24.")).toBe("Use the snake_case_name field; 2 * 3 * 4 is 24.");
  });
  it("are built from the plain text, with source titles as they read on the page", () => {
    const form = readFileSync(new URL("../components/ask-form.tsx", import.meta.url), "utf8");
    const at = form.indexOf("function answerAsText(");
    const body = form.slice(at, form.indexOf("\n  }\n", at));
    expect(body).toContain("plainAnswerText(turn.answer)");
    expect(body).toContain('c.title.replace(/^(?:Web|Research):\\s*/, "")');
  });
});

describe("Text sent to the voice", () => {
  it("has no stray space before punctuation where a citation mark was removed", () => {
    expect(speakable("Ask about a culture [1]. Then listen [2, 3], and adapt.")).toBe("Ask about a culture. Then listen, and adapt.");
  });
});
