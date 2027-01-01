import {describe,it,expect,vi} from "vitest";
vi.mock("server-only",()=>({}));
vi.mock("@/lib/db",()=>({databaseConfigured:()=>true,sql:()=>Object.assign(async()=>[],{unsafe:async()=>[]})}));
vi.mock("@/lib/ask/openai",()=>({aiConfigured:()=>false,embed:vi.fn(),MODELS:{answer:()=>"test",rerank:()=>"test"},respond:vi.fn(),respondStream:vi.fn()}));
import {GET} from "@/app/api/search/route";
import {ask} from "@/lib/ask/ask";
import {askCitationHref} from "@/lib/ask/citation-href";
import {pathways} from "@/lib/ask/pathways";
import {evidence,metricEvidence,sourcePath} from "@/lib/program/evidence";
import {retrieve} from "@/lib/ask/retrieve";
describe("Statewide data for DHS decisions",()=>{
 it("links each area and resolves each source in Ask, citation links and Search",async()=>{
  expect(new Set(evidence.flatMap(e=>e.programs))).toEqual(new Set(pathways.map(x=>x.id)));
  for(const r of evidence){
   const p=(await retrieve(r.title,{semantic:false})).passages[0];
   expect(p?.sourceUrl,r.title).toBe(r.url);
   expect(askCitationHref(p),r.title).toBe(sourcePath(r.id));
   const list=(await (await GET(new Request("http://localhost/api/search?q="+encodeURIComponent(r.title)))).json()).results;
   expect(list[0]?.href,r.title).toBe(sourcePath(r.id));
   expect(new URL(r.url).protocol).toEqual("https:");
  }
 },90000);
 it("keeps the actual question and cautions visible without paid services",async()=>{
  for(const [key,title] of [["LTTS dashboard","LTSS demographic"],["Which dashboard tracks employee retention?","Enterprise Retention"],["Minnesota State Demographic Center data","Minnesota population"],["MnDOT dashboard","Transportation performance"],["DHS disparities dashboard","DHS Disparities Dashboard"],["DEED dashboard","Quarterly Employment Demographics data tool"]]){
   const r=metricEvidence(key)[0];expect(r?.title,key).toContain(title);
   const a=await ask(key,[],undefined,{family:"managers"});
   expect(a.answer,key+" "+a.answer.slice(0,140)).toContain(evidence.find(x=>x.title===r.title)!.limit);
  }
 },45000)
});
