"use client";

import { useId, useState, useRef, useSyncExternalStore, type CSSProperties } from "react";
import type { Teaching } from "@/lib/learning/teaching";
import { courseSituation, type Situation } from "./practice-cases";
import styles from "./in-practice.module.css";

type Props = {
  subject: string; objective?: string; context?: string;
  person?: Situation; portrait?: CSSProperties;
  transfer?: string;
  lesson?: Teaching;
  /** The page already prints the objective just above; keep it in the field guide without repeating it here. */
  objectiveShown?: boolean;
};

const courseSteps = ["Learn", "Practice", "Reflect", "Act"];
const briefSteps = ["Learn", "Practice", "Act", "Reflect"];

export function faceStyle(face: number): CSSProperties {
  return { backgroundImage: "url(/learning-pilots/cast.webp)", backgroundSize: "600% 600%",
    backgroundPosition: (face % 6) * 20 + "% " + Math.floor(face / 6) * 20 + "%" };
}

const fields = ["What will you do?", "Who will take the lead?", "When will you check back, and what will tell you it helped?"];

const subscribe = () => () => {};

function ActionPlan({subject, objective, lesson, transfer}: Props & {lesson: Teaching}) {
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const [note, write] = useState("");
  const [plan, setPlan] = useState(["", "", ""]);
  const guide = [
    subject, objective, lesson.meaning, "Example", lesson.example,
    "In your work", lesson.apply, "What to look for", lesson.check, transfer,
    ...fields.map((label, i) => label + "\n" + plan[i]),
  ].filter(Boolean).join("\n\n");
  return <details className={styles.plan}>
    <summary>Reflect and make a plan</summary>
    <label>What would you ask before deciding, and whose perspective might change your approach?
      <textarea disabled={!ready} autoComplete="off" value={note} onChange={event => write(event.target.value)} rows={3} />
    </label>
    <p>Leave out personal details. The reflection stays out of the download. The plan below is included.</p>
    {note && <button type="button" onClick={()=>write("")}>Clear reflection</button>}
    {fields.map((label,i) => <label key={label}>{label}<input disabled={!ready} autoComplete="off" value={plan[i]} onChange={e=>setPlan(plan.map((v,j)=>i===j?e.target.value:v))}/></label>)}
    {ready && <a download="field-guide.txt" href={"data:text/plain;charset=utf-8,"+encodeURIComponent(guide)}>Download field guide with your plan</a>}
  </details>;
}

export function InPractice(props: Props) {
  return props.lesson ? <ActionPlan {...props} lesson={props.lesson}/> : <PracticeCase {...props}/>;
}

function PracticeCase({ subject, objective, context, person, portrait, transfer, objectiveShown }: Props) {
  const brief = !!person;
  const story = person ?? courseSituation(subject + " " + (context ?? ""));
  const steps = brief ? briefSteps : courseSteps;
  const [index, setIndex] = useState(0);
  const [choice, choose] = useState<string>();
  const [note, write] = useState("");
  const [plan, setPlan] = useState(["", "", ""]);
  const [look, setLook] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const id = useId();
  const step = steps[index];
  const options = [story.action, story.alternative];
  if ((story.face + subject.length) % 2) options.reverse();
  const lenses = [
    ["Place and memory", "What history might shape this conversation? Which details would you need to check in the reading?"],
    ["Identity and belonging", "How does " + story.name + " describe the issue? What are you adding from your own experience?"],
    ["Relationships and support", "Who, if anyone, has been invited to help? What still belongs to the person to decide?"],
    ["Voice and storytelling", "What would get lost if a colleague summarized this conversation in one sentence?"],
  ];
  const prompts = [
    "What matters most to you here?", "What has worked for you before?",
    "Who would you like involved?", "What would make the next step easier?",
    "When and how should we check back?",
  ];
  const guide = [subject, objective, story.name + " • Fictional example", story.words, story.action, story.reason,
    transfer, ...(brief ? prompts : []), ...fields.map((label, i) => label + "\n" + plan[i])].filter(Boolean).join("\n\n");
  function go(i: number) {
    setIndex(i);
    heading.current?.focus();
  }
  return <section className={styles.frame} aria-labelledby={id}>
    <div className={styles.intro}>
      <span className={styles.face} style={portrait ?? faceStyle(story.face)} aria-hidden="true">{portrait?.backgroundImage === "none" ? story.name[0] : null}</span>
      <div><small>{brief ? "Conversation guide" : "In practice"} · Fictional example</small>
        <h2 id={id}>Meet {story.name}</h2>
        <p>“{story.words}”</p>
      </div>
    </div>
    <div className={styles.steps} role="group" aria-label="Explore this example">
      {steps.map((label, i) => <button type="button" key={label} aria-current={i === index ? "step" : undefined} onClick={() => go(i)}>{i+1} · {label}</button>)}
    </div>
    <h3 ref={heading} tabIndex={-1}>{step === "Learn" ? (brief ? "Explore the conversation" : "Start with the situation") :
      step === "Practice" ? "What would you do first?" : step === "Act" ? "Plan your next step" : "Think it through"}</h3>
    {step === "Learn" && <>
      {objective && !objectiveShown && objective.trim() !== subject.trim() && <p>{objective}</p>}
      {brief ? <>
        <p>This is one person’s story. Use the reading to prepare questions and give {story.name} room to answer.</p>
        <div className={styles.lenses}>{lenses.map(([name],i) => <button key={name} type="button" aria-pressed={i === look} onClick={() => setLook(i)}>{name}</button>)}</div>
        <p aria-live="polite">{lenses[look][1]}</p>
      </> : <p>Think about what {story.name} is asking. Which part of “{subject}” would help you respond?</p>}
    </>}
    {step === "Practice" && <>
      <div className={styles.options}>{options.map(text => <button key={text} type="button" aria-pressed={choice === text} onClick={() => choose(text)}>{text}</button>)}</div>
      <div role="status">{choice && <p><strong>{choice === story.action ? "Why this works. " : "What this misses. "}</strong>{story.reason}</p>}</div>
      {choice && <button type="button" onClick={() => { choose(undefined); heading.current?.focus(); }}>Try again</button>}
    </>}
    {step === "Reflect" && <>
      <label>What did you assume about {story.name}? What would you ask before deciding?
        <textarea autoComplete="off" value={note} onChange={event => write(event.target.value)} rows={3} /></label>
      <small>Leave names and personal details out. Your reflection clears when you leave and stays out of the field guide.</small>
      {note && <button type="button" onClick={() => write("")}>Clear reflection</button>}
    </>}
    {step === "Act" && <>
      <p>{transfer || story.action}</p>
      {brief && <details><summary>Five questions to take into a conversation</summary><ol>{prompts.map(p => <li key={p}>{p}</li>)}</ol></details>}
      <p>Keep personal details out. Your plan is included only when you download the guide.</p>
      {fields.map((label,i) => <label key={label}>{label}<input autoComplete="off" value={plan[i]} onChange={e => setPlan(plan.map((v,j) => i === j ? e.target.value : v))} /></label>)}
      <a download="field-guide.txt" href={"data:text/plain;charset=utf-8," + encodeURIComponent(guide)}>Download field guide with your plan</a>
    </>}
    <div className={styles.footer}>
      {index > 0 && <button type="button" onClick={() => go(index-1)}>Back</button>}
      <button type="button" onClick={() => go((index+1) % steps.length)}>{index === steps.length - 1 ? "Return to the example" : "Continue to " + steps[index+1].toLowerCase()}</button>
    </div>
  </section>;
}
