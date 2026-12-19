import { describe, expect, it } from "vitest";
import { checkDraft, reportText, rubric, type Track } from "../lib/document-review/review";
import { groups, ltssEvidence, places } from "../lib/document-review/ltss";

describe("review evidence", () => {
  it.each<Track>(["scan","full","policy","program"])("retains every question and rejects an unsupported finding for %s", track => {
    const question = rubric(track).questions[0];
    const rows = checkDraft(track,[{title:"Proposal",text:"Call weekdays."}],{answers:[{id:question.id,kind:"finding",source:"Proposal",quote:"Call on weekends",explanation:"There is weekend access.",action:"Approve.",principle:""}]});
    expect(rows).toHaveLength(rubric(track).questions.length);
    expect(rows.every(row=>row.kind === "Missing evidence")).toBe(true);
    const report = reportText(track, rows);
    expect(report).toContain("Ask the program owner or people affected");
    expect(report).not.toContain("Call on weekends");
    expect(report).not.toContain("Approve.");
  });
  it("keeps the kind of finding, original quote and specific advice in the review draft", () => {
    const id = rubric("scan").questions[0].id;
    const source = {title:"Example notice", text:"Call weekdays."};
    const rows = checkDraft("scan",[source],{answers:[{
      id,kind:"possible effect",source:source.title,quote:source.text,explanation:"Some callers may need another way to respond.",
      action:"Ask when a call would work.",principle:""
    }]});
    const report = reportText("scan",rows);
    expect(report).toContain("possible effect");
    expect(report).toContain("Example notice — “Call weekdays.”");
    expect(report).toContain("Ask when a call would work.");
    expect(report).not.toContain("Next step:");
  });
  it("keeps the two reporting periods and suppression distinct", () => {
    expect(ltssEvidence("27","black","comparison")?.text).toContain("July 2022");
    expect(ltssEvidence("27","black","services")?.text).toContain("24,612");
    expect(ltssEvidence("unknown","black","services")).toBeUndefined();
    const results = places.flatMap(p => groups.map(g => ltssEvidence(p.fips,g.id,"services")?.text || ""));
    expect(results.some(text => text.includes("Count suppressed."))).toBe(true);
  });
});
