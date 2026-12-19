"use client";

import { useRef, useState } from "react";
import { topics, sources, guide, example } from "./black-minnesotans-topics.json";
import styles from "./black-minnesotans.module.css";

const stages = ["Learn", "Practice", "Act", "Reflect"];
const guideText = ["Black Minnesotans • Conversation guide", ...guide.map(row => row.join("\n")), "Example handoff • Fictional", example].join("\n\n");

export function BlackMinnesotans() {
  const [index, select] = useState(-1);
  const [page, setPage] = useState(0);
  const [stage, show] = useState(0);
  const [choices, answer] = useState<Record<number, number>>({});
  const [notes, write] = useState<Record<number, string>>({});
  const heading = useRef<HTMLHeadingElement>(null);
  const topic = topics[index];
  const choice = choices[index];
  function go(next: number, step = 0, part = 0) {
    setPage(part);
    select(next);
    show(step);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({block:"start"});
    });
  }
  const last = topic ? topic.reading.length - 1 : 0;
  const hasMore = stage === 0 && page < last;
  return <section className={styles.brief} aria-labelledby="brief-topic">
    <h2 tabIndex={-1} id="brief-topic" ref={heading}>{topic ? topic.name + " · " + stages[stage] : "Explore the brief"}</h2>
    {!topic ? <>
      <p>Choose a question about African American communities in Minnesota. Explore the history, then try a decision at work.</p>
      <div className={styles.grid}>{topics.map((item,i) =>
        <button type="button" key={item.name} onClick={() => go(i)}>
          <strong>{item.name}</strong><span>{item.description}</span>
        </button>)}</div>
    </> : <>
      <div className={styles.row}>
        <button type="button" onClick={() => go(-1)}>← All topics</button>
        <label>Go to <select value={stage} onChange={event => go(index, Number(event.target.value))}>
          {stages.map((label,i) => <option key={label} value={i}>{label}</option>)}
        </select></label>
      </div>
      <article className={styles.reading}>
        {stage === 0 && <>
          <p className={styles.count}>Reading {page + 1} of {topic.reading.length}</p>
          <h3>{topic.reading[page][0]}</h3><p>{topic.reading[page][1]}</p>
          <details key={page}><summary>{topic.title}</summary><p>{topic.intro}</p></details>
          <details key={topic.name + page}><summary>Sources for this topic</summary><ul>{topic.references.map(i =>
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
          <details><summary>After you try it</summary><p>{topic.followup}</p></details>
        </>}
      </article>
      <div className={styles.row}>
        {(stage > 0 || page > 0) && <button type="button" onClick={() =>
          page > 0 ? go(index,0,page-1) : go(index,stage-1,stage === 1 ? last : 0)}>Back</button>}
        <button className={styles.next} type="button" onClick={() => {
          if (hasMore) go(index,0,page+1);
          else if (stage < stages.length-1) go(index,stage+1);
          else go(-1);
        }}>{hasMore ? "Next section" : stage === 3 ? "All topics" : "Continue to " + stages[stage+1].toLowerCase()} →</button>
      </div>
    </>}
    <details className={styles.guide}>
      <summary>Conversation guide</summary>
      <p>Use these questions to find out what support someone wants and how they would like you to follow up.</p>
      <ol>{guide.map(([title,question,tip]) => <li key={title}><strong>{title}</strong><p>{question} {tip}</p></li>)}</ol>
      <h3>Example handoff · Fictional</h3><p>{example}</p>
      <a href={"data:text/plain;charset=utf-8," + encodeURIComponent(guideText)} download="conversation-guide.txt">Download the conversation guide</a>
    </details>
  </section>;
}
