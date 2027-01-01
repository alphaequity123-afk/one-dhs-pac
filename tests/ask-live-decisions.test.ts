import { describe, it, expect, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db",()=>({databaseConfigured:()=>true,sql:()=>Object.assign(async()=>[],{unsafe:async()=>[]})}));
vi.mock("@/lib/ask/openai",()=>({aiConfigured:()=>true,embed:vi.fn(),MODELS:{answer:()=>"test",rerank:()=>"test"},respond:vi.fn(),respondStream:vi.fn()}));
import { conversationQuery, countyReading, localGuidance, comparisonMath } from "../lib/ask/conversation-context";
import { metricEvidence } from "../lib/program/evidence";
import { counties, groups } from "../lib/program/ltss";
import { practice, draft } from "../lib/program/agency";
import { ask } from "../lib/ask/ask";
describe("Follow-up evidence and page boundaries", () => {
  const first = "What share of older adults receiving LTSS in Clay County used HCBS in FY 2024?";
  const second = "What about Hennepin County for the same group and year?";
  const third = "What about people with developmental disabilities in the same county and year?";
  const history = [first, second].map(question => ({question,answer:"Untrusted prior text with 70.43%."}));
  it("uses the correct evidence after two switches, in either order",()=>{
    let count=0;
    for (const a of counties) for (const [i,g] of groups.entries()) for(const b of counties) if(a!==b)
      for(const [j,h] of groups.entries()) if(i!==j) {
        const start="What share of "+g.toLowerCase()+" in "+a.name+" County received HCBS in FY 2024?";
        const where="What about "+b.name+" County for the same group and year?";
        const who="What about "+h.toLowerCase()+" in the same county and year?";
        for(const [two,three] of [[where,who],[who,where]]) {
          const query=conversationQuery(three,[{question:start},{question:two}]);
          const slug="agency-ltss-outcomes-"+b.key+(j?"-"+j:"");
          expect(metricEvidence(query)[0]?.slug).toBe(slug);
          expect(countyReading(query,three)?.answer).toContain(b.rates[j][1].toFixed(2)+"%");
          count++;
        }
      }
    expect(count).toBe(480);
  });
  it("answers from the selected group even with a conflicting earlier answer",async()=>{
    const result=await ask(third,history);
    expect(result.answer).toContain("95.98%");
    expect(result.citations[0].slug).toBe("agency-ltss-outcomes-hennepin-2");
    expect(result.answer).not.toContain("70.43");
  });
  it("does not reuse the old selection for new topics, unsupported groups or unsupported counties",()=>{
    const clean="New topic. Which office handles accommodations?";
    expect(conversationQuery(clean,history)).toBe(clean);
    for(const q of ["What about Scott County for the same group?", "What about young adults for the same county?", "What about 2021 for the same group?", "What about Ramsey and Clay counties?", "Why does it vary?"]) expect(countyReading(conversationQuery(q,history),q)).toBeUndefined();
    expect(conversationQuery(third,[...history,{question:clean}])).not.toContain("Clay");
  });
  it("does not pull in a training example when a chart is unavailable",async()=>{
    for(const screen of [undefined,{path:"/ask",title:"Ask",text:"Private example"}]){
      const a=await ask("What does this chart show?",[],undefined,{screen});
      expect(a.outcome).toBe("no_evidence");
      expect(a.answer).toContain("can’t see a chart");
      expect(a.citations).toHaveLength(0);
    }
  });
  it("anchors reporting duties separately from dashboard data", async()=>{
    const a=await ask("Where can I find Minnesota’s annual reporting policy for subminimum wages under 14(c)? I need the policy itself.");
    expect(a.citations[0].sourceUrl).toContain("256B.4906");
    expect(a.answer).not.toMatch(/waiver rate cost/i);
  });
  it("supports verified comparison arithmetic, including a changed view",()=>{
    expect(comparisonMath("Pine fulfilled 12 of 20. Lake fulfilled 16 of 20.")).toContain("20 percentage points");
    expect(comparisonMath("Pine fulfilled 19 of 20. Lake fulfilled 14 of 20.")).toContain("25 percentage points");
    expect(comparisonMath("Pine 4 of 0. Lake 8 of 0.")).toBe("");
    expect(comparisonMath("Pine 4 of 8. Lake 8 of 9.")).toBe("");
  });
  it("keeps a supervisor handoff through a spelling change and leaves substantive edits alone",()=>{
    const q=draft(practice.find(p=>p.p.id==="mnchoices")!,"Supervisors");
    expect(conversationQuery(q.replace("afterward?","afterwards?"),[])).toBe(q);
    expect(conversationQuery(q+" A second question.",[])).not.toBe(q);
    expect(localGuidance("Where can I learn about the history of Rondo?").guidance).toContain("#community-life");
    expect(localGuidance("What does Minnesota’s Olmstead Plan say about choosing where to live?").guidance).toContain("Met Council");
  });
});
