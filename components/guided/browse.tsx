"use client";
import {useState} from "react";
import {Directory,Resources} from "./common";
import {Resume} from "./finder";
import { DsdBanner } from "./dsd-banner";
import { assessment, story, briefs, lessons, course, analysis, measures } from "@/lib/guided/entry";
const images:Record<string,string> = {learn:"learn",practice:"conversation",plan:"plan",act:"meeting",leadership:"lead",goals:"group"};
import {goalNames,goalSections,steps,tasks,pathFor,workPlan,employeeCulture,type Step,type Resource} from "@/lib/guided/catalog";
const intros:Record<string,[string,string]> = {
  learn:["Learn","Start with an everyday question. Explore the idea behind it, try a choice and see what might change."],
  practice:["Practice a situation","Choose a fictional situation. Try different responses, compare the consequences and practice in your own words."],
  plan:["Plan","Consider who could be affected, what is still open to change and who should be involved."],
  act:["Act","Choose a draft to work on. You can start from a blank form or explore a fictional example."],
  goals:["Start with an ADSA goal","Choose a goal from the Aging and Disability Services Administration’s implementation plan to find work that advances it."],
  leadership:["Lead a team","Use your authority to open up choices, remove barriers and follow through on commitments."]
};
const learnLinks:Resource[]=[["Meet Denise and Aunt Jo",story],["Community stories",briefs],["17 guided lessons",lessons],["14 narrated lessons",course],["Begin with equity","/start"],["Learn by role","/learn?view=role#roles"],["Browse all courses","/learn?browse=all"],["Explore topics","/learn"],["Research and evidence","/research-and-evidence"]];
const leaderLinks:Resource[]=[["Practice the assessment call",assessment+"?role=leader"],["Start with an ADSA goal","/pathways/goals?role=leader"],["Three-goal work plan",workPlan],["Leadership development","/learn/leadership/development"],["Styles and discussion kits","/learn/leadership"]];
const actions:Record<string,Resource[]> = {
  learn:learnLinks, leadership:leaderLinks,
  plan:[["Equity Analysis Toolkit",analysis],["Find data and measures",measures],["Prepare a community conversation","/minnesota-communities/prepare"],["Review a policy","/decisions/review-change"]],
  act:[["Write Denise’s support plan note",story+"/act"],["Use the Equity Analysis Toolkit",analysis],["Find data and measures",measures],["Work packets","/work-packets"],["Analyze a document","/document-review"],["All guided tools","/learn/tools"]],
  practice:[["Try three decisions with Denise",story+"/practice"],["Assessment call · Staff",assessment],["Assessment call · Leadership",assessment+"?role=leader"],["Culture Navigator","/culture-navigator"],["Workplace decisions","/one-dsd/workplace/practice"],["Practice tracks","/practice-tracks"],["Practice solving a problem together","/pathways/conversation/practice"]]
};
export function Browse({area,leader,initialGoal}:{area:string;leader:boolean;initialGoal:number}){
  const [goal,setGoal]=useState(initialGoal);
  const [all,setAll]=useState(false);
  const [title,intro]=intros[area];
  const byGoal=area==="goals", lead=area==="leadership";
  const stage:Step=lead||byGoal?"plan":area as Step;
  const list = Object.keys(tasks).filter(id=>!goal||tasks[id].goals.includes(goal));
  const featured=lead?["opportunity","resistance","disparities","hiring"]:area==="plan"?["meeting","reminders","procurement","conversation"]:area==="practice"?["notice","resistance","reminders","opportunity"]:["notice","meeting","reminders","opportunity"];
  const show=goal||all?list:featured;
  const update=(g:number)=>{
    setGoal(g);setAll(false);
    const url=new URL(location.href);
    if(g) url.searchParams.set("goal",String(g)); else url.searchParams.delete("goal");
    window.history.replaceState(null,"",url);
  };
  return <div className="gd dsd-browse">
    <DsdBanner title={title} intro={intro} image={images[area]} />
    <div className="gd-wrap gd-page">
    {byGoal?<><div className="gd-goals">{goalNames.map((name,i)=>
      <button type="button" key={name} aria-pressed={goal===i+1} onClick={()=>update(goal===i+1?0:i+1)}><span>{i+1}</span>{name}</button>)}</div>
      <Resources items={[["Watch the six goals in practice","/learn/adsa-goals"],["Open the three-goal work plan",workPlan]]}/>
      <p className="gd-note">Managers can use the three-goal plan where the ADSA implementation plan applies. Each task also offers a staff perspective.</p>
    </>:<Resources items={actions[area]}/>}
    <Resume/>
    {(!byGoal||goal>0)&&<section className="gd-list">
      <div className="gd-head"><h2>{goal?goalNames[goal-1]:area==="act"?"What do you need to make?":lead?"Which decision is in front of you?":"Choose a situation"}</h2>
      {!byGoal&&<label>ADSA goal <select aria-label="Filter by ADSA goal" value={goal} onChange={e=>update(Number(e.target.value))}><option value={0}>All goals</option>{goalNames.map((n,i)=><option key={n} value={i+1}>{n}</option>)}</select></label>}</div>
      {goal>0&&<p><a href={"/learn/adsa-goals#"+goalSections[goal-1]}>Watch this goal in practice</a></p>}
      <p className="gd-note" role="status">{show.length} {show.length===1?"situation":"situations"}{!goal&&!all?" to get started":""}</p>
      <div className="gd-grid">{show.map(id=><article className="gd-item" key={id}>
        {area==="learn"&&<img src={"/essentials/"+({notice:"learn",meeting:"community",reminders:"listen",opportunity:"lead",resistance:"conversation",hiring:"group",disparities:"meeting",training:"team",conversation:"conversation",procurement:"research"} as Record<string,string>)[id]+"-small.avif"} alt="" loading="lazy" width="160" height="100" style={{width:"100%",height:"auto",aspectRatio:"2.4",objectFit:"cover",objectPosition:"center 32%",borderRadius:8}}/>}
        <h3><a href={pathFor(id,stage,leader)}>{area==="act"?tasks[id].product:tasks[id].title}</a></h3>
        <p>{tasks[id].consider}</p>
        <div className="gd-links">{(byGoal||lead?["learn","practice","act","review"]:stage==="act"?["practice","plan"]:stage==="practice"?["learn","act"]:["practice","act"]).map(s=>
          <a key={s} href={pathFor(id,s as Step,leader)}>{s==="act"?"Create a draft":steps[s as Step]}</a>)}</div>
      </article>)}</div>
      {!goal&&<button type="button" aria-expanded={all} className="gd-btn outline" onClick={()=>setAll(!all)}>{all?"Show fewer situations":"Show all "+list.length+" situations"}</button>}
    </section>}
    {byGoal&&!goal&&<p role="status" className="gd-note">Select a goal above to see its decisions and tools.</p>}
    <details className="gd-more theme-plain"><summary>Who can help with this work?</summary>
      <p>Start with the <a href="/one-dsd/team">One DSD Team</a> for shared learning. Bring questions about required analysis to your equity director. Your program lead can confirm decision authority.</p>
      <p>Find <a href={employeeCulture}>Employee Culture resources</a> for workforce development or <a href="/across-dhs">locate another DHS office</a>. For work involving Tribal Nations, follow the <a href="https://dhs.peopleaccessculture.com/areas/indian-policy">Office of Indian Policy</a> guidance on government-to-government relationships.</p>
    </details>
    <Directory/>
    </div>
  </div>
}
