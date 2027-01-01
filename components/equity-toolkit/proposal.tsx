"use client";

import {useState} from "react";
import type {GuideQuestion} from "./guided-review";
import {home, roles} from "./teaching";
import {resizedSet} from "@/lib/poster-image";
import material from "@/data/equity-toolkit/home-access.json";
import {goals} from "@/data/equity-toolkit/equity-goals.json";
import "./proposal.css";

const models:Record<string,{lesson:number;example:string;tip:string}> = material.models;
const {lessons, work, goalActions, refs, pauses} = material;
type Role = keyof typeof work;
type Notes = Record<string,string>;
const currency = (value:number) => "$"+value.toLocaleString("en-US");
const pictures:Record<number,string> = {1:"Colleagues", 3:"Listening",5:"Evidence",6:"Listening",8:"Recommendation",10:"Colleagues",11:"Evidence",14:"Recommendation"};
const sheet = "/equity-learning/Home-Access-Bridge.html";

function Evidence({later}:{later:boolean}){
 const [base,change]=useState(later?"second":"completed");
 const [owners,renters,a,b]=base==="completed"?[64,16,60,12]:[80,40,60,base==="second"?24:12];
 const pct=(a:number,b:number)=>Math.round(1000*a/b)/10;
 const rows:[string,number,number][]=[["Owners",a,owners],["Renters",b,renters],["Total",a+b,owners+renters]];
 return <div className="ha-lab">
   <label>Who enters the comparison?
    <select value={base} onChange={e=>change(e.target.value)}>
     {!later&&<option value="completed">Completed applications</option>}
     <option value="first">First group · referrals with a known date</option>
     {later&&<option value="second">Later group · referrals with a known date</option>}
    </select>
   </label>
   <table><caption>Usable entrance confirmed on time</caption>
   <thead><tr><th scope="col">Group</th><th scope="col">On time</th><th scope="col">Included</th><th scope="col">Rate</th></tr></thead>
   <tbody>{rows.map(([name,n,d])=><tr key={name}><th scope="row">{name}</th><td>{n}</td><td>{d}</td><td>{pct(n,d)}%</td></tr>)}</tbody></table>
   <p role="status">{a+b} of {owners+renters} · {pct(a+b,owners+renters)}%. {base==="completed"?"Forty referrals are outside this comparison. Switch to referrals and see what changes.":"The gap is "+(pct(a,owners)-pct(b,renters))+" percentage points."} {base==="second"&&"Eight additional referrals have no need date. Investigate those separately."}</p>
 </div>;
}

function Estimate(){
 const [price,setPrice]=useState("2000");
 const [target,setTarget]=useState("500");
 const available=1200000-400000;
 const gap=Number(price)*Number(target)-available;
 return <div className="ha-lab">
  <h3>Test the planning estimate</h3>
  <p>The proposed $1,200,000 includes $400,000 for operations. Try a different average or target.</p>
  <div className="ha-pair">
   <label>Average installation<select value={price} onChange={e=>setPrice(e.target.value)}>{[1600,2000,2200,2500,3000].map(n=><option key={n} value={n}>{currency(n)}</option>)}</select></label>
   <label>Target<select value={target} onChange={e=>setTarget(e.target.value)}>{[300,320,400,500].map(n=><option key={n}>{n}</option>)}</select></label>
  </div>
  <p role="status">At {currency(+price)} each, $800,000 covers up to <strong>{Math.floor(available/+price)} installations</strong>. Including operations, {target} would cost {currency(+price*+target+400000)}. {gap>0?currency(gap)+" above the ceiling.":gap<0?currency(-gap)+" below the ceiling.":"Exactly at the ceiling."}</p>
  <p>Which costs could rise if another region needs coverage? A planning estimate alone cannot settle what the bill requires.</p>
 </div>;
}

function Sources({ids}:{ids:string[]}){
 return <ul className="ha-links">{ids.map(id=>{
  const [label,url,reason]=refs[id as keyof typeof refs];
  return <li key={id}><a href={url} target="_blank" rel="noopener noreferrer">{label}<span className="ha-sr"> (opens in a new tab)</span></a> · {reason}</li>
 })}</ul>
}

export function Proposal({questions,initial,role}:{questions:GuideQuestion[];initial:number;role:string}){
 const [number,choose]=useState(initial);
 const [job,assign]=useState(role);
 const [choices,select]=useState<Record<number,number>>({});
 const [notes,write]=useState<Notes>({});
 const [viewed,reveal]=useState<Record<number,boolean>>({});
 const lesson=lessons[number-1];
 const jobTask=job?work[job as Role]:null;
 const active=choices[number];
 const last=number===lessons.length;
 const cut=pauses[number-1];
 const open=viewed[number];
 const modelFor=questions.filter(q=>models[q.id]?.lesson===number);
 const ids=lesson.refs.filter(id=>!(number===6&&["brief","clas","clasCourse"].includes(id)));
 function updateUrl(n:number,jobId:string){
  const href=new URL(window.location.href);
  href.searchParams.set("lesson",String(n));
  if(jobId) href.searchParams.set("role",jobId); else href.searchParams.delete("role");
  href.hash="";
  window.history.replaceState(window.history.state,"",href);
 }
 function go(n:number){
  choose(n);
  updateUrl(n,job);
  requestAnimationFrame(()=>{
   const el=document.getElementById("ha-title");
   el?.focus({preventScroll:true});
   el?.scrollIntoView({block:"start"});
  });
 }
 function entry(key:string,label:string,long=false){
  return <label className="ha-entry">{label}
    <textarea value={notes[key]||""} rows={long?7:3} onChange={e=>write({...notes,[key]:e.target.value})}/>
   </label>
 }
 function download(){
  const out=["Home Access Bridge · fictional practice notes","Use the approved DHS process for official work.",""];
  if(jobTask)out.push(roles.find(r=>r.id===job)!.title, String(jobTask[1]),notes["job-"+job]||"", "");
  lessons.forEach((l,i)=>{
   const n=i+1;
   const q=questions.filter(item=>models[item.id].lesson===n && notes[item.id]?.trim());
   if(!q.length && !notes["lesson-"+n]?.trim() && choices[n]===undefined)return;
   out.push(n+" · "+l.title);
   if(choices[n]!==undefined)out.push(l.task,l.choices[choices[n]][0],"Feedback — "+l.choices[choices[n]][1]);
   if(notes["lesson-"+n]?.trim())out.push(l.tryIt,notes["lesson-"+n]);
   q.forEach(item=>out.push(item.prompt,notes[item.id]));
   out.push("");
  });
  const url=URL.createObjectURL(new Blob([out.join("\n\n")],{type:"text/plain;charset=utf-8"}));
  const a=document.createElement("a");
  a.download="Home-Access-Bridge-practice.txt";a.href=url;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
 }
 return <div className="shell ha-guide">
  <nav className="ha-breadcrumb" aria-label="Course"><a href={home}>Equity Analysis in Practice</a> / Home Access Bridge</nav>
  <div className="ha-pair">
   <label>Follow the proposal<select value={number} onChange={e=>go(+e.target.value)}>
     {lessons.map((l,i)=><option key={i} value={i+1}>{i+1}. {l.title}</option>)}
   </select></label>
   <label>My work area<select value={job} onChange={e=>{assign(e.target.value);updateUrl(number,e.target.value)}}>
    <option value="">Explore all roles</option>{roles.map(r=><option key={r.id} value={r.id}>{r.title}</option>)}
   </select></label>
  </div>
  {jobTask&&<aside className="ha-job" aria-label="Your assignment">
   <p>{jobTask[1]}</p>
   {number!==jobTask[0]&&<button className="ha-link" onClick={()=>go(+jobTask[0])}>Try this in lesson {jobTask[0]}</button>}
   <details><summary>Draft a response for this role</summary><p>{jobTask[2]}</p>
    {entry("job-"+job,"Practice with the fictional case only. Save your notes before leaving this page.")}</details>
  </aside>}
  <article key={number} aria-labelledby="ha-title">
   <header>
    <p className="ha-kicker">{number} of {lessons.length} · {lesson.phase}</p>
    <h1 id="ha-title" tabIndex={-1}>{lesson.title}</h1>
    <p className="ha-meta">Fictional legislative proposal · Individual practice</p>
   </header>
   {number===1&&<p className="ha-intro">Follow one proposed pilot from an early draft to a decision. Read the evidence, try a response and compare it with a worked example. You can return to any lesson.</p>}
   <div className="ha-exhibit"><h2>{lesson.exhibit[0]}</h2>
    <p>{lesson.exhibit[1]}</p><p>{lesson.exhibit[2]}</p>
   </div>
   {lesson.body.slice(0,cut).map((t,i)=><p key={i}>{t}</p>)}
   {(number===5||number===12)&&<Evidence later={number===12}/>}
   {number===6&&<section className="ha-lab"><h2>Before you send another invitation</h2><Sources ids={["brief","clas","clasCourse"]}/></section>}
   {number===11&&<Estimate/>}
   {last&&entry("lesson-"+number,lesson.tryIt,true)}
   <section className="ha-task" aria-labelledby="ha-task-name">
    <h2 id="ha-task-name">{lesson.task}</h2>
    <div className="ha-options">{lesson.choices.map(([option],i)=><button aria-pressed={active===i} key={option} onClick={()=>select({...choices,[number]:i})}>{option}</button>)}</div>
    <div role="status">{active!=null&&<p className="ha-reply"><strong>{active===lesson.answer?"What this protects":"What to reconsider"}</strong><br/>{lesson.choices[active][1]}</p>}</div>
   </section>
   {!open&&<button className="ha-next" aria-expanded={false} onClick={()=>{reveal({...viewed,[number]:true});requestAnimationFrame(()=>document.getElementById("ha-explanation")?.focus())}}>{last?"Compare your recommendation":"Walk through the reasoning"} →</button>}
   {open&&<section className="ha-explain">
    <h2 id="ha-explanation" tabIndex={-1}>{last?"A second look at the threshold":"How I’d approach it"}</h2>
    {pictures[number]&&<img src={"/equity-learning/"+pictures[number]+".webp"} srcSet={resizedSet("/equity-learning/"+pictures[number]+".webp")} sizes="(max-width: 60rem) 92vw, 50vw" alt="" loading="lazy"/>}
    {lesson.body.slice(cut).map((t,i)=><p key={i}>{t}</p>)}
    <div className="ha-exhibit"><h3>{last?"A six-sentence recommendation":"What travels with the proposal"}</h3><p>{lesson.product}</p></div>
   </section>}
   {!last&&<details className="ha-fold"><summary>Try writing it yourself</summary>{entry("lesson-"+number,lesson.tryIt)}</details>}
   {modelFor.length>0&&<section className="ha-prompts">
    <h2>Write this part of the analysis</h2>
    <p>Use the questions from the DHS course. Try your wording first, then compare it with one possible response.</p>
    {modelFor.map(q=><details className="ha-fold" key={q.id} data-guide={q.id}>
     <summary>{q.prompt}</summary><p>{models[q.id].tip}</p>
     {entry(q.id,"Your practice response")}
     <details><summary>Compare with the proposal</summary><p>{models[q.id].example}</p></details>
    </details>)}
   </section>}
   <details className="ha-fold"><summary>Where the equity goals come in</summary>
    {lesson.goals.map(n=><p key={n}><a href={"/learn/equity-toolkit/goals#"+goals[n-1].id} target="_blank" rel="noopener noreferrer">{goals[n-1].title}</a> · {goalActions[n-1]}</p>)}
   </details>
   <details className="ha-fold"><summary>Guides for this decision</summary><Sources ids={ids}/>
    <p>For an actual review, check the current DHS toolkit user guide on InfoLink. This practice has no official submission or training credit.</p>
   </details>
  </article>
  <nav aria-label="Lesson navigation" className="ha-footer">
   {number>1&&<button className="ha-link" onClick={()=>go(number-1)}>← Previous</button>}
   {last?<a className="ha-next" href={home+"#work"}>Apply it to another decision →</a>:<button className="ha-next" onClick={()=>go(number+1)}>Next · {lessons[number].title} →</button>}
  </nav>
  <div className="ha-small">
   <p>Use fictional details only. Your entries stay in this page while you move between lessons. Download them before refreshing or leaving.</p>
   <button className="ha-link" onClick={download}>Save my practice notes</button> · <a href={sheet} target="_blank" rel="noopener noreferrer">Read or print the complete example</a>
  </div>
 </div>;
}

