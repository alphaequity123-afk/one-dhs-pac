"use client";
import { useId, useState } from "react";
import { COMMUNITY_PRACTICE_SKILL, type CommunityPractice } from "@/lib/community-practice/practices";
import styles from "./community-practice.module.css";

/**
 * One situation from a community course, worked through. The reader picks a move and reads what it
 * costs or buys; the move's name appears only after the choice, so the label does not give the answer
 * away. Nothing is scored, nothing is submitted and nothing is stored: the notes live on this page and
 * are gone when it closes.
 */
export function CommunityPractice({ practice }: { practice: CommunityPractice }) {
  const id = useId();
  const [selected, setSelected] = useState<number | null>(null);
  const [reviewed, setReviewed] = useState<number | null>(null);
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState("");

  const choice = reviewed === null ? null : practice.choices[reviewed];

  return <section className={`${styles.practice} rise`} aria-labelledby={`${id}-title`}>
    <h2 id={`${id}-title`}>Work it through</h2>
    <p className={styles.step}>{COMMUNITY_PRACTICE_SKILL.heading}</p>
    <p>{COMMUNITY_PRACTICE_SKILL.explanation}</p>
    <ol className="list">{COMMUNITY_PRACTICE_SKILL.moves.map(move => <li key={move}>{move}</li>)}</ol>

    <h3>A situation</h3>
    <p className="meta">Drawing on this course: {practice.anchor}.</p>
    <p>{practice.situation}</p>

    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>Which move would you make?</legend>
      {practice.choices.map((option, index) => <label key={option.text} className={styles.choice}>
        <input
          type="radio"
          name={id}
          checked={selected === index}
          onChange={() => { setSelected(index); setReviewed(null); }}
        />
        <span>{option.text}</span>
      </label>)}
    </fieldset>
    <button className="button" disabled={selected === null} onClick={() => setReviewed(selected)}>Review this move</button>

    <div role="status">{choice ? <div className={styles.feedback}>
      <p><strong>This move {choice.move}.</strong></p>
      <p>{choice.feedback}</p>
    </div> : null}</div>

    {choice ? <p className="meta">Read the others too. Each one costs or buys something different, and the useful comparison is between them rather than against a right answer.</p> : null}

    <h3>Ask instead of assuming</h3>
    <ul className="list">{practice.questions.map(question => <li key={question}>{question}</li>)}</ul>

    <h3>Take it with you</h3>
    <p>{practice.carry}</p>
    <label htmlFor={`${id}-notes`}>Your note or next step</label>
    <textarea id={`${id}-notes`} rows={5} maxLength={6000} value={notes} onChange={event => { setNotes(event.target.value); setStatus(""); }} />
    <p className="meta">These optional notes are not submitted or saved. Copy them before leaving this page. Use an invented example; leave out names, case details, medical information and personnel records.</p>
    <button
      className="button secondary"
      disabled={!notes.trim()}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(`${practice.community}: ${practice.carry}\n\n${notes}`);
          setStatus("Copied. Paste your note somewhere you choose to keep it.");
        } catch {
          setStatus("Copy is unavailable. Your note is still here; select and copy it manually before leaving.");
        }
      }}
    >Copy my note</button>
    <p role="status">{status}</p>
  </section>;
}
