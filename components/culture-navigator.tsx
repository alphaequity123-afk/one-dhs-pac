"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { stableShuffle } from "@/lib/trainings/order";
import { AskForm } from "./ask-form";
import { LAYERS, SITUATIONS, parseLayer, reachedContext } from "@/lib/culture-navigation";
import type { Layer } from "@/lib/culture-navigation";

export function CultureNavigator({ unit, families }: { unit: "dsd" | "dhs"; families: { id: string; title: string }[] }) {
  const [selected, select] = useState(SITUATIONS[0].id);
  const [layer, setLayer] = useState<Layer>("staff");
  const [family, setFamily] = useState("");
  const [started, start] = useState(false);
  const [path, setPath] = useState<number[]>([]);
  const [picked, pick] = useState<number | null>(null);
  const [ask, showAsk] = useState(false);
  const [reflection, reflect] = useState("");
  const [nextStep, setNextStep] = useState("");
  const [status, setStatus] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const focusNext = useRef(false);
  const situation = SITUATIONS.find(s => s.id === selected)!;
  const index = path.length;
  const moment = situation.moments[index];
  const finished = started && !moment;
  const chosen = moment && picked !== null ? moment.options[picked] : undefined;
  const reached = picked === null ? path : [...path, picked];
  const context = reachedContext(situation, layer, situation[unit], reached, index) + (family ? `\nWork area: ${families.find(f => f.id === family)?.title}. Actual duties still need confirmation.` : "");
  useEffect(() => { if (focusNext.current) { heading.current?.focus(); focusNext.current = false; } }, [started, index, picked]);
  function reset() { start(false); setPath([]); pick(null); showAsk(false); reflect(""); setNextStep(""); setStatus(""); }
  function begin() { start(true); focusNext.current = true; }
  function advance() { if (picked === null) return; setPath([...path, picked]); pick(null); showAsk(false); focusNext.current = true; }
  function download() {
    const text = `My practice plan\n${situation.title}\nRole: ${LAYERS.find(l => l.id === layer)?.title}\n${family ? `Work area: ${families.find(f => f.id === family)?.title}\n` : ""}\nFictional practice, not an assessment or account of an actual event.\n\n${path.map((p, i) => `${situation.moments[i].question}\nMy choice: ${situation.moments[i].options[p].text}\nWhat happened in the scene: ${situation.moments[i].options[p].outcome}`).join("\n\n")}\n\nWhat I noticed\n${reflection}\n\nMy next step\n${nextStep}\n\nBefore acting: confirm the facts, the decision owner, any applicable requirements, and needed support. Choose when to review what happened.\n\nRelated resources\n${situation.resources.map(r => `${r.title}: ${window.location.origin}${r.href}`).join("\n")}\n`;
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = `${situation.id}-practice-plan.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus("Your practice plan was downloaded. Keep it somewhere you choose.");
  }
  return <div className="culture-workspace">
    <section aria-labelledby="culture-start"><h2 id="culture-start">What are you working through?</h2>
      <p>Prepare for a situation, explore a fictional example, and leave with a next step. Begin wherever it helps; there is no score or required pace.</p>
      <div className="culture-selectors">
        <label>Situation<select value={selected} disabled={started} onChange={e => { select(e.target.value); reset(); }}>{SITUATIONS.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}</select></label>
        <label>Your responsibility<select value={layer} disabled={started} onChange={e => setLayer(parseLayer(e.target.value))}>{LAYERS.map(l => <option key={l.id} value={l.id}>{l.title}</option>)}</select></label>
        <label>Work area, if useful<select value={family} disabled={started} onChange={e => setFamily(e.target.value)}><option value="">Any work area</option>{families.map(f => <option value={f.id} key={f.id}>{f.title}</option>)}</select></label>
      </div>
      <p>{LAYERS.find(l => l.id === layer)?.scope}</p>
      <p className="meta">Your role guides the questions; it does not establish formal authority or assess your intercultural orientation.</p>
    </section>
    {!started ? <section aria-labelledby="culture-prepare"><h2 id="culture-prepare">{situation.title}</h2><p>{situation.summary}</p>
      <h3>Before you begin</h3><p>{situation.role[layer]}</p><ul><li>Separate what you observed from what you think it means.</li><li>Consider whose perspective, access, or decision authority needs attention.</li><li>Use community context to prepare questions, then ask about the person's own preferences.</li></ul>
      <p>Ideas to explore: {situation.lenses.join(" · ")}.</p>
      <button className="button" onClick={begin}>Try the situation</button>
    </section> : <section aria-labelledby="culture-moment">
      <p className="meta">Fictional practice · {finished ? "Reflection" : `Moment ${index + 1} of ${situation.moments.length}`}</p>
      <h2 id="culture-moment" ref={heading} tabIndex={-1}>{finished ? "Carry the learning into your work" : moment.question}</h2>
      {!finished ? <><p>{index === 0 ? situation[unit] : ""}</p><p>{moment.observation}</p><p className="culture-role">In your role: {situation.role[layer]}</p>
        {!chosen ? <div className="culture-options">{stableShuffle(moment.options.map((o, i) => ({ ...o, originalIndex: i })), `${selected}-${index}`).map(o => <button className="button secondary" key={o.text} onClick={() => { pick(o.originalIndex); showAsk(false); focusNext.current = true; }}>{o.text}</button>)}</div> : <div aria-live="polite"><p><strong>You chose:</strong> {chosen.text}</p><h3>What happens in this version</h3><p>{chosen.outcome}</p><h3>Think it through</h3><p>{chosen.coaching}</p><p className="meta">This is one authored outcome. Real people may respond differently.</p><button className="button" onClick={advance}>{index === situation.moments.length - 1 ? "Reflect and plan" : "Continue the situation"}</button> <button className="button secondary" onClick={() => { pick(null); showAsk(false); focusNext.current = true; }}>Try another response</button></div>}
      </> : <><p>Use what you noticed to prepare for a real situation. You choose whether and when to act.</p><label>What did you notice?<textarea rows={4} maxLength={4000} value={reflection} onChange={e => reflect(e.target.value)} placeholder="An assumption I reconsidered, a barrier I noticed, or something that worked…" /></label><label>What is a useful next step?<textarea rows={4} maxLength={4000} value={nextStep} onChange={e => setNextStep(e.target.value)} placeholder="What I can do, whose support I need, and when I might review it…" /></label><p className="meta">These notes stay on this page until you leave or reset. They are not sent to Ask or saved to an account. Avoid names or confidential case details. Download your plan if you want to keep it.</p><button className="button" onClick={download}>Download my practice plan</button><p role="status">{status}</p><h3>Change a condition</h3><p>{situation.variation}</p></>}
      <div className="culture-ask" data-ask-panel><button className="button secondary" aria-expanded={ask} aria-controls="culture-ask-panel" onClick={() => showAsk(!ask)}>{ask ? "Close Ask" : "Think it through with Ask"}</button>
      {ask ? <div id="culture-ask-panel" data-ask-panel><p>Ask receives the fictional scene, your selected role, and the choices shown so far when you send. Your reflection notes are not included. You can edit the question first.</p><details><summary>Context shared with Ask</summary><p style={{whiteSpace: "pre-line"}}>{context}</p></details><AskForm key={`${selected}-${layer}-${index}-${picked}`} compact reviewBeforeSend initialQuestion="Help me think through this moment and choose a useful next step within my role." screenContext={{ path: "/culture-navigator", title: situation.title, text: context }} /></div> : null}</div>
      <button className="button secondary" onClick={reset}>Choose another situation or role</button>
    </section>}
    <section aria-labelledby="culture-resources"><h2 id="culture-resources">Explore and prepare</h2><ul>{situation.resources.map(r => <li key={r.href}><Link href={r.href}>{r.title}</Link></li>)}</ul><p>These resources provide context. The situations and outcomes above are original fictional learning examples, not research findings or accounts of DHS events.</p></section>
  </div>;
}
