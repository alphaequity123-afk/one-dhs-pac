import { describe, expect, it } from "vitest";
import { occupationalContext } from "@/lib/ask/occupational-context";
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
});
