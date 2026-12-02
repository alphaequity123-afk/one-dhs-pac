import { describe, expect, it } from "vitest";
import { dropUnsupportedSpecifics, specificsIn, type EvidencePassage } from "@/lib/ask/compose";

const passage = (n: number, content: string): EvidencePassage => ({ n, passageId: null, slug: `web-${n}`, title: "Web: mn.gov", parentTitle: null, heading: "", content, sourceUrl: "https://mn.gov/x" });
const paidLeave = passage(1, "Minnesota's Paid Family and Medical Leave program, which began on January 1, 2026, provides up to 12 weeks of medical leave and up to 12 weeks of family leave, up to 20 weeks total.");

describe("dates, amounts and percentages need a source", () => {
  it("reads dates, dollar amounts and percentages in one form", () => {
    expect([...specificsIn("On Jan. 12, 2026 it rose 3.99% to $11.87, then 1/1/2027.")]).toEqual(["date:1/12/2026", "date:1/1/2027", "num:11.87", "num:3.99"]);
  });
  it("takes out a date the cited source does not give and keeps the rest of the sentence", () => {
    const answer = "A worker may take up to 12 weeks of medical leave [1]. Benefits began being paid on **January 12, 2026**; the Minnesota Paid Leave program took effect January 1, 2026.[1]";
    const out = dropUnsupportedSpecifics(answer, [paidLeave]);
    expect(out.dropped).toBe(1);
    expect(out.text).toBe("A worker may take up to 12 weeks of medical leave [1]. The Minnesota Paid Leave program took effect January 1, 2026.[1]");
  });
  it("leaves a supported answer exactly as written", () => {
    const answer = "The minimum wage will be **$11.87** an hour on January 1, 2027 [1].\n\n- Training wage: $9.68 [1]";
    const wage = passage(1, "Effective January 1, 2027, the minimum wage will increase to $11.87 per hour. The training wage will rise to $9.68 per hour.");
    expect(dropUnsupportedSpecifics(answer, [wage])).toEqual({ text: answer, dropped: 0 });
  });
  it("checks a sentence without a citation against every source, and drops a remembered figure", () => {
    const poverty = passage(2, "The 2026 poverty guideline for one person is $15,960.");
    expect(dropUnsupportedSpecifics("For one person it is $15,960. For two it is $21,640.", [poverty]).text).toBe("For one person it is $15,960.");
  });
  it("says it could not confirm when nothing is left", () => {
    expect(dropUnsupportedSpecifics("It is $16,100 [1].", [passage(1, "No figures here.")]).text).toMatch(/could not confirm/);
  });
  it("lets the page the person is reading support what the answer says about it", () => {
    expect(dropUnsupportedSpecifics("The page says the deadline is March 3, 2027.", [], "Applications are due March 3, 2027.").dropped).toBe(0);
  });
});
