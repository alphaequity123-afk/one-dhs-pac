"use client";
import { ResourceDownloads } from "@/components/resource-downloads";
import councilExamples from "@/data/program/council-practice.json";
import {Figure,practice,follow,leads} from "./hub";
import connections from "./connections.json";
import mapping from "./goal-sources.json";
import goalFile from "@/data/equity-toolkit/equity-goals.json";
import h from "./hub.module.css";
import liveViews from "@/data/program/live-views.json";
import {browserReview} from "@/lib/program/browser-review";
import {assessmentId,interviewId,route,serviceUrl} from "@/lib/program/mnchoices";
import {ltssPages,ltssHref,peopleId,outcomesId} from "@/lib/program/ltss";
import {useState} from "react";
import {employmentId} from "@/lib/program/employment-first";
import type sources from "@/data/program/equity-sources.json";
const {goals}=goalFile;
const examples:Record<string,string[]>=connections.examples;
const pairs:Record<string,string>=connections.pair;
const extra:Record<string,string[]>=connections.guide;

type Props={view?:string;rows:typeof sources;choices:{id:string;name:string}[];source:string;program:string;query:string};
const clean=(t:string)=>t.normalize("NFKD").toLowerCase().replace(/[’']/g,"").replace(/[^a-z0-9]+/g," ").trim().replace(/\bltts\b/g,"ltss").replace(/\bmdot\b/g,"mndot");
export default function Results({rows:catalog,choices,source,program,query,view="all"}:Props){
 const integrated=[peopleId,outcomesId,employmentId,assessmentId];
 const rows=catalog.filter(r=>view==="population"?/State Demographic Center|Census Bureau/.test(r.publisher):view==="live"?Object.hasOwn(liveViews,r.id)||integrated.includes(r.id):view==="saved"?[...integrated,"comprehensive-aging-survey","direct-support-workforce-survey-2025","hcbs-lead-agency-review-findings"].includes(r.id):view==="archive"?r.signal==="Historical"||["mn-dd-attitudes","connect-700-baseline","dhs-fair-hearings-archive","olmstead-life-survey","minnesota-everyday-choices","mcd-activity-2023-24","mcd-legislative-agenda-2026","brfss-adult-health-2024","health-access-2025","minnesotans-with-disabilities-and-economic-opportunity","mcd-ma-epd","mcd-homecare","mcd-retention"].includes(r.id):view==="health"?r.publisher==="Minnesota Department of Health":view==="council"?r.publisher==="Minnesota Council on Disability"||r.id==="disability-access-and-technical-assistance":true);
 const [term,set]=useState(query),[office,choose]=useState(""),[type,kind]=useState(""),[focus,select]=useState(program),[one,pick]=useState(source),[signal,lens]=useState("");
 const names=new Map(choices.map(p=>[p.id,p.name]));
 const keys=clean(term).split(" ").filter(w=>!["of","the","and","minnesota"].includes(w));
 const data=rows.filter(r=>(!one||one===r.id)&&(!focus||r.programs.includes(focus))&&(!office||r.publisher===office)&&(!signal||r.signal===signal)&&(!type||type===r.form)&&keys.every(w=>clean([r.publisher,r.title,r.keywords,r.metric,r.form,r.signal,r.use,...r.programs.map(p=>names.get(p))].join(" ")).includes(w)));
 const reset=()=>{set("");choose("");kind("");select("");pick("");lens("");if(typeof window!=="undefined"&&location.search)window.history.replaceState(null,"",location.pathname+(view==="all"?"":"?view="+view))};
 const options=(field:"form"|"publisher"|"signal")=>[...new Set(rows.map(r=>r[field]))].sort().map(v=><option key={v}>{v}</option>);
 const [goal,setGoal]=useState(0),[selected,show]=useState("");
 const ranking=goal?mapping[goal-1]:view==="population"?["census-minnesota-quickfacts","minnesota-population-estimates-race-and-ethnicity"]:leads;
 const rank=(id:string)=>ranking.includes(id)?ranking.indexOf(id):999;
 const filtered=data.filter(r=>!goal||ranking.includes(r.id)).sort((a,b)=>rank(a.id)-rank(b.id));
 const active=filtered.find(x=>x.id===selected)||filtered[0];
 const tags=goals.filter(g=>mapping[g.number-1].includes(active?.id));
 const lensGoal=tags.find(g=>g.number===goal)||tags[0];
 const exportList=()=>{
  const records=[["Record ID","Title","Publisher","Format","Evidence","Suggested goals","Related programs","Measure or purpose","Suggested use","Limits","Publisher URL","Application link"],...filtered.map(r=>[r.id,r.title,r.publisher,r.form,r.signal,goals.filter(g=>mapping[g.number-1].includes(r.id)).map(g=>g.title).join(" | "),r.programs.map(id=>names.get(id)||id).join(" | "),r.metric,r.use,r.limit,r.url,location.origin+"/work/equity-data?source="+r.id])];
  const csv=records.map(row=>row.map(value=>'"'+value.replace(/^([=+@-])/,"'$1").replaceAll('"','""')+'"').join(",")).join("\r\n");
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"}));
  link.download="equity-sources-"+view+".csv";link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),10000);
 };
 const restore=()=>{reset();setGoal(0);show("")};
 return <>
 <div className={h.layout}>
 <section className={h.rail} aria-label="Find a source"><h2 className={h.find}>Find data for your work</h2>
 <label className={h.goalPicker} data-active={goal>0}><span className={h.sr}>Equity goal</span><select aria-label="Equity goal" value={goal} onChange={e=>{setGoal(Number(e.target.value));pick("");show("")}}><option value="0">All goals</option>{goals.map(g=><option value={g.number} key={g.number}>{g.title}</option>)}</select></label>
 <label><span className={h.sr}>Search sources</span><input type="search" placeholder="Search sources" value={term} onChange={e=>{pick("");set(e.target.value)}}/></label>

 <details><summary>More filters{focus||office||type||signal?" · active":""}</summary>
  <label>Program<select value={focus} onChange={e=>{pick("");select(e.target.value)}}><option value="">All programs</option>{choices.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select></label>
 <label>Published by<select value={office} onChange={e=>{pick("");choose(e.target.value)}}><option value="">All publishers</option>{options("publisher")}</select></label>
 <label>Source type<select value={type} onChange={e=>{pick("");kind(e.target.value)}}><option value="">All types</option>{options("form")}</select></label>
 <label>What do you want to learn?<select value={signal} onChange={e=>{pick("");lens(e.target.value)}}><option value="">All kinds of information</option>{options("signal")}</select></label>
 {!!active&&<button type="button" className={h.export} onClick={exportList}>Download {filtered.length===1?"this reference":"source list"} (CSV)</button>}
 </details>
 <div className={h.line}><strong aria-live="polite">{filtered.length} {filtered.length===1?"source":"sources"}</strong>{(one||focus||term||type||signal||office||goal>0)&&<button type="button" onClick={restore}>{one?"See all sources":"Clear filters"}</button>}</div>
 {active&&<a className={h.skip} href={"#agency-metric-"+active.id}>Skip to selected source</a>}<div className={h.list} key={[goal,term,focus,office,type,signal].join("|")}>{filtered.map(x=><button type="button" key={x.id} data-source={x.id} aria-pressed={active===x} onClick={()=>show(x.id)}><svg width="16" height="16" aria-hidden="true" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round">{integrated.includes(x.id)||Object.hasOwn(liveViews,x.id)?<path d="M3 3v14h14M7 13v-3m4 3V5m4 8V8"/>:<path d="M5 2h7l4 4v12H5zM12 2v5h4M8 10h5m-5 4h4"/>}</svg><span>{x.title}</span></button>)}</div>
 {!!active&&<label className={h.mobile}><span className={h.sr}>Choose a source</span><select aria-label="Choose a source" value={active.id} onChange={e=>show(e.target.value)}>{filtered.map(x=><option key={x.id} value={x.id}>{x.title}</option>)}</select></label>}

 </section>
 {!active&&<div><h2 data-ask-evidence="">No sources match these filters</h2><p>Clear filters or try another section. Live dashboards cover fewer sources than All sources.</p><a href="/work/equity-data">Browse all sources</a></div>}
 {active&&[active].map(r=>{
 const partner=catalog.find(x=>x.id===pairs[r.id]);
 const guide=extra[r.id]||practice[r.id],g=lensGoal,step=guide?.[1]||r.use,check=guide?.[2]||follow[g.number-1];
 const standard=["11 · Check who the numbers include before drawing conclusions about a gap.","13 · Invite community partners to shape the response and review results.","3 · Check how recruitment and advancement reflect the communities served.","4 · Give staff practice applying language and cultural access skills.","2 · Identify who controls resources and how contract terms support access.","5–8 · Offer language assistance, explain it clearly and check materials for usability."][g.number-1];
 const goalIndex=g.number-1;
 const specific=examples[r.id];
 const suggested=goalIndex===0?(specific||["Local outcome review","Program lead and research partner","People in the same program, period and area who could experience the outcome","People reaching the outcome agreed for this review",check+" Define the eligible group, outcome and time window before requesting counts."]):connections.fields[goalIndex];
 const [subject,owner,denominator,numerator,review]=suggested;
 const [relatedId,context]=connections.references[goalIndex];
 const reference=catalog.find(x=>x.id===relatedId);
 const request=["Proposed aggregate request · "+subject,"Suggested contact · "+owner,"Count · "+numerator,"Out of · "+denominator,review,"Period and geography","Allowed breakdowns and suppression rules","Reviewer and approval","No personal or case information."].join("\n\n");
 const note=[r.title,r.publisher,r.url,guide?.[0],"Program areas",focus?names.get(focus):r.programs.map(x=>names.get(x)).join(", "),g.title,g.focus,r.metric,r.limit,"Proposed action",step,"CLAS "+standard,"Follow-up",check,"Baseline and period","Owner and decision authority","People to consult","Review date and result",request].join("\n\n");
 return <article className={h.content} tabIndex={-1} id={"agency-metric-"+r.id} key={r.id}>
 <div className={h.sourceTitle} data-ask-evidence={[names.get(focus), goal ? g.title : ""].filter(Boolean).join(" · ")}>{guide?r.title:r.publisher}</div>
 <h2 aria-live="polite" data-ask-evidence="">{guide?.[0]||r.title}</h2>
 
 <Figure r={r} view={view}/>

 {!guide&&<p data-ask-evidence="">{r.metric}</p>}<details><summary>Who’s included and what’s missing?</summary><p>{r.publisher} · {r.form}</p>{guide&&<p data-ask-evidence="">{r.metric}</p>}<p data-ask-evidence="" className={h.caution}>{r.limit}</p></details>
 <details><summary>What can we change?<span className={h.goalName}>{g.title}</span></summary><p>{g.focus}</p>
 <dl data-ask-evidence={g.title} className={h.steps}><div><dt>Try this with your team</dt><dd>{step}</dd></div><div><dt>How will we know it helped?</dt><dd>{check}</dd></div></dl>
 <p><a href="/learn/clas">CLAS {standard.split(" · ")[0]}</a> · {standard.split(" · ")[1]}</p>
 <div className={h.actions}><a href="/learn/equity-toolkit/resources">Equity Analysis Toolkit</a><a href="/learn/equity-toolkit/goals#equity-work-plan">Six goals and work plan</a><a download={r.id+"-work-notes.txt"} href={"data:text/plain;charset=utf-8,"+encodeURIComponent(note)}>Save work notes</a></div>
 <p>{tags.length>1&&<>Also connects to {tags.filter(t=>t.id!==g.id).map(t=>t.title).join(", ")}</>}</p>
 <h3>Prepare for the work plan</h3><p>{g.questions[0]}</p><p>Decide who can make the change, who needs a say and when you’ll check back. Write down what’s happening now so you can compare it with what happens next.</p><a href={g.resources[0].href}>{g.resources[0].title}</a></details>
 <details><summary>What else do we need to know?</summary><h3>{subject}</h3>
 <p>Before comparing groups, agree on who to count. Request totals only and leave out personal details.</p>
 {goalIndex>0&&reference&&reference.id!==r.id&&<p>{context} <a href={"/work/equity-data?source="+relatedId}>{reference.title}</a></p>}
 <p><b>Start with </b>{owner}.</p><p><b>Count </b>{numerator}.<br/><b>Out of </b>{denominator}.</p><p>{review}</p>
 <a download={r.id+"-aggregate-request.txt"} href={"data:text/plain;charset=utf-8,"+encodeURIComponent([g.title,r.title,r.url,request].join("\n\n"))}>Download a sample request for data</a></details>
 <details><summary>Sources and related programs</summary>
 {partner&&<p>Compare with <a href={"/work/equity-data?source="+partner.id}>{partner.title}</a>. Check the population and period before drawing conclusions.</p>}
 
  {r.id==="dhs-disparities-dashboard"&&<p><a href="/work/equity-data?source=insurance-type-disparities#agency-metric-insurance-type-disparities">Public comparison by insurance type</a></p>}
  {r.id==="dsd-services-and-system-trends-in-2023"&&<p>Historical series · The <a href="https://www.lrl.mn.gov/mndocs/mandates_detail?orderid=2567">Legislative Reference Library</a> lists 2023 as the last report under this repealed mandate. Confirm current program decisions separately.</p>}
  <PracticeLinks id={r.id}/>

  <div>{r.id===assessmentId?<><a href={route}>Follow a request to first service</a> · <a href={serviceUrl("completion")}>Assessment dashboard</a></>:r.id===interviewId?<><a href={serviceUrl("interviews")}>Apply the interviews to service access</a> · <a href={r.url}>Original study (PDF) ↗</a></>:ltssPages.includes(r.id)?<><a href={ltssHref(r.id)}>{r.id===peopleId||r.id===outcomesId?"Compare counties and open dashboard":"Review findings and next steps"}</a> · <a href={r.url}>Original DHS source ↗</a></>:r.id==="comprehensive-aging-survey"?<><a href={"/work/equity-data?source="+r.id}>Explore the survey findings</a> · <a href={r.url}>DHS report (PDF) ↗</a></>:r.id===employmentId?<><a href={"/work/equity-data?source="+r.id}>View dashboard here</a> · <a href={r.url}>Original DHS page ↗</a></>:<><a href={r.url}>{r.signal==="Access check"?"Read the documentation":"Open source"} ↗</a> · <a href={"/work/equity-data?source="+r.id+"#agency-metric-"+r.id}>Link to this entry</a></>}</div>
  {browserReview(r.id)&&<small>{browserReview(r.id)?.label} · {browserReview(r.id)?.detail}</small>}
  <details><summary>Related programs ({r.programs.length})</summary><ul>{r.programs.map(id=><li key={id}><a href={"/dsd-operations?program="+id+"#program-work"}>{names.get(id)}</a></li>)}</ul></details>
 </details>
 <details className="downloads-menu"><summary>Download or share</summary><ResourceDownloads key={r.id} slug={r.id} title={r.title} noun="source" share={"/work/equity-data?source="+r.id+"#agency-metric-"+r.id} download={"/api/downloads/page?path="+encodeURIComponent("/work/equity-data?source="+r.id)}/></details>
 </article>})}</div>
 <div className={h.more}><details className={h.requests}><summary>Questions for each of the six goals</summary>
 <p>See what the public figures leave out and who might have the missing information. Check with your team before requesting totals.</p>
 {connections.fields.map(([topic,role,total,count,review],i)=>{
 const [id,why]=connections.references[i],sourceRow=catalog.find(x=>x.id===id);
 if(!sourceRow)return null;
 const text=[goals[i].title,topic,why,sourceRow.title,sourceRow.url,"Suggested contact · "+role,"Count · "+count,"Out of · "+total,review,"Period and geography","Allowed breakdowns and suppression rules","Approver and review date","Provide approved aggregate counts only. No personal information."].join("\n\n");
 return <details key={id}><summary>{goals[i].title} · {topic}</summary><p>{why}</p><p><a href={"/work/equity-data?source="+id}>{sourceRow.title}</a></p><p><b>Suggested contact</b> · {role}</p><p><b>Count</b> · {count}<br/><b>Out of</b> · {total}</p><p>{review}</p><a download={goals[i].id+"-evidence-request.txt"} href={"data:text/plain;charset=utf-8,"+encodeURIComponent(text)}>Download this request</a></details>
 })}
 </details>
 <details><summary>Can I compare these numbers?</summary>
 <p>For questions about long-term services and supports, start with the people getting help. Compare service outcomes for that same group and period. Population estimates from the State Demographic Center can reveal gaps worth investigating. To estimate uptake, request counts of eligible people, including those who never applied.</p>
 <p>Compare the same places, years and groups. Use group totals and respect limits on sharing small counts. A missing number doesn’t mean zero. An address or preferred language cannot establish identity.</p>
 <p>Check with the publisher before sharing restricted information. Some links explain how a dashboard works even when the dashboard itself requires sign-in.</p>
 </details></div>
</>
}

function PracticeLinks({id}:{id:string}){
 const x=councilExamples.find(e=>e.id===id);
 if(!x)return null;
 return <details><summary>Try it · {x.title}</summary><p><a href={"/disability-courses/index.html?course="+x.id}>Start the course · {x.title}</a></p><ul><li><a href={x.href}>{x.tool}</a></li><li><a href={"/program/model?decision="+x.task+"#decision-use"}>Choose an action and check the result</a></li>{x.guides.map(g=><li key={g}><a href={"/practice/disability/"+g+"#act-practice"}>Practice · {g==="connect-700"?"Connect 700":g.replaceAll("-"," ")}</a></li>)}</ul><p><a href={"/ask?draft="+encodeURIComponent("How do I apply "+x.title+" in my work?")}>Bring this situation to Ask</a></p></details>;
}
