"use client";

import { useRef } from "react";
import tracks from "@/data/dsd-orientation.json";
import { goalScenes } from "./equity-goal-scenes";
import { NarratedMedia } from "./narrated-media";
import "./equity-goal-player.css";

const secondaryAlt = [
  "", "Two people discuss service access across a table.",
  "Community members gather for a follow-up discussion.",
  "Colleagues compare documents around a meeting table.",
  "A team works through an example together at a whiteboard.",
  "A business owner reviews paperwork at a desk.",
  "Three people review a sample notice together.",
];

function CommunityComparison({cue, visible}:{cue:number;visible:boolean}) {
  return <div className="dn-pair" aria-hidden={!visible}>
    {["first","second"].map((name,i)=>{
      const started = cue >= 14+i;
      return <div key={name}>
        <img alt={i?"Community members reviewing documents together.":"Community members exchanging views at a table."}
          src={"/dsd-orientation/1-"+name+".webp"} loading="eager" />
        <b>Community {i?"B":"A"}</b>
        <span>{cue<12 ? "" : started
          ? (i?"24 of 48 started":"36 of 48 started")
          : "48 approved"}</span>
        <em>{cue>=16 ? (i?"50%":"75%") : ""}</em>
      </div>;
    })}
  </div>;
}

function GoalScreen({index, time}:{index:number;time:number}) {
  const track = tracks[index], scenes = goalScenes[index];
  const cue = Math.max(0,track.caps.findLastIndex(([start])=>Number(start)<=time+.001));
  const closing = cue === track.caps.length-1;
  const scene = closing ? scenes[0] : scenes.findLast(s=>s.cue<=cue)!;
  const text = scene.text;
  return <>
    <div className="dn-goal">Goal {index} · {track.title}</div>
    <div className="dn-stage" data-goal={index} aria-live="off">
      <div key={scene.cue} className="dn-opening" data-length={text.length>53?"long":text.length>35?"medium":"short"}
        aria-hidden={scene.comparison}>
        {scene.context && <span>{scene.context}</span>}
        <strong>{text}</strong>
      </div>
      {index===1 && <CommunityComparison visible={!!scene.comparison} cue={cue}/>}
      {(["main","second"] as const).map(kind=>
        <img key={kind} className="dn-photo" loading="eager"
          src={"/dsd-orientation/"+index+(kind==="main"?"":"-b")+".webp"}
          alt={kind==="main"?track.alt:secondaryAlt[index]} aria-hidden={scene.image!==kind}
          ref={el=>{if(el?.naturalWidth) el.dataset.ready="yes"}}
          onLoad={e=>e.currentTarget.dataset.ready="yes"}/>
      )}
    </div>
  </>;
}

const explore = [
 [],
 [[3,"Compare start rates","Both groups had 48 approvals. In one, 12 people were still waiting. In the other, 24 were. Looking only at approvals hides a 25 percentage point gap in starts."],[4,"Follow the referral","The list looked complete. The providers were full. Ask people still waiting what happened when they called, then check whether availability changed."]],
 [[3,"Leave time to respond","Someone using a communication device may still be composing a thought when the discussion moves on. Make space before closing the decision."],[7,"Show what changed","If the meeting date changes after feedback, share the new date in the formats people requested and explain what remains open."]],
 [[2,"Examine the interview","If accuracy matters more than speed, consider how a timed exercise affects applicants who use assistive technology."],[5,"Trace the next opportunity","If staff hear about mentoring in hallway conversations, who misses out? Share the invitation in an accessible place and check who participates."]],
 [[2,"Listen for choice","A relative begins answering. Ask the person how they want the relative involved, then give them time to respond."],[7,"Try another opening","With a colleague, rehearse a different way to invite the person into the conversation. Leave identifying details out."]],
 [[5,"Follow a potential bidder","An accessible posting can still miss disability-owned firms. Explore where the notice circulates and who reaches the submission stage."],[9,"Follow the service user","A supplier demonstrates the homepage. Ask to see a whole appointment confirmed using a keyboard and screen reader."]],
 [[3,"Read the request","Can someone identify the document, deadline and destination in their preferred language and format?"],[6,"Trace delivery","Try sending a sample document with assistive technology. Check whether the confirmation tells the sender where it arrived and what happens next."]]
] as const;

export function EquityGoalPlayer({index}:{index:number}) {
  const audio = useRef<HTMLAudioElement>(null);
  const track = tracks[index];
  const path = "/dsd-orientation/"+index;
  const version = index===6?"?v=goal-definition-1":"?v=neutral-2";
  const question = goalScenes[index][0].text;
  function replay(scene:number) {
    const el=audio.current;
    if(!el) return;
    el.currentTime=Number(track.scenes[scene][0]);
    void el.play().catch(()=>el.focus());
    el.closest(".narrated")?.querySelector<HTMLButtonElement>(".play-film")?.focus();
  }
  return <section className="dsd-narr goal-lesson" aria-label={track.title}>
    <NarratedMedia audioRef={audio} title={track.title} duration={Number(track.caps.at(-1)![1])}
      src={path+".mp3"+version} trackSrc={path+".vtt"+version}
      slides={time=><GoalScreen index={index} time={time}/>}/>
    <div className="dn-explore">
      <b>Explore the example</b>
      {explore[index].map(([scene,label,detail])=><details key={label}
        onToggle={e=>{if(e.currentTarget.open) audio.current?.pause()}}>
        <summary>{label}</summary><p>{detail}</p>
        <button type="button" onClick={()=>replay(scene)}>Replay this moment</button>
      </details>)}
    </div>
    <details><summary>Review the key points</summary>
      <p>{question}</p><ol>{track.scenes.map(([start,point],i)=><li key={start}>
        {index===1 && i===3 ? "Community A had 36 of 48 start services, or 75%. Community B had 24 of 48, or 50%."
          : index===5 && i===8 ? "Can people use what we bought?" : point}
      </li>)}</ol>
    </details>
    <details><summary>Read the narration</summary>
      {track.script.split("\n\n").map((p,i)=><p key={i}>{p}</p>)}
      <a href={path+".vtt"+version} download>Download English captions</a>
    </details>
  </section>;
}
