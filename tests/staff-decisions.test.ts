import {describe,it,expect,vi} from "vitest";
vi.mock("server-only",()=>({}));
vi.mock("@/lib/db",()=>({databaseConfigured:()=>true,sql:()=>Object.assign(async()=>[],{unsafe:async()=>[]})}));
vi.mock("@/lib/ask/openai",()=>({aiConfigured:()=>false,embed:vi.fn(),MODELS:{answer:()=>"test",rerank:()=>"test"},respond:vi.fn(),respondStream:vi.fn()}));
import {decisionMatch,decisionEvidence,decisionUrl,decisions,roleActions} from '@/lib/program/action';
import {pathways,pathwayEvidence} from "@/lib/ask/pathways";
import {askCitationHref} from "@/lib/ask/citation-href";
import {ask} from "@/lib/ask/ask";
import {JOB_FAMILIES} from "@/lib/workforce/matrix";
import {AREAS} from "@/lib/workforce/areas";
import programs from "@/data/olmstead/operations.json";
import commitments from "@/data/olmstead/decisions.json";
import {fieldEvidence} from "@/lib/ask/staff-index";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {answerFromPassages} from "@/lib/ask/compose";
describe("What changes for the person",()=>{
 it("routes every program to real material and keeps suggested connections distinct from authority",()=>{
   expect(new Set(pathways.map(p=>p.areaId))).toEqual(new Set(AREAS.map(a=>a.id)));
   expect(pathways.length).toBe(87);
   for(const p of pathways){
     const r=pathwayEvidence(p.name).find(v=>v.slug===p.slug);
     expect(r,p.id).toBeTruthy();
     expect(askCitationHref(r!)).toContain("program="+p.id+"#program");
     expect(p.work?.detail).toBeTruthy(); expect(p.options.length).toBeGreaterThan(0);
     if(p.areaInferred)expect(r!.content).toContain("suggested learning connection");
   }
 });
 it("links every work situation to a service, a responsibility, a goal and a way to follow up",async()=>{
   expect(new Set(decisions.map(d=>d.goal)).size).toBe(6);
   expect(Object.keys(roleActions).sort()).toEqual(JOB_FAMILIES.map(f=>f.id).sort());
   for(const d of decisions){
    expect(d.programInfo?.id).toEqual(d.program);
    expect(programs.records.some(p=>p.id===d.work)).toBe(true);
    expect(commitments.some(p=>p.id===d.plan)).toBe(true);
    for(const f of JOB_FAMILIES){
     const row=decisionEvidence(d.title,f.id)[0];
     const handoff=decisionEvidence(d.title+" I work in "+f.title+". What can staff act on now?",f.id==="executive"?"admin-support":"executive")[0];
     expect(handoff.content).toContain(roleActions[f.id]);
     expect(row.content).toContain(roleActions[f.id]);
     expect(row.content).toContain(d.output);
     expect(row.content).toContain(d.follow);
     expect(askCitationHref(row)).toBe(decisionUrl(d.id));
    }
    const response=await ask(d.title);
    expect(response.answer,d.id).toContain(d.measure);
    expect(response.citations.map(c=>askCitationHref(c)),d.id).toContain(decisionUrl(d.id));
   }
 },30000);
 it("listens to the question and protects the role of the responsible office",async()=>{
  expect(decisionMatch("My waiver was approved but I am still waiting for a worker. What can we do?")?.id).toBe("start");
  for(const q of ["Who manages Medical Assistance?","When did Housing Stabilization Services end?","Who is the Tribal liaison?","What does the equity policy require?","Explain the budget","What is the rule on workforce retention?"])expect(decisionMatch(q),q).toBeUndefined();
  const a=await ask("Our waiver was approved and support has not started. What do we do?",[],undefined,{family:"data-research"});
  expect(a.answer).toContain("population");expect(a.answer).toContain("authorization");
 });
 it("keeps a relevant check and a way to report back in each program handoff",()=>{
   for(const p of pathways){
     const hit=pathwayEvidence("What decisions do staff make about "+p.name+"? Who is involved, and what evidence could show whether people receive the intended support?").find(x=>x.slug===p.slug);
     expect(hit?.content,p.id).toContain(p.work.metric);
     expect(hit?.content,p.id).toContain("report the decision back");
   }
 });
 it("checks the supplemental source and citation for every additional passage",()=>{
  const {docs}=JSON.parse(gunzipSync(readFileSync("data/search/staff-index.json.gz")).toString("utf8")) as {docs:string[][]};
  const missing=new Set<string>();
  for(const [slug,title,heading,content,kind] of docs){
   const url=askCitationHref({slug});
   if(!url||!url.startsWith("/")||/^\/(r|manage|journal|api|personal-settings|share|ask|dev)(\/|$)/.test(url)||!answerFromPassages([{n:1,slug,content,title,heading,parentTitle:null,passageId:-1,sourceUrl:null}]).citations.length)missing.add(title);
  }
  expect([...missing]).toEqual([]);
  expect(new Set(docs.filter(d=>d[4]==="Community course").map(d=>d[0])).size).toBeGreaterThanOrEqual(32);
  expect(new Set(docs.filter(d=>d[4]==="Disability conversation").map(d=>d[0])).size).toBe(32);
  expect(new Set(docs.filter(d=>d[4]==="Community connections").map(d=>d[0])).size).toBe(32);
  expect(fieldEvidence("Which Hmong disability conversation addresses family expectations?")[0].collection).toBe("Disability conversation");
 });
});
