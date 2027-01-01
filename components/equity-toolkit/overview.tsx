"use client";
import {useEffect,useRef,useState} from "react";
import timing from "./overview-data.json";
import {lenses,walk} from "./teaching";
import {resizedSet} from "@/lib/poster-image";
const {blocks,captions,len}=timing;
const base="/equity-learning/",wide="(max-width: 70rem) 94vw, 66rem";
const images=[
 ["Colleagues","Three colleagues discuss a program proposal together."],
 ["Evidence","A fiscal analyst compares a printed report with the records on her screen."],
 ["Listening","A colleague listens and takes notes during a video meeting."],
 ["Recommendation","A program specialist shows two comparisons to her colleagues."]
];
const times=[0,...[0,4,9,12,16,21,23,25].map(i=>blocks[i].time)];
const chapterNames=["Opening","Welcome","Why the tool matters","Ruth’s story","Comparing two regions","Listening to participants","The recommendation","Six equity goals","Your next decision"];
const stamp=(n:number)=>Math.floor(n/60)+":"+String(Math.floor(n%60)).padStart(2,"0");
const index=(n:number,times:number[])=>times.reduce((k,t,i)=>n>=t?i:k,0);
const cues=blocks.map(b=>b.time);
const cc=captions.map(x=>Number(x[0]));
// Keep the figures, labels and goal changes tied to the spoken words.
const scenes:[string,string,string,number][]=[
 ["Equity Analysis in Practice","State of Minnesota Equity Analysis Tool","How can a decision improve access to services?",0],
 ["Your part in a decision","What information could change the recommendation?","A fiscal note, a grant review, a meeting or a renewal",0],
 ["Budget review","Which requests never became invoices?","Compare the booking log with the invoices for completed sessions.",1],
 ["The purpose","Who benefits? Who faces a barrier?","What can still change?",1],
 ["How the policy developed","2015 · Council recommendations","2017 · DHS approves its original equity policy.",-1],
 ["Community knowledge","Whose experience reaches the decision maker?","Invite people while the proposal can still change.",2],
 ["Every DHS employee","Where does the decision affect people?","Workplace opportunities and access to services both count.",0],
 ["Formal review","Lasting effects and leadership approval","Check the current DHS guide and the process in your area.",-1],
 ["People, Access and Culture","A place to practice","Try a fictional decision before using the approved process at work.",0],
 ["Ruth’s story · Fictional example","A morning visit makes work possible.","A noon appointment would cost Ruth half her shift.",-1],
 ["What appears in the report?","Authorized · Still waiting","One provider has the wrong time. The other cannot travel that far.",-1],
 ["A proposed funding change","Should money follow recorded service starts?","Consider what that would mean for an area with too few providers.",3],
 ["Practice figures","Who began services within 30 days?","Two regions, 200 people in each.",-2],
 ["Practice figures","An average can hide a difference.","Compare each region with the combined rate.",-2],
 ["Practice figures","What happens to Region B?","The total budget stays the same.",-3],
 ["Before making a recommendation","What explains the gap?","Check staffing, travel distance and record quality.",1],
 ["Follow the evidence","Did someone choose to wait?","A later start by choice and a lack of available support can look alike.",1],
 ["Community input","Could Ruth use the time offered?","Ask the person what a workable service start means.",2],
 ["Amina’s experience · Fictional example","Was it a refusal or a request for another option?","Ask how preferences were recorded and who followed up.",-1],
 ["Look beyond one record","What pattern would you need to examine?","Consider race, disability, gender and faith without making assumptions.",-1],
 ["Community input","What can participants still influence?","Protect privacy. Report back on what changed.",2],
 ["A recommendation","Show what the $80,000 change could mean.","Test an alternative that protects existing capacity and considers unmet need.",3],
 ["Before sign-off","What would the other region lose?","Name who will review the tradeoff and check service access.",3],
 ["Six equity goals","Which part of this decision can you change?","", -4],
 ["Six equity goals","","",-4],
 ["Your next decision","Where could you apply this?","Try a budget, a grant or the service funding comparison.",0],
 ["Guided practice","Draft a response you can explain.","Compare the example. Revise your reasoning. Name the evidence you still need.",-1],
 ["Your next step","Bring a recommendation to a colleague.","What is the decision? What did you learn? What would you change?",0]
];
const goals=["Which region has a longer wait?","Who helps define a successful start?","Which hours can providers cover?","Can staff recognize a request for a different option?","What coverage does the contract promise?","Can someone correct the record in their preferred format?"];
function Scene({n,time}:{n:number;time:number}){
 const [tag,title,detail,img]=scenes[n];
 const [src,alt]=images[img]??[];
 const goal=index(time,[blocks[23].time+3.8,416.218,421.21,424.52,430.152,434.58]);
 return <div className={"ea-shot"+(img<0?" ea-blue":"")}>
  <div className="ea-copy">
   <div className="ea-tag">{tag}</div>
   <div className="ea-title">{img===-4&&time>=412.48?lenses[goal][0]:title}</div>
   {img===-2?<div className="ea-figures">
      <div>Region A <b>{time>=232.18?"160":"…"} of 200 {time>=237.68?" · 80%":""}</b></div>
      <div>Region B <b>{time>=235.48?"80":"…"} of 200 {time>=239.18?" · 40%":""}</b></div>
      <div>Both regions <b>{time>=240.38?"240 of 400 · 60%":"…"}</b></div>
   </div>:img===-3?<div className="ea-figures">
    <div>Total budget <b>$1,200,000</b></div>
    <div>Current funding <b>{time>=252.58?"$480,000":"…"}</b></div>
    <div>Proposed funding <b>{time>=260.78?"$400,000":"…"}</b></div>
    <div>Change <b>{time>=262.48?"−$80,000":"…"}</b></div>
   </div>:<div className="ea-detail">{img===-4&&time>=412.48?goals[goal]:detail}</div>}
  </div>
  {src&&<img src={base+src+".webp"} srcSet={resizedSet(base+src+".webp")} sizes={wide} alt={alt}/>}
 </div>;
}
export function Film(){
 const el=useRef<HTMLAudioElement>(null),frame=useRef<HTMLDivElement>(null);
 const [time,at]=useState(0),[playing,play]=useState(false),[show,caption]=useState(true);
 const [issue,error]=useState(false),[rate,speed]=useState(1),[expanded,expand]=useState(false);
 const i=index(time,cues),ch=index(time,times),current=captions[index(time,cc)];
 useEffect(()=>{
  const full=()=>expand(document.fullscreenElement===frame.current);
  document.addEventListener("fullscreenchange",full);return()=>document.removeEventListener("fullscreenchange",full)
 },[]);
 useEffect(()=>{
  if(!playing)return;
  const timer=window.setInterval(()=>at(el.current?.currentTime??0),80);
  return()=>clearInterval(timer);
 },[playing]);
 function jump(t:number,resume=false){
  const a=el.current;if(!a)return;
  if(Math.abs(a.currentTime-t)>.005)a.currentTime=t;at(t);
  if(resume){a.preload="auto";error(false);a.playbackRate=rate;a.play().catch(e=>{if(e.name!=="AbortError")error(true)})}
 }
 function toggle(){const a=el.current;if(!a)return;if(!a.paused)a.pause();else jump(a.ended||a.currentTime>=len-.1?0:a.currentTime,true)}
 return <section aria-labelledby="training-title" id="overview" className="ea-movie">
  <h1 className="ea-hidden" id="training-title">State of Minnesota Equity Analysis Tool</h1>
  <div ref={frame} className="ea-player">
    <div className="ea-stage">
     {playing&&<div hidden>{images.map(([n])=><img alt="" key={n} src={base+n+".webp"} srcSet={resizedSet(base+n+".webp")} sizes={wide}/>)}</div>}
     {time<13?<img src={base+"Entry.webp"} srcSet={resizedSet(base+"Entry.webp")} sizes={wide} alt="State of Minnesota Equity Analysis Tool. Equity Analysis in Practice. Two men review a document together at a community meeting." className="ea-opening" style={{opacity:Math.min(1,(13-time)/.32)}} fetchPriority="high"/>:
       <Scene key={i===13?12:i===24?23:i} n={i} time={time}/>}

    </div>
    <audio ref={el} src={base+"Introduction.mp3?v=welcome61"} preload="metadata" onPlay={()=>play(true)} onPause={()=>play(false)}
     onSeeking={e=>at(e.currentTarget.currentTime)} onTimeUpdate={e=>at(e.currentTarget.currentTime)} onEnded={()=>{play(false);at(len)}}
     onError={()=>error(true)}><track kind="captions" srcLang="en" label="English" src={base+"Introduction.vtt?v=welcome61"}/></audio>
    {show&&<div className="ea-current">{time===0?"Introduction · "+stamp(len):time<Number(current[1])?current[2]:""}</div>}
    <div className="ea-bar">
     <button type="button" className="ea-toggle" onClick={toggle}>{playing?"Ⅱ Pause":time>=len-.1?"↺ Replay":"▶ Play"}</button>
     <span>{stamp(time)} / {stamp(len)}</span>
     <input type="range" aria-label="Position in the introduction" aria-valuetext={stamp(time)} min="0" max={len} step=".05" value={time} onChange={e=>jump(+e.target.value)}/>
     <button type="button" aria-label="Captions" aria-pressed={show} onClick={()=>caption(!show)}>CC</button>
     <select aria-label="Playback speed" value={rate} onChange={e=>{const v=+e.target.value;speed(v);if(el.current)el.current.playbackRate=v}}>
      {[.75,1,1.25,1.5,2].map(n=><option value={n} key={n}>{n}×</option>)}
     </select>
     <button type="button" className="ea-expand" onClick={()=>{if(expanded)void document.exitFullscreen();else frame.current?.requestFullscreen?.().catch(()=>error(true))}}>{expanded?"Exit full screen":"Full screen"}</button>
    </div>
    {issue&&<p role="status">Playback was interrupted. <a href={base+"Introduction.mp3?v=welcome61"}>Listen to the recording</a> or read the transcript below.</p>}
  </div>
  <div className="ea-links">
   <select aria-label="Jump to a chapter" value={ch} onChange={e=>jump(times[+e.target.value],playing)}>{chapterNames.map((n,k)=><option value={k} key={n}>{stamp(times[k])} · {n}</option>)}</select>
   <a href="#equity-goals">Explore the six goals</a><a href="#work">Find your work area</a>
  </div>
  <details><summary>Read the transcript</summary>
   <p>The examples, people and figures in this training are fictional.</p>
   {blocks.map(({time:t,text},j)=><div key={t}>{times.includes(t)&&<h3>{chapterNames[times.indexOf(t)]}</h3>}
     <p><button type="button" aria-label={"Play from "+stamp(t)} onClick={()=>{jump(Math.max(0,t-.1),true);frame.current?.scrollIntoView({block:"center"})}}>{stamp(t)}</button> {text}</p></div>)}
   <a href={walk+"?case=ltss#evidence"}>Test the funding formula in Ruth’s example</a>
  </details>
 </section>
}

