"use client";
import {useState} from "react";
import {assessCounts,blankCounts,practiceCounts,difference,fields,firstServiceComparison,milestones,ratio,reviewNotes,totalWaiting,totalUnknown,namesFor} from "@/lib/program/service-review";
import {serviceSteps} from "@/lib/program/mnchoices";
import s from "./mnchoices.module.css";

export default function ServiceReview({onStage}:{onStage:(i:number)=>void}){
 const [mode,setMode]=useState("sample");
 const [data,write]=useState(blankCounts);
 const [selected,choose]=useState(3);
 const [checked,check]=useState(false);
 const [fileNotice,notice]=useState("");
 const sample=mode==="sample", names=namesFor(sample);
 const groups=sample?practiceCounts():data.slice(0,mode==="one"?1:2);
 const results=groups.map(assessCounts),bad=results.findIndex(r=>r.error);
 const current=serviceSteps[selected];
 function change(g:number,n:number,value:string){
  write(prev=>prev.map((a,k)=>k===g?a.map((v,i)=>i===n?value:v):a));
  check(false);notice("");
 }
 function save(){
  if(bad!==-1)return;
  const blob=new Blob([reviewNotes(results,sample,selected)],{type:"text/plain;charset=utf-8"});
  const link=document.createElement("a");
  link.href=URL.createObjectURL(blob);
  link.download=sample?"MnCHOICES-practice-example.txt":"MnCHOICES-service-review.txt";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  notice("Download requested. Keep working notes in an approved location.");
 }
 function input(g:number,n:number,label:string){
  const invalid=checked&&bad===g&&results[g].position===n;
  return <input type="text" autoComplete="off" inputMode="numeric" id={"count-"+g+"-"+n} aria-label={names[g]+" · "+label} aria-invalid={invalid} aria-describedby={invalid?"review-error":undefined} value={data[g][n]} onChange={e=>change(g,n,e.currentTarget.value)}/>;
 }
 return <section data-private={sample ? undefined : ""} id="compare" tabIndex={-1} aria-labelledby="compare-title">
  <h2 id="compare-title">Where are people still waiting?</h2>
  <p>Follow one group of initial requests for the same service through a common cutoff date. Use comparable follow-up periods. This example follows one possible route. Some programs handle steps in parallel or use different routes.</p>
  <label className={s.field}>Choose the counts to review
   <select value={mode} onChange={e=>{setMode(e.target.value);check(false);notice("")}}>
    <option value="sample">Fictional example</option><option value="one">One group</option><option value="two">Compare two groups</option>
   </select>
  </label>
  {sample?<p className={s.callout}><strong>Practice only.</strong> These invented counts compare people who requested an interpreter with those who explicitly declined one. An undocumented preference belongs in neither group. The example cannot tell you whether a barrier was caused by language access.</p>:
   <p className={s.callout}>Use only approved, disclosure-safe totals. Keep names, case details, small cells and suppressed figures out. An empty field means information is missing. Enter 0 only for a known zero. Counts stay on this page and are excluded from Ask. Leaving or reloading clears them.</p>}
  <details open={!sample}>
   <summary>How to count each request once</summary>
   <ul>
    <li><strong>Reached</strong> means the person completed that step by the cutoff. Only those requests enter the next step.</li>
    <li><strong>Waiting</strong> means someone confirmed the step was still pending. Review agreed dates before calling it late.</li>
    <li><strong>Other outcome</strong> means this route ended, for example after a transfer, an informed choice or a decision of ineligibility. Review these reasons separately. A failed contact alone does not establish a choice.</li>
    <li><strong>Unknown</strong> is the remainder after those three counts. Check missing information before drawing conclusions.</li>
   </ul>
   <p>Compare the same program and period. Examine differences by self-reported race or ethnicity, requested communication support, disability or geography only where appropriate. Keep unknowns visible. Consult Tribal partners on use and interpretation. Do not combine two unrelated sources into a single group.</p>
  </details>
  {!sample&&<form noValidate onSubmit={e=>{e.preventDefault();check(true);requestAnimationFrame(()=>document.getElementById(bad>=0?"count-"+bad+"-"+results[bad].position:"service-counts")?.focus())}}>
   {groups.map((_,g)=><fieldset className={s.entries} key={g}><legend>{names[g]}</legend>
    <label>Initial requests {input(g,0,"Initial requests")}</label>
    {milestones.map((name,i)=><div className={s.entry} key={name}>
     <strong>{i+1}. {name}</strong>
     {fields.map((f,j)=><label key={f}>{f}{input(g,1+i*3+j,name+" · "+f)}</label>)}
    </div>)}
   </fieldset>)}
   {checked&&bad>=0&&<p id="review-error" role="alert">{names[bad]} · {results[bad].error}</p>}
   <div className={s.actions}><button>Review the counts</button><button type="button" onClick={()=>{write(blankCounts());check(false);notice("Entered counts cleared.")}}>Clear both groups</button></div>
  </form>}
  {bad===-1&&(sample||checked)&&<div className={s.results}>
   <h3 tabIndex={-1} id="service-counts">{sample?"Example results":"Your review"}</h3>
   {results.length===2&&<p><strong>{firstServiceComparison(results[0],results[1])}</strong> This comparison uses the original requests. Each step below has its own starting count.</p>}
   {sample&&<details><summary>How would you investigate the gap?</summary>
    <p>Look at authorization and provider availability. The waiting counts look almost identical, 26 and 25. But 118 requests entered that step in the first group and 216 in the second. That puts the waiting shares at 22.0% and 11.6%. The difference below uses unrounded figures.</p>
    <p>Start with the requests still waiting. Which need an authorization decision? Which have approval but no provider for the shift? Which have a provider but lack an agreed start? Check unknown outcomes and compare similar service needs and regions. Ask people how the offers fit their schedules and communication preferences.</p>
    <p>If staff find that appointment offers expire before an interpreter is available, try reserving an interpreter when the offer is made. Assign a scheduling lead. Review the next comparable group after the same follow-up period. Check whether more people actually receive their first shift and whether the schedule works for them.</p>
   </details>}
   {results.map((r,g)=><div key={g}>
    <h4>{names[g]} · {r.start} requests</h4>
    <p><strong>{r.rows[4].done} received a first service ({ratio(r.rows[4].done,r.start)})</strong>. Across the five stages, {totalWaiting(r)} were confirmed waiting, {r.rows.reduce((a,x)=>a+x.other,0)} had another outcome and {totalUnknown(r)} had an unknown status.</p>
    <div className={s.scroll} role="region" tabIndex={0} aria-label={names[g]+" · Stage counts"}>
    <table><caption>{names[g]} · Waiting share uses the number entering each step.</caption>
     <thead><tr>{["Step","Entered","Reached","Waiting","Waiting share","Other","Unknown"].map(t=><th scope="col" key={t}>{t}</th>)}</tr></thead>
     <tbody>{r.rows.map((x,i)=><tr key={i}><th scope="row">{milestones[i]}</th><td>{x.base}</td><td>{x.done}</td><td>{x.waiting}</td><td>{ratio(x.waiting,x.base)}</td><td>{x.other}</td><td>{x.unknown}</td></tr>)}</tbody>
    </table></div>
   </div>)}
   <div className={s.plan}>
    <label className={s.field}>Choose a step for follow-up<select value={selected} onChange={e=>{choose(Number(e.target.value));notice("")}}>
     {serviceSteps.map((st,i)=><option key={st.id} value={i}>{i+1}. {st.name}</option>)}
    </select></label>
    <div role="status">
     {results.map((r,j)=>{const x=r.rows[selected];return <p key={j}><strong>{names[j]}</strong> · {x.base?x.waiting+" of "+x.base+" waiting ("+ratio(x.waiting,x.base)+"). "+x.unknown+" unknown.":"No requests reached this step."}</p>})}
     {results.length===2&&<p>Waiting share for the first group compared with the second · <strong>{difference(results[0].rows[selected],results[1].rows[selected])}</strong>. Check differences in missing information, service needs and timing before attributing a cause.</p>}
    </div>
    <h3>What can change?</h3>
    <p><strong>{current.lead}.</strong> {current.action}</p>
    <p>{current.measure} Set a review date and report back to the people affected in the language and format they choose.</p>
    <div className={s.actions}><button type="button" onClick={save}>Download {sample?"example":"review"} notes</button><button type="button" onClick={()=>onStage(selected)}>Review this step</button></div>
   </div>
  </div>}
  <p role="status">{fileNotice}</p>
 </section>
}

