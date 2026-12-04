import { describe, expect, it } from "vitest";
import { withoutInlineCitations } from "../lib/ask/answer-display";
describe("Ask source-free reading and copy text", () => {
 it("removes individual, adjacent and grouped markers without changing steps or ordinary brackets", () => {
  expect(withoutInlineCitations("1. Ask first [1][2].\n2. Check [2, 6; 8]. Keep [draft].")).toBe("1. Ask first.\n2. Check. Keep [draft].");
 });
 it("preserves research terms and emphasis", () => {
  expect(withoutInlineCitations("**Signaling** [1]: people notice what leaders do.")).toBe("**Signaling**: people notice what leaders do.");
 });
});
