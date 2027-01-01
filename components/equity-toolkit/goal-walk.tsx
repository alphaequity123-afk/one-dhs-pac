import {resizedSet} from "@/lib/poster-image";
import {studies,assignments,type Study} from "./goal-studies";
import {roles,lenses,walk} from "./teaching";
export function GoalLinks(){
 return <section className="ea-pick" id="equity-goals" aria-labelledby="ea-why">
  <h2 id="ea-why">What could change in your work?</h2>
  <p>Equity analysis gives you a way to question a decision before it takes effect. These six goals help you decide where to look. Try a fictional example, compare two options and take a recommendation back to a colleague.</p>
  <details className="ea-expand-goals" open><summary>Choose a goal to practice</summary>
   <div className="ea-line">{studies.map(s=><a key={s.id} href={walk+"?case="+s.id}>
     <small>{lenses[s.goal][0]}</small><strong>{s.name}</strong>
   </a>)}</div>
  </details>
  <p><a href="/learn/equity-toolkit/goals">See where the six goals come from</a></p>
 </section>
}
const photos:Record<number,[string,string]>={0:["Colleagues","Three colleagues review a proposal together."],2:["Evidence","A fiscal analyst compares a printed report and the source records."],3:["Listening","A colleague listens and takes notes during a video meeting."],7:["Recommendation","A program specialist presents the comparison for review."]};
export function WorkPhoto({step}:{step:number}){
 const pair=photos[step];
 return pair?<img width="1672" height="941" src={"/equity-learning/"+pair[0]+".webp"} srcSet={resizedSet("/equity-learning/"+pair[0]+".webp")} sizes="(max-width: 60rem) 92vw, 50vw" alt={pair[1]} loading="lazy"/>:null;
}
export function StudyGuide({s,step,choice,pick,family}:{s:Study;step:number;choice:string;pick:(v:string)=>void;family:string}){
 const goal=lenses[s.goal],task=assignments[family];
 const partner=roles.find(r=>r.id!==family&&assignments[r.id]?.[0]===s.goal);
 const labels=["What did the first review leave out?","What would success look like?","What can the figures establish?","Who could change this recommendation?","Which option would you take forward?","Who can act on the proposal?","What will you check afterward?","What would you take to a colleague?"];
 return <section className="ea-prompt" aria-label="Guided example">
  <WorkPhoto step={step}/>
  <h3>{labels[step]}</h3>
  {step===0?<><p><strong>{goal[0]}</strong></p><p>{s.why}</p><p>{s.prepare}</p>
  {task?.[0]===s.goal&&<div className="ea-panel"><strong>{task[1]}</strong><p>{task[2]}</p></div>}</>:null}
  {step===2&&<p>Use the practice figures below. {s.test} The two groups describe the fictional example only.</p>}
  {step===4&&<><fieldset><legend>{s.decision}</legend>
    {s.choices.map(([label],i)=><label key={label}><input type="radio" name="scenario-decision" value={i} checked={choice===String(i)} onChange={()=>pick(String(i))}/>{label}</label>)}
    </fieldset><div role="status">{choice&&<p className="ea-panel">{s.choices[+choice][1]}</p>}</div></>}
  {step===7?<><p>{s.verify}</p>{partner&&<p><strong>Invite another perspective · {partner.title}</strong><br/>{assignments[partner.id][2]}</p>}
   <p>Identify one change you can make and one that needs a decision from someone else. Set a date to share the result with the people affected.</p></>:null}
  {step>0&&step<7&&<details><summary>Compare with a worked response</summary><p>{s.steps[step-1]}</p></details>}
 </section>
}
export function roleExample(id:string){
 const a=assignments[id];if(!a)return null;
 const s=studies[a[0]];
 return <details><summary>How this could look in your role</summary>
   <h3>{a[1]}</h3><p>{a[2]}</p>
   <a href={walk+"?case="+s.id+"&role="+id}>{s.name}</a></details>
}
