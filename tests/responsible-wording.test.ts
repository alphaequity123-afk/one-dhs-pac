import { describe, expect, it } from "vitest";
import { responsibleWording } from "../lib/kb/responsible-wording";

describe("the person or area responsible", () => {
  it.each([
    ["Contact the appropriate office before you decide.", "Contact the person or area responsible before you decide."],
    ["The responsible office confirms the rule.", "The person or area responsible confirms the rule."],
    ["Ask the responsible offices.", "Ask the people or areas responsible."],
    ["Check with the appropriate ADSA office.", "Check with the person or area responsible in ADSA."],
    ["the responsible person or office", "the person or area responsible"],
    ["the designated Tribal relations office", "the person or area responsible for Tribal relations"],
  ])("%s", (before, after) => { expect(responsibleWording(before)).toBe(after); });

  it("leaves official names and unrelated sentences alone", () => {
    for (const text of ["The Office of the Legislative Auditor found a gap.", "Other state-designated offices and councils", "Staff have the right to an office that is accessible."]) expect(responsibleWording(text)).toBe(text);
  });
});
