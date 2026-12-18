"use client";
import { useId, useState } from "react";
import type { PracticeMoment as Moment, PracticeSkill } from "@/lib/practice-moment/types";
import styles from "./practice-moment.module.css";

/**
 * One situation from a community course, worked through. The reader picks a move and reads what it
 * costs or buys; the move's name appears only after the choice, so the label does not give the answer
 * away. Nothing is scored, nothing is submitted and nothing is stored: the notes live on this page and
 * are gone when it closes.
 */
export function PracticeMoment({ moment, skill }: { moment: Moment; skill: PracticeSkill }) {
  const id = useId();
  const [selected, setSelected] = useState<number | null>(null);
  const [reviewed, setReviewed] = useState<number | null>(null);
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState("");

  const choice = reviewed === null ? null : moment.choices[reviewed];

  return <section className={`${styles.practice} rise`} aria-labelledby={`${id}-title`}>
    <h2 id={`${id}-title`}>{skill.heading}</h2>
    <p>{skill.explanation}</p>
    <ol className="list">{skill.moves.map(move => <li key={move}>{move}</li>)}</ol>

    <h3>{moment.anchor}</h3>
    <p>{moment.situation}</p>

    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>How would you respond?</legend>
      {moment.choices.map((option, index) => <label key={option.text} className={styles.choice}>
        <input
          type="radio"
          name={id}
          checked={selected === index}
          onChange={() => { setSelected(index); setReviewed(null); }}
        />
        <span>{option.text}</span>
      </label>)}
    </fieldset>
    <button className="button" disabled={selected === null} onClick={() => setReviewed(selected)}>Think it through</button>

    <div role="status">{choice ? <div className={styles.feedback}>
      <p>{choice.feedback}</p>
    </div> : null}</div>

    {choice ? <p className="meta">If you’d like, try another response. What might change for the person involved?</p> : null}

    <h3>Ask instead of assuming</h3>
    <ul className="list">{moment.questions.map(question => <li key={question}>{question}</li>)}</ul>

    <h3>What could you try at work?</h3>
    <p>{moment.carry}</p>
    <label htmlFor={`${id}-notes`}>Your note or next step</label>
    <textarea id={`${id}-notes`} rows={5} maxLength={6000} value={notes} onChange={event => { setNotes(event.target.value); setStatus(""); }} />
    <p className="meta">Use a fictional example and leave out names, case details, medical information and personnel records. Your notes stay on this page. Copy anything you’d like to keep before you leave.</p>
    <button
      className="button secondary"
      disabled={!notes.trim()}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(`${moment.subject}: ${moment.carry}\n\n${notes}`);
          setStatus("Copied. Paste your note somewhere you choose to keep it.");
        } catch {
          setStatus("Your note is still here. Select the text and copy it before you leave.");
        }
      }}
    >Copy my note</button>
    <p role="status">{status}</p>
  </section>;
}
