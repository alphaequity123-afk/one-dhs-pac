import { describe, expect, it } from "vitest";
import { occupationalContext, workFunctionSignals } from "@/lib/ask/occupational-context";
import familyProfiles from "@/data/workforce/functional-context.json";
import { ROLE_TERMS } from "@/lib/learning/paths";
import { answerInput } from "@/lib/ask/compose";
describe("cross-sector work context", () => {
 it("uses a comparison only when the specific occupation is named", () => {
  expect(occupationalContext("I am a management consultant")).toContain("Management consultant or management analyst");
  expect(occupationalContext("I am a Human Services Program Consultant")).toBe("");
  expect(occupationalContext("How can I help my team?")).toBe("");
 });
 it("labels the comparison as provisional, not a grant of authority", () => {
  const context=occupationalContext("A data analyst is reviewing a report");
  expect(context).toContain("https://www.onetonline.org/");
  expect(answerInput("A question", [], [], {occupationalContext: context})).toContain("not verified duties or authority");
 });
 it("provides tentative signals for all existing role and work terms without assigning identity", () => {
  for (const [id, terms] of Object.entries(ROLE_TERMS)) for (const term of terms) expect(workFunctionSignals(`What can help with ${term}?`)).toContain(familyProfiles[id as keyof typeof familyProfiles].functions);
  const signal=workFunctionSignals("A program consultant is reviewing guidance");
  expect(answerInput("A question", [], [], {functionSignals: signal})).toContain("not to infer who the person is");
  expect(workFunctionSignals("How should we prepare for a meeting?")).toBe("");
 });
});
