"use client";

import {useEffect,useRef,useSyncExternalStore,type ReactNode} from "react";
import library from "@/data/community-lessons.json";
import reading from "@/data/community-oral-history.json";
import styles from "./community-lesson.module.css";

type Item={label:string;href:string;draft:boolean;extra?:string};
const entries:Record<string,Item>=library;
// Server-rendered buttons should wait for their click handlers.
const subscribe = () => () => {};
const interactive = () => true;
const loading = () => false;

function Player({item,title,oral }:{item:Item;title:string;oral:boolean}){
  const player=useRef<HTMLIFrameElement>(null);
  const ready=useSyncExternalStore(subscribe,interactive,loading);
  function full(){
    const frame=player.current;
    if(frame?.requestFullscreen && document.fullscreenEnabled) {
      void frame.requestFullscreen().catch(()=>window.open(item.href,"_blank","noopener,noreferrer"));
    } else window.open(item.href,"_blank","noopener,noreferrer");
  }
  function chapter(i:number){
    const frame=player.current;
    if(!frame)return;
    const step=frame.contentDocument?.querySelector<HTMLAnchorElement>('#steps a[href="#part-'+(i+1)+'"]');
    if(step)step.click();
    else frame.src=item.href+"?brief=1&edition=original#part-"+(i+1);
    frame.focus({preventScroll:true});
    frame.scrollIntoView({block:"center"});
  }
  return <section id="community-course" aria-label={(item.draft ? "Practice lesson · " : "Narrated learning · ")+title} className={styles.course}>
   <div className={styles.line}>
    <h2>{item.draft ? "Try a practice lesson" : oral ? "Explore the stories" : item.label.startsWith("Narrated course") ? "Explore the course" : item.label.split(" · ")[0]}</h2>
    <a href={item.href} target="_blank" rel="noopener noreferrer">Open in a new tab</a>
    <button type="button" disabled={!ready} onClick={full}>Full screen</button>
   </div>
   <iframe title={title+" · "+(item.draft ? "Practice lesson with audio guide" : item.label)} loading={item.draft ? "lazy" : "eager"} ref={player} src={item.href+"?brief=1&edition=original"} allowFullScreen allow="fullscreen" className={styles.frame}/>
   <div className={styles.afterCourse}><h2 className={styles.further}>Community connections</h2><a href="#disability">Disability experiences and support</a></div>
   {oral&&<details className={styles.read} id="brief-reading">
     <summary>Chapter discussions and guide</summary>
     <h3 id="decisions-heading">Whose account shapes the decision?</h3>
     <p>An oral historian offers a guest a chance to correct an interview. An engineer chooses how to introduce her work to students. A job seeker decides what help to bring to a visit. Each has something to teach about the decisions a record can set in motion.</p>
     {reading.map(([name,scene,question,response],i)=><details key={name} id={"discussion-"+(i+1)}>
       <summary><span>{i+1}</span>{name}</summary>
       <p>{scene}</p><p><strong>{question}</strong></p><p>{response}</p>
       <button type="button" disabled={!ready} onClick={()=>chapter(i)}>Play chapter {i+1}</button>
     </details>)}
     <p>Choose a decision in your work. Who can correct the information you relied on? How will they hear what changed?</p>
     <a href="/learning/african-american/discussion-guide.txt" download>Download the six discussion prompts</a>
    </details>}
   {item.extra&&<details className={styles.earlier}><summary>Earlier practice material</summary>
    <a href={item.extra} target="_blank" rel="noopener noreferrer">Open the earlier version in a new tab</a></details>}
  </section>;
}

export function CommunityLesson({slug,title,goals}:{goals:ReactNode;slug:string;title:string}){
  const id=slug.replace(/^community-/,"");
  useEffect(() => {
    // Open any enclosing panels when visiting a saved reading or discussion.
    function reveal() {
      const anchor = location.hash.slice(1);
      const target = anchor && document.getElementById(anchor);
      if (!target || !target.closest("." + styles.story) || !target.closest("details")) return;
      for (let parent: HTMLElement | null = target; parent; parent = parent.parentElement) {
        if (parent instanceof HTMLDetailsElement) parent.open = true;
      }
      target.scrollIntoView({block:"start"});
    }
    reveal();
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, [id]);
  if(!Object.prototype.hasOwnProperty.call(entries,id))return <>{goals}</>;
  return <><Player key={id} item={entries[id]} title={title} oral={id==="african-american"}/>{goals}</>;
}

