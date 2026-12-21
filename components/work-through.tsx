"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { WorkPacketId } from "@/lib/consultative/work-packets";
import { useFlowStep } from "@/components/use-flow-step";
import styles from "./work-through.module.css";

type Choice = { words: string; response: string; feedback: string };
export type Guide = {
  title: string;
  topic: string;
  goal: string;
  example: string;
  story: string;
  quote: string;
  question: string;
  reminder: string;
  hint: string;
  choices: Choice[];
  application: string;
  setup: string;
  starter: string;
  followUp: string;
  packet: WorkPacketId;
  packetLabel: string;
  practiceHref: string;
  practiceLabel: string;
};

type Step = 0 | 1 | 2;
type View = { step: Step; answer?: Choice };
const positions = [[0], [1], [2]];

export function WorkThrough({ guide }: { guide: Guide }) {
  const [view, setView] = useState<View>({ step: 0 });
  const [choice, setChoice] = useState<Choice>();
  const heading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);
  const show = useCallback((step: Step, answer?: Choice) => {
    moveFocus.current = true;
    setChoice(undefined);
    setView({ step, answer });
  }, []);

  useEffect(() => {
    if (moveFocus.current) {
      heading.current?.focus();
      moveFocus.current = false;
    }
  }, [view]);

  const { step, answer } = view;
  const detail = [`${guide.topic} · The example`, `${guide.topic} · Try a response`, guide.application][step];
  // Feedback belongs to this visit. Returning to practice always offers a fresh choice.
  const restore = useCallback((pos: number[]) => {
    if (Array.isArray(pos) && pos.length === 1 && (pos[0] === 0 || pos[0] === 1 || pos[0] === 2)) {
      show(pos[0]);
    }
  }, [show]);
  useFlowStep({ kind: "guide", position: positions[step], detail, restore });

  return (
    <section className={styles.guide} aria-labelledby="guide-heading">
      <div className={styles.progress} id="guide-progress">
        <span>Step {step + 1} of 3</span>
        <span aria-hidden="true" className={styles.track}>
          {positions.map(([n]) => <span key={n} className={n <= step ? styles.filled : undefined} />)}
        </span>
      </div>
      <h2 key={answer?.response ?? step} ref={heading} id="guide-heading" tabIndex={-1} aria-describedby="guide-progress">
        {answer?.response ?? [guide.example, guide.question, guide.application][step]}
      </h2>

      {step === 0 && <>
        <p>{guide.goal}</p>
        <p>{guide.story}</p>
        <blockquote>“{guide.quote}”</blockquote>
        <div className={styles.controls}>
          <button type="button" className="button" onClick={() => show(1)}>Try a response</button>
          <button type="button" className="button secondary" onClick={() => show(2)}>Skip to words I can use</button>
        </div>
        <noscript><p><Link href={`/work-packets?packet=${guide.packet}`}>{guide.packetLabel}</Link></p></noscript>
      </>}

      {step === 1 && !answer && <>
        <p>{guide.reminder}</p>
        <blockquote>“{guide.quote}”</blockquote>
        <details className={styles.hint}>
          <summary>Would a hint help?</summary>
          <p>{guide.hint}</p>
        </details>
        <div className={styles.options} role="radiogroup" aria-labelledby="guide-heading">
          {guide.choices.map(option => (
            <label key={option.words}>
              <input type="radio" name="guide-response" checked={choice === option} onChange={() => setChoice(option)} />
              <span>“{option.words}”</span>
            </label>
          ))}
        </div>
        <div className={styles.controls}>
          <button type="button" className="button" disabled={!choice} onClick={() => show(1, choice)}>See feedback</button>
          <button type="button" className="button secondary" onClick={() => show(2)}>Skip to words I can use</button>
          <button type="button" className="button secondary" onClick={() => show(0)}>Back to the example</button>
        </div>
      </>}

      {step === 1 && answer && <>
        <blockquote>“{answer.words}”</blockquote>
        <p>{answer.feedback}</p>
        <div className={styles.controls}>
          <button type="button" className="button" onClick={() => show(2)}>Find words I can use</button>
          <button type="button" className="button secondary" onClick={() => show(1)}>Try another response</button>
        </div>
      </>}

      {step === 2 && <>
        <p>{guide.setup}</p>
        <blockquote>“{guide.starter}”</blockquote>
        <p>{guide.followUp}</p>
        <div className={styles.controls}>
          <Link className="button" href={`/work-packets?packet=${guide.packet}`}>{guide.packetLabel}</Link>
          <button type="button" className="button secondary" onClick={() => show(1)}>Practice a response</button>
        </div>
        <p><Link href={guide.practiceHref}>{guide.practiceLabel}</Link></p>
      </>}
    </section>
  );
}
