import {DecisionNote} from "./decision-note";
import { decisions, roleActions, decisionUrl, decisionQuestion } from "@/lib/program/action";
import { JOB_FAMILIES } from "@/lib/workforce/matrix";
import { seeCase } from "@/lib/olmstead/connections";
import { unitId } from "@/lib/unit";
import s from "./action.module.css";

export function ActionView({choice,role}:{choice?:string;role?:string}){
 const d=decisions.find(x=>x.id===choice);
 const family=JOB_FAMILIES.find(r=>r.id===role);
 const first=unitId()==="dsd"?"start":"renewal";
 const ordered=[...decisions].sort((a,b)=>Number(b.id===first)-Number(a.id===first));
 const body=d?[["What informs our work",d.evidence],["Put equity into practice",d.doNow],["Tools and resources",d.output],["Review progress",d.measure],["Lasting change",d.follow]]:[];
 return <section id="decision-use" className={s.panel} aria-labelledby="work-title" tabIndex={-1}>
  <h2 id="work-title">What’s getting in the way?</h2>
  <p>Choose a situation close to your work. Follow the decision from the person’s experience to a change you can check.</p>
  <p><a href="/work/programs">Search all 87 program areas and 12 work situations</a></p>
  <form method="get" action="/program/model#decision-use" className={s.form}>
   <label>What’s happening?<select name="decision" defaultValue={d?.id||first}>{ordered.map(r=><option key={r.id} value={r.id}>{r.title}</option>)}</select></label>
   <label>Your role, if useful<select name="role" defaultValue={family?.id||""}><option value="">Across roles</option>{JOB_FAMILIES.map(f=><option value={f.id} key={f.id}>{f.title}</option>)}</select></label>
   <button type="submit">Follow the decision</button>
  </form>
  {d&&<>
   <h3>{d.title}</h3>
   <p><strong>{d.goalTitle}.</strong> Use these suggestions within your responsibilities and current program guidance.</p>
   {family&&<p className={s.role}><strong>{family.title}. </strong>{roleActions[family.id]}</p>}
   <ol className={s.list}>{body.map(([title,copy],i)=><li key={title}>
    <h4>{title}</h4><p>{copy}</p>
    {i===1&&<p><strong>Who can act? </strong>{d.owner}</p>}
    {i===2&&<p><a href={"/dsd-operations?program="+d.program+"#program"}>{d.programInfo.name}</a> · <a href={"/dsd-operations?work="+d.work+"#work"}>Related responsibilities</a> · <a href="/learn/equity-toolkit">Equity analysis</a></p>}
    {i===3&&<a href={seeCase(d.plan)}>Compare a related statewide measure</a>}
   </li>)}</ol>
   <div className={s.foot}>
    <a href={"/ask?draft="+encodeURIComponent(decisionQuestion(d.title,family?.title))}>Bring this decision to Ask</a>
    <DecisionNote key={d.id+"-"+(family?.id||"all")} title={d.title} goal={d.goalTitle} scope={d.programInfo.roles} source={d.programInfo.sourceUrl} issue={d.evidence} next={d.output} check={d.measure} role={family?roleActions[family.id]:d.owner}/>
   </div>
  </>}
 </section>;
}

export function SituationLink({id}:{id:string}){
 const d=decisions.find(x=>x.id===id);
 return d?<p><a href={decisionUrl(d.id)}>{d.title} Follow the decision</a></p>:null;
}
