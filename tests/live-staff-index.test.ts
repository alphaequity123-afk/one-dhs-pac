import { describe,it,vi,expect } from "vitest";
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
vi.mock("server-only",()=>({}));
vi.mock("@/lib/ask/openai",()=>({ aiConfigured:()=>false, embed:vi.fn(), MODELS:{answer:()=>"test",rerank:()=>"test"},respond:vi.fn(),respondStream:vi.fn() }));
import {sql} from "@/lib/db";
import {ask} from "@/lib/ask/ask";
import {askCitationHref} from "@/lib/ask/citation-href";
import {pathways,pathwayEvidence} from "@/lib/ask/pathways";
import {staffNames,readStaffNames,fieldEvidence} from "@/lib/ask/staff-index";
import {answerFromPassages} from "@/lib/ask/compose";
import {retrieve,graphContext} from "@/lib/ask/retrieve";
import {practiceResource} from "@/lib/dsd-practice/resources";
import {getPublishedResource} from "@/lib/kb/resources";
import {AREAS} from "@/lib/workforce/areas";
import {decisions,roleActions} from "@/lib/program/action";
import {JOB_FAMILIES} from "@/lib/workforce/matrix";
const run=process.env.CHECK_PUBLIC_INDEX==="yes" && /^postgresql:\/\/postgres@127\.0\.0\.1:5547[1-3]\/postgres$/.test(process.env.DATABASE_URL||"");
const prompts=[
"What does the Indian Elder Desk do?",
"Our waiver was approved and support has not started. What do we do?", "Which teams should review our grant application if qualified organizations could not apply?",
"What is the status of Waiver Reimagine?", "List programs in the Aging and Disability Services Administration", "What are the DSD initiatives?",
"What is the role of the Behavioral Health Administration?", "Who manages Medical Assistance?", "What are the DHS administrations?",
"Who oversees refugee cash assistance?", "Which team deals with a fiscal note?", "Did Housing Stabilization Services end?",
"Who handles eligibility for TEFRA?", "What are the six ADSA equity goals?", "Describe the Olmstead assistive technology goal",
"What does the Hmong disability conversation say?", "What does the Hmong course say about Mai's calendar?", "What is the role of the Office of Inspector General?",
"What does the CLAS curriculum say about language assistance?", "How is equity analysis applied in the procurement example?", "Where can I find the leadership discussion kits?",
"How can I get an interpreter for a meeting?", "Aitkin County human services contact", "What is the One DSD Team?", "How do decisions about disability waivers connect to the work of DHS, ADSA and DSD?",
"How can I apply an equity analysis to a grant proposal?", "What does the African American and Black Minnesotans brief say about disability?", "What happened to Direct Care and Treatment?"
];
describe.skipIf(!run)("Staff discovery with a live local database and paid services disabled",()=>{
 it("serves a decision with actions, a follow-up measure and a working citation in both Ask response formats",async()=>{
   const {POST}=await import("@/app/api/ask/route");
   for(const accept of ["application/json","application/x-ndjson"]){
     const streamed=accept==="application/x-ndjson";
     const d=decisions[streamed?0:3];
     const question=prompts[streamed?1:2];
     const res=await POST(new Request("http://127.0.0.1/api/ask",{method:"POST",headers:{accept,"content-type":"application/json"},body:JSON.stringify({question})}));
     expect(res.status).toBe(200);
     const data=streamed?JSON.parse((await res.text()).trim().split("\n").at(-1)!):await res.json();
     if(streamed)expect(data.type).toBe("done");
     expect(data.answer).toContain(d.doNow);
     expect(data.answer).toContain(d.owner);
     expect(data.answer).toContain(d.measure);
     expect(data.answer).toContain(d.follow);
     expect(askCitationHref(data.citations[0])).toBe("/program/model?decision="+d.id+"#decision-use");
   }
 },60000);
 it("checks every publication and records end-to-end results",async()=>{
 const db=sql(),path=process.env.CHECK_OUTPUT!;
 writeFileSync(path+"-map.json",JSON.stringify(pathways.map(({work,...p})=>({...p,work:work.id,topic:work.title,metric:work.metric}))));
 const {catalog,docs}=JSON.parse(gunzipSync(readFileSync('data/search/staff-index.json.gz')).toString()) as {catalog:string[][];docs:string[][]};
 const names=new Set(catalog.map(t=>t[0])),problems:string[][]=[],named:string[]=[],pages:string[]=[],silent:string[]=[],hits:string[][]=[],families:Record<string,number>={};
 const badPrograms=pathways.filter(x=>!x.work||!x.options.length||!pathwayEvidence(x.name).some(a=>a.slug===x.slug)||!askCitationHref({slug:x.slug}).includes("program="+x.id)).map(x=>x.id);
 const local=pathways.flatMap(p=>p.resources).filter(k=>!names.has(k)&&!practiceResource(k));
 const broken=docs.filter(([slug])=>!askCitationHref({slug}).startsWith("/")||askCitationHref({slug}).startsWith("/r/"));
 for(const [slug,title,parent] of catalog){
  if(staffNames(title)[0]===slug||staffNames(parent+" "+title)[0]===slug)named.push(slug);
  else if(!staffNames("/r/"+slug).includes(slug))problems.push([slug,"route"]);
 }
 const have=new Map<string,string>();
 let pub=0;
 for(let i=0;i<catalog.length;i+=750){
  const rows=await readStaffNames(db,catalog.slice(i,i+750).map(r=>r[0]));
  for(const row of rows){
   const {slug,content}=row;pub++;names.delete(slug);
   if(!content||!askCitationHref(row))problems.push([slug,"blank"]);
   const answer=answerFromPassages([{...row,n:1}]);
   if(!answer.citations.length||!answer.text)silent.push(slug);
   const col=row.collection||"Other";
   families[col]=(families[col]||0)+1;
   if(!have.has(col)&&row.title.length>12&&named.includes(row.slug))have.set(col,row.slug);
   hits.push([slug,col,askCitationHref(row),named.includes(slug)?"title":"address",answer.citations.length?"yes":"no"]);
  }
 }
 for(const slug of have.values()){const rec=await getPublishedResource(slug);if(rec?.slug!==slug)problems.push([slug,"resource page"])}
 const samples=[];
 for(const [col,slug] of have.entries()){
  const q="/r/"+slug;
  const found=await retrieve(q,{semantic:false,limit:8});
  samples.push({col,slug,ok:found.passages.some(r=>r.slug===slug),top:found.passages[0]?.slug});
 }
 const tests=[];
 const handoffs=[];
 for(const [i,d] of decisions.entries()){
  const family=JOB_FAMILIES[i%JOB_FAMILIES.length];
  const question=d.title+" I work in "+family.title+". What can staff act on now, what needs a leadership decision and how can someone confirm what changed?";
  const a=await ask(question);
  handoffs.push({id:d.id,kind:"decision",question,action:a.answer.includes(roleActions[family.id]),check:a.answer.includes(d.measure),route:a.citations.some(x=>x.slug==="decision-use-"+d.id),citations:a.citations.map(x=>askCitationHref(x))});
 }
 for(const p of pathways){
  const question="What decisions do staff make about "+p.name+"? Who is involved, and what evidence could show whether people receive the intended support?";
  const a=await ask(question);
  handoffs.push({id:p.id,kind:"program",question,action:a.answer.includes(p.decisions[0]),check:a.answer.includes(p.work.metric),route:a.citations.some(x=>x.slug===p.slug),citations:a.citations.map(x=>askCitationHref(x))});
 }
 writeFileSync(path+"-handoffs.json",JSON.stringify(handoffs));
 for(const question of prompts){
  const t=Date.now();const answer=await ask(question);
  tests.push({question,elapsed:Date.now()-t,answer:answer.answer.slice(0,170),citations:answer.citations.map(v=>askCitationHref(v))});
 }
 for(const a of AREAS){const p=pathways.find(p=>p.areaId===a.id);if(!p)problems.push([a.id,"program"])}
 const summary={pub,missing:[...names],problems,named:named.length,blank:silent.length,badPrograms,local,broken:broken.length,families,samples,tests};
 writeFileSync(path+".json",JSON.stringify(summary));writeFileSync(path+"-titles.json",JSON.stringify({hits,silent}));
 expect(handoffs.filter(x=>!x.action||!x.route||!x.check).map(x=>x.id)).toEqual([]);
 expect(tests[0].citations[0]).toContain("program=indian-elder-desk");
 expect(tests[0].citations.join(" ")).not.toContain("community-indian");
 expect([...names]).toEqual([]);expect(problems).toEqual([]);expect(badPrograms).toEqual([]);expect(local).toEqual([]);expect(broken.length).toBe(0);
 expect(samples.filter(r=>!r.ok).map(r=>r.col)).toEqual([]);expect(tests.filter(t=>!t.citations.length).map(t=>t.question)).toEqual([]);expect(silent.length).toBe(0);
 },360000);
});
