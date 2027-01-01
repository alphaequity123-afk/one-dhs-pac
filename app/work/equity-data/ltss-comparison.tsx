"use client";
import {useState,type ReactNode} from "react";
import {counties,count,findPlace,groups,ltssHref,peopleId,outcomesId,statewide,ltssPages,ltssLabels,groupText} from "@/lib/program/ltss";
import s from "./ltss.module.css";

const percent=(v:number)=>v.toFixed(2)+"%";
function points(a:number,b:number){
 const diff=Math.round((b-a)*100);
 return diff===0?"the same":(Math.abs(diff)/100).toFixed(2)+" percentage points "+(diff>0?"higher":"lower");
}
export default function Comparison({id,place,initialGroup,children}:{id:string;place?:string;initialGroup?:string;children:ReactNode}){
 const people=id===peopleId;
 const [key,pick]=useState(findPlace(place)?.key??"hennepin");
 const c=findPlace(key)!;
 const [group,select]=useState(initialGroup&&/^[0-3]$/.test(initialGroup)?Number(initialGroup):0);
 function update(area:string,index:number){
  pick(area);select(index);
  window.history.replaceState(null,"",ltssHref(id,area,index)+window.location.hash);
 }
 const edocs="https://edocs.dhs.state.mn.us/lfserver/Public/";
 const county=c.name+" County";
 const row=c.rates[group], mn=statewide.rates[group];
 const other=people?outcomesId:peopleId;
 const question=people?"How many LTSS recipients did "+county+" have in the January snapshots?":"What share of "+groupText(group)+" received HCBS in "+county+" in FY 2024?";
 return <>
  <nav className={s.tabs} aria-label="Long-term services and supports">
   {ltssPages.map((dest,n)=><a key={dest} aria-current={id===dest?"page":undefined} href={ltssHref(dest,key,group)}>{ltssLabels[n]}</a>)}
  </nav>
  {children}
  {(people||id===outcomesId)&&<section id="comparison" className={s.comparison} aria-labelledby="sample">
   <h2 id="sample">Compare a county with Minnesota</h2>
   <p>Explore five examples here. The <a href="#live">full DHS dashboard</a> has the other counties and participating Tribal Nations. Its filters work independently.</p>
   <div className={s.filters}>
    <label>County example<select value={key} onChange={e=>update(e.target.value,group)}>{counties.map(p=><option value={p.key} key={p.key}>{p.name}</option>)}</select></label>
    {!people&&<label>Recipient group<select value={group} onChange={e=>update(key,Number(e.target.value))}>{groups.map((g,i)=><option key={g} value={i}>{i===2?"Developmental disabilities":i===3?"Other disabilities":g}</option>)}</select></label>}
   </div>
   <p data-ask-evidence="Saved county comparison" className={s.insight} role="status">{people?<>{county} had <strong>{count(c.total[1])} LTSS recipients</strong> in January 2024, {count(Math.abs(c.total[1]-c.total[0]))} {c.total[1]>=c.total[0]?"more":"fewer"} than in January 2020.</>:<>In FY 2024 the HCBS share for {groupText(group)} in {county} was <strong>{percent(row[1])}</strong>. The statewide share was {percent(mn[1])}. The county share was {points(mn[1],row[1])}.</>}</p>
   <table data-ask-evidence="">
    <caption>{people?"People receiving services in January":"Share of "+groupText(group)+" receiving HCBS"}</caption>
    <thead><tr><th scope="col">{people?"Area and service":"Area"}</th><th scope="col">{people?"Jan.":"FY"} 2020</th><th scope="col">{people?"Jan.":"FY"} 2024</th></tr></thead>
    <tbody>{[c,statewide].map(p=><tr key={p.key}><th scope="row">{p.name}{people?" · LTSS":""}</th>{(people?p.total:p.rates[group]).map((v,i)=><td key={i}>{people?count(v):percent(v)}</td>)}</tr>)}
    {people&&[c,statewide].map(p=><tr key={p.key+"hcbs"}><th scope="row">{p.name} · HCBS</th>{p.hcbs.map((v,i)=><td key={i}>{count(v)}</td>)}</tr>)}</tbody>
   </table>
   <p data-ask-evidence="" className={s.small}>{people?"DHS demographic dashboard, Summary. People can appear in more than one service setting. Use the published LTSS total.":"DHS performance dashboard, home and community settings, Overall data table. Each share uses LTSS recipients in that group and year as its denominator."}</p>
   <details><summary>Look across the four groups in FY 2024</summary>
    <table data-ask-evidence="FY 2024"><caption>Share receiving HCBS</caption><thead><tr><th scope="col">Recipient group</th><th scope="col">{c.name}</th><th scope="col">Minnesota</th></tr></thead>
    <tbody>{groups.map((g,i)=><tr key={g}><th scope="row">{g}</th><td>{percent(c.rates[i][1])}</td><td>{percent(statewide.rates[i][1])}</td></tr>)}</tbody></table>
    <p>These are annual performance figures. The overall row includes the other groups. Each group has its own denominator.</p>
   </details>
   <h3>A question for {county}</h3>
   <p>{c.question}</p>
   {c.report&&<p><a href={edocs+c.report}>Round 5 report for {county} (PDF)</a>{c.plan&&<> · <a href={edocs+c.plan}>Corrective action plan (PDF)</a></>}</p>}
   <nav aria-label="Continue this county comparison"><a href={ltssHref(other,key,group)+"#comparison"}>{people?"See "+c.name+" outcomes":"See "+c.name+" recipient counts"}</a><a href={"/ask?draft="+encodeURIComponent(question)}>Take this comparison to Ask</a></nav>
  </section>}
 </>;
}

