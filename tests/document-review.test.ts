import { describe, expect, it } from "vitest";
import { checkDraft, rubric, type Track } from "../lib/document-review/review";
import { groups, ltssEvidence, places } from "../lib/document-review/ltss";

describe("review evidence", () => {
  it.each<Track>(["scan","full","policy","program"])("retains every question and rejects an unsupported finding for %s", track => {
    const question = rubric(track).questions[0];
    const rows = checkDraft(track,[{title:"Proposal",text:"Call weekdays."}],{answers:[{id:question.id,kind:"finding",source:"Proposal",quote:"Call on weekends",explanation:"There is weekend access.",action:"Approve.",principle:""}]});
    expect(rows).toHaveLength(rubric(track).questions.length);
    expect(rows.every(row=>row.kind === "Missing evidence")).toBe(true);
  });
  it("keeps the two reporting periods and suppression distinct", () => {
    expect(ltssEvidence("27","black","comparison")?.text).toContain("July 2022");
    expect(ltssEvidence("27","black","services")?.text).toContain("24,612");
    expect(ltssEvidence("unknown","black","services")).toBeUndefined();
    const results = places.flatMap(p => groups.map(g => ltssEvidence(p.fips,g.id,"services")?.text || ""));
    expect(results.some(text => text.includes("Count suppressed."))).toBe(true);
  });
});
