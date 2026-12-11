"use client";
import { useState } from "react";
import s from "./newcomer-conversations.module.css";

const topics = [
 ["What do you work on, and who relies on it?", "What do people come to you for?", "What do you wish someone had told you when you started?", "How do you like to be asked for help?", "What should I know about how this team works that isn’t written down?"],
 ["What kind of work brings out your best?", "What have you learned elsewhere that might be useful here?", "How do you like to receive feedback?", "What would help you contribute early?"]
];
const directions = ["Questions the newcomer can ask a colleague", "Questions a colleague can ask the newcomer"];
const formats = ["In person", "By video", "By phone", "In writing"];
const labels = ["First contribution we agreed on", "Support or time the team will provide", "When we’ll check back"];
const closing = ["Ask the newcomer what they learned and what is still unclear.", "Ask the team what it learned from the newcomer. What will you change for the next person who joins?"];
export default function NewcomerConversations({unit}:{unit:"dhs"|"dsd"}) {
 const agency=unit==="dsd"?"One DSD":"One DHS";
 const [format,setFormat]=useState("");
 const [chosen,setChosen]=useState<string[]>([]);
 const [plan,setPlan]=useState(["","",""]);
 const [status,setStatus]=useState("");
 const name=unit==="dsd"?"Making a waiver letter easier to use":"Finding the right contact across programs";
 const example=unit==="dsd"?"A new colleague says they’re proud of a letter they rewrote after watching someone try to use it. A waiver lead invites them to review a fictional letter together. They agree to flag one unclear deadline and try a clearer sentence. The lead sets aside time and asks how the colleague would like their contribution shared.":"A new colleague describes tracing a question that kept getting passed between teams. A colleague from each program offers to walk through a fictional shared notice with them. Together they test who answers the first call. The supervisor arranges the introductions and asks how the newcomer would like their contribution shared.";
 function download(){
  const text=[agency+" | Newcomer conversations guide","Plan a short one-to-one conversation with each teammate during work time. Choose willing partners for their roles. Everyone decides what to share. No one speaks for a whole group.","Preferred format — "+(format||"Agree together"),...directions.flatMap((d,i)=>[d,...(topics[i].filter(q=>chosen.includes(q)).length?topics[i].filter(q=>chosen.includes(q)):["Choose a question together."])]),"Strengths conversation with the supervisor","Tell me about work you’re proud of. What made it possible? Which part would you like to use here?",...labels.map((l,i)=>l+" — "+(plan[i].trim()||"To agree together")),"When the work is done, agree how to share the contribution and give credit.","At the check-in",...closing,"Keep names, personnel information, and case details out of this plan.","Adapted from Resource 3, Newcomer conversations guide."].join("\r\n\r\n");
  const url=URL.createObjectURL(new Blob([text],{type:"text/plain;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="one-"+unit+"-newcomer-conversation-plan.txt";document.body.append(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);setStatus("Your conversation plan is ready to download.");
 }
 return <section className={s.guide} id="newcomer-conversations" aria-labelledby="newcomer-title">
 <p className={s.kicker}>{agency} · Team practice</p><h2 id="newcomer-title">Newcomer conversations guide</h2>
 <p>A new colleague has questions about how the work gets done. They also bring experience the team can use. Plan a conversation that makes room for both.</p>
 <div className={s.setup}><h3>Arrange time with each teammate</h3><p>Supervisors and team leads can make space during the workday for a short one-to-one with each colleague. Explain why you’re meeting and offer questions ahead of time. Choose partners for their roles and willingness. Each person chooses what to share. No one needs to speak for a group.</p>
 <label htmlFor="newcomer-format">How would you like to meet?</label><select id="newcomer-format" value={format} onChange={e=>setFormat(e.target.value)}><option value="">We’ll decide together</option>{formats.map(f=><option key={f}>{f}</option>)}</select></div>
 <h3>Choose questions for both people</h3><p>Pick the questions you want to take with you. You can also ask your own or pass on any question.</p>
 <div className={s.pair}>{directions.map((d,i)=><fieldset key={d}><legend>{d}</legend>{topics[i].map(q=><label key={q}><input type="checkbox" checked={chosen.includes(q)} onChange={e=>setChosen(old=>e.target.checked?[...old,q]:old.filter(x=>x!==q))}/><span>{q}</span></label>)}</fieldset>)}</div>
 <h3>Agree on a first contribution</h3><p>In a separate conversation, the supervisor can ask, “Tell me about work you’re proud of. What made it possible? Which part would you like to use here?” Agree on a real first task and the support it will take. When the work is done, ask how the newcomer would like to share it with the team and receive credit.</p>
 <details><summary>Fictional example · {name}</summary><p>{example}</p></details>
 <p className={s.note}>These optional notes clear when the page reloads. Leave out names, personnel information, and case details.</p>
 {labels.map((l,i)=><label className={s.field} key={l}>{l}<textarea value={plan[i]} rows={2} maxLength={700} autoComplete="off" onChange={e=>{const value=e.target.value;setPlan(old=>old.map((v,n)=>n===i?value:v));}}/></label>)}
 <aside><h3>Come back to the conversation</h3><ul>{closing.map(q=><li key={q}>{q}</li>)}</ul></aside>
 <button className="button" type="button" onClick={download}>Download conversation plan</button><p className={s.note}>A plain-text copy includes your selected questions, next steps, and check-in prompts.</p><p role="status">{status}</p>
 <small>Adapted from the program’s inclusion research report, Resource 3, “Newcomer conversations guide.”</small>
 </section>;
}
