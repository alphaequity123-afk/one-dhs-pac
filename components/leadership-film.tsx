"use client";

import { memo, useRef } from "react";
import { NarratedMedia, clock } from "./narrated-media";
import "./equity-goal-player.css";
import "./leadership-film.css";

type Scene = {at:number; text:string; image?:string; alt?:string};
type Film = {
  revision?:string;
  id:string; title:string; duration:number;
  scenes:Scene[];
  paragraphs:string[];
  sections:(number|string)[][];
};

// Keep the card underneath while the new picture decodes, including on a chapter jump.
const Picture = memo(function Picture({scene,active}:{scene:Scene;active:boolean}) {
  return <img className="dn-photo" src={scene.image} alt={scene.alt} aria-hidden={!active}
    loading="eager" decoding="async"
    ref={el=>{if(el?.naturalWidth)el.dataset.ready="yes"}}
    onLoad={e=>e.currentTarget.dataset.ready="yes"}/>;
});

const LeadershipScreen = memo(function LeadershipScreen({header,scene,nearby}:{
  header:string;scene:Scene;nearby?:Scene;
}){
  const length=scene.text.length;
  return <>
    <div className="dn-goal">{header}</div>
    <div className="dn-stage" aria-live="off">
      <div className="dn-opening" key={scene.at} data-length={length>53?"long":length>35?"medium":"short"}>
        <strong>{scene.text}</strong>
      </div>
      {[scene,nearby].map(s=>s?.image?<Picture key={s.at} scene={s} active={s===scene}/>:null)}
    </div>
  </>;
});

export function LeadershipFilm({film}: {film: Film}) {
  const audio=useRef<HTMLAudioElement>(null);
  const base="/leadership-films/"+film.id;
  const version=film.revision?"?v="+film.revision:"";
  const overview=film.id.startsWith("leadership-office-");
  function chapter(start:number){
    const el=audio.current;
    if(!el)return;
    el.currentTime=start;
    void el.play().catch(()=>el.focus());
    const frame=el.closest(".leadership-film");
    frame?.scrollIntoView({block:"start"});
    frame?.querySelector<HTMLButtonElement>(".play-film")?.focus({preventScroll:true});
  }
  return <div className="leadership-film goal-lesson" id="watch-leadership">
    <NarratedMedia key={film.id} audioRef={audio} title={film.title} src={base+".mp3"+version}
      trackSrc={base+".vtt"+version} duration={film.duration} slides={time=>{
        const i=Math.max(0,film.scenes.findLastIndex(s=>s.at<=time+.001));
        const scene=film.scenes[i];
        // Only retain the departing photo through the fade. Start the next one eight seconds ahead.
        const previous=film.scenes[i-1];
        const nearby=previous?.image && time-scene.at<.45 ? previous :
          film.scenes.find(s=>s.image && s.at>time+.001 && s.at<=time+8);
        const header=overview?String(film.sections.findLast(([start])=>Number(start)<=time+.001)?.[1]??film.title):film.title;
        return <LeadershipScreen scene={scene} nearby={nearby} header={header}/>;
      }}/>
    <details className="lead-chapters">
      <summary>Play a section</summary>
      {film.sections.map(([time,name])=><button key={name} type="button" onClick={()=>chapter(Number(time))}>
        <span>{clock(Number(time))}</span> {name}</button>)}
    </details>
    <details><summary>Read transcript</summary>
      {film.paragraphs.map((p,i)=><p key={i}>{p}</p>)}
      <a href={base+".vtt"+version} download>Download captions</a>
    </details>
  </div>;
}
