"use client";

import { useEffect, useReducer, useRef } from "react";
import { demonstration, evidenceFeedback, guideReducer, initialGuide, tradeoffs } from "../../lib/equity-toolkit/reminder-guide";
import { PRACTICE_WORDING } from "../../lib/equity-toolkit/practice";
import { DecisionSurface } from "./decision-surface";
import styles from "./reminder-guide.module.css";

const labels = ["Watch", "Try it", "Compare", "Apply"];

export function ReminderGuide({ onExit }: { onExit: () => void }) {
  const [state, send] = useReducer(guideReducer, initialGuide);
  const { step, frame, running, evidence, comparisons } = state;
  const current = comparisons.at(-1);
  const coach = useRef<HTMLHeadingElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const example = demonstration[frame];
  const canAdvance = step === 0 || (step === 1 && evidence === "c") || (step === 2 && comparisons.length >= 2);
  const heading = step === 0 ? example.title : step === 1 ? "Check the evidence" : step === 2 ? "Compare two approaches" : "Use what you learned";
  const prompt = step === 0 ? example.note
    : step === 1 ? "A text arrived. How would you find out whether people could act on it? Choose a response in the practice tool."
    : step === 2 ? "Choose any two approaches, one at a time. Look for a person each approach helps and a person it could leave out."
    : "Imagine the scheduling system stores just one reminder preference for everyone in a household. What would you change?";
  const feedback = step === 1 && evidence ? evidenceFeedback[evidence] : step === 2 && current ? tradeoffs[current] : "";

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => send({ type: "tick" }), frame === 0 ? 8500 : 9500);
    return () => window.clearTimeout(timer);
  }, [running, frame]);

  useEffect(() => {
    coach.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [step]);

  // Follow the point of the demonstration on small screens without moving keyboard focus.
  useEffect(() => {
    if (step !== 0 || !frame) return;
    const target = panel.current?.querySelector<HTMLElement>("[data-point]");
    if (target && target.getBoundingClientRect().bottom > window.innerHeight)
      target.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [frame, step]);

  return <div className={styles.guide} ref={panel} aria-label="Appointment reminder walkthrough" role="region">
    <div className={styles.bar}>
      <strong>Guided walkthrough</strong>
      <ol aria-label="Walkthrough progress">{labels.map((label,i) =>
        <li key={label} aria-current={step === i ? "step" : undefined}><span>{i+1}</span> {label}</li>)}</ol>
      <button type="button" onClick={onExit}>Exit guide</button>
    </div>
    <div className={styles.body}>
      <div className={styles.coach}>
        <div aria-live="polite" aria-atomic="true">
          <span className={styles.kicker}>{step === 0 ? "Live example · " + (frame + 1) + " of 3" : labels[step]}</span>
          <h3 ref={coach} tabIndex={-1}>{heading}</h3>
          <p>{prompt}</p>
        </div>
        {step === 0 && <div className={styles.controls}>
          {frame < 2 ? <button className={styles.primary} type="button" aria-pressed={running} onClick={() => send({ type:"toggle" })}>
            {running ? "Pause" : frame === 0 ? "Play demonstration" : "Resume"}
          </button> : <button type="button" onClick={() => send({ type:"replay" })}>Replay</button>}
          {frame < 2 && <button type="button" onClick={() => send({ type:"advance" })}>Next step</button>}
          {frame > 0 && <button type="button" onClick={() => send({ type:"back" })}>Back</button>}
        </div>}
        {step === 1 && <details className={styles.hint}><summary>Give me a hint</summary>
          <p>Look for a way to compare a delivery record with what people say about using a shared phone.</p>
        </details>}
        {step === 2 && <p role="status">{comparisons.length === 0 ? "Try this decision on your own."
          : comparisons.length === 1 ? "1 approach explored" : comparisons.length + " approaches explored"}</p>}
        <p className={styles.privacy}>This fictional example stays on this page. It won’t change your practice answers or record a score.</p>
      </div>
      <div className={styles.work}>
        {step < 3 ? <section aria-label="Practice tool" key={step}>
          <DecisionSurface index={step} selected={step === 0 ? (frame === 2 ? "b" : undefined) : step === 1 ? evidence : current}
            cue={step === 0 ? example.point : undefined} independent
            onChoose={step === 0 ? undefined : choice => send({ type: "choose", choice })} />
          <div className={styles.response} role="status">{feedback && <p>{feedback}</p>}</div>
          {step === 2 && current && comparisons.length === 1 && <p>Choose a different approach to compare what changes.</p>}
          {step === 0 && frame === 0 && <p className={styles.note}>{running
            ? "Look for the response that keeps the decision open for discussion."
            : "The guide will select a response here. Use Play or Next step to begin."}</p>}
          {step === 0 && frame === 1 && <p className={styles.note}>{running
            ? "Next, the guide selects the highlighted response."
            : "Choose Next step to see what happens when the team keeps the decision open."}</p>}
        </section> : <section aria-label="Independent practice check">
          <h3>What could one preference miss?</h3>
          <p>Think through your answer before opening the example. You can keep your response to yourself.</p>
          <ul>
            <li>Whose needs might disappear from the record?</li>
            <li>What alternative would you discuss with them?</li>
            <li>Who would check whether it worked, and when?</li>
          </ul>
          <details className={styles.hint}><summary>Compare my reasoning with an example</summary>
            <p>Alex may prefer texts while Elena needs written information in Spanish. I’d ask each person what works and check what the team can offer privately. A staff member could follow up before the next appointment to ask if both could use the reminder.</p>
          </details>
          <details className={styles.hint}><summary>Review the approaches I explored</summary>
            {comparisons.map(c => <div key={c}><strong>{PRACTICE_WORDING["optionsChoice"+c]}</strong><p>{tradeoffs[c]}</p></div>)}
          </details>
        </section>}
        <div className={styles.navigation}>
          {step > 0 && <button type="button" onClick={() => send({ type: "back" })}>Back</button>}
          {canAdvance && (step !== 0 || frame === 2) && <button type="button" className={styles.primary} onClick={() => send({ type:"advance" })}>
            {step === 0 ? "Try the next decision" : step === 1 ? "Compare approaches" : "Apply what I learned"}
          </button>}
          {step === 3 && <>
            <button type="button" onClick={() => send({ type:"reset" })}>Start over</button>
            <button type="button" className={styles.primary} onClick={onExit}>Practice on my own</button>
          </>}
        </div>
      </div>
    </div>
    <div className={styles.bottom}>This walkthrough uses three of five practice decisions. <a href="/r/dhs-equity-analysis-toolkit">Open the full six-step course</a></div>
  </div>;
}
