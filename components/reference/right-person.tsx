"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { RIGHT_PERSON, routeSupport, type Eligibility, type RouteDecision } from "@/lib/support/right-person";

const LEGACY_AREAS: Record<string, string | undefined> = {
  hiring_or_workforce: "workforce_equity",
  policy_or_program_decision: "policy_program_service_design",
  accessibility_barrier: "accessibility_language_access",
  procurement_or_contract: "fiscal_grants_procurement_contracts",
  advancement_or_leadership_pathway: "leadership_systems_change",
};

/** Choose a role, an area and a timing; see where to begin and the roles or offices most likely to decide. Both sites ask whether the work is within DSD, as the original did (One DHS houses DSD as its example). */
export function RightPerson({ dsdView }: { dsdView: boolean }) {
  const copy = RIGHT_PERSON.copy;
  const [role, setRole] = useState("");
  const [area, setArea] = useState("");
  const [urgency, setUrgency] = useState("");
  const [eligibility, setEligibility] = useState<Eligibility>("not_checked");
  const [decision, setDecision] = useState<RouteDecision | null>(null);
  const [issues, setIssues] = useState<Record<string, string>>({});
  const refs = { role: useRef<HTMLSelectElement>(null), area: useRef<HTMLSelectElement>(null), urgency: useRef<HTMLSelectElement>(null) };
  const stale = () => setDecision(null);
  // Links from practice and resource pages carry the subject of the work (?area= or an older ?matter=).
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const wanted = query.get("area") ?? LEGACY_AREAS[query.get("matter") ?? ""];
    if (wanted && RIGHT_PERSON.areas.some(item => item.id === wanted)) setArea(wanted);
  }, []);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const missing: Record<string, string> = {};
    if (!role) missing.role = copy.roleError;
    if (!area) missing.area = copy.taskError;
    if (!urgency) missing.urgency = copy.timingError;
    setIssues(missing);
    const first = (["role", "area", "urgency"] as const).find(key => missing[key]);
    if (first) { setDecision(null); setTimeout(() => refs[first].current?.focus(), 0); return; }
    setDecision(routeSupport({ role, area, urgency, eligibility, dsdView }));
  }

  const field = (key: "role" | "area" | "urgency", label: string, placeholder: string, value: string, set: (v: string) => void, options: { id: string; label: string }[]) =>
    <div className="field">
      <label htmlFor={`support-${key}`}>{label}</label>
      <select ref={refs[key]} id={`support-${key}`} value={value} onChange={event => { set(event.target.value); stale(); }} aria-invalid={Boolean(issues[key])} aria-describedby={issues[key] ? `support-${key}-error` : undefined}>
        <option value="">{placeholder}</option>
        {options.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
      </select>
      {issues[key] ? <p id={`support-${key}-error`} className="error" role="alert">{issues[key]}</p> : null}
    </div>;

  const selectedArea = RIGHT_PERSON.areas.find(item => item.id === area);
  return <div className="reference-tool">
    <form onSubmit={submit} noValidate>
      <p className="eyebrow">{copy.formKicker}</p>
      <h2>{copy.formTitle}</h2>
      <p className="muted">{copy.formIntro}</p>
      {field("role", copy.roleLabel, copy.rolePlaceholder, role, setRole, RIGHT_PERSON.roles)}
      {field("area", copy.taskLabel, copy.taskPlaceholder, area, setArea, RIGHT_PERSON.areas)}
      {field("urgency", copy.timingLabel, copy.timingPlaceholder, urgency, setUrgency, RIGHT_PERSON.urgencies)}
      {dsdView ? <fieldset>
        <legend>{copy.dsdQuestion}</legend>
        {RIGHT_PERSON.eligibility.map(option => <label key={option.id}>
          <input type="radio" name="dsd-eligibility" value={option.id} checked={eligibility === option.id} onChange={() => { setEligibility(option.id as Eligibility); stale(); }} />
          <span><strong>{option.label}</strong><br /><span className="muted">{option.description}</span></span>
        </label>)}
      </fieldset> : <p className="reference-notice">{copy.oneDhsRouteNote}</p>}
      <button type="submit" className="button">{copy.submitLabel}</button>
    </form>

    <section aria-live="polite" aria-labelledby="support-result-title">
      <p className="eyebrow">{copy.resultKicker}</p>
      <h2 id="support-result-title">{decision ? decision.heading : copy.emptyResultTitle}</h2>
      {!decision ? <p className="muted">{copy.emptyResultBody}</p> : <>
        <p>{decision.body}</p>
        <div className="reference-notice">
          <strong>{copy.beginLead} </strong>{decision.guidance}
          <p><Link className="button" href={`/areas#${decision.area.id}`}>{copy.areaLinkLabel}</Link> <Link className="button secondary" href={`/library?q=${encodeURIComponent(decision.area.label)}`}>{copy.libraryLinkLabel}</Link></p>
        </div>
        <h3>{copy.destinationsTitle}</h3>
        <ol>{decision.destinations.map(destination => <li key={destination.id}>
          <strong>{destination.label}</strong><br /><span className="muted">{destination.description}</span>
          {destination.links.length ? <ul>{destination.links.map(source => <li key={source.id}><Link href={`/support/directory/${source.id}`}>{source.label}</Link><br /><span className="muted">{source.limitation}</span></li>)}</ul> : <p className="muted">{destination.fallback}</p>}
        </li>)}</ol>
        <p className="muted">{copy.directoryNote} <Link href="/support/directory">DHS offices and guidance</Link></p>
      </>}
      {selectedArea && !decision ? <p className="muted">{copy.selectedAreaLabel}: {selectedArea.label}</p> : null}
    </section>
  </div>;
}
