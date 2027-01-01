import {describe,it,expect,vi} from "vitest";
vi.mock("server-only",()=>({}));
vi.mock("@/lib/db",()=>({databaseConfigured:()=>true,sql:()=>Object.assign(async()=>[],{unsafe:async()=>[]})}));
vi.mock("@/lib/ask/openai",()=>({aiConfigured:()=>false,embed:vi.fn(),MODELS:{answer:()=>"test",rerank:()=>"test"},respond:vi.fn(),respondStream:vi.fn()}));
import {GET} from "@/app/api/search/route";
import {ask} from "@/lib/ask/ask";
import {askCitationHref} from "@/lib/ask/citation-href";
import {pathways} from "@/lib/ask/pathways";
import {metricEvidence,evidence} from "@/lib/program/evidence";
import {serviceUrl,serviceSteps,servicePrograms,annualTiming,assessmentId,serviceTopic} from "@/lib/program/mnchoices";
import {assessCounts,blankCounts,practiceCounts,totalWaiting,totalUnknown,ratio,difference,reviewNotes} from "@/lib/program/service-review";
const search=async(q:string)=>(await (await GET(new Request("http://localhost/api/search?q="+encodeURIComponent(q)))).json()).results[0]?.href;
describe("MnCHOICES access and delivery",()=>{
 it("keeps the timing population distinct and validates every program link",()=>{
  expect(annualTiming.map(row=>ratio(row.within,row.within+row.later))).toEqual(["56.7%","54.8%"]);
  expect(annualTiming.reduce((t,r)=>t+r.within+r.later,0)).toBe(56942);
  const row=evidence.find(e=>e.id===assessmentId)!;
  expect(new Set(row.programs)).toEqual(new Set(servicePrograms));
  expect(row.programs).toHaveLength(22);
  for(const id of row.programs)expect(pathways.some(p=>p.id===id),id).toBe(true);
  expect(metricEvidence("What are the eligibility rules for the CADI waiver?")).toEqual([]);
  expect(serviceTopic("mnchoices login")).toBeUndefined();
  expect(serviceTopic("hcbs lead agency review timelines")).toBeUndefined();
  expect(serviceTopic("mnchoices provider availability")).toBe("provider");
  expect(serviceTopic("hcbs services approved but never started")).toBe("delivery");
  expect(serviceTopic("mnchoices interpreter delays")).toBe("assessment");
 });
 it("returns each selected stage from Search and Ask, including external evidence and local citations",async()=>{
  const prompts=serviceSteps.map(s=>[s.question,s.id,s.lead]);
  for(const [q,id,value] of [...prompts,["MnCHOICES assessment completion dashboard","completion","19,762"],["HEARD II interviews","interviews","38 staff"],["MnCHOICES from request to service","compare","confirmed waits"],["MnCHOICES 20 working days","assessment","beginning an assessment"]]){
   expect(await search(q),q).toBe(serviceUrl(id));
   const result=await ask(q,[],undefined,{family:"managers"});
   expect(askCitationHref(result.citations[0]),q).toBe(serviceUrl(id));
   expect(result.answer,q).toContain(value);
   expect(metricEvidence(q)[0].sourceUrl).toMatch(/^https:/);
  }
 },60000);
 it("rejects blank, duplicate and inconsistent counts and keeps empty stages out of comparisons",()=>{
  const sample=practiceCounts()[0];
  expect(assessCounts(blankCounts()[0]).position).toBe(0);
  for(const bad of ["","-1","1.2","text","1e3","999999999"]){
   const data=[...sample];data[4]=bad;expect(assessCounts(data).position).toBe(4);
  }
  const tooMany=[...sample];tooMany[4]="184";expect(assessCounts(tooMany).error).toContain("only 184");
  const empty=assessCounts(["80",...Array(15).fill("0")]);
  expect(totalUnknown(empty)).toBe(80);
  expect(totalWaiting(empty)).toBe(0);
  expect(ratio(0,0)).toBe("No entries");
  expect(difference(empty.rows[0],empty.rows[4])).toBe("No comparison");
 });
 it("conserves requests and carries follow-up into the notes",()=>{
  const results=practiceCounts().map(assessCounts);
  for(const r of results){
   expect(r.error).toBe("");
   expect(totalWaiting(r)+totalUnknown(r)+r.rows[4].done+r.rows.reduce((s,x)=>s+x.other,0)).toBe(r.start);
  }
  expect(difference(results[0].rows[3],results[1].rows[3])).toBe("10.5 points higher");
  expect(reviewNotes(results,true,3)).toContain("Fictional example");
  expect(reviewNotes(results,true,3)).toContain("22.8 percentage points below");
  expect(reviewNotes(results.slice(0,1),false,4)).toContain("Program lead and service coordinator");
  expect(reviewNotes(results.slice(0,1),false,4)).not.toContain("Interpreter declined");
  expect(reviewNotes([assessCounts([])],false,0)).toBe("");
 });
});

