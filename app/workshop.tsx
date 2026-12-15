"use client";
import { useState, useRef } from "react";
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
 function exportText(){
  if(!s)return "";
  return [s.label, ...s.fields.map((field,i)=>field+"\n"+lines[i].trim()),"When we check back",s.check].join("\n\n");
 }
 return <section className="pd-wrap pd-work" aria-labelledby="work-heading" id="practice-at-work">
   <h2 id="work-heading">What would you like to work on?</h2>
   <p>Choose a situation. Try a response, see what it could change and take a plan back to your team.</p>
   <div className="pd-choices">{situations.map((v,i)=><button type="button" key={v.id} aria-pressed={index===i} aria-controls="situation" onClick={()=>open(i)}>{v.label}<span aria-hidden="true">→</span></button>)}</div>
   <div id="situation">{s&&<article className="pd-case" key={s.id}>
     <div className="pd-split"><div><h3 tabIndex={-1} ref={heading}>{s.title}</h3><p>{s.example}</p>
       <div className="pd-inline">{[s.tool,s.more].map(([label,url])=><a href={url} key={url}>{label}</a>)}</div></div>
       <img alt="" src={"/essentials/"+s.image+".avif"} loading="lazy" /></div>
     <fieldset><legend>What would you try first?</legend>
       {s.options.map(([label],i)=><button className="pd-option" type="button" key={label} aria-pressed={draft.choice===i} onClick={()=>patch({choice:i})}>{label}</button>)}
     </fieldset>
     <div aria-live="polite">{draft.choice!==undefined&&<div className="pd-feedback">
       <p>{s.options[draft.choice][1]}</p><h4>A question you could ask</h4><p>“{s.question}”</p><p>{s.try}</p>
     </div>}</div>
     <details><summary>Make a plan to try at work</summary>
       <p>Leave out names and case details. You can switch situations here. Copy or save your notes before leaving this page.</p>
       {s.fields.map((field,i)=><label key={field}>{field}<textarea rows={2} value={lines[i]} maxLength={1800} onChange={e=>patch({notes:lines.map((v,j)=>i===j?e.target.value:v)})}/></label>)}
       <p><strong>When you check back</strong></p><p>{s.check}</p>
       <div className="pd-inline">
       <button className="pd-pill" disabled={!ready} onClick={async()=>{try{await navigator.clipboard.writeText(exportText());announce("Plan copied.")}catch{announce("Copy is unavailable. Use Save plan instead.")}}}>Copy plan</button>
       <button className="pd-pill" disabled={!ready} onClick={()=>{const a=document.createElement("a");const url=URL.createObjectURL(new Blob([exportText()],{type:"text/plain;charset=utf-8"}));a.href=url;a.download="One-DSD-"+s.id+".txt";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}}>Save plan</button>
       <button className="pd-clear" disabled={!ready} onClick={()=>{patch({notes:["","",""]});announce("These notes have been cleared.")}}>Clear notes</button><span role="status">{message}</span></div>
     </details>
     <p><a href={"/ask?draft="+encodeURIComponent(s.ask)}>Think it through in Ask</a> · Only the sample question goes with you.</p>
   </article>}</div>
   <noscript><a href="/practice-tracks">Find a guided situation for your work</a></noscript>
 </section>
}
