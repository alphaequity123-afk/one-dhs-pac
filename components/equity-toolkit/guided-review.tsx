"use client";
import {useEffect,useRef,useState} from "react";
import {studies,assignments} from "./goal-studies";
import {StudyGuide,WorkPhoto} from "./goal-walk";
import {cases} from "./cases";
import {home,roles,lenses,mn,policyUrl,walk} from "./teaching";
import {grantAnswers,grantGuide,material,titles} from "./guide";
import {Calculation,initial,hasCalc,results} from "./calculations";

export type GuideQuestion={id:string;prompt:string;help:string};
type Mode="full"|"scan";
type Props={questions:Record<Mode,GuideQuestion[][]>; caseId:string; family:string; area:string; isScan:boolean; prompts:string[]; related:{title:string;slug:string};dsd:boolean};
const anchors=["prepare","result","evidence","engagement","options","delivery","follow-up","recommendation"];
function startAtHash(){
 const i=anchors.indexOf(window.location.hash.slice(1));
 return i<0?0:i;
}
function save(text:string,name:string){
 const url=URL.createObjectURL(new Blob([text],{type:"text/plain;charset=utf-8"}));
 const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1200);
}
export function GuidedReview({questions,caseId,family,area,isScan,prompts,related,dsd}:Props){
 const c=cases.find(v=>v.id===caseId)!;
 const role=roles.find(r=>r.id===family);
 const [ready,setReady]=useState(false);
 const [step,setStep]=useState(0);
 const [mode,modeTo]=useState<Mode>(isScan?"scan":"full");
 const [values,change]=useState(()=>initial(c.id));
 const [answers,setAnswers]=useState<Record<string,string>>({});
 const [seen,show]=useState(false);
 const [confirm,ask]=useState(false);
 const ref=useRef<HTMLHeadingElement>(null);
 const jump=useRef(false);
 useEffect(()=>{
   setReady(true);
   const turn=()=>{jump.current=true;setStep(startAtHash());show(false);ask(false)};
   if(startAtHash())turn();
   window.addEventListener("hashchange",turn);
   return ()=>window.removeEventListener("hashchange",turn);
 },[]);
 useEffect(()=>{if(jump.current&&ref.current){ref.current.focus({preventScroll:true});ref.current.scrollIntoView({block:"start"});jump.current=false;}},[step]);
 const go=(n:number)=>{if(n!==step){jump.current=true;show(false);ask(false);setStep(n);window.location.hash=anchors[n]}};
 const info=material[step],q=questions[mode][step]??[];
 const realGrant=c.id==="grants";
 const study=studies.find(s=>s.id===c.id);
 const exercise=assignments[family];
 const calc=results(c.id,values);
 const lens=lenses[c.goal];
 const summary=step===0?c.proposal:step===7?c.steps[3]:c.steps[step-1];
 const task=study&&step>0&&step<7?["",study.verify,"What does the comparison show? Which explanation still needs checking?","Who was missing and what part of the proposal could they change?",study.decision,"Whose approval, time and resources would the option require?","What would lead you to revisit this decision, and whom would you tell?"][step]:step===0?"Whose knowledge do you need before making a recommendation?":step===7?"What would you recommend, on what evidence, and what remains unresolved?":prompts[step-1];
 const reflection=(id:string,prompt:string,rows=3)=><label className="ea-write">{prompt}
   <textarea disabled={!ready} value={answers[id]??""} rows={rows} autoComplete="off" onChange={e=>setAnswers({...answers,[id]:e.target.value})}/></label>;
 const notes=questions[mode].map((qs,i)=>[titles[i],...qs.flatMap(f=>[f.prompt,answers[f.id]?.trim()||"Still open"]),answers["note"+i]||""].join("\n"));
 const allText=["Practice only · "+c.name,role?.title??"",c.proposal,c.work,mode==="full"?"Full analysis":"Adapted Scan","Fictional exercise. Verify the current DHS guidance for an actual review.",
    ...(study&&exercise?.[0]===study.goal?[exercise[1],exercise[2]]:[]),...(study&&answers.choice?["My choice",...study.choices[+answers.choice]]:[]),...calc.lines,...notes,"My recommendation",answers.note7||"Still open","Follow-up",answers.follow||"Still open"].join("\n\n");
 const fields=questions[mode].flat();
 const missing=fields.filter(f=>!answers[f.id]?.trim());
 return <article className="ea-review shell" aria-labelledby="review-title">
   <a href={home+"#work"}>Equity Analysis in Practice</a>
   <h1 id="review-title">{c.name}</h1>
   <div className="ea-label">{role?.title??area} · Fictional exercise</div>
   <p className="ea-lead">{c.proposal}</p>
   <div className="ea-controls">
    <label>Go to a section<select disabled={!ready} value={step} onChange={e=>go(Number(e.target.value))}>
       {titles.map((name,i)=><option key={name} value={i}>{i>0&&i<7?i+". ":""}{name}</option>)}</select></label>
    <label>Practice format<select disabled={!ready} value={mode} onChange={e=>{modeTo(e.target.value as Mode);show(false)}}>
      <option value="full">Full analysis</option><option value="scan">Adapted Scan</option></select></label>
   </div>
   <div className="ea-section" key={c.id+step+mode}>
    <h2 ref={ref} tabIndex={-1}>{step>0&&step<7?"Step "+step+" · ":""}{titles[step]}</h2>
    <p>{info.action}</p>
    {step===0&&<>
     <div className="ea-panel"><h3>What you’ll prepare</h3><p>{c.work}. Follow the proposal from the first questions through a recommendation and a plan to check the results.</p>
     <p>{mode==="full"?"The full practice worksheet uses questions from the DHS course, which draws on the 2023 guide.":"The adapted Scan gives you one practice question at each step. It is a teaching example."} For actual work, check the current DHS User Guide in InfoLink and your area’s process. <a href={home+"#requirements"}>When does a formal review apply?</a></p></div>
     <p>Use fictional details only. Your draft stays on this page while you move between steps. Download a copy before you leave or refresh. The two formats share preparation and section notes. Their individual answers stay separate.</p>
    </>}
    {study?<StudyGuide s={study} family={family} step={step} choice={answers.choice??""} pick={v=>setAnswers({...answers,choice:v})}/>:<div className="ea-prompt"><WorkPhoto step={step}/></div>}
    {realGrant&&<section className="ea-teach" aria-label="Guided example">
     <h3>{["Who helped write this requirement?","What should change for residents?","Where do applicants leave?","Who has a chance to shape the terms?","Would a better workbook solve it?","What would it take to publish?","How would you recognize progress?","What would you take forward?"][step]}</h3>
     {grantGuide[step].map((s,i)=><p key={i}>{s}</p>)}
    </section>}
    {step===2&&hasCalc(c.id)&&<Calculation id={c.id} data={values} change={change}/>}
    {step===3&&<p>For context, explore the <a href={dsd?"/minnesota-communities#directory":"/community-briefs#directory"} target="_blank" rel="noreferrer">Minnesota community briefs</a>. Ask participants how they want to contribute. The <a href="/practice/clas" target="_blank" rel="noreferrer">CLAS guidance</a> can help with language access, and <a href="/learn/racism-and-antiracism" target="_blank" rel="noreferrer">anti-racism in practice</a> examines how exclusion can persist. These links open in a new tab.</p>}
    {step>0&&step<7&&!realGrant&&!study&&<div className="ea-panel"><h3>Apply it to this decision</h3><p>{c.steps[step-1]}</p></div>}
    {step===4&&<div className="ea-panel"><h3>{lens[0]}</h3><p>{study?study.why:lens[1]}</p><a href={"/learn/leadership/goals/"+lens[2]} target="_blank" rel="noreferrer">Explore this equity goal in a new tab</a></div>}
    {step!==7&&<>
     <h3>What would you write?</h3><p>{task}</p>
     {q.map((f,i)=>{
       const pair=realGrant?grantAnswers[f.id]:undefined;
       return <section className="ea-field" key={f.id}>
        {reflection(f.id,f.prompt)}
        {pair&&<p>{pair[0]}</p>}{!pair&&f.help&&<p>{f.help}</p>}
        {pair&&<details><summary>See a sample response</summary><p>{pair[1]}</p></details>}
       </section>
     })}
     {!study&&(!realGrant||mode==="scan")&&<details><summary>Compare your reasoning with an example</summary><p>{step===0?"Identify who can revise the draft and invite people affected while the choice is still open. The decision to examine is this one. "+c.proposal:summary}</p></details>}
     {reflection("note"+step,info.check)}
     <button type="button" className="ea-secondary" aria-expanded={seen} onClick={()=>show(!seen)}>Check your reasoning</button>
     {seen&&<div className="ea-panel" role="status">
      <p>{info.pitfall}</p><p>{q.filter(f=>!answers[f.id]?.trim()).length? "You can return to unanswered questions. If evidence is missing, name the gap and who could verify it.":"You’ve entered a response to each question here. Check the evidence with a reviewer before drawing a conclusion."}</p>
      {step===2&&calc.lines.length>0&&<p>{calc.lines.at(-1)}</p>}
     </div>}
    </>}
    {step===7&&<>
     <h3>{c.work}</h3>
     <p>Compare your draft with one possible response. The figures in the worked example stay fixed. Your own calculations appear separately.</p>
     <details><summary>Read the worked analysis from beginning to end</summary>
       {c.steps.map((s,i)=><div key={s}><h4>{titles[i+1]}</h4><p>{s}</p></div>)}
     </details>
     {calc.lines.length>0&&<div className="ea-panel"><h3>Your figures</h3>{calc.lines.map((s,i)=><p key={i}>{s}</p>)}<a href="#evidence">Revisit the assumptions</a></div>}
     <details><summary>Read your responses and find open questions</summary>
       <p>{missing.length} of {fields.length} questions have no written response. This checks for empty fields only.</p>
       {questions[mode].map((qs,i)=><div key={i}><h4><a href={"#"+anchors[i]}>{titles[i]}</a></h4>{qs.map(f=><div key={f.id}><strong>{f.prompt}</strong><p className="ea-notes">{answers[f.id]||"Still open"}</p></div>)}{answers["note"+i]&&<p className="ea-notes">{answers["note"+i]}</p>}</div>)}
     </details>
     {study&&answers.choice&&<p><strong>Your choice</strong><br/>{study.choices[+answers.choice][0]}</p>}{reflection("note7",task,5)}{reflection("follow","Who can make the change? When will they check its impact and report back?",4)}
     <p>For an actual decision, use the current DHS guidance and the approved review for your area. An equity director can help resolve questions about the analysis or Scan.</p>
     <p><a href={policyUrl+"#page=3"} target="_blank" rel="noreferrer">Review the policy in a new tab</a></p>
    </>}
    <details><summary>How this fits the state tool</summary>
      <p>The corresponding state topic is {info.criterion.toLowerCase()}. The DHS course uses a different sequence. Check the questions against the state guide as you work.</p>
      <p><a href={mn+"#page="+info.page} target="_blank" rel="noreferrer">State guide, page {info.page} (PDF)</a></p>
      <p><a href={"/learn/equity-toolkit/course#lesson-"+info.lesson} target="_blank" rel="noreferrer">Listen to the related DHS lesson</a></p>
      <p><a href={"/r/"+related.slug} target="_blank" rel="noreferrer">{related.title}</a></p>
      <p>These references open in a new tab.</p>
    </details>
    <nav className="ea-move" aria-label="Sections">
      {step>0?<a href={"#"+anchors[step-1]}>Back</a>:<span/>}
      {step<7?<a className="ea-primary" href={"#"+anchors[step+1]}>{titles[step+1]}</a>:<a href={home+"#work"}>Choose another decision</a>}
    </nav>
   </div>
   <div className="ea-move">
     <button type="button" className="ea-secondary" disabled={!calc.valid} onClick={()=>save(allText,"practice-"+c.id+"-"+mode+".txt")}>Download this draft</button>
     <button type="button" className="ea-secondary" aria-expanded={confirm} onClick={()=>ask(!confirm)}>Clear my draft</button>
   </div>
   {!calc.valid&&<p>Check the figures in the evidence section before downloading.</p>}
   {confirm&&<p>Clear both formats and restore the example figures? <button type="button" onClick={()=>{setAnswers({});change(initial(c.id));ask(false);show(false);ref.current?.focus()}}>Yes, clear both</button> <button type="button" onClick={()=>ask(false)}>Keep my draft</button></p>}
   {step===7&&<p><a href={home+"?example="+c.example+"#situations"}>Try a related situation</a> · <a href={walk+"?case=grants"}>Review the grant example</a></p>}
 </article>;
}
