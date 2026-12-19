"use client";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { stableShuffle } from "@/lib/trainings/order";
import { generationEndpoint } from "@/lib/culture-navigation/cors";
import { practicePlace, resumePractice } from "@/lib/culture-navigation/place";
import { useFlowStep } from "@/components/use-flow-step";
import { ResistanceGuide, ResistancePatterns, ResistanceText } from "./resistance-practice";
import { AskForm } from "./ask-form";
import { briefInvitation, generatedNotice, LAYERS, SKILLS, THEMES, parseLayer, practicePlan, reachedContext, situationsFor } from "@/lib/culture-navigation";
import type { Layer, Situation, Theme } from "@/lib/culture-navigation";
import { FEEDBACK_CATEGORIES, type FeedbackCategory } from "@/lib/quality/model";

/** Sends a category only, through the application's existing feedback route. The situation itself is not sent or kept. */
function ReportSituation({ focus }: { focus: string }) {
  const id = useId();
  const [category, setCategory] = useState<FeedbackCategory>("outdated");
  const [status, setStatus] = useState(""); const [busy, setBusy] = useState(false); const [sent, setSent] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy || sent) return; setBusy(true); setStatus("Sending your feedback…");
    try {
      const response = await fetch("/api/quality/feedback", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ context: "page", target: `/culture-navigator/generated/${focus}`, category }) });
      if (!response.ok) { setStatus("Your feedback didn’t go through. Please try again in a moment."); return; }
      setSent(true); setStatus("Thank you for helping improve these examples.");
    } catch { setStatus("Your feedback didn’t go through. Check your connection and try again."); }
    finally { setBusy(false); }
  }
  return <details className="culture-report"><summary>Report a problem with this situation</summary>
    <form onSubmit={submit}><fieldset disabled={busy || sent}><legend>What could be clearer or more useful?</legend>
      {(Object.entries(FEEDBACK_CATEGORIES) as Array<[FeedbackCategory, string]>).filter(([value]) => value !== "helpful").map(([value, label]) => <label key={value} htmlFor={`${id}-${value}`} className="culture-check"><input id={`${id}-${value}`} type="radio" name={id} value={value} checked={category === value} onChange={() => setCategory(value)} /> {label}</label>)}
    </fieldset>
    <p className="meta">Your feedback includes only the topic and the concern you choose here. Your responses and notes stay private.</p>
    <button className="button secondary" type="submit" disabled={busy || sent}>{sent ? "Feedback sent" : "Send feedback"}</button>
    <p role="status" aria-live="polite">{status}</p></form>
  </details>;
}

export function CultureNavigator({ unit, families }: { unit: "dsd" | "dhs"; families: { id: string; title: string }[] }) {
  const authored = situationsFor(unit);
  const [generated, setGenerated] = useState<Situation | null>(null);
  const [theme, setTheme] = useState<Theme | "all">("all");
  const [selected, select] = useState(authored[0].id);
  const [perspective, setPerspective] = useState<Layer | null>("staff");
  const layer = perspective ?? "staff"; // The setup form has a default. A saved place has no role.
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
  const pendingExample = useRef<AbortController | null>(null);
  const startHeading = useRef<HTMLHeadingElement>(null);
  const pathsHeading = useRef<HTMLHeadingElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const prepare = useRef<HTMLHeadingElement>(null);
  const focusNext = useRef<"step" | "prepare" | "paths" | "start" | null>(null);
  const all = generated ? [generated, ...authored] : authored;
  const shown = all.filter(s => theme === "all" || s.theme === theme);
  const paths = shown.filter(s => s.equityPath);
  const situation = all.find(s => s.id === selected) ?? authored[0];
  const equity = situation.equityPath;
  const index = path.length;
  const moment = situation.moments[index];
  const phase = !started ? "prepare" : situation.interpret && !readingDone ? "interpret" : moment ? "moment" : !varied ? "variation" : "reflect";
  const chosen = moment && picked !== null ? moment.options[picked] : undefined;
  const firstReading = situation.interpret && reading !== null ? situation.interpret.options[reading] : undefined;
  const reached = picked === null ? path : [...path, picked];
  const familyTitle = families.find(f => f.id === family)?.title;
  const context = equity ? "" : [
    reachedContext(situation, perspective, situation[unit], reached, phase === "interpret" ? -1 : index, reading),
    ...(phase === "variation" || phase === "reflect" ? [situation.variation] : []),
    ...(familyTitle ? [`I chose “${familyTitle}” as my work area.`] : []),
  ].join("\n\n");
  useEffect(() => {
    if (focusNext.current === "start") startHeading.current?.focus();
    if (focusNext.current === "paths") pathsHeading.current?.focus();
    if (focusNext.current === "step") heading.current?.focus();
    if (focusNext.current === "prepare") prepare.current?.focus();
    focusNext.current = null;
  }, [started, path, picked, reading, readingDone, varied, selected, createStatus]);
  const place = useMemo(() => creating === "busy" ? null : practicePlace(situation, phase, index), [creating, situation, phase, index]);
  useFlowStep({
    kind: "navigator",
    position: place?.position ?? null,
    detail: place?.detail ?? "Culture Navigator",
    restore(position) {
      const from = resumePractice(unit, position);
      if (!from) return;
      cancelExample();
      setGenerated(null);
      setTheme("all");
      setSkill("");
      setFamily("");
      setPerspective(null);
      choose(from.situation.id);
      start(true);
      finishReading(from.readingDone);
      setPath(from.path);
      seeVariation(from.varied);
      focusNext.current = "step";
    },
  });
  function reset() { start(false); setReading(null); finishReading(false); setPath([]); pick(null); seeVariation(false); showAsk(false); reflect(""); setNextStep(""); setStatus(""); }
  function choose(id: string) {
    select(id);
    reset();
    if (creating === "idle") {
      setCreateStatus("");
      setCreateError("");
    }
  }
  function showPaths() {
    if (!started) {
      pathsHeading.current?.focus();
      pathsHeading.current?.scrollIntoView();
      return;
    }
    reset();
    focusNext.current = "paths";
  }
  function filter(next: Theme | "all") { setTheme(next); const visible = all.filter(s => next === "all" || s.theme === next); if (visible.length && !visible.some(s => s.id === selected)) choose(visible[0].id); }
  function cancelExample() {
    if (!pendingExample.current) return;
    pendingExample.current.abort();
    pendingExample.current = null;
    setCreating("idle");
    setCreateStatus("");
  }
  function begin() { cancelExample(); setPerspective(layer); start(true); focusNext.current = "step"; }
  function skipQuestion() {
    if (phase === "interpret") finishReading(true);
    else setPath([...path, -1]);
    showAsk(false);
    focusNext.current = "step";
  }
  function advance() { if (picked === null) return; setPath([...path, picked]); pick(null); showAsk(false); focusNext.current = "step"; }
  function download() {
    const url = URL.createObjectURL(new Blob([practicePlan({ situation, unit, layer: perspective, workArea: equity ? undefined : familyTitle, path, interpret: reading, reflection, nextStep, origin: window.location.origin })], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = `${situation.id}-practice-plan.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus("Look for your practice plan in your downloads.");
  }
  async function create() {
    if (creating !== "idle") return;
    const request = new AbortController();
    pendingExample.current = request;
    setCreating("busy"); setCreateError(""); setCreateStatus("Your example is being prepared and checked. This can take a minute or two.");
    try {
      const endpoint = generationEndpoint(window.location.origin, unit);
      const response = await fetch(endpoint, { method: "POST", signal: request.signal, credentials: endpoint.startsWith("https://") ? "omit" : "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ layer, ...(family ? { family } : {}), ...(skill ? { skill } : theme !== "all" ? { theme } : {}) }) });
      const data = await response.json().catch(() => ({}));
      if (request.signal.aborted) return;
      if (response.status === 503) {
        setCreating("unavailable");
        setCreateStatus(data.error || "You can still use the examples above while new ones are unavailable.");
        return;
      }
      if (response.ok && data.situation) {
        setGenerated(data.situation as Situation);
        setTheme("all"); choose(data.situation.id);
        setCreateStatus("Your example is ready to try.");
        focusNext.current = "prepare";
      } else if (response.ok && data.fallback) {
        setTheme("all"); choose(data.fallback.id);
        setCreateStatus(`${data.message || "A new example couldn’t be prepared."} You can try “${data.fallback.title}” instead.`);
        focusNext.current = "prepare";
      } else {
        setCreateStatus("");
        setCreateError(data.error || "Please try again in a moment, or choose an example above.");
      }
      setCreating("idle");
    } catch {
      if (request.signal.aborted) return;
      setCreating("idle"); setCreateStatus("");
      setCreateError("The request didn’t go through. Check your connection or try one of the examples above.");
    } finally {
      if (pendingExample.current === request) pendingExample.current = null;
    }
  }
  function situationChoice(s: Situation) {
    const label = s.equityPath === "staff" ? "Staff" : s.equityPath === "leadership" ? "Leadership" : s.title;
    return <label key={s.id} className={`culture-situation${s.id === selected ? " selected" : ""}`}>
      <input type="radio" name="culture-situation" value={s.id} checked={s.id === selected}
        aria-describedby={s.equityPath ? "resistance-to-equity-work" : undefined} onChange={() => choose(s.id)} />
      <span><strong>{label}</strong>
        <span className="culture-situation-summary">{s.generated && "Created for you. "}{s.summary}</span>
      </span>
    </label>;
  }

  const question = phase === "interpret" ? situation.interpret!.question
    : phase === "moment" ? moment.question
    : phase === "variation" ? "What if things were a little different?"
    : "What would you try at work?";
  const askQuestion = phase === "interpret" ? "What else could be going on here? What could I ask to find out?"
    : phase === "moment" ? "What could I say here that leaves room for the other person’s perspective?"
    : phase === "variation" ? "How might I adjust my approach now that the situation has changed?"
    : "What’s one step I could take in my role, and how could I tell if it helped?";
  const generatedNote = situation.generated && <div className="culture-generated">
    <p className="meta">{generatedNotice}</p>
    <ReportSituation focus={skill || situation.theme || "situation"} />
  </div>;

  return <div className="culture-workspace">
    {!started && <>
      <p className="lead">{unit === "dsd"
        ? "A family member answers a question you asked someone else. How could you make room for both voices?"
        : "You’ve invited people to share their views, and the room goes quiet. What might help you hear from them?"}</p>
      <p>Choose a fictional situation that feels familiar. You can try a response, see how it might affect someone and try again. Feel free to skip any question. There’s no score.</p>
      <section aria-labelledby="culture-start">
        <h2 id="culture-start" tabIndex={-1} ref={startHeading}>What are you working through?</h2>
        <p>You can also explore <a href="#resistance-to-equity-work" onClick={() => filter("all")}>resistance to equity work</a> as a staff member or a leader.</p>
        <div className="culture-filter" role="group" aria-label="Show situations about">
          {[{ id: "all" as const, title: "All situations" }, ...THEMES.filter(t => all.some(s => s.theme === t.id))].map(t =>
            <button key={t.id} type="button" className="chip-button" aria-pressed={theme === t.id} onClick={() => filter(t.id)}>{t.title}</button>)}
        </div>
        <p className="culture-sr" role="status">Showing {shown.length} of {all.length} situations.</p>
        <fieldset className="culture-situations">
          <legend className="culture-sr">Choose a situation</legend>
          {shown.filter(s => !s.equityPath).map(situationChoice)}
          {paths.length > 0 && <div className="culture-paths">
            <h3 id="resistance-to-equity-work" ref={pathsHeading} tabIndex={-1}>Resistance to equity work</h3>
            <p>{unit === "dsd" ? "A phone number is listed. Can someone actually book an appointment?" : "Everyone got the same deadline. Did everyone have time to respond?"} You can try either perspective.</p>
            {paths.map(situationChoice)}
            {equity && <p className="culture-continue"><a href="#culture-prepare">Get started <span aria-hidden="true">→</span></a></p>}
            <p className="meta">You can also read the full examples below. If you need to report a concern, use your usual reporting channels.</p>
            {paths.map(s => <ResistanceText key={s.id} situation={s} unit={unit} />)}
          </div>}
        </fieldset>
        <div className="culture-selectors">
          <label>Whose perspective would you like to try?
            <select value={layer} onChange={e => setPerspective(parseLayer(e.target.value))}>
              {LAYERS.map(l => <option key={l.id} value={l.id}>{l.title}</option>)}
            </select>
          </label>
          {!equity && <label>Work area, if helpful
            <select value={family} onChange={e => setFamily(e.target.value)}>
              <option value="">Any work area</option>
              {families.map(f => <option value={f.id} key={f.id}>{f.title}</option>)}
            </select>
          </label>}
        </div>
        <p>{equity ? situation.role[layer] : LAYERS.find(l => l.id === layer)?.scope}</p>
        {!equity && <details className="culture-create">
          <summary id="culture-create">Would you like a different example?</summary>
          <p>Choose a skill to try in the role and work area you picked. The example will draw on this program’s community briefs, courses and policy summaries.</p>
          <label>What would you like to practice?
            <select value={skill} disabled={creating === "busy"} onChange={e => setSkill(e.target.value)}>
              <option value="">{theme === "all" ? "Any skill" : THEMES.find(t => t.id === theme)?.title}</option>
              {THEMES.map(t => <optgroup key={t.id} label={t.title}>{SKILLS.filter(s => s.theme === t.id).map(s => <option key={s.id} value={s.id}>{s.title}</option>)}</optgroup>)}
            </select>
          </label>
          <p className="meta">Only your role, work area and choice of topic or skill are sent. The example stays on this page. It’s checked automatically, without a human review.</p>
          <button type="button" className="button secondary" onClick={create} disabled={creating !== "idle"} aria-describedby="culture-create-status">
            {creating === "busy" ? "Preparing your example…" : "Create an example"}
          </button>
        </details>}
        <div id="culture-create-status" role="status">{createStatus}</div>
        {createError && <p role="alert" className="error">{createError}</p>}
      </section>
      <section aria-labelledby="culture-prepare">
        <h2 id="culture-prepare" ref={prepare} tabIndex={-1}>
          {equity === "staff" ? "What am I assuming, and what can I change?" : equity === "leadership" ? "What does my authority make possible?" : situation.title}
        </h2>
        {generatedNote}
        {equity ? <ResistanceGuide path={equity} /> : <><p>{situation.summary}</p><p>{situation.role[layer]}</p></>}
        <button className="button" onClick={begin}>Try the situation</button>
        {equity && <button className="button secondary" onClick={showPaths}>Consider the other perspective</button>}
      </section>
    </>}
    {started && <section aria-labelledby="culture-moment">
      <h2 id="culture-moment" ref={heading} tabIndex={-1}>{question}</h2>
      {phase !== "interpret" && (situation.interpret || index > 0) && <details className="culture-text" key={`${selected}-${phase}-${index}`}>
        <summary>Review the situation so far</summary>
        <p>{situation[unit]}</p>
        {situation.interpret && <p>{situation.interpret.observation}</p>}
        {situation.moments.slice(0, index).map((m, i) => <p key={i}>{m.observation}</p>)}
        {phase === "reflect" && <p>{situation.variation}</p>}
      </details>}
      {phase === "interpret" && situation.interpret && <>
        <p>{situation[unit]}</p>
        <p>{situation.interpret.observation}</p>
        {!firstReading ? <div className="culture-options">
          {stableShuffle(situation.interpret.options.map((o, i) => ({ ...o, originalIndex: i })), `${selected}-reading`).map(o =>
            <button className="button secondary" key={o.text} onClick={() => { setReading(o.originalIndex); showAsk(false); focusNext.current = "step"; }}>{o.text}</button>)}
        </div> : <div aria-live="polite">
          <p className="culture-role">{firstReading.text}</p>
          <p>{firstReading.coaching}</p>
          <button className="button" onClick={() => { finishReading(true); showAsk(false); focusNext.current = "step"; }}>Continue</button>{" "}
          <button className="button secondary" onClick={() => { setReading(null); showAsk(false); focusNext.current = "step"; }}>Reconsider</button>
        </div>}
      </>}
      {phase === "moment" && <>
        {!situation.interpret && index === 0 && <p>{situation[unit]}</p>}
        <p>{moment.observation}</p>
        {!chosen ? <div className="culture-options">
          {stableShuffle(moment.options.map((o, i) => ({ ...o, originalIndex: i })), `${selected}-${index}`).map(o =>
            <button className="button secondary" key={o.text} onClick={() => { pick(o.originalIndex); showAsk(false); focusNext.current = "step"; }}>{o.text}</button>)}
        </div> : <div aria-live="polite">
          <p className="culture-role">{chosen.text}</p>
          <p>{chosen.outcome}</p>
          <p>{chosen.coaching}</p>
          {chosen.basis && <p className="meta">For more on this, see {chosen.basis.href
            ? <Link href={chosen.basis.href}>{chosen.basis.title}</Link> : chosen.basis.title}.</p>}
          <button className="button" onClick={advance}>Continue</button>{" "}
          <button className="button secondary" onClick={() => { pick(null); showAsk(false); focusNext.current = "step"; }}>Try another response</button>
        </div>}
      </>}
      {phase === "variation" && <>
        <p>{situation.variation}</p>
        <button className="button" onClick={() => { seeVariation(true); showAsk(false); focusNext.current = "step"; }}>Reflect and plan</button>
      </>}
      {phase === "reflect" && <>
        {equity && <p>Think of a decision coming up in your work. If it helps, use these words to start a note to yourself.</p>}
        {equity && situation.reflect && <p className="culture-role">{situation.reflect}</p>}
        <p className="meta">Your notes stay on this page until you leave or start over. {equity ? null : "They aren’t sent to Ask. "}Leave out names and private details. {perspective === null ? "Your download includes the situation and any responses or notes from this visit." : "You can download a copy for yourself."}</p>
        <label>{!equity && situation.reflect ? situation.reflect : "What stood out to you?"}
          <textarea rows={4} maxLength={4000} value={reflection} onChange={e => reflect(e.target.value)} />
        </label>
        <label>What’s one step you could take, and whose help might you need?
          <textarea rows={4} maxLength={4000} value={nextStep} onChange={e => setNextStep(e.target.value)} />
        </label>
        <button className="button" onClick={download}>Download my practice plan</button>
        <p role="status">{status}</p>
        {!equity && <p>When you try it, leave time to check back. You might ask, “What helped? What would you like us to do differently next time?”</p>}
      </>}
      {((phase === "interpret" && !firstReading) || (phase === "moment" && !chosen)) &&
        <button className="button secondary" onClick={skipQuestion}>Skip this question</button>}
      {equity ? <>
        {phase === "reflect" && <ResistancePatterns />}
        <ResistanceText situation={situation} unit={unit} />
      </> : <div className="culture-ask" data-ask-panel>
        <button className="button secondary" aria-expanded={ask} aria-controls="culture-ask-panel" onClick={() => showAsk(!ask)}>
          {ask ? "Close Ask" : "Think it through with Ask"}
        </button>
        <div id="culture-ask-panel" data-ask-panel hidden={!ask}>
          {ask && <>
            <p>Try this question or write your own. Ask will see the situation so far and any work details you’ve chosen. Your notes stay private.</p>
            <AskForm key={`${selected}-${layer}-${phase}-${index}-${picked}-${reading}`} compact reviewBeforeSend
              initialQuestion={askQuestion} screenContext={{ path: "/culture-navigator", title: situation.title, text: context }} />
          </>}
        </div>
      </div>}
      <button className="button secondary" onClick={equity ? showPaths : () => { reset(); focusNext.current = "start"; }}>Back to the situations</button>
      {generatedNote}
    </section>}
    <section aria-labelledby="culture-resources">
      <h2 id="culture-resources">You might also find these helpful</h2>
      {!!situation.briefs?.length && <>
        <p>{briefInvitation}</p>
        <ul>{situation.briefs.map(b => <li key={b.href}><Link href={b.href}>{b.title}</Link><span className="culture-brief-note">{b.note}</span></li>)}</ul>
      </>}
      <ul>{situation.resources.map(r => <li key={r.href}>{r.href === "/culture-navigator#culture-start"
        ? <a href="#culture-start" onClick={() => { setTheme("all"); reset(); }}>{r.title}</a>
        : <Link href={r.href}>{r.title}</Link>}</li>)}</ul>
      {!situation.resources.some(r => r.href === "/understanding-into-action") &&
        <p><Link href="/understanding-into-action">Understanding into Action</Link> offers seven principles you can draw on in your work.</p>}
    </section>
  </div>;
}
