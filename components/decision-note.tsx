"use client";

import { useId, useEffect, useState } from "react";
import s from "./action.module.css";

type NoteProps = { title:string; issue:string; goal:string; next:string; check:string; role:string; source:string; scope:string };
export function DecisionNote({title,issue,goal,next,check,role,source,scope}:NoteProps){
 const id=useId();
 const [enabled,setEnabled]=useState(false);
 useEffect(()=>setEnabled(true),[]);
 const [ready,setReady]=useState(false);
 const [status,setStatus]=useState("");
 function save(form:HTMLFormElement){
  const data=new FormData(form);
  const read=(field:string)=>String(data.get(field)||"").trim()||"To confirm";
  const body=[
   "Decision for discussion",title,"",scope,"Equity goal — "+goal,"",
   "Decision still open",read("decision"),"",
   "What people affected said matters",read("voice"),"",
   "What is known and what is missing",read("evidence"),"Question to test — "+issue,"",
   "Proposed change and an alternative",read("options"),"Risk to watch — "+read("risk"),"",
   "Action and authority",read("responsibility"),role,"Suggested work product — "+next,"",
   "Follow-up",read("follow"),"Suggested outcome check — "+check,"",
   "Related program guidance",source,"",
   "Working note for discussion. Confirm facts, authority and applicable policy before acting."
  ].join("\r\n");
  const url=URL.createObjectURL(new Blob([body],{type:"text/plain;charset=utf-8"}));
  const link=document.createElement("a");link.href=url;link.download="decision-for-discussion.txt";document.body.appendChild(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
  setStatus("Download requested. Your entries remain here until you clear them or leave this page.");
 }
 return <details data-private="" className={s.note}>
   <summary>Prepare a note for a decision meeting</summary>
   <p id={id}>Use a general description. Leave out names, case numbers and confidential details. Entries stay on this page until you leave or change the selection. Save a copy before switching. A download is a plain text file on your device.</p>
   <form autoComplete="off" aria-describedby={id} onChange={()=>{setStatus("");setReady(true)}} onReset={()=>{setStatus("Entries cleared.");setReady(false)}} onSubmit={e=>{e.preventDefault();save(e.currentTarget)}}>
    <fieldset disabled={!enabled} style={{border:0,padding:0,minWidth:0,margin:0}}>
    {[
     ["decision","What decision can still change?"],
     ["voice","What outcome do the people affected want? How do you know?"],
     ["evidence","What evidence supports that account? Whose experience is missing?"],
     ["options","What change would you recommend? What other option did you consider?"],
     ["risk","Who might take on extra time, expense or risk under each option?"],
     ["responsibility","What can staff do now? Which decision needs another role or office?"],
     ["follow","Who will check the result, when, and how will people hear back?"]
    ].map(([name,label])=><label key={name}>{label}<textarea name={name} rows={2} maxLength={1600}/></label>)}
    <button type="submit">{ready?"Download the working note":"Download a blank working note"}</button>
    <button type="reset">Clear entries</button><p role="status">{status}</p>
    </fieldset>
   </form>
 </details>
}
