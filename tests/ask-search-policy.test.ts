import { describe, expect, it } from "vitest";
import { shouldSearchWeb } from "../lib/ask/search-policy";
describe("external research routing", () => {
 it("does not attribute fictional arithmetic to web pages", () => expect(shouldSearchWeb("A fictional course has 30 completions out of 40. Calculate the rate.")).toBe(false));
 it("still verifies external facts in a hypothetical case", () => expect(shouldSearchWeb("For a hypothetical case, verify current rules.")).toBe(true));
 it("uses original research directly for interpretation", () => expect(shouldSearchWeb("Explain management ethnic representativeness in Garcia 2026")).toBe(false));
 it("still checks current requirements when a page is open", () => expect(shouldSearchWeb("What are the current eligibility rules?",{pagePath:"/learn"})).toBe(true));
 it("honors requests to compare outside research", () => expect(shouldSearchWeb("Compare recent studies on racioethnic equity")).toBe(true));
 it("does not send a document analysis to web search", () => expect(shouldSearchWeb("Summarize this document",{attachment:true})).toBe(false));
 it("uses page context directly for a reflection", () => expect(shouldSearchWeb("Help me reflect on this lesson",{pagePath:"/r/example"})).toBe(false));
 it("keeps research available for a broader question", () => expect(shouldSearchWeb("What evidence supports accessible meetings?")).toBe(true));
});

it("uses simulator context without an unnecessary outside search", () => expect(shouldSearchWeb("Suggest two plausible explanations", {pagePath:"/culture-navigator"})).toBe(false));
it("can still verify current evidence from the simulator", () => expect(shouldSearchWeb("Verify current guidance", {pagePath:"/culture-navigator"})).toBe(true));
