import { expect, it } from "vitest";
import { responseShape, retrievalQuestion } from "../lib/ask/response-shape";
import { JOB_FAMILY_IDS, MATRIX } from "../lib/workforce/matrix";
import { parseFamily } from "../lib/workforce/family";
import { matchingFamilies } from "../lib/learning/paths";
it("supports the eleventh family in selection, discovery and accessible-technology priorities", () => {
 expect(JOB_FAMILY_IDS).toHaveLength(11);
 expect(parseFamily("technology-partners")).toBe("technology-partners");
 expect(matchingFamilies("MNIT").map(f=>f.id)).toContain("technology-partners");
 expect(MATRIX["technology-partners"]["digital-access"]).toBe("deep");
});
it("preserves follow-ups but does not concatenate unrelated or explicitly changed topics",()=>{
 expect(retrievalQuestion("How would that work?", "Plan a staff listening session")).toContain("listening");
 expect(retrievalQuestion("Explain spreadsheet pivot tables", "Plan a staff listening session")).not.toContain("listening");
 expect(retrievalQuestion("New topic: what is it like to use a screen reader?", "Formal policy approval")).not.toContain("approval");
});
it("allows depth and honors explicit brevity without using role as a length gate",()=>{
 expect(responseShape("Give me a detailed implementation plan").detailed).toBe(true);
 expect(responseShape("Briefly explain this in one sentence").detailed).toBe(false);
 expect(responseShape("Where is Amplify Equity?").guidance).toContain("one short paragraph");
});
