"use client";
import { Suspense, useState, useRef } from "react";
import { PlaceBar } from "@/components/flow-places";
import { useFlowStep } from "@/components/use-flow-step";
import { situations } from "./situations";

type Draft = { choice?:number; notes?:string[] };
export function Workshop(){
 const [index,select]=useState<number>();
 const [drafts,set]=useState<Record<string,Draft>>({});
 const [message,announce]=useState("");
 const heading=useRef<HTMLHeadingElement>(null);
 const s=index===undefined?undefined:situations[index];
 const draft=s?drafts[s.id]||{}:{};
 const lines=draft.notes||["","",""];
 const patch=(change:Draft)=>{if(s)set(prev=>({...prev,[s.id]:{...prev[s.id],...change}}));announce("")};
 const ready=lines.some(x=>x.trim());
 function open(i:number){select(i);announce("");requestAnimationFrame(()=>heading.current?.focus())}
 useFlowStep({kind:"workshop", position:index===undefined?null:[index], detail:s?.title??"",
   restore:pos=>{if(pos.length===1&&situations[pos[0]])open(pos[0])}});
 function exportText(){
  if(!s)return "";
  return [s.label, ...s.fields.map((field,i)=>field+"\n"+lines[i].trim()),"When we check back",s.check].join("\n\n");
 }
 return <section className="pd-wrap pd-work" aria-labelledby="work-heading" id="practice-at-work">
   <h2 id="work-heading">What would you like to work on?</h2>
   <p>Choose a situation that feels familiar. You can try more than one response and make a plan to share with your team.</p>
   <div className="pd-choices">{situations.map((v,i)=><button type="button" key={v.id} aria-pressed={index===i} aria-controls="situation" onClick={()=>open(i)}>{v.label}<span aria-hidden="true">→</span></button>)}</div>
   <Suspense fallback={null}><PlaceBar unit="dsd" workshop /></Suspense>
   <div id="situation">{s&&<article className="pd-case" key={s.id}>
     <div className="pd-split"><div><h3 tabIndex={-1} ref={heading}>{s.title}</h3><p>{s.example}</p>
       <div className="pd-inline">{[s.tool,s.more].map(([label,url])=><a href={url} key={url}>{label}</a>)}</div></div>
       <img alt="" src={"/essentials/"+s.image+".avif"} loading="lazy" /></div>
     <fieldset><legend>What would you try first?</legend>
       {s.options.map(([label],i)=><button className="pd-option" type="button" key={label} aria-pressed={draft.choice===i} onClick={()=>patch({choice:i})}>{label}</button>)}
     </fieldset>
     <div aria-live="polite">{draft.choice!==undefined&&<div className="pd-feedback">
       <p>{s.options[draft.choice][1]}</p><p>“{s.question}”</p><p>{s.try}</p>
     </div>}</div>
     <details><summary>Make a plan to try at work</summary>
       <p>Please leave out names and case details. Your notes stay here as you try other situations. Copy or save them before you leave if you’d like to keep them.</p>
       {s.fields.map((field,i)=><label key={field}>{field}<textarea rows={2} value={lines[i]} maxLength={1800} onChange={e=>patch({notes:lines.map((v,j)=>i===j?e.target.value:v)})}/></label>)}
       <p><strong>When you check back</strong></p><p>{s.check}</p>
       <div className="pd-inline">
       <button className="pd-pill" disabled={!ready} onClick={async()=>{try{await navigator.clipboard.writeText(exportText());announce("Plan copied.")}catch{announce("Your notes are still here. Choose Save plan to keep a copy.")}}}>Copy plan</button>
       <button className="pd-pill" disabled={!ready} onClick={()=>{const a=document.createElement("a");const url=URL.createObjectURL(new Blob([exportText()],{type:"text/plain;charset=utf-8"}));a.href=url;a.download="One-DSD-"+s.id+".txt";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}}>Save plan</button>
       <button className="pd-clear" disabled={!ready} onClick={()=>{patch({notes:["","",""]});announce("These notes have been cleared.")}}>Clear notes</button><span role="status">{message}</span></div>
     </details>
     <p><a href={"/ask?draft="+encodeURIComponent(s.ask)}>Try a question in Ask</a> without sharing your notes.</p>
   </article>}</div>
   <noscript><a href="/practice-tracks">Find a guided situation for your work</a></noscript>
 </section>
}
