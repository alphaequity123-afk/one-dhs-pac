import {describe,it,expect,vi} from "vitest";
vi.mock("server-only",()=>({}));
vi.mock("@/lib/db",()=>({databaseConfigured:()=>true,sql:()=>Object.assign(async()=>[],{unsafe:async()=>[]})}));
vi.mock("@/lib/ask/openai",()=>({aiConfigured:()=>false,embed:vi.fn(),MODELS:{answer:()=>"test",rerank:()=>"test"},respond:vi.fn(),respondStream:vi.fn()}));
import {GET} from "@/app/api/search/route";
import {ask} from "@/lib/ask/ask";
import {askCitationHref} from "@/lib/ask/citation-href";
import {pathways} from "@/lib/ask/pathways";
import {metricEvidence} from "@/lib/program/evidence";
import {matchingPages,topics,pageCount,reportFile,surveyPrograms,topicUrl} from "@/lib/program/aging-survey";
import {retrieve} from "@/lib/ask/retrieve";
describe("Comprehensive Aging Survey in program decisions",()=>{
 it("exposes the text and exact citation for every page",()=>{
  expect(pageCount).toBe(71);
  for(let n=1;n<=pageCount;n++){
    const item=metricEvidence("Comprehensive Aging Survey page "+n)[0];
    expect(askCitationHref(item)).toEqual(reportFile+"#page="+n);
    expect(item.sourceUrl).toContain("773208.pdf#page="+n);
  }
  expect(matchingPages("preferred language").map(p=>p.n)).toContain(69);
  expect(matchingPages("financial exploitation").map(p=>p.n)).toContain(68);
 });
 it("keeps operational connections and sends every topic through staff Search and retrieval",async()=>{
  expect(topics).toHaveLength(14);
  expect(surveyPrograms.filter(id=>!pathways.some(p=>p.id===id))).toEqual([]);
  for(const t of topics){
    const query="Comprehensive Aging Survey "+t.title;
    const p=(await retrieve(query,{semantic:false})).passages[0];
    expect(askCitationHref(p),query).toEqual(topicUrl(t.id));
    const results=(await (await GET(new Request("http://localhost/api/search?q="+encodeURIComponent(query)))).json()).results;
    expect(results[0]?.href,query).toEqual(topicUrl(t.id));
  }
 });
 it("keeps distinct populations and citations with no paid answer service",async()=>{
   for(const [q,part,id] of [["What did the aging survey find about preferred language?","81% to 65%","nci"],["What does the Comprehensive Aging Survey say about caregiving?","5,689","care"],["Older Minnesotans MAARC suspected maltreatment","56,554","maarc"],["Aging survey transportation","5,615","transport"]]){
    const result=await ask(q,[],undefined,{family:"managers"});
    expect(result.answer,q).toContain(part);
    expect(result.citations.map(x=>askCitationHref(x)),q).toContain(topicUrl(id));
   }
   expect(metricEvidence("What is the Elderly Waiver eligibility rule for older Minnesotans?").some(p=>p.slug.includes("agency-aging-"))).toBe(false);
 });
});
