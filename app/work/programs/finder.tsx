"use client";
import {useState} from "react";
import s from "./finder.module.css";
export type Row={title:string,href:string,area:string,detail:string,tags:string,office?:string,group:string,measure:string,related:string,questions:string[]};
const clean=(t:string)=>t.normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f’']/g,"").replace(/[^a-z0-9]+/g," ").trim();
export function Finder({programs,situations,groups,compact=false,start}:{start?:{q?:string;group?:string;show?:string};programs:Row[];situations:Row[];groups:string[];compact?:boolean}){
 const [term,set]=useState(typeof start?.q==="string"?start.q.trim().slice(0,150):""),[area,choose]=useState(""),[only,show]=useState(start?.show==="programs"||start?.show==="situations"?String(start.show):"all");
 const [group,selectGroup]=useState(start?.group&&groups.includes(start.group)?start.group:"");
 const [expanded,expand]=useState(false);
 const areas=Array.from(new Set(programs.map(p=>p.area))).sort();
 const query=clean(term).split(" ").filter(x=>x&&!["for","a","in","and","the","our","how","is","to","of","an"].includes(x));
 const filter=(x:Row)=>{if((area&&x.area!==area)||(group&&x.group!==group))return false;const text=clean([x.title,x.detail,x.area,x.tags,x.group,x.measure,x.related,...x.questions].join(" "));return query.every(v=>text.includes(v))};
 const matches=(l:Row[])=>l.filter(filter).sort((a,b)=>Number(clean(b.title).includes(clean(term)))-Number(clean(a.title).includes(clean(term))));
 const a=matches(programs),b=matches(situations);
 const count=(only==="situations"?0:a.length)+(only==="programs"?0:b.length);
 const reset=()=>{set("");choose("");selectGroup("");show("all");expand(false)};
 const active=expanded||!!term||!!area||!!group||only!=="all";
 const block=(id:string,title:string,data:Row[])=><section id={id} className={s.list} aria-label={title}>
  <h2>{title} <span>{data.length}</span></h2>
  <ul>{data.map(x=><li key={x.href}>
   <a className={s.main} href={x.href}>{x.title}</a>
   <p>{x.detail}</p>
   <details><summary>Decisions and outcome measures</summary>
   {x.questions.map(v=><p key={v}>{v}</p>)}
   <p><strong>What to check. </strong>{x.measure}</p>
   {x.related&&<p>Related work · {x.related}</p>}</details>
   {x.office?<a className={s.area} href={x.office}>{x.group} · Roles and sources</a>:<span className={s.area}>{x.group}</span>}
  </li>)}</ul></section>;
 return <>
  <div className={s.find}>
   <label>Related area<select value={group} onChange={e=>selectGroup(e.target.value)}><option value="">All areas</option>{groups.map(v=><option key={v}>{v}</option>)}</select></label>
   <label>Program, issue or measure<input type="search" autoComplete="off" placeholder="Try CADI, retention or a delayed start" maxLength={150} value={term} onChange={e=>set(e.target.value)}/></label>
   <button type="button" onClick={reset}>Clear filters</button>
  </div>
  {!compact&&<details className={s.narrow}><summary>Filter by office or administration{area?" · "+area:""}</summary><label>Administration or office<select value={area} onChange={e=>choose(e.target.value)}><option value="">All offices</option>{areas.map(v=><option key={v}>{v}</option>)}</select></label>
  <p>Related areas group learning by topic. The office filter narrows the results to teams to consult. Confirm who has authority for each decision.</p></details>}
  <nav className={s.tabs} aria-label="Show results">
   {[["all","All",a.length+b.length],["programs","Program areas",a.length],["situations","Work situations",b.length]].map(([k,t,n])=><button key={k} type="button" aria-pressed={k===only&&(!compact||active)} onClick={()=>{show(String(k));expand(true)}}>{t} <span>{n}</span></button>)}
  </nav>
  {compact&&!active?<p><a href="/work/programs">Browse all programs and work situations</a></p>:<>
  <p className={s.hint} role="status">{count} {count===1?"match":"matches"}{only==="all"&&!!a.length&&!!b.length&&<> · <a href="#programs">Jump to program areas</a></>} · <a href="/dsd-operations#areas">Search the full agency directory</a></p>
  {!count&&<p>Try a shorter phrase, clear the filters or look up a grant, position or service in the agency directory.</p>}
  {only!=="programs"&&!!b.length&&block("situations","Work situations",b)}
  {only!=="situations"&&!!a.length&&block("programs","Program areas",a)}
  </>}
 </>;
}
