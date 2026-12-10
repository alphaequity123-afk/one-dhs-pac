import { describe, expect, it } from "vitest";
import { understandingIntoActionAnswer } from "../lib/ask/understanding-into-action";
import { askCitationHref } from "../lib/ask/citation-href";

describe("questions about Understanding into Action", () => {
  it("answers a direct definition question with all seven principles and the source page", () => {
    const answer = understandingIntoActionAnswer("What is Understanding into Action?");
    for (const word of ["notice", "listen", "include", "explain", "adapt", "repair", "follow through"]) expect(answer?.toLowerCase()).toContain(word);
    expect(askCitationHref({ slug: "site-understanding-into-action" })).toBe("/understanding-into-action");
  });

  it("leaves applied questions for the normal answer workflow", () => {
    expect(understandingIntoActionAnswer("How can I use Understanding into Action with my team?")).toBeNull();
  });
});
