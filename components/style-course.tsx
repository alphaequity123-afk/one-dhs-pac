"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import { LeadershipFilm } from "./leadership-film";
import type { InTheMoment } from "@/lib/leadership/in-the-moment";
import type { LeadershipStyle } from "@/lib/leadership/styles";
import "./style-course.css";

type Film = ComponentProps<typeof LeadershipFilm>["film"];
type Case = {follow:{summary:string;action:string;href:string;label:string;suggest:string;help:string};growth:string[];title:string;scene:string;roles:{name:string;ask:string;responses:string[][]}[];newInfo:string;check:string;dsd:string;dhs:string};
type Props = { moment?:InTheMoment; films: Film[]; guide:LeadershipStyle; study:Case; division:boolean; chart:{behavior:string;impact:string;response:string;reflection:string}; next?:{name:string;url:string} };
const topics=["Introduction","How it works","Strengths and opportunities","Your decision","Consequences","Follow-through"];
const timing=[3,4,4,6,6,4];
const actions=["Notice the decision","Trace the authority","What could you build on?","Rehearse a response","Revisit your choice","Plan a review"];
const reflectionAreas = ["Strengths to build on","Where to adapt","Opportunities for growth","Effects to watch"] as const;
const prompts=["What decision will you revisit?","What will you do, and who needs to be involved?","What will you check with staff and with people served?","When will you return with an update?"];
const empty=()=>["","","",""];

export function StyleCourse({moment,films,guide,study,division,chart,next}:Props) {
 const [step,setStep]=useState(0), [role,setRole]=useState(0);
 const [continuous,setContinuous]=useState(true);
 const [playNext,setPlayNext]=useState(false);
 const [trials,setTrials]=useState<number[][]>([[],[]]);
 const [script,setScript]=useState(["",""]), [revised,setRevised]=useState(["",""]);
 const [plan,setPlan]=useState(empty);
 const [showRate,setShowRate]=useState(false);
 const [reviewed,setReviewed]=useState(false);
 const [transfer,setTransfer]=useState<number|null>(null);
 const [previousTransfer,setPreviousTransfer]=useState<number|null>(null);
 const pick=transfer===null?null:moment?.responses[transfer], earlier=previousTransfer===null?null:moment?.responses[previousTransfer];
 const title=useRef<HTMLHeadingElement>(null);
 const slug=guide.slug, route="/learn/leadership?full=1&watch=styles#compare-"+slug;
 const who=study.roles[role], attempts=trials[role], first=attempts[0], last=attempts.at(-1);
 const hasDecision=last!==undefined;
 const severity=slug==="authoritarian"||slug==="laissez-faire";
 const reading=study[division?"dsd":"dhs"];
 const review = [films[0].title,study.title,reading,"",study.check,"",...prompts.flatMap((q,i)=>[q,plan[i]||"___________________",""])].join("\n");
 function focusStep(){requestAnimationFrame(()=>{title.current?.focus({preventScroll:true});title.current?.scrollIntoView({block:"start"})})}
 function go(i:number,autoplay=false){
  if(i<0||i>=films.length)return;
  if(i!==step){setPlayNext(autoplay);setStep(i)}
  window.history.replaceState(window.history.state,"","#chapter-"+(i+1));
  if(!autoplay)focusStep()
 }
 useEffect(()=>{
   function follow(){setPlayNext(false);if(window.location.hash==="#moment"){setStep(4);requestAnimationFrame(()=>document.getElementById("moment")?.scrollIntoView());return}const m=/^#chapter-([1-6])$/.exec(window.location.hash);if(m){setStep(+m[1]-1);focusStep()}}
   follow();window.addEventListener("hashchange",follow);return()=>window.removeEventListener("hashchange",follow)
 },[]);
 function choose(k:number){setTrials(old=>old.map((list,i)=>i===role?(list.length?[list[0],k]:[k]):list))}
 function clear(){setTrials([[],[]]);setScript(["",""]);setRevised(["",""]);setPlan(empty());setShowRate(false);setRole(0);setReviewed(false);setTransfer(null);setPreviousTransfer(null)}
 const rolePicker=<div className="ls-pick" role="group" aria-label="Choose a role">
  {study.roles.map((r,i)=><button key={r.name} type="button" aria-pressed={role===i} onClick={()=>setRole(i)}>{r.name}</button>)}
 </div>;
 const alternatives=<div className="ls-options" role="group" aria-label="Try a response">
 {who.responses.map(([option],i)=><button key={option} type="button" aria-pressed={last===i} onClick={()=>choose(i)}>{option}</button>)}
 </div>;
 const answer=<div role="status" aria-live="polite">{hasDecision&&<div className="ls-note">
   <strong>What could follow</strong><p>{who.responses[last][1]}</p>
   {attempts.length>1&&first!==last&&<p><strong>Compare your first approach</strong> · {who.responses[first][1]}</p>}
  </div>}</div>;
 return <section id="leadership-course" className="ls-course" aria-label="Leadership course">
  <div className="ls-summary"><label><input type="checkbox" checked={continuous} onChange={e=>setContinuous(e.target.checked)} /> Play chapters continuously</label></div>
  <nav className="ls-rail" aria-label="Course chapters">
   {topics.map((t,i)=><button key={t} type="button" aria-current={step===i?"step":undefined} aria-label={"Chapter "+(i+1)+", "+t} onClick={()=>go(i)}><small>{i+1}</small>{t}</button>)}
  </nav>
  <div className="ls-chapter">
   <h2 ref={title} tabIndex={-1} id={"chapter-"+(step+1)}><span>Chapter {step+1} · {timing[step]} min suggested</span>{actions[step]}</h2>
   <LeadershipFilm film={films[step]} course={{start:playNext,queue:films,continuous,finish:()=>{
     if (!continuous || step+1>=films.length || document.activeElement?.closest(".ls-work")) return false;
     go(step+1,true);
     return true;
   }}}/>
   <div className="ls-work" key={step}>
    {step===0&&<>
     <h3>{study.title}</h3><p>{study.scene}</p>
     <div className="ls-note"><strong>In your work</strong><p>{reading}</p></div>
     <p>By the end, you’ll be able to explain a leadership decision, trace its effect on staff and service, and try a change you can check.</p>
     <p className="ls-question">{chart.reflection}</p>
     <p className="ls-hint">Use the chapter buttons to return to any part. Each time estimate includes the conversation or exercise after the recording.</p>
    </>}
    {step===1&&<>
     <h3>Read the decision across the chart</h3>
     <dl className="ls-trace">{[["Decision",chart.behavior],["Impact",chart.impact],["Follow-through",chart.response]].map(([a,b])=><div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
     <p>Choose one behavior below. Identify who has authority to change it, what a direct report could say about it and how a person using the program would notice.</p>
     {guide.look.behaviors.map(({label,text},i)=><details key={i}><summary>{label||"Behavior "+(i+1)}</summary><p>{text}</p></details>)}
     {slug==="transformative"&&<div className="ls-note"><h4>Practice figures · Who is more likely to be denied?</h4>
       <p>Of 50 people who requested an interpreter, 10 were denied. Of 200 others, 20 were denied. Which group would you investigate first if you saw only the totals?</p>
       <button className="ls-action" type="button" aria-expanded={showRate} onClick={()=>setShowRate(!showRate)}>{showRate?"Hide":"Compare"} denial rates</button>
       {showRate&&<div><p><strong>10 ÷ 50 = 20%</strong> compared with <strong>20 ÷ 200 = 10%</strong>.</p><p>The smaller group had half as many denials and twice the denial rate. Check which cases closed for missing information and when applicants could use the instructions. The rates alone cannot explain the difference.</p></div>}</div>}
     <a href={route}>Compare this decision across styles</a>
    </>}
    {step===2&&<>
     <h3>Strengths and opportunities</h3>
     <p>Think about the decision in this example. What would you keep, and what might you change with your team?</p>
     <div className="ls-matrix">{reflectionAreas.map((label,index)=><div key={label}>
      <h4>{severity && index===0 ? "What the team needs" : label}</h4>
      <p>{study.growth[index]}</p>
     </div>)}</div>
     <h4>What might a direct report notice?</h4><p>{guide.staff}</p>
     <h4>Bring it to your next decision</h4><p>{study.scene} Choose one thing you can adjust. Whose perspective could change your plan, and how will you know whether the change helped?</p><p className="ls-question">Which effect might be invisible in a report that only counts completed work?</p>
    </>}
    {step===3&&<>
     <h3>{study.title}</h3><p>{study.scene}</p>{rolePicker}
     <h4>{who.ask}</h4><p>Try one approach. Consider who gains time, who has to do more work and whose input could change the decision.</p>
     {alternatives}{answer}
     <label>Rehearse the first two sentences you’d say to the team.
      <textarea value={script[role]} onChange={e=>setScript(script.map((s,i)=>i===role?e.target.value:s))} placeholder="I’ll take responsibility for…"/></label>
     <p className="ls-hint">Optional and ungraded. Use fictional details. Your notes stay in this page until you clear them or leave.</p>
     <p>Switch roles to see what someone with different authority can do. Your first response stays available when you return.</p>
    </>}
    {step===4&&<>
     <h3>What came to light</h3><p>{study.newInfo}</p>{rolePicker}
     {hasDecision?<p><strong>Your first response</strong> · {who.responses[first][0]}</p>:<p>{who.ask}</p>}
     {script[role]&&<blockquote>{script[role]}</blockquote>}
     <p>Try another response or keep the decision and change how you carry it out.</p>
     {alternatives}{answer}
     <h4>Consequences for staff and for equity</h4>
     {guide.impact.points.map((pt,i)=><details key={i}><summary>{pt.title}</summary>{pt.text.map(t=><p key={t}>{t}</p>)}</details>)}
     <label>What will you acknowledge, change and report back?
      <textarea value={revised[role]} onChange={e=>setRevised(revised.map((s,i)=>i===role?e.target.value:s))} placeholder="I heard… Here is what I’ll change…"/></label>
     <p className="ls-hint">Use fictional details. Private rehearsals stay out of your follow-up plan.</p>
     <h4>Test your repair against the chart</h4>
     <p>Say it aloud once as the person giving the direction and once as the person expected to act on it. What is still unclear about the authority, resources or timing?</p>
     <button type="button" className="ls-action" aria-expanded={reviewed} onClick={()=>setReviewed(!reviewed)}>{reviewed?"Hide":"Compare with"} the guide’s approach</button>
     {reviewed&&<div className="ls-note"><strong>{chart.response}</strong><p>{study.check}</p><p>Which part goes beyond your authority? Name the person who can make that decision and what you’ll do while you wait.</p></div>}
    </>}
    {step===4&&moment&&<section id="moment" aria-labelledby="transfer-heading" className="ls-transfer">
      <h3 id="transfer-heading">Apply it to a second case</h3>
      <p>{moment.situation}</p>
      <h4>{moment.question}</h4>
      <div role="group" className="ls-options" aria-label="Compare responses in the second case">
       {moment.responses.map((r,k)=><button type="button" key={r.id} aria-pressed={transfer===k} onClick={()=>{if(transfer!==k){setPreviousTransfer(transfer);setTransfer(k)}}}>{r.text}</button>)}
      </div>
      <div role="status">{pick&&<>
       <p>{pick.feedback}</p>
       <dl className="ls-trace"><div><dt>For staff</dt><dd>{pick.staff}</dd></div><div><dt>For people served</dt><dd>{pick.service}</dd></div></dl>
       {earlier&&<div className="ls-note"><strong>Your other approach</strong><p>{earlier.text}</p><p>{earlier.staff} {earlier.service}</p></div>}
       <p className="ls-question">{moment.reflection}</p>
      </>}</div>
      <p>Try a different response and compare its effect on staff with what it means for someone using the service.</p>
      <a href={"/learn/leadership/styles/"+slug+"/team-kit"}>Open the team discussion guide</a>
    </section>}
    {step===5&&<>
      <section className="ls-next" aria-labelledby="follow-title">
        <h3 id="follow-title">Next steps</h3>
        <p className="ls-takeaway">{study.follow.summary}</p>
        <p>Choose a decision you can influence. Share your thinking with staff, invite another perspective and let them know what changed.</p>
        <div className="ls-paths">
          <a href="/learn/equity-toolkit/resources" target="_blank" rel="noopener noreferrer">
            <strong>Equity Analysis Toolkit</strong>
            <span>{study.follow.action}</span>
          </a>
          <a href={study.follow.href} target="_blank" rel="noopener noreferrer">
            <strong>{study.follow.label}</strong>
            <span>{study.follow.suggest}</span>
          </a>
        </div>
        <p className="ls-hint">Both resources open in a new tab so you can keep your place here.</p>
        <p className="ls-support">{study.follow.help}</p>
      </section>
      <h3>Try it at work</h3><p>{reading}</p>
      <div className="ls-note"><strong>Evidence to look for</strong><p>{study.check}</p></div>
      <details><summary>Three actions from the leadership guide</summary>{guide.impact.what_to_do.map((item,i)=><p key={i}>{item.label&&<strong>{item.label} · </strong>}{item.text}</p>)}</details>
      <h4>Return in two to four weeks</h4>
      <p>Identify one decision and a moment to review the result with staff. Ask whose experience improved, who still faces a barrier and what you’ll change next.</p>
      {revised[role]&&<details><summary>Revisit your private rehearsal</summary><p>{revised[role]}</p></details>}
      <p className="ls-hint">Optional. Omit names and case details. Only the four fields below, the course context and the suggested check appear in your download. Nothing is submitted to quarterly reporting.</p>
      {prompts.map((s,i)=><label key={i}>{s}<textarea rows={2} value={plan[i]} onChange={e=>setPlan(plan.map((a,k)=>k===i?e.target.value:a))}/></label>)}
      <a className="ls-action" download={slug+"-follow-up.txt"} href={"data:text/plain;charset=utf-8,"+encodeURIComponent(review)}>Save my follow-up plan</a>
    </>}
    <nav aria-label="Move through course" className="ls-move">
     {step>0&&<button type="button" onClick={()=>go(step-1)}>← {topics[step-1]}</button>}
     {step<5?<button type="button" className="ls-action" onClick={()=>go(step+1)}>Next · {topics[step+1]} →</button>:next?<a className="ls-action" href={next.url}>Next · {next.name} →</a>:<a className="ls-action" href={route}>Return to the comparison chart</a>}
    </nav>
   </div>
  </div>
  {step>=3&&<button type="button" className="ls-clear" onClick={clear}>Clear my choices and notes for this course</button>}
 </section>
}

