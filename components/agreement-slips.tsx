"use client";
import { useState } from "react";
import type { UnitId } from "@/lib/unit";
import RecurringPattern from "./recurring-pattern";
import s from "./agreement-slips.module.css";

const examples = {
  dsd: {
    title: "Waiver review",
    agreement: "Before we change the review schedule, we check how much time people have to respond.",
    slip: "The lead is about to approve a new schedule. No one has checked when a person who needs an interpreter could ask a question and get an answer.",
    lines: [
      "Can we pause before we approve this? We agreed to check whether someone using an interpreter would have time to act on the answer.",
      "Thanks for catching that. I skipped that check. I’ll hold the draft schedule and walk through a fictional notice with the colleague who arranges interpreters.",
      "At Thursday’s review, I’ll show the team where the timing works, what we still need to ask, and what we changed. I’ll also reply to the colleague who raised it."
    ]
  },
  dhs: {
    title: "Shared notice",
    agreement: "Before either program sends a shared notice, we agree who will return the call.",
    slip: "Two programs are ready to send the same letter. Both list the same phone number. Each expects the other program to call the person back.",
    lines: [
      "Can we pause before this goes out? If someone calls that number, which program will call them back?",
      "Thanks for flagging it. I assumed the handoff was clear. I’ll bring the two program contacts together to try a fictional call and agree who owns the callback.",
      "Before the notice goes out, I’ll send both teams the revised sentence and the callback role. At our next check-in, I’ll ask the colleague who spotted the gap whether the new wording answers their question."
    ]
  }
};
const labels = ["What anyone can say", "What the lead will do", "When the team will hear back"];
const hints = ["Name the agreement and the step that was missed.", "Acknowledge the concern and name one action within the lead’s authority.", "Say who will report back, to whom, and when."];

export default function AgreementSlips({unit}:{unit:UnitId}) {
  const ex=examples[unit], agency=unit==="dsd"?"One DSD":"One DHS";
  const [lines,setLines]=useState(["","",""]);
  const [status,setStatus]=useState("");
  function download() {
    const body=[agency+" · Writing a team agreement","When an agreement slips","Practice example · "+ex.title,"",...labels.map((label,i)=>label+"\n"+(lines[i].trim()||"(Open for discussion)")+"\n"),"At the next meeting, ask what changed and what still needs attention."].join("\n");
    const url=URL.createObjectURL(new Blob([body],{type:"text/plain;charset=utf-8"}));
    const a=document.createElement("a"); a.href=url;a.download="one-"+unit+"-team-agreement.txt";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);setStatus("Your three-line draft is ready to download.");
  }
  return <><section id="when-an-agreement-slips" className={s.exercise} aria-labelledby="slips-title">
    <p className={s.kicker}>{agency} · Team practice</p>
    <h2 id="slips-title">When an agreement slips</h2>
    <p>Pick one agreement your team already has. Practice what happens when someone notices a missed step while there’s still time to change the decision. You can speak, write, or pass.</p>
    <div className={s.example}><h3>Try it · {ex.title}</h3><p><strong>Our agreement.</strong> {ex.agreement}</p><p>{ex.slip}</p>
      <details><summary>See how the conversation could sound</summary><dl>{ex.lines.map((line,i)=><div key={line}><dt>{labels[i]}</dt><dd>“{line}”</dd></div>)}</dl></details>
    </div>
    <h3>Write your team’s three lines</h3>
    <p>Try the fictional example or use your own everyday work agreement. Keep names and case details out. Your draft clears when you reload.</p>
    <button type="button" className="button secondary" disabled={lines.every(v=>v.trim())} onClick={()=>{setLines(old=>old.map((v,i)=>v.trim()?v:ex.lines[i]));setStatus("Example added to the empty lines. Your own wording was kept.");}}>Fill empty lines with the example</button>
    {labels.map((label,i)=><div className={s.field} key={label}><label htmlFor={"slip-line-"+i}>{i+1}. {label}</label><p id={"slip-hint-"+i}>{hints[i]}</p><textarea id={"slip-line-"+i} aria-describedby={"slip-hint-"+i} value={lines[i]} rows={2} maxLength={900} autoComplete="off" onChange={e=>{const value=e.target.value;setLines(old=>old.map((v,n)=>n===i?value:v));setStatus("");}}/></div>)}
    <button type="button" className="button" onClick={download} disabled={!lines.some(v=>v.trim())}>Download the three lines</button><p role="status">{status}</p>
    <p><strong>At your next meeting,</strong> ask what changed after someone spoke up. If the words didn’t help, revise them together.</p>
    <aside><strong>When to use the workplace process</strong><p>For harassment, discrimination, retaliation, or safety concerns, use the established workplace process. No one has to try this conversation first.</p></aside>
    <p>Has this happened more than once? <a href="#why-does-this-keep-happening">Try “Why does this keep happening?”</a></p>
  </section><RecurringPattern unit={unit} /></>;
}
