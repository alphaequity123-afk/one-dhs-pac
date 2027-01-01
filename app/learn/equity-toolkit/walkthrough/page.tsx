import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { currentUnit } from "@/lib/unit";
import { examples, prompts, areas } from "@/lib/equity-toolkit/decision-guide";
import { GuidedReview, type GuideQuestion } from "@/components/equity-toolkit/guided-review";
import { cases, roleCases } from "@/components/equity-toolkit/cases";
import { roles } from "@/components/equity-toolkit/teaching";
import { Proposal } from "@/components/equity-toolkit/proposal";
import "./review.css";

export const metadata = { title:"Work through an equity analysis",description:"Practice applying the DHS Equity Analysis Toolkit to a decision in your work." };
type Instrument={preparation:GuideQuestion[];stages:{questions:GuideQuestion[]}[]};
export default async function Page({searchParams}:{searchParams:Promise<{case?:string;role?:string;mode?:string;lesson?:string}>}){
 const query=await searchParams;
 const role=roles.find(r=>r.id===query.role);
 const item=cases.find(c=>c.id===query.case)??cases[0];
 const family=role&&roleCases[role.id].includes(item.id)?role.id:"";
 const original=await readFile(join(process.cwd(),"public/equity-toolkit-player/course-data.js"),"utf8");
 const source=JSON.parse(original.trim().replace(/^window\.COURSE\s*=\s*/,"").replace(/;$/,"")) as {full:Instrument;scan:Instrument};
 const read=(q:GuideQuestion)=>({id:q.id,prompt:q.prompt,help:q.help||""});
 const list=(v:Instrument)=>[v.preparation.map(read),...v.stages.map(s=>s.questions.map(read))];
 if(query.case==="home-access"){
   const number=Number(query.lesson);
   const initial=Number.isInteger(number)&&number>=1&&number<=14?number:1;
   return <Proposal key={initial+"-"+role?.id} role={role?.id??""} initial={initial} questions={list(source.full).flat()}/>;
 }
 const example=examples.find(e=>e.id===item.example)!;
 return <GuidedReview key={item.id+"-"+family+"-"+query.mode} family={family} caseId={item.id} isScan={query.mode==="scan"}
   questions={{full:list(source.full),scan:list(source.scan)}} prompts={prompts(example)} area={areas.find(a=>a.id===item.area)!.label}
   related={example.course} dsd={currentUnit().id==="dsd"}/>;
}
