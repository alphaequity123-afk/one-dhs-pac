import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  databaseConfigured: () => true,
  sql: () => Object.assign(async () => [], { unsafe: async()=>[] })
}));
vi.mock("@/lib/ask/openai", () => ({ aiConfigured: () => false, embed: vi.fn(), MODELS: { answer: () => "test", rerank: () => "test" }, respond: vi.fn(), respondStream: vi.fn() }));
import { ask } from "@/lib/ask/ask";
import { retrieve } from "@/lib/ask/retrieve";
import { askCitationHref } from "@/lib/ask/citation-href";
import { operationsEvidence } from "@/lib/olmstead/knowledge";
import { records, registry } from "@/data/olmstead/operations.json";
import decisions from "@/data/olmstead/decisions.json";
import plan from "@/data/olmstead/source.json";
import { shouldSearchWeb } from "@/lib/ask/search-policy";
import { operationsHref } from "@/lib/olmstead/href";
import { jobConnections,equityConnections,hcbsConnections,hubConnections } from "@/lib/olmstead/connections";
import { JOB_FAMILIES } from "@/lib/workforce/matrix";
const cases = [
 ["What does the Disability Services Division do?","dsd"],
 ["What does ADSA do?","adsa"],
 ["Who oversees refugee cash assistance?","rpo"],
 ["Who administers MinnesotaCare at DHS?","hca"],
 ["How is the Behavioral Health Administration involved?","bha"],
 ["What is HHSSA?","housing"],
 ["What is the DHS Office of Inspector General?","oig"],
 ["Which team deals with the fiscal note?","legislative"],
 ["Did Housing Stabilization Services end?","hss"],
 ["What happened to Direct Care and Treatment?","dct"],
 ["Where is MFIP now?","dcyf"],
 ["What is the current status of Waiver Reimagine?","reimagine"],
 ["Explain the MnCHOICES redesign working group","redesign"],
 ["What is the HCBS market rate study reporting date?","market"],
 ["When is the integrated community supports reform study due?","icsstudy"],
 ["What happened to disability grant cuts?","grantchanges"],
 ["What does MNIT do?","it"],
 ["What does the Office of Strategy and Solutions do?","leadership"],
 ["What does Minnesota Aging Pathways do?","mba"],
 ["What are the DHS administrations?","directions"],
 ["Who handles public guardianship?","guardianship"]
];
describe("Source-linked program guide",()=>{
  it.each(cases)("routes %s",async(q,id)=>{
    const slug="mn-work-"+id;
    const via=await retrieve(q,{semantic:false});
    expect(via.passages.slice(0,5).map(p=>p.slug)).toContain(slug);
    expect(askCitationHref({slug})).toBe("/dsd-operations?work="+id+"#work");
  });
  it("recovers every guide entry by name",()=>{
    const lost=records.filter(r=>!operationsEvidence(r.title).some(p=>p.slug==="mn-work-"+r.id)).map(r=>r.id);
    expect(lost).toEqual([]);
  });
  it("retains the correct edition and article when Ask opens from any reference",()=>{
    const lost=registry.filter(r=>operationsEvidence("What does Minnesota DHS do about "+r.title+" ("+[r.series,r.extra].filter(Boolean).join(", ")+")? Use the internal program guide, then verify the latest developments with external research from official sources. Separate current practice, pending changes and anything still unconfirmed.")[0]?.slug!=="mn-index-"+r.id);
    expect(lost.map(r=>r.id)).toEqual([]);
  },20000);
  it("includes related programs for an administration-wide inquiry",()=>{
    expect(operationsEvidence("List ADSA programs")[0].content).toContain("Elderly Waiver");
    expect(operationsEvidence("What are the DSD initiatives?")[0].content).toContain("MnCHOICES");
  });
  it("keeps each plan item reachable, including projects with the same number",()=>{
    expect(decisions.length).toBe(49);
    const lost=decisions.filter(r=>!operationsEvidence("Olmstead "+r.topic+" "+r.kind+" "+r.number+" "+r.official).some(p=>p.slug==="mn-plan-"+r.id)).map(r=>r.id);
    expect(lost).toEqual([]);
    expect(plan.source.length).toBe(148);
    expect(decisions.filter(d=>d.lead.includes("DHS")).length).toBe(21);
    expect(decisions.filter(d=>d.support.includes("DHS")).length).toBe(3);
    expect(JOB_FAMILIES.map(f=>f.id).sort()).toEqual(Object.keys(jobConnections).sort());
    for(const [id] of [...Object.values(jobConnections),...Object.values(hcbsConnections),...Object.values(hubConnections),...equityConnections])expect(decisions.some(d=>d.id===id)).toBe(true);
  });
  it("covers the date range with linked evidence and separates navigation from claims",()=>{
    expect(registry.filter(v=>v.series==="FY2028–29 activity book")).toHaveLength(45);
    expect(registry.filter(v=>v.extra.startsWith("Article 9:"))).toHaveLength(62);
    for(const r of registry){expect(r.link).toMatch(/^https:\/\//);expect(operationsHref("mn-index-"+r.id)).toContain(r.id)}
    expect(operationsEvidence("Minnesota chapter 121 article 9 section 56")[0].title).toMatch(/Market rate study/);
    expect(operationsEvidence("What is a good way to get feedback at work?")).toEqual([]);
    expect(operationsEvidence("How do I change my settings?")).toEqual([]);
    expect(shouldSearchWeb("Check the latest developments with external research from official sources about ADSA")).toBe(true);
  });
  it("returns a cited answer from local sources without paid generation",async()=>{
    for(const [q,pattern,href] of [
      ["When did Housing Stabilization Services end?",/October 31, 2025/,"/dsd-operations?work=hss"],
      ["Who oversees refugee cash assistance?",/Resettlement Programs Office/,"/dsd-operations?work=rpo"],
      ["What is the status of Waiver Reimagine?",/2033/,"/dsd-operations?work=reimagine"],
      ["What is Minnesota’s Olmstead Plan?",/27 measurable goals/,"/olmstead"]
    ] as const){
      const result=await ask(q);
      expect(result.answer,q).toMatch(pattern);
      expect(result.citations.some(c=>askCitationHref(c).startsWith(href)),q).toBe(true);
    }
  });
});
