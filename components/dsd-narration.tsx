"use client";
import { useRef, useState } from "react";
import { MediaFailure } from "./media-failure";
import tracks from "@/data/dsd-orientation.json";
import "./dsd-narration.css";

import { EquityGoalPlayer } from "./equity-goal-player";

export function DsdNarration({index}:{index:number}){
 if(index>0) return <EquityGoalPlayer key={index} index={index}/>;
 return <Welcome/>;
}

function Welcome(){
 const index=0;
 const player=useRef<HTMLAudioElement>(null);
 const a=tracks[index], [time,setTime]=useState(0),[cc,setCC]=useState(true);
 const pos=Math.max(0,a.scenes.filter(s=>Number(s[0])<=time).length-1);
 const point=(i:number)=>a.scenes[i][1];
 const cue=a.caps.find(c=>Number(c[0])<=time && Number(c[1])>time);
 const version="";
 const path="/dsd-orientation/0";
 return <section className="dsd-narr" aria-label={a.title}>
  <div className="dn-stage" data-goal="0" aria-live="off">
   {pos===a.photo ? <img alt={a.alt} src={path+".webp"}/> :
    <div><span>One DSD · People, Access and Culture</span><strong>{point(pos)}</strong></div>}
  </div>
  {cc && <div className="dn-caption" aria-live="off">{cue?.[2]}</div>}
  <div className="dn-controls">
    <MediaFailure message="The audio could not load. Read the narration below or try again."><audio ref={player} key={path} controls preload="metadata" aria-label={a.title} onTimeUpdate={e=>setTime(e.currentTarget.currentTime)} onSeeked={e=>setTime(e.currentTarget.currentTime)} src={path+".mp3"+version}>
      <track kind="captions" src={path+".vtt"+version} srcLang="en" label="English"/>
    </audio></MediaFailure>
    <button type="button" aria-label="Closed captions" aria-pressed={cc} onClick={()=>setCC(!cc)}>CC {cc?"on":"off"}</button>
  </div>
  <details><summary>Read the narration</summary>{a.script.split("\n\n").map((p,i)=><p key={i}>{p}</p>)}<a href={path+".vtt"+version} download>Download English captions</a></details>
 </section>
}
