"use client";

import { useEffect, useReducer, useRef } from "react";
import { demonstration, evidenceFeedback, guideReducer, initialGuide, tradeoffs } from "../../lib/equity-toolkit/reminder-guide";
import { PRACTICE_WORDING } from "../../lib/equity-toolkit/practice";
import { DecisionSurface } from "./decision-surface";
import { GuideNarration, GuideTranscript } from "./guide-narration";
import styles from "./reminder-guide.module.css";

const labels = ["Watch", "Try it", "Compare", "Apply"];

export function ReminderGuide({ onExit }: { onExit: () => void }) {
  const [state, send] = useReducer(guideReducer, initialGuide);
  const { step, frame, playback, evidence, comparisons } = state;
  const current = comparisons.at(-1);
  const coach = useRef<HTMLHeadingElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const example = demonstration[frame];
  const canAdvance = step === 0 || (step === 1 && evidence === "c") || (step === 2 && comparisons.length >= 2);
  const heading = step === 0 ? example.title : step === 1 ? "Check the evidence" : step === 2 ? "Compare two approaches" : "Use what you learned";
  const feedback = step === 1 && evidence ? evidenceFeedback[evidence] : step === 2 && current ? tradeoffs[current] : "";

  useEffect(() => {
    coach.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [step]);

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
          <span className={styles.kicker}>{step === 0 ? "Live example · " + (frame + 1) + " of 4" : labels[step]}</span>
          <h3 ref={coach} tabIndex={-1}>{heading}</h3>
        </div>
        <GuideNarration state={state} send={send} />
        {step === 1 && <details className={styles.hint}><summary>Give me a hint</summary>
          <p>Look for a way to compare a delivery record with what people say about using a shared phone.</p>
        </details>}
        {step === 2 && <p role="status">{comparisons.length === 0 ? "Try this decision on your own."
          : comparisons.length === 1 ? "1 approach explored" : comparisons.length + " approaches explored"}</p>}
      </div>
      <div className={styles.work}>
        {step < 3 ? <section aria-label="Practice tool" key={step}>
          <DecisionSurface index={step} selected={step === 0 ? (frame === 3 ? "b" : undefined) : step === 1 ? evidence : current}
            cue={step === 0 ? example.point : undefined} independent
            onChoose={step === 0 ? undefined : choice => send({ type: "choose", choice })} />
          <div className={styles.response} role="status">{feedback && <p>{feedback}</p>}</div>
          {step === 2 && current && comparisons.length === 1 && <p>Choose a different approach to compare what changes.</p>}
          {step === 0 && frame < 3 && <p className={styles.note}>{frame === 2
            ? "Watch for the highlighted response. The guide will show what happens next."
            : playback === "ready" ? "Watch Kelly and Gary Banks work through one choice, or use Next step to read at your own pace."
            : "The guide makes this first choice. You’ll make the next one."}</p>}
        </section> : <section aria-label="Independent practice check">
          <h3>What could one preference miss?</h3>
          <p>Think through your answer before opening the example. You can keep your response to yourself.</p>
          <ul>
            <li>Whose needs might disappear from the record?</li>
            <li>What alternative would you discuss with them?</li>
            <li>Who would check whether it worked, and when?</li>
          </ul>
          <details className={styles.hint} open={state.application !== "apply"}
            onToggle={event => {
              if (event.currentTarget.open !== (state.application !== "apply"))
                send({ type: event.currentTarget.open ? "reveal" : "close" });
            }}><summary>Compare my reasoning with an example</summary>
            <p>Alex may prefer texts while Elena needs written information in Spanish. I’d ask each person what works and check what the team can offer privately. A staff member could follow up before the next appointment to ask if both could use the reminder.</p>
            <p>Think about a message you send in your work. How would you check that the person could use it?</p>
          </details>
          <details className={styles.hint}><summary>Review the approaches I explored</summary>
            {comparisons.map(c => <div key={c}><strong>{PRACTICE_WORDING["optionsChoice"+c]}</strong><p>{tradeoffs[c]}</p></div>)}
          </details>
        </section>}
        <div className={styles.navigation}>
          {step > 0 && <button type="button" onClick={() => send({ type: "back" })}>Back</button>}
          {canAdvance && (step !== 0 || frame === 3) && <button type="button" className={styles.primary} onClick={() => send({ type:"advance" })}>
            {step === 0 ? "Try the next decision" : step === 1 ? "Compare approaches" : "Apply what I learned"}
          </button>}
          {step === 3 && <>
            <button type="button" onClick={() => send({ type:"reset" })}>Start over</button>
            <button type="button" className={styles.primary} onClick={onExit}>Practice on my own</button>
          </>}
        </div>
      </div>
    </div>
    <div className={styles.bottom}>
      <GuideTranscript />
      <p>This fictional example uses three of five decisions. Your responses stay on this page and won’t change your practice answers or record a score.</p>
      <a href="/learning-media/toolkit-reminders/v1/One-DSD-Toolkit-Walkthrough-Script.pdf" download>Download the script (PDF, 4 pages)</a>
      {" · "}<a href="/r/dhs-equity-analysis-toolkit">Open the full six-step course</a>
    </div>
  </div>;
}
