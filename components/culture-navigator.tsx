"use client";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { stableShuffle } from "@/lib/trainings/order";
import { generationEndpoint } from "@/lib/culture-navigation/cors";
import { CREATE_MESSAGES, CREATE_TIME_LIMIT_MS, ServerMessage, createFailureMessage, type CreateEnd } from "@/lib/culture-navigation/create-request";
import { AskForm } from "./ask-form";
import { LAYERS, REASONING, SKILLS, THEMES, parseLayer, practicePlan, reachedContext, situationsFor } from "@/lib/culture-navigation";
import type { Layer, Reasoning, Situation, Theme } from "@/lib/culture-navigation";
import { FEEDBACK_CATEGORIES, type FeedbackCategory } from "@/lib/quality/model";

/** The kind of reasoning a coaching step uses, in plain words. A label for thinking, never a grade. */
function ReasoningNote({ kind, basis }: { kind?: Reasoning; basis?: { title: string; href?: string } }) {
  if (!kind) return null;
  return <p className="culture-reasoning"><span className="meta">Kind of reasoning</span> <strong>{REASONING[kind].label}.</strong> {REASONING[kind].explanation}{basis ? <> Rests on: {basis.href ? <Link href={basis.href}>{basis.title}</Link> : basis.title}.</> : null}</p>;
}

/** Sends a category only, through the application's existing feedback route. The situation itself is not sent or kept. */
function ReportSituation({ focus }: { focus: string }) {
  const id = useId();
  const [category, setCategory] = useState<FeedbackCategory>("outdated");
  const [status, setStatus] = useState(""); const [busy, setBusy] = useState(false); const [sent, setSent] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy || sent) return; setBusy(true); setStatus("Sending your report…");
    try {
      const response = await fetch("/api/quality/feedback", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ context: "page", target: `/culture-navigator/generated/${focus}`, category }) });
      if (!response.ok) { const data = await response.json().catch(() => ({})); throw new Error(data.error ?? "The report could not be sent."); }
      setSent(true); setStatus("Thank you. Your report helps staff review how generated situations are working.");
    } catch (error) { setStatus(error instanceof TypeError ? "The report did not reach the program. Check your connection and try again." : error instanceof Error ? error.message : "The report could not be sent. Please try again."); }
    finally { setBusy(false); }
  }
  return <details className="culture-report"><summary>Report a problem with this situation</summary>
    <form onSubmit={submit}><fieldset disabled={busy || sent}><legend>What was the problem?</legend>
      {(Object.entries(FEEDBACK_CATEGORIES) as Array<[FeedbackCategory, string]>).filter(([value]) => value !== "helpful").map(([value, label]) => <label key={value} htmlFor={`${id}-${value}`} className="culture-check"><input id={`${id}-${value}`} type="radio" name={id} value={value} checked={category === value} onChange={() => setCategory(value)} /> {label}</label>)}
    </fieldset>
    <p className="meta">Sends only the kind of problem and the focus you chose. The situation, your choices and your notes are not included.</p>
    <button className="button secondary" type="submit" disabled={busy || sent}>{sent ? "Report sent" : "Send report"}</button>
    <p role="status" aria-live="polite">{status}</p></form>
  </details>;
}

export function CultureNavigator({ unit, families }: { unit: "dsd" | "dhs"; families: { id: string; title: string }[] }) {
  const authored = situationsFor(unit);
  const [generated, setGenerated] = useState<Situation | null>(null);
  const [theme, setTheme] = useState<Theme | "all">("all");
  const [selected, select] = useState(authored[0].id);
  const [layer, setLayer] = useState<Layer>("staff");
  const [family, setFamily] = useState("");
  const [started, start] = useState(false);
  const [reading, setReading] = useState<number | null>(null);
  const [readingDone, finishReading] = useState(false);
  const [path, setPath] = useState<number[]>([]);
  const [picked, pick] = useState<number | null>(null);
  const [varied, seeVariation] = useState(false);
  const [ask, showAsk] = useState(false);
  const [reflection, reflect] = useState("");
  const [nextStep, setNextStep] = useState("");
  const [status, setStatus] = useState("");
  const [skill, setSkill] = useState("");
  const [creating, setCreating] = useState<"idle" | "busy" | "unavailable">("idle");
  const [createStatus, setCreateStatus] = useState(""); const [createError, setCreateError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  // The open request, and why it ended if the person stopped it or the time limit passed.
  const request = useRef<AbortController | null>(null); const ended = useRef<CreateEnd | null>(null);
  const createButton = useRef<HTMLButtonElement>(null); const refocusCreate = useRef(false);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { if (creating === "idle" && refocusCreate.current) { refocusCreate.current = false; createButton.current?.focus(); } }, [creating]);
  function stopCreating() { ended.current = "stopped"; refocusCreate.current = true; request.current?.abort(); }
  const prepare = useRef<HTMLHeadingElement>(null);
  const focusNext = useRef<"step" | "prepare" | null>(null);
  const all = generated ? [generated, ...authored] : authored;
  const shown = all.filter(s => theme === "all" || s.theme === theme);
  const situation = all.find(s => s.id === selected) ?? authored[0];
  const index = path.length;
  const moment = situation.moments[index];
  const phase = !started ? "prepare" : situation.interpret && !readingDone ? "interpret" : moment ? "moment" : !varied ? "variation" : "reflect";
  const chosen = moment && picked !== null ? moment.options[picked] : undefined;
  const firstReading = situation.interpret && reading !== null ? situation.interpret.options[reading] : undefined;
  const reached = picked === null ? path : [...path, picked];
  const familyTitle = families.find(f => f.id === family)?.title;
  const context = reachedContext(situation, layer, situation[unit], reached, phase === "interpret" ? -1 : index, reading) + (familyTitle ? `\nWork area: ${familyTitle}. Actual duties still need confirmation.` : "");
  useEffect(() => { if (focusNext.current === "step") heading.current?.focus(); else if (focusNext.current === "prepare") prepare.current?.focus(); focusNext.current = null; }, [started, index, picked, reading, readingDone, varied, selected, createStatus]);
  function reset() { start(false); setReading(null); finishReading(false); setPath([]); pick(null); seeVariation(false); showAsk(false); reflect(""); setNextStep(""); setStatus(""); }
  function choose(id: string) { select(id); reset(); }
  function filter(next: Theme | "all") { setTheme(next); const visible = all.filter(s => next === "all" || s.theme === next); if (visible.length && !visible.some(s => s.id === selected)) choose(visible[0].id); }
  function begin() { start(true); focusNext.current = "step"; }
  function advance() { if (picked === null) return; setPath([...path, picked]); pick(null); showAsk(false); focusNext.current = "step"; }
  function download() {
    const url = URL.createObjectURL(new Blob([practicePlan({ situation, layer, workArea: familyTitle, path, interpret: reading, reflection, nextStep, origin: window.location.origin })], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = `${situation.id}-practice-plan.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus("Your practice plan was downloaded. Keep it somewhere you choose.");
  }
  async function create() {
    if (creating !== "idle") return;
    setCreating("busy"); setCreateError(""); setCreateStatus("Writing a new situation and checking it against the program's sources. This can take a minute or two. You can stop at any time.");
    const controller = new AbortController(); request.current = controller; ended.current = null;
    const limit = setTimeout(() => { ended.current = "timeout"; controller.abort(); }, CREATE_TIME_LIMIT_MS);
    try {
      const endpoint = generationEndpoint(window.location.origin, unit);
      const response = await fetch(endpoint, { method: "POST", signal: controller.signal, credentials: endpoint.startsWith("https://") ? "omit" : "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ layer, ...(family ? { family } : {}), ...(skill ? { skill } : theme !== "all" ? { theme } : {}) }) });
      const data = await response.json().catch(error => { if (controller.signal.aborted) throw error; return {}; });
      if (response.status === 503) { setCreating("unavailable"); setCreateStatus(data.error ?? "New practice situations are not available right now. The situations already listed are ready to use."); return; }
      if (!response.ok) throw new ServerMessage(typeof data.error === "string" ? data.error : CREATE_MESSAGES.failed);
      if (data.situation) { setGenerated(data.situation as Situation); setTheme("all"); choose(data.situation.id); setCreateStatus(`A new situation is ready: ${data.situation.title}. It is selected below.`); focusNext.current = "prepare"; }
      else if (data.fallback) { setTheme("all"); choose(data.fallback.id); setCreateStatus(`${data.message ?? "A new situation could not be prepared."} Selected: ${data.fallback.title}.`); focusNext.current = "prepare"; }
      else throw new ServerMessage(CREATE_MESSAGES.failed);
      setCreating("idle");
    } catch (error) {
      setCreating("idle");
      // Stopping is the person's own choice, so it is reported as a status, not as an error.
      if (ended.current === "stopped") { setCreateError(""); setCreateStatus(CREATE_MESSAGES.stopped); }
      else { setCreateStatus(""); setCreateError(createFailureMessage(error, ended.current)); }
    } finally { clearTimeout(limit); if (request.current === controller) request.current = null; }
  }
  const stepLabel = phase === "interpret" ? "Your first reading" : phase === "moment" ? `Moment ${index + 1} of ${situation.moments.length}` : phase === "variation" ? "A different person or condition" : "Reflection";
  const generatedNote = situation.generated ? <div className="notice culture-generated"><p><strong>Generated fictional practice — not reviewed by a person.</strong> It was written on request from the program&apos;s own sources and passed automatic checks. Use your judgment, and report anything that reads as inaccurate or unfair.</p><ReportSituation focus={skill || situation.theme || "situation"} /></div> : null;
  return <div className="culture-workspace">
    {!started ? <section aria-labelledby="culture-start"><h2 id="culture-start">What are you working through?</h2>
      <p>Prepare for a situation, explore a fictional example, and leave with a next step. Begin wherever it helps; there is no score or required pace.</p>
      <div className="culture-filter" role="group" aria-label="Show situations about">
        {[{ id: "all" as const, title: "All situations" }, ...THEMES.filter(t => all.some(s => s.theme === t.id))].map(t => <button key={t.id} type="button" className="chip-button" aria-pressed={theme === t.id} onClick={() => filter(t.id)}>{t.title}</button>)}
      </div>
      <p className="meta" role="status">Showing {shown.length} of {all.length} situations.</p>
      <fieldset className="culture-situations"><legend>Situation</legend>
        {shown.map(s => <label key={s.id} className={`culture-situation${s.id === selected ? " selected" : ""}`}><input type="radio" name="culture-situation" value={s.id} checked={s.id === selected} onChange={() => choose(s.id)} /><span><strong>{s.title}</strong>{s.setting ? <span className="meta"> · {s.setting}</span> : null}{s.generated ? <span className="pill"> Generated</span> : null}<span className="culture-situation-summary">{s.summary}</span></span></label>)}
      </fieldset>
      <div className="culture-selectors">
        <label>Your responsibility<select value={layer} onChange={e => setLayer(parseLayer(e.target.value))}>{LAYERS.map(l => <option key={l.id} value={l.id}>{l.title}</option>)}</select></label>
        <label>Work area, if useful<select value={family} onChange={e => setFamily(e.target.value)}><option value="">Any work area</option>{families.map(f => <option value={f.id} key={f.id}>{f.title}</option>)}</select></label>
      </div>
      <p>{LAYERS.find(l => l.id === layer)?.scope}</p>
      <p className="meta">Your role guides the questions; it does not establish formal authority or assess your intercultural orientation.</p>
      <p className="culture-continue"><a href="#culture-prepare">Continue to the selected situation</a></p>
      <div className="culture-create"><h3 id="culture-create">Create a new practice situation</h3>
        <p>Want something closer to your own work? A new fictional situation can be written for your responsibility and work area, drawing only on this program&apos;s community briefs, courses and policy summaries. It is checked automatically before you see it, and it is not reviewed by a person.</p>
        <label>Skill to practice<select value={skill} disabled={creating === "busy"} onChange={e => setSkill(e.target.value)}><option value="">{theme === "all" ? "Any skill" : `Any skill in ${THEMES.find(t => t.id === theme)?.title}`}</option>{THEMES.map(t => <optgroup key={t.id} label={t.title}>{SKILLS.filter(s => s.theme === t.id).map(s => <option key={s.id} value={s.id}>{s.title}</option>)}</optgroup>)}</select></label>
        <button type="button" ref={createButton} className="button secondary" onClick={create} disabled={creating !== "idle"} aria-describedby="culture-create-status">{creating === "busy" ? "Creating…" : "Create a situation"}</button>
        {creating === "busy" ? <>{" "}<button type="button" className="button secondary" onClick={stopCreating}>Stop</button></> : null}
        <p id="culture-create-status" role="status" aria-live="polite">{createStatus}</p>
        {createError ? <p role="alert" className="error">{createError}</p> : null}
        <p className="meta">Only your responsibility, work area and chosen skill are sent. The new situation stays on this page and is not saved to an account.</p>
      </div>
    </section> : null}
    {!started ? <section aria-labelledby="culture-prepare"><h2 id="culture-prepare" ref={prepare} tabIndex={-1}>{situation.title}</h2>{generatedNote}<p>{situation.summary}</p>
      <h3>Before you begin</h3><p>{situation.role[layer]}</p><ul><li>Separate what you observed from what you think it means.</li><li>Consider whose perspective, access, or decision authority needs attention.</li><li>Use community context to prepare questions, then ask about the person&apos;s own preferences.</li></ul>
      <p>Ideas to explore: {situation.lenses.join(" · ")}.</p>
      <button className="button" onClick={begin}>Try the situation</button>
    </section> : <section aria-labelledby="culture-moment">
      <p className="meta">{situation.generated ? "Generated fictional practice" : "Fictional practice"} · {situation.title} · {LAYERS.find(l => l.id === layer)?.title} · {stepLabel}</p>
      {generatedNote}
      <h2 id="culture-moment" ref={heading} tabIndex={-1}>{phase === "interpret" ? situation.interpret!.question : phase === "moment" ? moment.question : phase === "variation" ? "The same moment, a different person or condition" : "Carry the learning into your work"}</h2>
      {phase === "interpret" ? <><p>{situation[unit]}</p><p><strong>What has been seen so far:</strong> {situation.interpret!.observation}</p><p className="culture-role">Before you decide what to do, say what you think is happening. There is no score here; every reading gets a response.</p>
        {!firstReading ? <div className="culture-options">{stableShuffle(situation.interpret!.options.map((o, i) => ({ ...o, originalIndex: i })), `${selected}-reading`).map(o => <button className="button secondary" key={o.text} onClick={() => { setReading(o.originalIndex); showAsk(false); focusNext.current = "step"; }}>{o.text}</button>)}</div>
        : <div aria-live="polite"><p><strong>Your first reading:</strong> {firstReading.text}</p><h3>Think it through</h3><p>{firstReading.coaching}</p>{firstReading.open ? <p className="culture-reasoning"><span className="meta">Kind of reasoning</span> <strong>Holding the question open.</strong> Several explanations fit what was seen, and none is settled until someone asks.</p> : <ReasoningNote kind={firstReading.reasoning} />}<button className="button" onClick={() => { finishReading(true); showAsk(false); focusNext.current = "step"; }}>Go to the first moment</button> <button className="button secondary" onClick={() => { setReading(null); showAsk(false); focusNext.current = "step"; }}>Consider another reading</button></div>}
      </> : phase === "moment" ? <><p>{index === 0 ? situation[unit] : ""}</p><p>{moment.observation}</p><p className="culture-role">In your role: {situation.role[layer]}</p>
        {!chosen ? <div className="culture-options">{stableShuffle(moment.options.map((o, i) => ({ ...o, originalIndex: i })), `${selected}-${index}`).map(o => <button className="button secondary" key={o.text} onClick={() => { pick(o.originalIndex); showAsk(false); focusNext.current = "step"; }}>{o.text}</button>)}</div> : <div aria-live="polite"><p><strong>You chose:</strong> {chosen.text}</p><h3>What happens in this version</h3><p>{chosen.outcome}</p><h3>Think it through</h3><p>{chosen.coaching}</p><ReasoningNote kind={chosen.reasoning} basis={chosen.basis} /><p className="meta">This is one {situation.generated ? "generated" : "authored"} outcome. Real people may respond differently.</p><button className="button" onClick={advance}>{index === situation.moments.length - 1 ? "See a different person or condition" : "Continue the situation"}</button> <button className="button secondary" onClick={() => { pick(null); showAsk(false); focusNext.current = "step"; }}>Try another response</button></div>}
      </> : phase === "variation" ? <><p>{situation.variation}</p><p className="culture-role">What worked with one person is a question to ask the next person, not an answer to bring with you.</p><button className="button" onClick={() => { seeVariation(true); showAsk(false); focusNext.current = "step"; }}>Reflect and plan</button></>
      : <><p>Use what you noticed to prepare for a real situation. You choose whether and when to act.</p>{situation.reflect ? <p className="culture-role">{situation.reflect}</p> : null}<label>What did you notice?<textarea rows={4} maxLength={4000} value={reflection} onChange={e => reflect(e.target.value)} placeholder="An assumption I reconsidered, a barrier I noticed, or something that worked…" /></label><label>What is a useful next step?<textarea rows={4} maxLength={4000} value={nextStep} onChange={e => setNextStep(e.target.value)} placeholder="What I can do, whose support I need, and when I might review it…" /></label><p className="meta">These notes stay on this page until you leave or reset. They are not sent to Ask or saved to an account. Avoid names or confidential case details. Download your plan if you want to keep it.</p><button className="button" onClick={download}>Download my practice plan</button><p role="status">{status}</p><h3>Change a condition</h3><p>{situation.variation}</p></>}
      <div className="culture-ask" data-ask-panel><button className="button secondary" aria-expanded={ask} aria-controls="culture-ask-panel" onClick={() => showAsk(!ask)}>{ask ? "Close Ask" : "Think it through with Ask"}</button>
      {ask ? <div id="culture-ask-panel" data-ask-panel><p>Ask receives the fictional scene, your selected role, and the choices shown so far when you send. Your reflection notes are not included. You can edit the question first.</p><details><summary>Context shared with Ask</summary><p style={{whiteSpace: "pre-line"}}>{context}</p></details><AskForm key={`${selected}-${layer}-${phase}-${index}-${picked}-${reading}`} compact reviewBeforeSend initialQuestion="Help me think through this moment and choose a useful next step within my role." screenContext={{ path: "/culture-navigator", title: situation.title, text: context }} /></div> : null}</div>
      <button className="button secondary" onClick={() => { reset(); focusNext.current = "prepare"; }}>Choose another situation or role</button>
    </section>}
    <section aria-labelledby="culture-resources"><h2 id="culture-resources">Explore and prepare</h2>
      {situation.briefs?.length ? <><h3>Prepare with the community briefs</h3><p>A brief helps you prepare questions. It never predicts what a person believes, needs or prefers; the person in front of you is the one to ask.</p><ul>{situation.briefs.map(b => <li key={b.href}><Link href={b.href}>{b.title}</Link><span className="culture-brief-note">{b.note}</span></li>)}</ul><h3>Related resources</h3></> : null}
      <ul>{situation.resources.map(r => <li key={r.href}><Link href={r.href}>{r.title}</Link></li>)}</ul><p>These resources provide context. The situations and outcomes above are original fictional learning examples, not research findings or accounts of DHS events.</p></section>
  </div>;
}
