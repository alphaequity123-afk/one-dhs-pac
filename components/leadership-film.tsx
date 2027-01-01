"use client";

import { memo, useEffect, useRef, useState, type RefObject } from "react";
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

type BufferedFilm = {sound?:string; captions?:string};
type Course = {start:boolean; queue:Film[]; continuous:boolean; finish:()=>boolean};

// Only fetch the remaining audio after Play. Nothing is stored between visits.
// Switching to an already playing chapter's cached URL would restart it, so
// assign these sources only at a natural transition.
function useChapterBuffer(audio:RefObject<HTMLAudioElement|null>, film:Film, course?:Course) {
  const buffers=useRef(new Map<string,BufferedFilm>());
  const [clip,setClip]=useState<{id:string; media:BufferedFilm}>();
  const queue=course?.queue;
  const continuous=course?.continuous;
  useEffect(()=>{
    const saved=buffers.current;
    return ()=>{
      for (const entry of saved.values()){
        if(entry.sound) URL.revokeObjectURL(entry.sound);
        if(entry.captions) URL.revokeObjectURL(entry.captions);
      }
      saved.clear();
    }
  },[queue]);

  useEffect(()=>{
    const player=audio.current;
    if(!player || !queue || !continuous)return;
    const controller=new AbortController();
    const remaining=queue.slice(queue.findIndex(item=>item.id===film.id)+1);
    async function prepare() {
      // One chapter at a time, so the playing recording gets priority.
      for (const item of remaining) {
        if(controller.signal.aborted) return;
        if(buffers.current.has(item.id))continue;
        const get=async(ext:string)=>{
          const rev=item.revision?"?v="+item.revision:"";
          const r=await fetch("/leadership-films/"+item.id+ext+rev,{signal:controller.signal});
          if(r.status!==200)return;
          const b=await r.blob();
          if(b.size && /^(audio\/|text\/vtt)/i.test(b.type))return b;
        };
        try{
          const [sound,captions]=await Promise.all([get(".mp3"),get(".vtt")]);
          if(controller.signal.aborted)return;
          if(sound)buffers.current.set(item.id,{sound:URL.createObjectURL(sound),captions:captions&&URL.createObjectURL(captions)});
        }catch{ /* A normal media request is still available. */ }
      }
    }
    if(!player.paused && !player.ended)void prepare();
    else player.addEventListener("playing",prepare,{once:true});
    return ()=>{
      controller.abort();
      player.removeEventListener("playing",prepare);
    }
  },[audio,queue,continuous,film.id]);
  function finish(){
    if(!course?.finish())return;
    const next=course.queue[course.queue.findIndex(item=>item.id===film.id)+1];
    const media=next && buffers.current.get(next.id);
    setClip(media ? {id:next.id,media} : undefined);
  }
  return {prepared:clip?.id===film.id ? clip.media : undefined,finish};
}

export function LeadershipFilm({film,course}: {film: Film;course?:Course}) {
  const audio=useRef<HTMLAudioElement>(null);
  const base="/leadership-films/"+film.id;
  const version=film.revision?"?v="+film.revision:"";
  const {prepared,finish}=useChapterBuffer(audio,film,course);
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
    <NarratedMedia key={course?"course":film.id} course={course?{start:course.start,finish,source:base+".mp3"+version}:undefined} audioRef={audio} title={film.title} src={prepared?.sound??base+".mp3"+version}
      trackSrc={prepared?.captions??base+".vtt"+version} duration={film.duration} slides={time=>{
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
