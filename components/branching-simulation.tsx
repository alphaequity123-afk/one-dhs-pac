"use client";
import { useEffect, useId, useRef, useState } from "react";
import { stableShuffle } from "@/lib/trainings/order";
import { useCourseHeading } from "@/components/course-flow";

type Feedback = { style: string; text: string };
type Choice = { id: string; text: string; consequence: string; feedback: Feedback[]; next: string };
type Decision = { id: string; recovery: boolean; setup: string; prompt: string; choices: Choice[] };
type Sim = { title: string; learner_role: string; background: string; start: string; decisions: Decision[]; practiced: string[]; this_week: string[] };

/**
 * The simulation: one decision at a time, the consequence of the choice, then coaching. Nothing is scored; the
 * path taken is kept only on this page and is gone when the page closes.
 */
export function BranchingSimulation({ sim }: { sim: Sim }) {
  const [path, setPath] = useState<Array<{ decision: Decision; choice: Choice }>>([]);
  const [current, setCurrent] = useState<string>(sim.start);
  const [picked, setPicked] = useState<Choice | null>(null);
  const decision = sim.decisions.find(d => d.id === current);
  const titleId = useId();
  const remember = useCourseHeading(50, titleId, "Practice the case");
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const feedbackHeading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    (picked ? feedbackHeading : stepHeading).current?.focus();
  }, [current, picked, path.length]);

  const choose = (choice: Choice) => { moveFocus.current = true; setPicked(choice); };
  const advance = () => {
    if (!decision || !picked) return;
    moveFocus.current = true;
    setPath([...path, { decision, choice: picked }]);
    setCurrent(picked.next);
    setPicked(null);
  };
  const restart = () => { moveFocus.current = true; setPath([]); setCurrent(sim.start); setPicked(null); };

  return <section className="simulation" aria-labelledby={titleId} onFocus={remember}>
    <h2 id={titleId}>{sim.title}</h2>
    {path.length === 0 && !picked ? <div className="reading"><p>{sim.learner_role}</p><p>{sim.background}</p></div> : null}

    {path.map(({ decision: d, choice: c }, i) => <details key={i} className="sim-step">
      <summary>{d.prompt} <span className="meta">{c.text}</span></summary>
      <p>{c.consequence}</p>
    </details>)}

    {decision ? <div className="sim-decision">
      {decision.recovery ? <p className="meta">You can still come back to this conversation.</p> : null}
      <p className="reading">{decision.setup}</p>
      <h3 ref={stepHeading} tabIndex={-1}>{decision.prompt}</h3>
      {!picked ? <ul className="sim-choices">{stableShuffle(decision.choices, decision.id).map(c => <li key={c.id}>
        <button type="button" className="sim-choice" onClick={() => choose(c)}>{c.text}</button>
      </li>)}</ul> : <div className="sim-result">
        <p className="sim-chosen">{picked.text}</p>
        <h4 ref={feedbackHeading} tabIndex={-1}>How might that play out?</h4>
        <p>{picked.consequence}</p>
        {picked.feedback.map((f, i) => <div key={i} className={`coach coach-${f.style}`}><p>{f.text}</p></div>)}
        <button type="button" className="button" onClick={advance}>{picked.next === "end" ? "See what you practiced" : "Continue"}</button>
      </div>}
    </div> : <div className="sim-end">
      <h3 ref={stepHeading} tabIndex={-1}>What you practiced</h3>
      <ul>{sim.practiced.map(p => <li key={p}>{p}</li>)}</ul>
      <h3>What would you like to try this week?</h3>
      <ul>{sim.this_week.map(p => <li key={p}>{p}</li>)}</ul>
      <button type="button" className="button secondary" onClick={restart}>Try a different response</button>
    </div>}
  </section>;
}
