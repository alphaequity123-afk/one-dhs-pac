"use client";

import { useEffect, useRef, useState } from "react";

const fields = [
  ["period","Reporting period","Quarter and year, or a date range"],
  ["area","Work area","Choose a work area"],
  ["goal","Primary equity goal","Choose a goal"],
  ["change","What action did the team take?","Describe the decision or change."],
  ["result","What changed for staff or people receiving services?","Describe the evidence, or write “To confirm” and what you will check."],
  ["voice","What did staff and community members share?","Summarize suggestions and concerns without identifying anyone."],
  ["review","What still needs attention?","Note the improvement or decision requested."],
  ["owner","Who will respond, and when?","Responsible role, review date and how people will hear back."],
] as const;
const areas=["Disability Services and Access","Culture and Community","People and Leadership","Equity in Practice","Other work area"];

export function QuarterlyEquityNote({division,goals}:{division:boolean,goals:string[]}) {
  const panel=useRef<HTMLDetailsElement>(null);
  const [draft,setDraft]=useState<Record<string,string>>({});
  const [message,setMessage]=useState("");
  const [confirm,setConfirm]=useState(false);
  useEffect(()=>{
    function reveal(){
      if(location.hash==="#quarterly-update" && panel.current){
        panel.current.open=true;
        panel.current.scrollIntoView({block:"start"});
      }
    }
    reveal();
    window.addEventListener("hashchange",reveal);
    return ()=>window.removeEventListener("hashchange",reveal);
  },[]);
  const filled=Object.values(draft).some(x=>x.trim());
  const summary=["Quarterly equity update · Working draft",...fields.map(([key,label])=>
    label+"\n"+(draft[key]?.trim() || (key==="result"?"To confirm":"—")))].join("\n\n");
  function download(){
    const url=URL.createObjectURL(new Blob([summary+"\n"],{type:"text/plain;charset=utf-8"}));
    const anchor=document.createElement("a");
    anchor.download="quarterly-equity-draft.txt";
    anchor.href=url;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    setMessage("Download requested. Use your approved reporting channel to share a reviewed summary.");
  }
  return <details className="lead-extras lc-quarter" id="quarterly-update" ref={panel}>
    <summary>Draft a quarterly equity update</summary>
    <p>Use one update per activity. Anyone on the team can contribute an observation. Leave out names, case details and information that could identify a small group.</p>
    <p id="note-privacy">This optional draft stays in the open page. Download it before leaving. There’s no automatic submission or tracking of individual learning.</p>
    {division && <p>One DSD section representatives can help bring concerns to leaders and share decisions with staff. <a href="/learn/equity-in-practice#quarterly-reporting" target="_blank" rel="noopener noreferrer">See the division reporting path (opens in a new tab)</a>.</p>}
    <div className="lc-fields" role="group" aria-label="Quarterly update" aria-describedby="note-privacy">
      {fields.map(([key,label,hint])=>{
        const choices=key==="area"?areas:key==="goal"?goals:null;
        const bind={id:"lc-"+key,value:draft[key]??"",autoComplete:"off",
          onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement>)=>{
            setDraft({...draft,[key]:e.target.value});setConfirm(false);setMessage("");
          }};
        return <label key={key} htmlFor={bind.id}>{label}
          {choices?<select {...bind}><option value="">{hint}</option>
          {choices.map(option=><option key={option}>{option}</option>)}</select> :
          key==="period"?<input {...bind} placeholder={hint} maxLength={80}/>:
          <textarea {...bind} rows={3} placeholder={hint} spellCheck={false}/>}
        </label>;
      })}
    </div>
    <div className="lc-links">
      <button type="button" className="lc-call" disabled={!filled} onClick={download}>Download text draft</button>
      <button type="button" className="lc-clear" disabled={!filled} onClick={()=>{
        if(!confirm){setConfirm(true);return}
        setDraft({});setConfirm(false);setMessage("The draft is clear.");
        document.getElementById("lc-period")?.focus();
      }}>{confirm?"Confirm clear draft":"Clear draft"}</button>
      {confirm && <button type="button" className="lc-clear" onClick={()=>setConfirm(false)}>Keep draft</button>}
    </div>
    <span role="status">{message}</span>
  </details>;
}
