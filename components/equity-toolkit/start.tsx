"use client";
import {useState,useEffect} from "react";
import {roleExample} from "./goal-walk";
import {roles,walk,home} from "./teaching";
import {cases,roleCases} from "./cases";

export function WorkChooser(){
 const [ready,setReady]=useState(false);
 useEffect(()=>setReady(true),[]);
 const [job,setJob]=useState("");
 const [choice,setChoice]=useState("");
 const role=roles.find(r=>r.id===job);
 const available=role?roleCases[role.id].map(id=>cases.find(c=>c.id===id)!):cases;
 const active=available.find(c=>c.id===choice)??available[0];
 return <section className="ea-select" aria-labelledby="your-work" id="work">
  <h2 id="your-work">What kind of work do you do?</h2>
  <p>Choose a decision you might face. You can try another role at any time.</p>
  <div className="ea-choices">
   <label>Your work area<select disabled={!ready} value={job} onChange={e=>{setJob(e.target.value);setChoice("")}}>
    <option value="">All work areas</option>{roles.map(r=><option value={r.id} key={r.id}>{r.title}</option>)}</select></label>
   <label>What you’re working on<select disabled={!ready} value={active.id} onChange={e=>setChoice(e.target.value)}>
    {available.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
  </div>
  <div className="ea-summary" aria-live="polite">
   <p>{active.proposal}</p>
   <p><strong>What you’ll prepare</strong><br/>{active.work}</p>
  </div>
  <a className="kit-action" href={walk+"?case="+active.id+(role?"&role="+role.id:"")}>Work through this decision</a>
  {role&&<p><a href={walk+"?case=home-access&role="+role.id}>Try this role in the Home Access Bridge proposal</a></p>}
  {role&&roleExample(role.id)}
  {role&&<details><summary>Another example for your role</summary>
    <h3>{role.decision}</h3><p>{role.doThis}</p><p>{role.output}</p><p>{role.test}</p>
    <a href={home+"?example="+role.example+"#situations"}>Compare two approaches</a></details>}
 </section>;
}
