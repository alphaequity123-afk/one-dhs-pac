"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { PLAN_FIELDS, REPORT_FIELDS } from "@/lib/community-outreach/outreach";
import { calendarFile, suggestedDate, timeline, validDate } from "@/lib/community-outreach/meeting-calendar";
import styles from "./meeting.module.css";

type Values = Record<string,string>;
type Field = {key:string; label:string; help?:string};
const subscribe = () => () => {};
const stages: {id:string; label:string; title:string; fields:readonly Field[]}[] = [
  {id:"decision", label:"Decision", title:"What can people still change?", fields:PLAN_FIELDS.slice(0,4)},
  {id:"invitation", label:"Invitation", title:"How can people take part?", fields:[...PLAN_FIELDS.slice(4),
    {key:"invitation", label:"Draft an invitation", help:"Include the decision, date, place, support, payment and a way to contribute privately or decline."}]},
  {id:"meeting", label:"Meeting", title:"What will you try together?", fields:[
    {key:"opening", label:"How will you open the conversation?", help:"Name a choice the group can influence and a limit. Ask what’s missing."},
    {key:"options", label:"Which two options will you compare?", help:"Try both with the same situation. Who bears the extra work?"},
    {key:"agreement", label:"What did people agree on?", help:"Read back the decision, any disagreement and who will take the next step."}]},
  {id:"report-back", label:"Report back", title:"What changed after the meeting?", fields:REPORT_FIELDS},
];
const fields = stages.flatMap(stage => stage.fields);
const dateFormat = new Intl.DateTimeFormat("en-US",{weekday:"short",month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});
const heading = "Community engagement plan";
function asText(values:Values, date:string) {
  // Indent each answer so a pasted heading inside a note stays part of that note.
  return [heading, "Meeting date   "+date, ...fields.map(f=>f.label+"\n  "+(values[f.key]??"").replaceAll("\n","\n  "))].join("\n\n")+"\n";
}

function readText(text:string) {
  const [title, when, ...answers] = text.replace(/^\uFEFF/,"").replace(/\r\n?/g,"\n").replace(/\n$/,"").split("\n\n");
  const date = when?.slice("Meeting date   ".length).trim();
  if(title!==heading || !when?.startsWith("Meeting date") || (date && !validDate(date)) || answers.length!==fields.length) return;
  const notes:Values={};
  for(const [i,f] of fields.entries()){
    const prefix = f.label+"\n  ";
    if(!answers[i].startsWith(prefix))return;
    notes[f.key]=answers[i].slice(prefix.length).replaceAll("\n  ","\n");
  }
  return {notes,date:date||""};
}

function download(body:string,mime:string,name:string){
  const link = document.createElement("a");
  const url = URL.createObjectURL(new Blob([body],{type:mime}));
  link.href=url;
  link.download=name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),15000);
}

function Schedule({date,setDate}:{date:string;setDate:(value:string)=>void}){
  const id=useId();
  const events=timeline(date);
  return <details className={styles.helper} id="calendar">
    <summary>Plan the dates</summary>
    <p>Allow six weeks to prepare and four weeks to follow up. Check these dates with participants before you set a time.</p>
    <div className={styles.controls}>
      <label htmlFor={id}>Meeting date</label>
      <input type="date" id={id} min="1901-01-01" max="9998-12-31" value={date} onChange={e=>setDate(e.target.value)} />
      <button type="button" onClick={()=>setDate(suggestedDate())}>Suggest a date</button>
    </div>
    {events.length>0 && <>
      <ol className={styles.schedule}>{events.map(event=><li key={event.day}>
        <time dateTime={event.date}>{dateFormat.format(new Date(event.date))}</time>
        <span><strong>{event.title}</strong> {event.detail}</span>
      </li>)}</ol>
      <button type="button" onClick={()=>download(calendarFile(date),"text/calendar;charset=utf-8","community-meeting-"+date+".ics")}>Download calendar reminders</button>
      <p>Only the dates and task names go into the calendar. No invitations are sent.</p>
    </>}
  </details>;
}

export function EngagementPlan({initiallyOpen,children}:{initiallyOpen:boolean;children:ReactNode}) {
  const root=useRef<HTMLDetailsElement>(null);
  const ready=useSyncExternalStore(subscribe,()=>true,()=>false);
  const base=useId();
  const [values,setValues]=useState<Values>({});
  const [date,setDate]=useState("");
  const [active,setActive]=useState(0);
  const [status,setStatus]=useState("");
  // Open saved links, including the former stand-alone plan and its report section.
  useEffect(()=>{
    function reveal(){
      const panel=root.current;
      if(!panel)return;
      const hash=window.location.hash.slice(1);
      const target=document.getElementById(hash || (initiallyOpen?"plan-title":""));
      if(!target || !panel.contains(target))return;
      const index=stages.findIndex(s=>s.id===hash);
      const selected=hash==="calendar"?2:Math.max(index,0);
      setActive(selected);
      panel.open=true;
      for(let node=target.closest("details");node&&panel.contains(node);node=node.parentElement?.closest("details")??null)node.open=true;
      requestAnimationFrame(()=>{
        const focus=index>=0||hash==="calendar"?document.getElementById(currentId(selected)):target;
        focus?.focus({preventScroll:true});
        (index>=0||hash==="calendar"?panel:target).scrollIntoView({block:"start"});
      });
    }
    reveal();
    window.addEventListener("hashchange",reveal);
    return ()=>window.removeEventListener("hashchange",reveal);
  },[initiallyOpen]);

  function currentId(i:number){return "choose-"+stages[i].id}
  function choose(index:number,focus=false){
    setActive(index);setStatus("");
    if(focus) {
      document.getElementById(currentId(index))?.focus({preventScroll:true});
      root.current?.scrollIntoView({block:"start"});
    }
  }
  const hasNotes=Object.values(values).some(Boolean);
  const schedule = timeline(date);
  const due = (days:number) => dateFormat.format(new Date(schedule.find(item=>item.day===days)!.date));
  async function copy(){
    try{await navigator.clipboard.writeText(asText(values,date)); setStatus("Plan copied. You can paste it into a document.");}
    catch{setStatus("Copying is unavailable. You can save a text file or print your plan.");}
  }
  async function open(file:File){
    try{
      const draft=readText(await file.text());
      if(!draft){setStatus("Choose a text file saved with Save draft in this planner.");return;}
      if((hasNotes||date) && !window.confirm("Replace your current notes and date with this draft?"))return;
      setValues(draft.notes);setDate(draft.date);setStatus("Your draft is open.");
    }catch{setStatus("This file couldn’t be read. Your current notes are still here.");}
  }
  function field(f:Field) {
    const id=base+"-"+f.key;
    return <div className={styles.field} key={f.key}>
      <label htmlFor={id}>{f.label}</label>
      {f.help && <span className={styles.helperText} id={id+"-help"}>{f.help}</span>}
      <textarea id={id} autoComplete="off" rows={f.key==="invitation"?4:2} aria-describedby={f.help?id+"-help":undefined}
        value={values[f.key]??""} onChange={e=>{setValues({...values,[f.key]:e.target.value});setStatus("")}} />
    </div>;
  }
  return <details ref={root} className={styles.planner+" theme-plain"} id="community-planner" open={initiallyOpen||undefined}>
    <summary id="plan-title"><strong className={styles.title}>Plan an engagement</strong><span>Decide what people can shape, invite them in and share what changed.</span></summary>
    <div className={styles.body} data-no-copy="">
      <p className={styles.privacy}>Leave out names and case details. Save before leaving. No invitations or requests are sent.</p>
      <div role="group" aria-label="Parts of your plan" className={styles.switcher}>
        {stages.map((s,i)=><button key={s.id} id={currentId(i)} type="button" disabled={!ready} aria-pressed={active===i} aria-controls={s.id} onClick={()=>choose(i)}>{s.label}</button>)}
      </div>
      <form onSubmit={e=>e.preventDefault()} aria-label="Engagement and report-back plan">
        {stages.map((stage,i)=><fieldset id={stage.id} key={stage.id} disabled={!ready} hidden={i!==active} aria-label={stage.title}>

          {i===2 && <><Schedule date={date} setDate={setDate}/>
            <details className={styles.helper}><summary>Try a one-hour agenda</summary>
              <ul>
                <li><strong>First 10 minutes.</strong> Check access and breaks. Agree on how to take notes and hear from people privately.</li>
                <li><strong>10–20 minutes.</strong> Ask a participant to describe the open choice. Clear up any difference in expectations.</li>
                <li><strong>20–35 minutes.</strong> Ask who might miss out under the current approach. Sketch an alternative together.</li>
                <li><strong>35–50 minutes.</strong> Test both options. Give people time to disagree or suggest a change.</li>
                <li><strong>Last 10 minutes.</strong> Read back the decision, who will follow up and when people can correct the record.</li>
              </ul>
            </details></>}
          {i===3 && schedule.length>0&&<p className={styles.returnDate}>If you met on {dateFormat.format(new Date(date))}, aim to share the draft by {due(2)} and an update by {due(14)}.</p>}
          <div className={styles.fields}>{stage.fields.map(field)}</div>
        </fieldset>)}
      </form>
      <div className={styles.bottom}>
        <details className={styles.files}>
          <summary>Save or print</summary>
          <div className={styles.controls}>
            <button type="button" onClick={()=>{download(asText(values,date),"text/plain;charset=utf-8","engagement-plan.txt");setStatus("Use Open draft to return to your saved text file.")}}>Save draft</button>
            <button type="button" onClick={copy}>Copy plan</button>
            <button type="button" onClick={()=>window.print()}>Print or save PDF</button>
            <button type="button" disabled={!hasNotes&&!date} onClick={()=>{if(window.confirm("Clear the notes and date from this page? Saved copies will stay as they are.")){setValues({});setDate("");setStatus("Notes and date cleared.")}}}>Clear</button>
          </div>
          <label htmlFor={base+"-draft"}>Open draft</label> <input id={base+"-draft"} type="file" accept=".txt,text/plain" onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)void open(file)}}/>
          <p>Keep your text file in an approved location. You can open it here later.</p>
        </details>
        {active<stages.length-1&&<button type="button" className={styles.next} onClick={()=>choose(active+1,true)}>Next · {stages[active+1].label} <span aria-hidden="true">→</span></button>}
      </div>
      <p className={styles.status} role="status">{status}</p>
      <details className={styles.extras}><summary>Examples and planning resources</summary>{children}</details>
    </div>
    <div className={styles.paper} data-no-copy={initiallyOpen?undefined:""} data-download-section={initiallyOpen?"":undefined}>
      <h2>{heading}</h2>
      {date&&<p>Meeting date · {date}</p>}
      {stages.map(stage=><div key={stage.id}><h3>{stage.label}</h3>{stage.fields.map(f=><div key={f.key}><strong>{f.label}</strong><p>{values[f.key]||"____________________________________"}</p></div>)}</div>)}
    </div>
  </details>;
}

