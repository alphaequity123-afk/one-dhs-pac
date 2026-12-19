"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { examples, questions } from "./examples";
import s from "./review.module.css";

const steps = ["Prepare", "Review decisions", "Agree on a change"];
const prompts = ["What will I change before the next opportunity?", "Who will take the next step? Use a role.", "When will we meet again, and what will we look for?"];
export default function Review({unit}:{unit:"dsd"|"dhs"}) {
 const [step, setStep] = useState(0);
 const [mode, setMode] = useState<"practice"|"own">("practice");
 const [answers,setAnswers] = useState(["","",""]);
 const heading = useRef<HTMLHeadingElement>(null);
 const agency = unit==="dsd"?"One DSD":"One DHS";
 const list = examples[unit];
 const go=(n:number)=>{setStep(n);requestAnimationFrame(()=>heading.current?.focus());};
 return <article className={s.page}>
 <div className={s.screen}>
 <Link href="/learn/leadership/team-kits">‹ Team discussion kits</Link>
 <header className={s.intro}><p className={s.overline}>{agency} · Supervisor practice</p><h1>Shared decision review</h1>
 <p>Look together at who gets offered assignments, chances to learn, and recognition. Bring a peer and leave with one change you can try.</p></header>
 <nav aria-label="Review steps" className={s.steps}>{steps.map((label,i)=><button key={label} type="button" aria-current={i===step?"step":undefined} onClick={()=>go(i)}><span>{i+1}</span>{label}</button>)}</nav>
 <section className={s.panel}><p className={s.overline}>Step {step+1} of 3</p><h2 ref={heading} tabIndex={-1}>{["Choose what to review","Look across three decisions","Decide what you’ll do next"][step]}</h2>
 {step===0 && <>
 <p>Work with two to four supervisors who can review one another’s decisions. Have someone other than the person who made each choice lead the questions. People can contribute aloud or in writing.</p>
 <fieldset className={s.choices}><legend>What would you like to use?</legend>
 <label><input type="radio" name="mode" checked={mode==="practice"} onChange={()=>setMode("practice")}/><span><strong>Try the fictional example</strong><small>{unit==="dsd"?"Compare three opportunities on a waiver team.":"Compare three opportunities on a notice shared by two programs."}</small></span></label>
 <label><input type="radio" name="mode" checked={mode==="own"} onChange={()=>setMode("own")}/><span><strong>Bring our own decisions</strong><small>Use recent decisions you are authorized to review. Keep the records in your workplace’s approved system.</small></span></label></fieldset>
 <details><summary>What goes in a decision record?</summary><p>Before considering names, write down what the work requires and tell everyone eligible how they can express interest. When you choose, record the work, the criteria, who was chosen, and the reason in one line in your approved system. Remove identifying details from what you share wherever practical.</p></details>
 </>}
 {step===1 && <>
 {mode==="practice"?<><p>These three records are fictional. Open each one. Which choices can you explain from the record? Where would you need to ask someone who was there?</p>
 {list.map(([title,criteria,visible,reason],i)=><details key={title}><summary>{i+1}. {title}</summary><dl>{[["What the work required",criteria],["Who heard about it",visible],["How the choice was explained",reason]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></details>)}</>:<p>Open three recent records in your approved system. Choose comparable decisions about assignments, development, or recognition. For each, read the work, the criteria, who was chosen, and the reason. Keep names and identifying details out of this page.</p>}
 <h3>Ask each other</h3><ol>{questions.map(q=><li key={q}>{q}</li>)}</ol>
 <aside><h3>Step back from any one choice</h3><p>Across the records, who gets to do the work, who gets to present it, and who receives credit? What repeats? What evidence is missing?</p>
 {mode==="practice"&&<details><summary>Compare your reading with one possible interpretation</summary><p>{unit==="dsd"?"The later shift heard about the testing role. When it came time to present, only the regular leads were invited. The records show different access to the two opportunities. They don’t tell us whether the testers wanted to present.":"The phone team had a chance to test the handoff. Only the usual presenters heard about the briefing. That tells us who was invited. It leaves open who wanted to present and what support they might have needed."}</p></details>}</aside>
 </>}
 {step===2 && <><p>Take a turn each. Name one change you can make, then agree when you’ll check what happened. You can print a blank worksheet or add an action below before printing.</p><p className={s.note}>Leave out names, case details, and personnel information. Your entries stay in this open page and clear on reload.</p>
 {prompts.map((q,i)=><label className={s.field} key={q}>{q}<textarea rows={2} maxLength={700} autoComplete="off" value={answers[i]} onChange={e=>setAnswers(answers.map((a,n)=>n===i?e.target.value:a))}/></label>)}
 <aside><h3>If a pattern reaches beyond your team</h3><p>Bring a summary to someone with authority to act. Protect small groups and leave out details that could identify a person. Use the established workplace process for an individual concern. Keep private reflections and learning activity outside this review, and never guess anyone’s identity or background.</p></aside></>}
 <div className={s.actions}>{step>0&&<button type="button" onClick={()=>go(step-1)}>Back</button>}{step<2?<button className={s.primary} type="button" onClick={()=>go(step+1)}>{step===0?"Start the review":"Choose a next step"} ›</button>:<button className={s.primary} type="button" onClick={()=>window.print()}>Print the worksheet</button>}</div></section>
 <p className={s.source}>Adapted from “Shared decision review,” Resource 5 in the program’s inclusion research report.</p></div>
 <section className={s.paper}><h1>Shared decision review</h1>
 <p>Review recent decisions with two to four authorized supervisors. Set criteria before considering names and make the opportunity visible to everyone eligible. In the approved system record the work, criteria, person chosen, and reason. Keep names and individual records off this sheet.</p>
 <h2>Review recent decisions</h2><ol>{questions.map(q=><li key={q}>{q}</li>)}</ol><p>Across several decisions, who gets the work, visibility, and credit? What repeats, and what is still unknown?</p>
 <h2>Bring this back to the next meeting</h2>{prompts.map((q,i)=><div key={q} className={s.line}><strong>{q}</strong><p>{answers[i]||" "}</p></div>)}
 <p>Each reviewer chooses one change. Share wider patterns in summary with someone who can act. Protect small groups, avoid guessing identity, keep private learning out of review, and use the established workplace process for individual concerns.</p></section>
 </article>;
}
