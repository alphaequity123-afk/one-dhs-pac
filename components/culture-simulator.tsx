"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BranchingSimulation } from "@/components/branching-simulation";
import { stableShuffle } from "@/lib/trainings/order";
import type { Scenario } from "@/lib/simulator/scenarios";

const STEPS = ["Interpret", "Act", "Prepare with the briefs", "Another person", "Reflect"] as const;

/**
 * One Culture Simulator scenario, one step at a time: interpret the moment, act in a branching simulation,
 * see what the community briefs offer as questions, meet the same moment with a different person, reflect.
 * Nothing is scored or kept; the page forgets everything when it closes.
 */
export function CultureSimulator({ s }: { s: Scenario }) {
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  useEffect(() => { if (moved.current) heading.current?.focus(); moved.current = false; }, [step]);
  const go = (n: number) => { moved.current = true; setStep(n); };
  const option = s.interpret.options.find(o => o.id === picked);
  const sim = s.simulation;

  return <div className="culture-sim">
    <ol className="sim-progress" aria-label="Steps">{STEPS.map((label, i) => <li key={label} aria-current={i === step ? "step" : undefined} className={i < step ? "done" : i === step ? "now" : ""}>
      <button type="button" onClick={() => go(i)} disabled={i > step}><span>{i + 1}</span> {label}</button>
    </li>)}</ol>

    {step === 0 ? <section aria-labelledby="sim-step">
      <div className="sim-host"><Image src={`/images/learning-guides/${sim.intro_by}.png`} alt="" width={941} height={1672} sizes="120px" /><p className="reading">{sim.intro}</p></div>
      <h2 ref={heading} tabIndex={-1} id="sim-step">Interpret the moment</h2>
      <p className="sim-situation">{s.interpret.situation}</p>
      <h3>{s.interpret.prompt}</h3>
      <ul className="sim-choices">{stableShuffle(s.interpret.options, s.id).map(o => <li key={o.id}>
        <button type="button" className="sim-choice" aria-pressed={picked === o.id} onClick={() => setPicked(o.id)}>{o.text}</button>
      </li>)}</ul>
      <div aria-live="polite">{option ? <>{option.feedback.map((f, i) => <div key={i} className={`coach coach-${f.style}`}><p>{f.text}</p></div>)}
        <button type="button" className="button" onClick={() => go(1)}>Step into the scene</button></> : null}</div>
    </section> : null}

    {step === 1 ? <section aria-labelledby="sim-step">
      <h2 ref={heading} tabIndex={-1} id="sim-step">Step into the scene</h2>
      <ul className="sim-cast" aria-label="People in this scenario">{sim.cast.map(c => <li key={c.role}><Image src={`/images/learning-guides/${c.portrait}.png`} alt="" width={941} height={1672} sizes="90px" /><span>{c.label}</span></li>)}</ul>
      <BranchingSimulation sim={sim} />
      <p className="sim-next"><button type="button" className="button secondary" onClick={() => go(2)}>Go to the briefs</button></p>
    </section> : null}

    {step === 2 ? <section aria-labelledby="sim-step">
      <h2 ref={heading} tabIndex={-1} id="sim-step">Prepare with the community briefs</h2>
      <p className="reading">A brief can help you prepare better questions. It cannot tell you what any one person believes, needs or prefers. Read it to get ready, then let the person tell you what matters.</p>
      <ul className="cards">{s.briefs.map(b => <li key={b.href} className="card"><h3><Link href={b.href}>{b.title}</Link></h3><p>{b.note}</p></li>)}</ul>
      <button type="button" className="button" onClick={() => go(3)}>See the same moment with another person</button>
    </section> : null}

    {step === 3 ? <section aria-labelledby="sim-step">
      <h2 ref={heading} tabIndex={-1} id="sim-step">{s.another_person.intro}</h2>
      <p className="reading">{s.another_person.text}</p>
      <p className="reading">Culture can shape a moment. It never decides how a particular person will respond. That is why the skill is asking.</p>
      <button type="button" className="button" onClick={() => go(4)}>Reflect</button>
    </section> : null}

    {step === 4 ? <section aria-labelledby="sim-step">
      <h2 ref={heading} tabIndex={-1} id="sim-step">Reflect</h2>
      <p className="sim-situation">{s.reflect}</p>
      <h3>What you practiced</h3><ul>{sim.practiced.map(p => <li key={p}>{p}</li>)}</ul>
      <h3>Try this week</h3><ul>{sim.this_week.map(p => <li key={p}>{p}</li>)}</ul>
      <p><button type="button" className="button secondary" onClick={() => { setPicked(null); go(0); }}>Start again</button> <Link href="/learn/simulator">Choose another scenario</Link></p>
    </section> : null}
  </div>;
}
