"use client";

import { useEffect, useRef, useState } from "react";
import { NarratedMedia } from "@/components/narrated-media";
import chapters from "@/data/equity-toolkit/visit-story.json";
import "@/components/equity-goal-player.css";
import "@/components/leadership-film.css";

type Chapter = (typeof chapters)[number];
type Answers = Record<string, number>;

function Listen({chapter}: {chapter: Chapter}) {
  const media = useRef<HTMLAudioElement>(null);
  const lesson = chapter.lesson;
  return <div className="leadership-film goal-lesson visit-listen">
    <NarratedMedia audioRef={media} title={chapter.label} duration={lesson.duration}
      src={lesson.file} trackSrc={lesson.track} slides={time=>{
        const current=lesson.scenes.findLast(s=>s.at<=time+.001) ?? lesson.scenes[0];
        const pictures=lesson.scenes.filter(s=>s.image && s.at<time+12 &&
          (s===current || s.at>time || time-current.at<.45));
        return <>
          <div className="dn-goal">{chapter.phase}</div>
          <div className="dn-stage" aria-live="off">
            <div className="dn-opening" key={current.at} data-length={current.text.length>48?"long":"medium"}>
              <strong>{current.text}</strong>
            </div>
            {pictures.map(photo=><img key={photo.at} className="dn-photo" alt={photo.alt}
              aria-hidden={photo!==current} src={photo.image} loading="eager" decoding="async"
              ref={img=>{ if(img?.naturalWidth) img.dataset.ready="yes"; }}
              onLoad={event=>event.currentTarget.dataset.ready="yes"} />)}
          </div>
        </>;
      }} />
    <details>
      <summary>Read along</summary>
      {chapter.paras.map((p,i)=><p key={i}>{p}</p>)}
      <a href={lesson.track} download>Download captions</a>
    </details>
  </div>;
}

function Reflection({entry, choice, onChoose}:{entry:Chapter; choice?:number; onChoose:(i:number)=>void}){
  return <div className="visit-pause" role="group" aria-labelledby="visit-prompt">
    <h2 id="visit-prompt">{entry.ask}</h2>
    <div className="visit-options">
      {entry.choices.map(([text],i)=><button type="button" key={text} onClick={()=>onChoose(i)}
        aria-pressed={choice===i}>{text}</button>)}
    </div>
    <div className="visit-answer" role="status" aria-atomic="true">
      {choice!==undefined ? <p>{entry.choices[choice][1]}</p> : <p>Try either answer, or continue at your own pace.</p>}
    </div>
  </div>;
}

function FollowChoice({answers}:{answers: Answers}){
  if (answers.choice===undefined) return null;
  return <aside className="visit-recall">
    <strong>You considered {answers.choice===0?"scheduled callbacks":"keeping a staffed line"}.</strong>
    <p>{answers.choice===0?
      "Ruth has to arrange a ride by three. What happens if the first available callback is at four?":
      "Ruth can reach Alex, but the scheduler has the answer. What would give Alex a way to follow up before three?"}</p>
    <a href="#choice">Revisit your recommendation</a>
  </aside>;
}

const goals = [
  ["Eliminate Disparities","Count the time from the first contact, including transfers and open requests.","eliminate-disparities"],
  ["Community Engagement","Give people who use the service a chance to change how it works.","community-engagement"],
  ["Hiring and Retention","Ask what evening coverage would mean for staff schedules and who can stay in the job.","hiring-and-retention"],
  ["Learning and Development","Give Alex time to rehearse a callback when the date is still open.","learning-and-development"],
  ["Contracts and Procurement","Ask the vendor to demonstrate the entire booking process with a screen reader.","contracts-and-procurement"],
  ["Communication and Accessibility","Confirm the date in a way each person can use.","communication-and-accessibility"]
];

function Takeaway({answers, reset}:{answers:Answers;reset:()=>void}){
  return <section className="visit-takeaway" aria-labelledby="visit-tomorrow">
    <h2 id="visit-tomorrow">What would you take back to your work?</h2>
    <p>Try finishing this sentence about a decision you can influence. “Before I recommend a change, I want to hear from ___ because ___.”</p>
    <details><summary>Look back at the decision</summary>
      {chapters.map(c=><div key={c.slug} className="visit-review">
        <a href={"#"+c.slug}>{c.label}</a>
        {answers[c.slug]!==undefined && <p><em>{c.choices[answers[c.slug]][0]}</em></p>}
        <p>{c.note}</p>
      </div>)}
      <button type="button" className="visit-clear" onClick={reset}>Clear my choices</button>
    </details>
    <details><summary>Where the six equity goals show up</summary>
      <ul>{goals.map(([title,body,slug])=><li key={slug}><a href={"/learn/leadership/goals/"+slug}>{title}</a><p>{body}</p></li>)}</ul>
    </details>
    <p>When you’re ready to apply this to an actual decision, use your area’s approved process in the state portal. Your equity professional can help you decide which review fits.</p>
    <a className="visit-primary" href="/learn/equity-toolkit/resources#situations">Try a decision from your work</a>
  </section>;
}

export function VisitStory({dsd}:{dsd:boolean}){
  const [index,setIndex]=useState(0);
  const [answers,setAnswers]=useState<Answers>({});

  const [open,setOpen]=useState(false);
  const heading=useRef<HTMLHeadingElement>(null);
  const shouldFocus=useRef(false);
  useEffect(()=>{
    function change(){
      const selected=chapters.findIndex(c=>"#"+c.slug===window.location.hash);
      shouldFocus.current=true;
      setOpen(false);

      setIndex(selected===-1?0:selected);
    }
    if (chapters.some(c=>"#"+c.slug===window.location.hash)) change();
    window.addEventListener("hashchange",change);
    return ()=>window.removeEventListener("hashchange",change);
  },[]);
  useEffect(()=>{
    if(shouldFocus.current){
      heading.current?.focus({preventScroll:true});
      heading.current?.scrollIntoView({block:"start"});
      shouldFocus.current=false;
    }
  },[index]);
  const entry=chapters[index], prev=chapters[index-1], next=chapters[index+1];
  return <article className="visit-flow" aria-labelledby="visit-heading">
    <div className="visit-tools">
      <a href="/learn/equity-toolkit/resources#main">Equity Analysis in Practice</a>
      <button type="button" aria-expanded={open} aria-controls="visit-all" onClick={()=>setOpen(!open)}>In this story</button>
    </div>
    <nav id="visit-all" aria-label="In this story" hidden={!open}>
      {chapters.map((c,i)=><a key={c.slug} href={"#"+c.slug} aria-current={i===index?"step":undefined} onClick={()=>setOpen(false)}>
        <span>{c.phase}</span>{c.label}</a>)}
    </nav>
    <div className="visit-progress" aria-hidden="true">{chapters.map((c,i)=><span key={c.slug} data-lit={i<=index}/>)}</div>
    <h1 id="visit-heading" tabIndex={-1} ref={heading}>{index===0?"A date to count on":entry.label}</h1>
    <div className="visit-body" key={entry.slug}>
      <Listen chapter={entry}/>
      {entry.slug==="plan" && <FollowChoice answers={answers}/>}
      <Reflection entry={entry} choice={answers[entry.slug]} onChoose={choice=>setAnswers(a=>({...a,[entry.slug]:choice}))}/>
      <div className="visit-more">
        <details><summary>How this fits the state tool</summary>
          <p>{entry.state}</p>
          <a href={"https://mn.gov/mmb-stat/equal-opportunity/office-of-inclusion/equity-analysis-toolkit.pdf#page="+entry.page}>See the state guide, page {entry.page} (PDF)</a>
          {entry.slug==="engagement" && <p>Before a conversation, you might explore the <a href={dsd?"/minnesota-communities#directory":"/community-briefs#directory"}>Minnesota community briefs</a> or <a href="/learn/racism-and-antiracism">how racial exclusion can shape a decision</a>.</p>}
          <p>From the DHS course</p>
          <ul>{entry.related.map(t=><li key={t.n}><a href={"/learn/equity-toolkit/course#lesson-"+t.n}>{t.title}</a></li>)}</ul>
        </details>
      </div>
      {!next && <Takeaway answers={answers} reset={()=>setAnswers({})}/>}
      <nav className="visit-turn" aria-label="Move through the story">
        {prev?<a href={"#"+prev.slug} aria-label={"Back to " + prev.label}>Back</a>:<span>Only you see your choices.</span>}
        {next?<a className="visit-primary" href={"#"+next.slug} aria-label={"Continue to " + next.label}>Continue</a>:<a href="#the-call">Start again</a>}
      </nav>
    </div>
  </article>;
}

