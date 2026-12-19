"use client";
import {useEffect,useRef,useState} from "react";
import {steps,tasks,pathFor,goalNames,toolkit,workPlan,type Step} from "@/lib/guided/catalog";
import {cases} from "@/lib/guided/cases";
import {templates} from "@/lib/guided/templates";
import {emptyRecord,restore,type RecordOfWork} from "@/lib/guided/output";
import {Resources} from "./common";
import {Draft,Plan,Practice,Review,file} from "./tools";

export function Workspace({id,initialStep,initialLeader}:{id:string;initialStep:Step;initialLeader:boolean}){
  const task=tasks[id],c=cases[id], key="dsd:work:1:"+id;
  const [work,set]=useState(()=>emptyRecord(id,initialStep,initialLeader));
  const [local,setLocal]=useState(true);
  const [message,setMessage]=useState("");
  const [ready,setReady]=useState(false);
  const target=useRef<HTMLHeadingElement>(null);
  const uploader=useRef<HTMLInputElement>(null);
  const {stage,leader}=work;
  const keys=templates[id].fields.map(f=>f.id);
  useEffect(()=>{
    try{
      const saved=sessionStorage.getItem(key);
      if(saved)set({...restore(saved,id,keys),stage:initialStep,leader:initialLeader});
    }catch{setLocal(false)}
    setReady(true);
    const back=()=>{
      const last=location.pathname.split("/").at(-1)??"";
      if(Object.hasOwn(steps,last)) set(old=>({...old,stage:last as Step,leader:new URLSearchParams(location.search).get("role")==="leader"}));
    };
    window.addEventListener("popstate",back);
    return ()=>window.removeEventListener("popstate",back);
  },[key]);
  useEffect(()=>{
    if(!ready)return;
    document.title=steps[stage]+" · "+task.title+" · One DSD";
    const hasWork=[...Object.values(work.plan),...Object.values(work.fields),...Object.values(work.follow),work.revision].some(Boolean);
    try{
      if(hasWork)sessionStorage.setItem(key,JSON.stringify({...work,at:Date.now()}));
      else sessionStorage.removeItem(key);
    }catch{setLocal(false)}
  },[work,ready,key]);
  const patch=(change:Partial<RecordOfWork>)=>set(old=>({...old,...change}));
  const go=(step:Step)=>{
    if(stage!==step)history.pushState(null,"",pathFor(id,step,leader));
    patch({stage:step});
    requestAnimationFrame(()=>{target.current?.focus({preventScroll:true});target.current?.scrollIntoView({block:"start"})});
  };
  const changeRole=(value:boolean)=>{
    history.replaceState(null,"",pathFor(id,stage,value));
    patch({leader:value});
  };
  const props={work,go,patch};
  const overview=stage==="review"?"act":stage;
  const hasNotes=Object.values({...work.plan,...work.fields,...work.follow}).some(Boolean)||!!work.revision;
  async function load(input:File){
    try{
      if(input.size>800000)throw Error();
      const loaded=restore(await input.text(),id,keys);
      if(hasNotes&&!window.confirm("Replace your open work for this task with the saved file?"))return;
      history.replaceState(null,"",pathFor(id,loaded.stage,loaded.leader));
      set(loaded);setMessage("Your saved work is open.");
    }catch{setMessage("Choose a One DSD work file saved from this task. Your current work is unchanged.")}
  }
  return <div className="gd gd-wrap gd-page">
    <a className="gd-back" href={"/pathways/"+overview+(leader?"?role=leader":"")}>← {steps[overview]} · See all situations</a>
    <div className="gd-head"><h1 ref={target} tabIndex={-1}>{task.title}</h1>
      <div className="gd-roles" role="group" aria-label="Perspective">
        <button aria-pressed={!leader} onClick={()=>changeRole(false)}>Staff</button>
        <button aria-pressed={leader} onClick={()=>changeRole(true)}>Leadership</button>
      </div>
    </div>
    <nav className="gd-steps" aria-label="Work on this task">
      {(Object.keys(steps) as Step[]).map(s=><a key={s} data-step={s} href={pathFor(id,s,leader)}
        aria-current={stage===s?"step":undefined} onClick={e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;e.preventDefault();go(s)}}>{steps[s]}</a>)}
    </nav>
    <div className="gd-layout">
      <section className="gd-body" aria-label={steps[stage]}>
        {stage==="learn"&&<>
          <h2>{c.principle}</h2><p className="gd-story">{c.lesson}</p>
          <div className="gd-callout"><strong>Consider this example</strong><p>{c.story}</p><p>{c.question}</p></div>
          <div className="gd-actions"><button className="gd-btn" onClick={()=>go("practice")}>Try a response →</button><button className="gd-txt" onClick={()=>go("plan")}>Plan my own approach</button></div>
        </>}
        {stage==="practice"&&<Practice id={id} go={go}/>}
        {stage!=="learn"&&<p className="gd-note gd-privacy">Leave out names and private case, health or personnel information.</p>}
        {stage==="plan"&&<Plan {...props}/>}
        {stage==="act"&&<Draft {...props}/>}
        {stage==="review"&&<Review {...props}/>}
      </section>
      <aside className="gd-aside" aria-label="Guidance and resources">
        <section aria-live="polite"><h2>{leader?"As a leader":"As a staff member"}</h2>
        <p>{leader?c.leader:c.staff}</p></section>
        <details className="gd-more theme-plain"><summary>Related tools and guidance</summary>
          <Resources items={task.links}/>
          {!task.links.some(([,url])=>url===toolkit)&&<a href={toolkit}>Equity Analysis Toolkit</a>}
        </details>
        <details className="gd-more theme-plain"><summary>ADSA goals in this task</summary>
          <Resources items={task.goals.map(g=>[goalNames[g-1],"/pathways/goals?goal="+g+(leader?"&role=leader":"")])}/>
          {leader&&<a href={workPlan}>Three-goal work plan</a>}
        </details>
        <details className="gd-more theme-plain" data-private-work><summary>Save or reopen work</summary>
          <p className="gd-note">Save a file on an approved device. It includes your plan, draft and follow-up. Return here to reopen it.</p>
          <div className="gd-actions">
            <button type="button" className="gd-btn outline" disabled={!hasNotes} onClick={()=>file("One-DSD-"+id+".json",JSON.stringify(work),"application/json")}>Save work file</button>
            <button type="button" className="gd-txt" onClick={()=>uploader.current?.click()}>Open work file</button>
            <input type="file" hidden ref={uploader} accept=".json,application/json" aria-label="Saved work file" onChange={e=>{const f=e.target.files?.[0];if(f)void load(f);e.target.value=""}}/>
            {hasNotes&&<button className="gd-txt" onClick={()=>{if(window.confirm("Clear the plan, draft and follow-up for this task in this tab?")){set(emptyRecord(id,stage,leader));setMessage("This task’s saved notes have been cleared from the tab.")}}}>Clear this task</button>}
          </div><p role="status">{message}</p>
        </details>
        <p className="gd-note" role="status">{local?"Plans, drafts and follow-up stay in this tab. Save a work file before closing it.":"This browser could not keep your work in the tab. Save a work file before leaving."}</p>
        <a href={"/ask?draft="+encodeURIComponent("What should I consider as I "+task.title.toLowerCase()+"?")}>Ask about this task</a>
      </aside>
    </div>
  </div>
}
