"use client";

import { useState } from "react";

type Field = { id: string; label: string };

/**
 * A short note for the person who owns a decision. What a person types stays in this open page: nothing is sent or
 * saved anywhere, and it is gone when the page closes unless the person downloads or copies it.
 */
export function HcbsWorksheet({ title, fields, classes }: { title: string; fields: readonly Field[]; classes: { field: string; actions: string; note: string } }) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [status, setStatus] = useState("");
  const text = [`# ${title}`, ...fields.map(field => `## ${field.label}\n\n${(values[field.id] ?? "").trim() || "(not filled in)"}`)].join("\n\n") + "\n";
  const empty = fields.every(field => !(values[field.id] ?? "").trim());
  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: "text/markdown" }));
    const link = document.createElement("a");
    link.href = url; link.download = "hcbs-change-note.md"; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus("Note downloaded.");
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setStatus("Note copied."); }
    catch { setStatus("Copying is not available in this browser. Use the download instead."); }
  };
  return <form onSubmit={event => event.preventDefault()} data-private>
    {fields.map(field => <div className={classes.field} key={field.id}>
      <label htmlFor={`hcbs-note-${field.id}`}>{field.label}</label>
      <textarea id={`hcbs-note-${field.id}`} value={values[field.id] ?? ""} onChange={event => setValues(current => ({ ...current, [field.id]: event.target.value }))} maxLength={4000} />
    </div>)}
    <div className={classes.actions}>
      <button type="button" className="button" onClick={download} disabled={empty}>Download note</button>
      <button type="button" className="button secondary" onClick={copy} disabled={empty}>Copy note</button>
      <button type="button" className="button secondary" onClick={() => { setValues({}); setStatus("Note cleared."); }} disabled={empty}>Clear</button>
    </div>
    <p role="status" className={classes.note}>{status}</p>
  </form>;
}
