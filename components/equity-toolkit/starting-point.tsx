import Link from "next/link";
import { JOB_FAMILIES } from "@/lib/workforce/matrix";
import { programsByArea } from "@/lib/workforce/programs";
import { DECISION_KINDS, DECISION_LABELS, PAUSE_QUESTIONS, TRACK_TEXT, firstDecisionFor, parseDecisionKind, resolveStart, startHref } from "@/lib/equity-toolkit/routing";
import { START_DECISION_COPY as COPY } from "@/lib/equity-toolkit/start-decision-copy";
import { FIT_PLACES, isFitGoal } from "@/lib/program/where-this-fits";
import { WhereThisFits } from "@/components/where-this-fits";

export type StartingPointProps = {
  /** Query parameters, read on the server: the form works without JavaScript and the result is a shareable link. */
  decision?: string | null;
  family?: string | null;
  program?: string | null;
  full?: boolean;
  /** Areas whose programs are listed first (One DSD: the division and its administration; One DHS: the person's area). */
  firstAreas?: string[];
};

/**
 * "Start from a decision" on Your work (docs/MAPPING.md): a short GET form and one result card. The card is
 * rendered on the server from the address, so it needs no JavaScript, keeps nothing and can be shared as a link.
 */
export function StartingPoint({ decision, family, program, full = false, firstAreas = [] }: StartingPointProps) {
  const asked = parseDecisionKind(decision);
  const chosen = asked ?? firstDecisionFor(family);
  const result = asked ? resolveStart({ decisionKind: asked, family, program, full }) : undefined;
  const areas = programsByArea(firstAreas);
  const moreOpen = Boolean(result?.program || full);
  return <section className="start-decision" id="start-decision" aria-labelledby="start-decision-title">
    <h2 id="start-decision-title">{COPY.title}</h2>
    <p className="reading">{COPY.lead}</p>
    <form method="get" action="/work#start-decision" className="start-decision-form">
      <label htmlFor="start-decision-kind">{COPY.decisionLabel}</label>
      <select id="start-decision-kind" name="decision" defaultValue={chosen}>
        {DECISION_KINDS.map(k => <option key={k.id} value={k.id}>{DECISION_LABELS[k.id] ?? k.title}</option>)}
      </select>
      <label htmlFor="start-decision-family">{COPY.familyLabel}</label>
      <select id="start-decision-family" name="family" defaultValue={result?.family?.id ?? family ?? ""}>
        <option value="">{COPY.anyRole}</option>
        {JOB_FAMILIES.map(f => <option key={f.id} value={f.id}>{f.title}</option>)}
      </select>
      <details open={moreOpen}>
        <summary>{COPY.moreSummary}</summary>
        <label htmlFor="start-decision-program">{COPY.programLabel}</label>
        <select id="start-decision-program" name="program" defaultValue={result?.program?.id ?? ""}>
          <option value="">{COPY.noProgram}</option>
          {areas.map(a => <optgroup key={a.id} label={a.title}>{a.programs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>)}
        </select>
        <fieldset>
          <legend>{COPY.fullLegend}</legend>
          <label><input type="checkbox" name="full" value="1" defaultChecked={full} /> {COPY.fullLabel}</label>
        </fieldset>
      </details>
      <button className="button" type="submit">{COPY.submit}</button>
      <p className="meta">{COPY.privacy}</p>
    </form>
    <div className="start-decision-result" aria-live="polite">{result ? <article aria-labelledby="start-decision-result-title">
      <h3 id="start-decision-result-title">{COPY.resultTitle}: {result.label.charAt(0).toLowerCase() + result.label.slice(1)}</h3>
      <p className="meta">{result.family ? `${COPY.shownFor} ${result.family.title.toLowerCase()}.` : COPY.shownForAny}{result.program ? ` ${result.program.name}.` : ""}</p>
      <p><strong>{TRACK_TEXT[result.track].title}.</strong> {TRACK_TEXT[result.track].text}</p>
      {result.movedToFull ? <p>{COPY.movedToFull}</p> : null}
      {result.track === "pause" ? <>
        <ul className="start-decision-questions">{PAUSE_QUESTIONS.map(q => <li key={q}>{q}</li>)}</ul>
        {result.step
          ? <p>{COPY.patternLead} <Link href={result.start}>Step {result.step.n}: {result.step.processMapTitle}</Link>.</p>
          : <p>{COPY.patternNoStep} <Link href={result.start}>{COPY.pauseLesson}</Link> · <Link href={result.lesson}>{COPY.everydayLesson}</Link></p>}
      </> : <>
        {result.step ? <p className="start-decision-step">{COPY.beginAt} <strong>Step {result.step.n}: {result.step.processMapTitle}</strong></p> : null}
        <p className="start-decision-actions">
          {result.preparation ? <><Link href={result.preparation}>{COPY.prepare}</Link> · </> : null}
          <Link className="button" href={result.start}>{result.step ? `Open Step ${result.step.n} in the Toolkit` : COPY.openToolkit}</Link>
          {" "}<Link href={result.lesson}>{COPY.lessonFirst}</Link>
        </p>
      </>}
      <p><a href={"/learn/equity-toolkit/resources?example="+result.decisionKind.id+"#situations"}>Compare two approaches in a DHS practice example</a></p>
      {result.note ? <p className="meta">{result.note}</p> : null}
      <details>
        <summary>{COPY.whySummary}</summary>
        <p>{result.why}</p>
        {result.thenSteps.length ? <p>{COPY.thenSteps} {result.thenSteps.map(s => `Step ${s.n}: ${s.processMapTitle}`).join("; ")}.</p> : null}
        <p className="meta">{COPY.authority}</p>
      </details>
      {result.resources.length ? <details>
        <summary>{COPY.readBeside} ({result.resources.length})</summary>
        <ul className="list">{result.resources.map(r => <li key={r.slug}><Link href={r.href}>{r.title}</Link></li>)}</ul>
      </details> : null}
      {result.program ? <details>
        <summary>{COPY.programDecisions} {result.program.name}</summary>
        <ul>{result.program.decisions.map(d => <li key={d}>{d}</li>)}</ul>
        <p className="meta">{COPY.inventoryNote}</p>
      </details> : null}
      <p className="meta start-decision-serves">{COPY.serves} ADSA {result.adsaGoals.length > 1 ? "goals" : "goal"} {result.adsaGoals.map(g => g.title).join(" and ")}; DHS equity ecosystem {result.ecosystemGoals.length > 1 ? "outcomes" : "outcome"} {result.ecosystemGoals.map(g => g.title).join(" and ")} ({COPY.suggested}). <Link href="/learn/equity-toolkit/goals">{COPY.whereGoalsSit}</Link></p>
      <p className="meta"><Link href={startHref({ decisionKind: result.decisionKind.id, family: result.family?.id, program: result.program?.id, full })}>{COPY.share}</Link></p>
    </article> : null}
    {result ? <WhereThisFits goal={result.adsaGoals.map(g => g.id).find(isFitGoal) ?? FIT_PLACES["start-decision"].goal} /> : null}</div>
  </section>;
}
