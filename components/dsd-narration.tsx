"use client";
import { useRef, useState } from "react";
import tracks from "@/data/dsd-orientation.json";
import "./dsd-narration.css";

const questions = ["","Who is still waiting?","What can people still change?","Who gets invited to grow?","What changes in the next conversation?","Who gets to compete?","Can the person take the next step?"];
const extraPhotos = [
 [0,""],
 [8,"Two people discussing service access at a table."],
 [7,"Community members gathered for a follow-up discussion."],
 [5,"Colleagues sharing knowledge around a meeting table."],
 [7,"A team learning together at a whiteboard."],
 [5,"A business professional reviewing paperwork."],
 [6,"Three people reviewing written materials together."]
] as const;

const explore = [
 [],
 [[3,"Compare start rates","Both groups had 48 approvals. In one, 12 people were still waiting. In the other, 24 were. Looking only at approvals hides a 25 percentage point gap in starts."],[4,"Follow the referral","The list looked complete. The providers were full. Ask people still waiting what happened when they called, then check whether availability changed."]],
 [[3,"Leave time to respond","Someone using a communication device may still be composing a thought when the discussion moves on. Make space before closing the decision."],[7,"Show what changed","If the meeting date changes after feedback, share the new date in the formats people requested and explain what remains open."]],
 [[2,"Examine the interview","If accuracy matters more than speed, consider how a timed exercise affects applicants who use assistive technology."],[5,"Trace the next opportunity","If staff hear about mentoring in hallway conversations, who misses out? Share the invitation in an accessible place and check who participates."]],
 [[2,"Listen for choice","A relative begins answering. Ask the person how they want the relative involved, then give them time to respond."],[7,"Try another opening","With a colleague, rehearse a different way to invite the person into the conversation. Leave identifying details out."]],
 [[5,"Follow a potential bidder","An accessible posting can still miss disability-owned firms. Explore where the notice circulates and who reaches the submission stage."],[9,"Follow the service user","A supplier demonstrates the homepage. Ask to see a whole appointment confirmed using a keyboard and screen reader."]],
 [[3,"Read the request","Can someone identify the document, deadline and destination in their preferred language and format?"],[6,"Trace delivery","Try sending a sample document with assistive technology. Check whether the confirmation tells the sender where it arrived and what happens next."]]
] as const;

export function DsdNarration({index}:{index:number}){
 const player=useRef<HTMLAudioElement>(null);
 const a=tracks[index], [time,setTime]=useState(0),[cc,setCC]=useState(true);
 const pos=Math.max(0,a.scenes.filter(s=>Number(s[0])<=time).length-1);
 const framing=index>0 && (time<Number(a.caps[2][0]) || time>=a.duration+a.offset);
 const point=(i:number)=>index===5 && i===8?"Can people use what we bought?":a.scenes[i][1];
 const cue=a.caps.find(c=>Number(c[0])<=time && Number(c[1])>time);
 const version=index===0?"":index===6?"?v=goal-definition-1":"?v=neutral-2";
 const path="/dsd-orientation/"+index;
 const [extra,description]=extraPhotos[index];
 const pictures=[
  {cue:index===6?3:a.photo,src:path+".webp",alt:a.alt},
  {cue:extra,src:path+"-b.webp",alt:description}
 ];
 return <section className="dsd-narr" aria-label={a.title}>
  {index>0 && <div className="dn-goal">Goal {index} · {a.title}</div>}
  <div className="dn-stage" data-goal={index} data-blue={index>0 && !framing && pos%2===0} aria-live="off">
   {framing ? <div className="dn-opening"><strong>{questions[index]}</strong></div> : index===0 && pos===a.photo ? <img alt={a.alt} src={path+".webp"}/> :
    <div>{index===0 && <span>One DSD · People, Access and Culture</span>}<strong>{point(pos)}</strong></div>}
   {index===1 && <div className="dn-pair" hidden={pos!==2 && pos!==3}>
    {["first","second"].map((name,i)=><div key={name}>
     <img src={path+"-"+name+".webp"} alt={i?"Community members reviewing documents together.":"Community members exchanging views at a table."}/>
     <b>Community {i?"B":"A"}</b>
     <span>{pos===2?"48 approved":i?"24 of 48 started · 50%":"36 of 48 started · 75%"}</span>
    </div>)}
   </div>}
   {index>0 && pictures.map(pic=>
    <img key={pic.src} loading="eager" className="dn-photo" src={pic.src} alt={pic.alt}
     aria-hidden={pos!==pic.cue} ref={el=>{if(el?.naturalWidth) el.dataset.ready="yes"}} onLoad={e=>e.currentTarget.dataset.ready="yes"}/>
   )}
  </div>
  {cc && <div className="dn-caption" aria-live="off">{cue?.[2]}</div>}
  <div className="dn-controls">
    <audio ref={player} key={path} controls preload="metadata" aria-label={a.title} onTimeUpdate={e=>setTime(e.currentTarget.currentTime)} onSeeked={e=>setTime(e.currentTarget.currentTime)} src={path+".mp3"+version}>
      <track kind="captions" src={path+".vtt"+version} srcLang="en" label="English"/>
    </audio>
    <button type="button" aria-label="Closed captions" aria-pressed={cc} onClick={()=>setCC(!cc)}>CC {cc?"on":"off"}</button>
  </div>
  {index>0 && <div className="dn-explore">
   <b>Explore the example</b>
   {explore[index].map(([scene,label,detail])=><details key={label}
    onToggle={e=>{if(e.currentTarget.open) player.current?.pause()}}>
    <summary>{label}</summary><p>{detail}</p>
    <button type="button" onClick={()=>{const audio=player.current;if(audio){audio.currentTime=Number(a.scenes[scene][0]);void audio.play()}}}>Replay this moment</button>
   </details>)}
  </div>}
  {index>0 && <details><summary>Review the key points</summary>
   <p>{questions[index]}</p><ol>{a.scenes.map(([start],i)=><li key={start}>{index===1 && i===3?"Community A had 36 of 48 start services, or 75%. Community B had 24 of 48, or 50%.":point(i)}</li>)}</ol>
  </details>}
  <details><summary>Read the narration</summary>{a.script.split("\n\n").map((p,i)=><p key={i}>{p}</p>)}<a href={path+".vtt"+version} download>Download English captions</a></details>
 </section>
}