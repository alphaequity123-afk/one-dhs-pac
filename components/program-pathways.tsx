import { WorkQuestion } from "./agency-view";
import { reviewPoint, programQuestion } from "@/lib/ask/pathways";
import { decisions,decisionUrl } from "@/lib/program/action";
import Link from "next/link";
import { withoutSourceDates } from "@/lib/source-dates";
import { pathways } from "@/lib/ask/pathways";
import { seeCase } from "@/lib/olmstead/connections";
import goals from "@/data/equity-toolkit/equity-goals.json";
import titles from "@/data/search/learning-titles.json";

const names:Record<string,string>=titles;
export function ProgramLinks({area}:{area:string}){
  const list=pathways.filter(p=>p.areaId===area);
  if(!list.length)return null;
  return <details><summary>Programs and decisions connected to this work</summary>
    <p>Choose a service to explore common decisions and ways to learn. A connection here can involve several offices.</p>
    <ul>{list.map(p=><li key={p.id}><Link prefetch={false} href={"/dsd-operations?program="+p.id+"#program"}>{p.name}</Link></li>)}</ul>
  </details>
}
export function ProgramCard({id,focus,role}:{id?:string;focus?:string;role?:string}){
 const p=pathways.find(p=>p.id===id);
 if(!p)return null;
 const example=decisions.find(x=>x.program===id);
 const goalTitles=new Set(p.options.map(([title])=>title));
 return <article tabIndex={-1} id="program">
   <p>{p.roles}</p><h2>{p.name}</h2><p>{p.description}</p><p>{p.boundary}</p>
   <WorkQuestion id={p.id} focus={focus} role={role}/>
   <h3>Equity in this work</h3>
   <p>Choose a question for the decision at hand. These are practice suggestions.</p>
   <ul>{Array.from(goalTitles).map(t=><li key={t}><strong>{goals.goals.find(g=>g.title.toLowerCase()===t.toLowerCase())?.title||t}. </strong>{p.options.find(([key])=>key===t)?.[1]}</li>)}</ul>
   {example&&<p><a href={decisionUrl(example.id)}>{example.title} · Follow the decision</a></p>}
   <h3>How will you know it helped?</h3>
   <p>{reviewPoint(p)}</p>
   <h3>Follow the work</h3>
   <ul><li><a href={"/dsd-operations?work="+p.work.id+"#work"}>{p.work.title}</a></li>
   <li><a href={seeCase(p.work.goal)}>Explore a related example of community inclusion</a></li>
   <li><a href="/learn/equity-toolkit">Practice an equity analysis</a></li>
   <li><a href={"/areas/"+p.areaId}>Explore related work in this area</a></li>
   {p.resources.map(s=><li key={s}><Link prefetch={false} href={"/r/"+s}>{names[s]?withoutSourceDates(names[s]):s.replace(/^dsd-practice-/,"Practice guide · ").replaceAll("-"," ")}</Link></li>)}</ul>
   <p><a href={p.sourceUrl}>Program source</a> · <a href={"/ask?draft="+encodeURIComponent(programQuestion(p.name))}>Explore this decision in Ask</a></p>
 </article>
}
