"use client";

import { useRef, useState } from "react";
import { topics, sources, guide, example } from "./black-minnesotans-topics.json";
import styles from "./black-minnesotans.module.css";

const stages = ["Learn", "Practice", "Act", "Reflect"];
const guideText = ["Black Minnesotans • Conversation guide", ...guide.map(row => row.join("\n")), "Example handoff • Fictional", example].join("\n\n");

export function BlackMinnesotans() {
  const [index, select] = useState(-1);
  const [stage, show] = useState(0);
  const [choices, answer] = useState<Record<number, number>>({});
  const [notes, write] = useState<Record<number, string>>({});
  const heading = useRef<HTMLHeadingElement>(null);
  const topic = topics[index];
  const choice = choices[index];
  function go(next: number, step = 0) {
    select(next);
    show(step);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({block:"start"});
    });
  }
  return <section className={styles.brief} aria-labelledby="brief-topic">
    <h2 tabIndex={-1} id="brief-topic" ref={heading}>{topic?.name ?? "Explore the brief"}</h2>
    {!topic ? <>
      <p>Choose a topic to explore African American life in Minnesota through neighborhood history, family stories and the arts.</p>
      <div className={styles.grid}>{topics.map((item,i) =>
        <button type="button" key={item.name} onClick={() => go(i)}>
          <strong>{item.name}</strong><span>{item.description}</span>
        </button>)}</div>
    </> : <>
      <div className={styles.row}>
        <button type="button" onClick={() => go(-1)}>← All topics</button>
        {stages.map((label,i) => <button type="button" key={label} aria-current={stage === i ? "step" : undefined} onClick={() => go(index,i)}>{label}</button>)}
      </div>
      <article className={styles.reading}>
        {stage === 0 && <>
          <h3>{topic.title}</h3><p>{topic.intro}</p>
          {topic.reading.map(([title,body]) => <div key={title}><h4>{title}</h4><p>{body}</p></div>)}
          <details><summary>Sources for this topic</summary><ul>{topic.references.map(i =>
            <li key={i}><a href={sources[i][2]}>{sources[i][0]}</a> · {sources[i][1]}</li>)}</ul></details>
        </>}
        {stage === 1 && <>
          <h3>{topic.scene}</h3><p>{topic.situation}</p>
          <p><strong>{topic.question}</strong></p>
          {topic.answers.map(([label],i) => <button type="button" key={label} className={styles.option}
            aria-pressed={choice === i} onClick={() => answer({...choices,[index]:i})}>{label}</button>)}
          <div role="status">{choice >= 0 && <p><strong>{choice === topic.best ? "Why this works. " : "Consider this. "}</strong>{topic.answers[choice][1]}</p>}</div>
          {choice >= 0 && <button type="button" onClick={() => { answer({...choices,[index]:-1}); go(index,1); }}>Try again</button>}
        </>}
        {stage === 2 && <>
          <h3>Try it at work</h3><p>Choose an action that fits your role.</p>
          <h4>With your team</h4><p>{topic.team}</p>
          <h4>With the people you serve</h4><p>{topic.service}</p>
          <h4>How to check</h4><p>{topic.followup}</p>
        </>}
        {stage === 3 && <>
          <h3>Revisit your first impression</h3>
          <label>{topic.reflection}
            <textarea autoComplete="off" rows={4} value={notes[index] ?? ""} aria-describedby="note-help"
              onChange={event => write({...notes,[index]:event.target.value})} /></label>
          <p id="note-help">Leave out personal details. Your notes clear when you leave this brief.</p>
          {notes[index] && <button type="button" onClick={() => write({...notes,[index]:""})}>Clear reflection</button>}
          <h4>After you try it</h4><p>{topic.followup}</p>
        </>}
      </article>
      <div className={styles.row}>
        {stage > 0 && <button type="button" onClick={() => go(index,stage-1)}>Back</button>}
        {stage < 3 ? <button type="button" onClick={() => go(index,stage+1)}>Continue to {stages[stage+1].toLowerCase()} →</button>
          : <button type="button" onClick={() => go(-1)}>Explore all topics</button>}
      </div>
    </>}
    <details className={styles.guide}>
      <summary><span className={styles.face} aria-hidden="true" />Denise’s conversation guide</summary>
      <p>Denise is recording oral histories with her neighbors. She wants her aunt to make introductions and plans to arrange her own ride. Use these questions to explore what support someone wants.</p>
      <ol>{guide.map(([title,question,tip]) => <li key={title}><strong>{title}</strong><p>{question} {tip}</p></li>)}</ol>
      <h3>Example handoff · Fictional</h3><p>{example}</p>
      <a href={"data:text/plain;charset=utf-8," + encodeURIComponent(guideText)} download="conversation-guide.txt">Download the conversation guide</a>
    </details>
  </section>;
}
