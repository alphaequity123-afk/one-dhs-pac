import {describe,it,expect,vi} from "vitest";
import {existsSync} from "node:fs";
vi.mock("server-only",()=>({}));
vi.mock("@/lib/db",()=>({databaseConfigured:()=>true,sql:()=>Object.assign(async()=>[],{unsafe:async()=>[]})}));
vi.mock("@/lib/ask/openai",()=>({aiConfigured:()=>false,embed:vi.fn(),MODELS:{answer:()=>"test",rerank:()=>"test"},respond:vi.fn(),respondStream:vi.fn()}));
import {GET} from "@/app/api/search/route";
import {ask} from "@/lib/ask/ask";
import {askCitationHref} from "@/lib/ask/citation-href";
import {pathways} from "@/lib/ask/pathways";
import {metricEvidence,evidence,sourcePath} from "@/lib/program/evidence";
import {ltssHref,peopleId,outcomesId,reviewsId,staffingId,ltssPages,staffingFile,counties,statewide,groups,tableau} from "@/lib/program/ltss";
const search=async(q:string)=>(await (await GET(new Request("http://localhost/api/search?q="+encodeURIComponent(q)))).json()).results[0]?.href;
describe("LTSS evidence in service reviews",()=>{
 it("connects both published views, workforce and lead agency records to valid programs",()=>{
  const rows=evidence.filter(e=>ltssPages.includes(e.id));
  expect(rows).toHaveLength(4);
  for(const id of rows.flatMap(r=>r.programs))expect(pathways.some(p=>p.id===id),id).toBe(true);
  expect(tableau(peopleId)).toContain("LTSSDemographicDashboards/HomePage");
  expect(tableau(outcomesId)).toContain("LTSSPerformanceMeasures/HomePage");
  expect(existsSync("public"+staffingFile)).toBe(true);
  expect(statewide.total).toEqual([124309,135724]);
  expect(statewide.rates[0]).toEqual([88.12,90.86]);
  expect(metricEvidence("What is the eligibility rule for HCBS disability waivers?")).toEqual([]);
  expect(metricEvidence("What did the aging survey report on preferred language?")[0].slug).toContain("agency-aging-topic");
 });
 it("names the period and population and opens the correct local evidence from Search and Ask",async()=>{
  for(const [q,id,value] of [
   ["LTTS dashboard",peopleId,"135,724"],["LTSS demographics by language",peopleId,"5,361"],
   ["LTSS performance for older adults",outcomesId,"79.53%"],
   ["What share of LTSS recipients received HCBS statewide?",outcomesId,"90.86%"],
   ["HCBS lead agency review timelines",reviewsId,"72%"],
   ["LTSS staffing shortages and delays starting services",staffingId,"30 respondents"]
  ]){
   const result=await ask(q,[],undefined,{family:"managers"});
   expect(result.answer,q).toContain(value);
   expect(result.citations.map(c=>askCitationHref(c)),q).toContain(sourcePath(id));
   expect(await search(q),q).toBe(sourcePath(id));
  }
 },45000);
 it("preserves all five county comparisons across Ask and Search",async()=>{
  for(const c of counties){
   const q="How many LTSS recipients did "+c.name+" County have in the January snapshots?";
   const link=ltssHref(peopleId,c.key)+"#comparison";
   expect(await search(q),q).toBe(link);
   const answer=await ask(q,[],undefined,{family:"managers"});
   expect(answer.answer,q).toContain(c.total[1].toLocaleString("en-US"));
   expect(askCitationHref(answer.citations[0])).toBe(link);
   for(const [i,group] of groups.entries()){
    const question="What share of "+group.toLowerCase()+" received HCBS in "+c.name+" County in FY 2024?";
    const p=metricEvidence(question)[0];
    expect(p.content,question).toContain(c.rates[i][1].toFixed(2)+"%");
    expect(askCitationHref(p)).toBe(ltssHref(outcomesId,c.key,i)+"#comparison");
    expect(await search(question),question).toBe(askCitationHref(p));
   }
  }
 },60000);
});

