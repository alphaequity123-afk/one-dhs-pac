"use client";
import {useState,useRef} from "react";
import {cases,noticePracticeTips} from "@/lib/guided/cases";
import {tasks,policy,toolkit,type Step} from "@/lib/guided/catalog";
import {templates} from "@/lib/guided/templates";
import {calendar,packet,type RecordOfWork} from "@/lib/guided/output";

export function file(name:string,text:string,type="text/plain"){
  const url=URL.createObjectURL(new Blob([text],{type:type+";charset=utf-8"}));
  const a=document.createElement("a");
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
type Props={work:RecordOfWork;patch:(data:Partial<RecordOfWork>)=>void;go:(stage:Step)=>void};
function Field({name,label,hint,value,change,rows=2}:{name:string;label:string;hint?:string;value?:string;change:(v:string)=>void;rows?:number}){
  return <div className="gd-field"><label htmlFor={"gd-"+name}>{label}</label>
    {hint&&<p className="gd-note" id={"hint-"+name}>{hint}</p>}
    <textarea id={"gd-"+name} aria-describedby={hint?"hint-"+name:undefined} rows={rows} value={value??""} maxLength={5000} onChange={e=>change(e.target.value)}/>
  </div>
}
export function Practice({id,go}:{id:string;go:Props["go"]}){
  const c=cases[id];
  const [selection,select]=useState(-1);
  const [response,setResponse]=useState("");
  const [compare,setCompare]=useState(false);
  const chosen=c.choices[selection];
  const tips=id==="notice"&&compare?noticePracticeTips(response):[];
  return <>
    <p className="gd-label">Fictional situation</p><p className="gd-story">{c.story}</p>
    <h2>{c.question}</h2>
    <div className="gd-choices">{c.choices.map((choice,i)=>
      <button key={choice.action} type="button" data-choice={i} aria-pressed={selection===i} onClick={()=>select(i)}>
        <span aria-hidden="true">{String.fromCharCode(65+i)}</span>{choice.action}
      </button>)}</div>
    <div role="status" aria-live="polite">{chosen&&<div data-feedback className="gd-callout"><strong>What could happen</strong><p>{chosen.feedback}</p></div>}</div>
    <Field name="practice" label="Try it in your own words" hint="Use the fictional facts. This response stays separate from your work." value={response} change={setResponse} rows={3}/>
    <button type="button" className="gd-btn outline" aria-expanded={compare} onClick={()=>setCompare(!compare)}>{compare?"Hide example":"Compare with an example"}</button>
    {compare&&<div className="gd-callout">
      {id==="notice"&&response.trim()&&<>
        <strong>Check your wording</strong>
        {tips.length?<ul>{tips.map(tip=><li key={tip}>{tip}</li>)}</ul>:<p>Could a reader explain when the form has to arrive and how to get help? Try reading the notice aloud.</p>}
      </>}
      <strong>One way to respond</strong><p>{c.compare}</p><p>What did each version make easier? What would you still need to check?</p></div>}
    <div className="gd-actions"><button type="button" className="gd-btn" onClick={()=>go("plan")}>Plan my response →</button><button type="button" className="gd-txt" onClick={()=>go("act")}>Work on my own draft</button></div>
  </>
}
export function Plan({work,patch,go}:Props){
  const t=tasks[work.task];
  const fields=[
    ["barrier","What are you considering?",t.consider],
    ["voices","Whose perspective do you need?","How will people influence the decision while there is still time to change it?"],
    ["change","What alternatives will you compare?",t.verify],
    ["authority",work.leader?"What can you authorize or change?":"Who can authorize the next step?","Record a role, resources and any approvals still needed."]
  ];
  return <>
    <h2>Prepare a decision</h2>
    {fields.map(([key,label,hint])=><Field key={key} name={key} label={label} hint={hint} value={work.plan[key]} change={value=>patch({plan:{...work.plan,[key]:value}})}/>)}
    <div className="gd-callout"><strong>Before seeking approval</strong>
      <p>For decisions with lasting effects going to leadership for approval, follow the <a href={policy}>DHS Equity Policy (PDF)</a> and the applicable <a href={toolkit}>Equity Analysis Toolkit</a> process. These notes help you prepare. They do not complete the official review.</p>
    </div>
    <div className="gd-actions"><button className="gd-btn" onClick={()=>go("act")}>Build my draft →</button>
    <button className="gd-txt" onClick={()=>file("One-DSD-plan.txt",packet(work,templates[work.task].compose(work.fields)).split("\n\nWorking draft\n\n")[0])}>Download plan</button></div>
  </>
}
export function Draft({work,patch,go}:Props){
  const t=templates[work.task], fields=work.fields;
  const hasData=Object.values(fields).some(v=>v?.trim())||!!work.revision;
  const [copied,status]=useState("");
  const draftBox=useRef<HTMLTextAreaElement>(null);
  const draft=work.revision??t.compose(fields);
  const checks=t.checks(fields);
  function example(){
    patch({fields:Object.fromEntries(t.fields.map(f=>[f.id,f.example])),example:true,revision:undefined});status("");
  }
  function reset(){
    if(window.confirm("Clear the draft fields and edited text? Your plan and follow-up will stay.")){
      patch({fields:{},example:false,revision:undefined});status("");
    }
  }
  const copy=async()=>{
    try{await navigator.clipboard.writeText(draft);status("Draft copied.")}
    catch{draftBox.current?.focus();draftBox.current?.select();status("Use the Copy command to copy the selected draft.")}
  };
  return <>
    <h2>{t.title}</h2>
    <div className="gd-actions">
      {!hasData&&!work.example&&<button className="gd-btn outline" onClick={example}>Use a fictional example</button>}
      {(hasData||work.example)&&<button className="gd-txt" onClick={reset}>Start a blank draft</button>}
    </div>
    {work.example&&<p className="gd-callout" role="status">Fictional example for practice. Start a blank draft to use your own facts.</p>}
    {Object.values(work.plan).some(Boolean)&&<details className="gd-more theme-plain" data-private-work><summary>Refer to my plan</summary>
      {Object.entries(work.plan).map(([key,val])=>val&&<p key={key}>{val}</p>)}</details>}
    {work.revision===undefined?<>{t.fields.map(f=><Field key={f.id} name={"field-"+f.id} label={f.label} hint={f.hint} value={fields[f.id]} change={v=>{patch({fields:{...fields,[f.id]:v}});status("")}}/>)}
    <div className="gd-callout" data-private-work><strong>Review the wording</strong>
      {checks.length?<ul>{checks.map(c=><li key={c}>{c}</li>)}</ul>:<p>Check the facts, required language and access options with the responsible team before using the draft.</p>}
    </div></>:<div className="gd-callout"><p>You are editing the assembled text. Field checks apply only to the original entries.</p>
      <button className="gd-txt" onClick={()=>{if(window.confirm("Return to the fields and discard edits to the assembled text?")){patch({revision:undefined});status("")}}}>Return to original fields</button></div>}
    <div data-private-work className="gd-field">
      <label htmlFor="gd-draft">Your draft</label><p className="gd-note" id="gd-edit-tip">Edit the text below to customize the assembled draft. Keep required wording intact.</p>
      <textarea aria-describedby="gd-edit-tip" ref={draftBox} rows={11} id="gd-draft" value={draft} maxLength={32000} onChange={e=>{patch({revision:e.target.value});status("")}}/>
    </div>
    <div className="gd-actions">
      <button className="gd-btn" disabled={!hasData||!draft.trim()} onClick={()=>file("One-DSD-"+work.task+".txt",(work.example?"Fictional example · for practice only\n\n":"")+draft)}>Download draft</button>
      <button className="gd-btn outline" disabled={!hasData||!draft.trim()} onClick={copy}>Copy draft</button>
      <button className="gd-txt" onClick={()=>go("review")}>Plan follow-up →</button>
    </div><p role="status">{copied}</p>
  </>
}
export function Review({work,patch}:Props){
  const t=tasks[work.task], f=work.follow;
  const [message,setMessage]=useState("");
  const change=(key:string,v:string)=>{patch({follow:{...f,[key]:v}});setMessage("")};
  return <>
    <h2>Check what changed</h2>
    <p className="gd-story">{t.outcome}</p>
    <Field name="owner" label="Who will follow up?" hint="Identify the responsible role. Leave out names." value={f.owner} change={v=>change("owner",v)}/>
    <div className="gd-field"><label htmlFor="gd-date">When will you check back?</label>
      <div className="gd-actions"><input type="date" id="gd-date" value={f.date||""} onChange={e=>change("date",e.target.value)}/>
      <button type="button" className="gd-btn outline" disabled={!f.date} onClick={()=>{
        try{file("One-DSD-follow-up.ics",calendar(f.date,work.task,location.origin),"text/calendar");setMessage("Open the file in your calendar to add the reminder. It contains a link to this tool and no work notes.")}
        catch{setMessage("Enter a valid review date.")}
      }}>Download calendar reminder</button></div><p role="status" className="gd-note">{message}</p></div>
    <Field name="measure" label="What will you compare?" hint="Choose a sign of improvement and a way to hear from people affected." value={f.measure} change={v=>change("measure",v)}/>
    <Field name="people" label="What changed for people?" value={f.people} change={v=>change("people",v)}/>
    <Field name="process" label="What changed in the way we work?" value={f.process} change={v=>change("process",v)}/>
    <Field name="report" label="What will you share back, and with whom?" value={f.report} change={v=>change("report",v)}/>
    <div className="gd-callout"><strong>Next step</strong><p>{!f.owner?.trim()||!f.date?"Agree on a responsible role and a review date.":!f.measure?.trim()?"Choose a measure before making the change.":!f.people?.trim()||!f.process?.trim()?"Compare the results with what people tell you. Record both effects when you know them.":!f.report?.trim()?"Agree how to share the results and any unresolved questions.":"Review the notes with the people involved and agree on any adjustment."}</p></div>
    <button className="gd-btn" onClick={()=>file("One-DSD-"+work.task+"-notes.txt",packet(work,work.revision??templates[work.task].compose(work.fields)))}>Download complete notes</button>
  </>
}
