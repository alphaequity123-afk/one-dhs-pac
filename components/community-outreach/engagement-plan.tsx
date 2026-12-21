"use client";

import { useId, useState } from "react";
import { PLAN_FIELDS, REPORT_BACK_INTRO, REPORT_FIELDS } from "@/lib/community-outreach/outreach";
import styles from "@/app/community-outreach/hub.module.css";

// A fill-in engagement and report-back plan, moved from the original One DSD app on 2026-12-21. The plan lives in this
// page until the person prints or copies it.

type Values = Record<string, string>;

function asText(title: string, values: Values) {
  const lines = [title, ""];
  for (const field of [...PLAN_FIELDS, ...REPORT_FIELDS]) lines.push(field.label, values[field.key]?.trim() || "(not filled in)", "");
  return lines.join("\n");
}

export function EngagementPlan() {
  const id = useId();
  const [values, setValues] = useState<Values>({});
  const [status, setStatus] = useState("");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(asText("Engagement and report-back plan", values));
      setStatus("Plan copied. Paste it into a document you keep.");
    } catch {
      setStatus("Copying did not work in this browser. Use print instead.");
    }
  };
  const field = (f: { key: string; label: string; help?: string }) => <div key={f.key}>
    <label htmlFor={`${id}-${f.key}`}>{f.label}</label>
    {f.help ? <p id={`${id}-${f.key}-help`} className={styles.help}>{f.help}</p> : null}
    <textarea id={`${id}-${f.key}`} aria-describedby={f.help ? `${id}-${f.key}-help` : undefined} rows={3} value={values[f.key] ?? ""}
      onChange={event => { const value = event.target.value; setValues(v => ({ ...v, [f.key]: value })); }} />
  </div>;
  return <form className={styles.plan} onSubmit={e => e.preventDefault()} aria-label="Engagement and report-back plan">
    <fieldset>
      <legend>Engagement plan</legend>
      {PLAN_FIELDS.map(field)}
    </fieldset>
    <fieldset id="report-back" style={{ marginTop: "1.5rem" }}>
      <legend>Report-back plan</legend>
      <p>{REPORT_BACK_INTRO}</p>
      {REPORT_FIELDS.map(field)}
    </fieldset>
    <div className={`${styles.actions} ${styles.noPrint}`}>
      <button type="button" className={styles.button} onClick={() => window.print()}>Print or save as PDF</button>
      <button type="button" className={styles.secondary} onClick={() => void copy()}>Copy the plan as text</button>
      <button type="button" className={styles.secondary} onClick={() => { setValues({}); setStatus("The plan was cleared."); }}>Clear</button>
    </div>
    <p role="status">{status}</p>
  </form>;
}
