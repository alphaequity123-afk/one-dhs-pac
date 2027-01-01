"use client";
import { useRef } from "react";
import tracks from "@/data/dsd-orientation.json";
import { NarratedMedia } from "./narrated-media";
import "./dsd-narration.css";

import { EquityGoalPlayer } from "./equity-goal-player";

// These times belong to the DSD welcome recording. Course visuals have their own cues.
const welcomeStills = [
 [79.007,87.412,"/essentials/lead-3840.avif","A colleague shares a concern with the team."],
 [103.505,112.444,"/essentials/listen-3840.avif","Two people listening to each other across a table."],
 [119.125,124.373,"/essentials/community-3840.avif","Community members sharing a meal."],
 [141.79,145.417,"/essentials/research-3840.avif","Colleagues comparing information on a laptop."],
 [145.417,148.978,"/essentials/learn-3840.avif","A team discussing a decision around a table."],
 [164.295,168.86,"/essentials/plan-3840.avif","A colleague brings the group's ideas together on a planning board."],
 [177.718,186.186,"/dsd-orientation/morning-ride.webp","An accessible van is ready for the morning ride to work."]
] as const;
const welcomePoints = [
 [59.763,73.089,[[65.523,"Who has that opportunity?"],[69.107,"Where is it uneven?"],[70.771,"What can we change?"]]],
 [91.92,99.196,[[93.499,"Where someone lives"],[97.297,"The language they use"]]],
 [129.73,138.462,[[134.168,"People’s experiences"],[135.874,"The numbers"]]]
] as const;

function WelcomeScenes({time,title}:{time:number;title:string}){
 const points=welcomePoints.find(([start,end])=>time>=start && time<end)?.[2];
 return <>
  <div className="dn-opening dn-welcome-title">
   <strong>{title}</strong>
   {points && <ul>{points.map(([at,text])=>
     <li key={at} style={{visibility:time>=at?"visible":"hidden"}}>{text}</li>
   )}</ul>}
  </div>
  {welcomeStills.map(([start,end,src,alt])=>{
    // Give each photo a head start, including on seek. Keep the card until it loads.
    if(time<start-12 || time>end+1) return null;
    return <img key={src} src={src} alt={alt} className="dn-photo" loading="eager"
      aria-hidden={time<start || time>=end}
      ref={el=>{if(el?.naturalWidth) el.dataset.ready="yes"}}
      onLoad={e=>e.currentTarget.dataset.ready="yes"}/>;
  })}
 </>;
}

export function DsdNarration({index}:{index:number}){
 if(index>0) return <EquityGoalPlayer key={index} index={index}/>;
 return <Welcome/>;
}

function Welcome(){
 const player=useRef<HTMLAudioElement>(null);
 const a=tracks[0];
 const path="/dsd-orientation/0";
 const version="?v=monday-welcome-1";
 return <section className="dsd-narr goal-lesson division-welcome" aria-label={a.title}>
  <NarratedMedia audioRef={player} title={a.title} duration={Number(a.caps.at(-1)![1])}
   src={path+".mp3"+version} trackSrc={path+".vtt"+version}
   slides={time=>{
    const pos=Math.max(0,a.scenes.findLastIndex(s=>Number(s[0])<=time+.001));
    const title=pos===0?a.scenes[0][1]:time<35.939?"“My ride comes at eight.”":"Will both come through?";
    return <div className="dn-stage" data-goal="0" aria-live="off">
     {pos<=a.photo ? <div className="dn-welcome-cover">
       <img alt={a.alt} src="/images/home/people-access-culture-hero.webp" fetchPriority="high"/>
       <div><span>One DSD · People, Access and Culture</span><strong>{title}</strong></div>
     </div> : <WelcomeScenes time={time} title={String(a.scenes[pos][1])}/>}
    </div>;
   }}/>
  <details><summary>Read the narration</summary>
    {a.script.split("\n\n").map((p,i)=><p key={i}>{p}</p>)}
    <a href={path+".vtt"+version} download>Download English captions</a>
  </details>
 </section>;
}
