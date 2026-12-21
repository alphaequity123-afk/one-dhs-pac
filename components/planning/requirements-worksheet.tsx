"use client";

import { useRef, useState } from "react";
import { useWorkspaceStorage, type WorkspaceStorage } from "@/components/use-workspace-storage";
import { currentUnit } from "@/lib/unit";
import { emptyCrosswalk, emptyRequirement, MAX_REQUIREMENTS, parseRequirementsCrosswalk, readRequirementsCrosswalk, REQUIREMENT_FIELDS, REQUIREMENT_STATUSES, REQUIREMENTS_FILE_LIMIT, requirementsSummary, type RequirementEntry, type RequirementsCrosswalk } from "@/lib/planning/requirements";
import { downloadText } from "./files";
import { useKeptDraft } from "./use-kept-draft";
import styles from "./planning.module.css";

/** Where "Keep a draft on this device" keeps the crosswalk. The original page kept nothing in the browser. */
export const REQUIREMENTS_DRAFT_KEY = "one-dsd-requirements-crosswalk-draft-v1";

function readDraft(value: unknown): RequirementsCrosswalk | null {
  try { return parseRequirementsCrosswalk(value); } catch { return null; }
}

export function RequirementsWorksheet() {
  const storage = useWorkspaceStorage("local");
  return <Worksheet key={storage.mode} storage={storage} />;
}

function Worksheet({ storage }: { storage: WorkspaceStorage }) {
  const { draft: work, setDraft: setWork, keep, setKeep, ready, notice, setNotice, error, clear } = useKeptDraft<RequirementsCrosswalk>(storage, REQUIREMENTS_DRAFT_KEY, emptyCrosswalk, readDraft);
  const [fallback, setFallback] = useState<"text" | "json" | null>(null);
  const [pending, setPending] = useState<RequirementsCrosswalk | null>(null);
  const entryRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const unit = currentUnit();
  const text = requirementsSummary(work, unit.name);

  function update(id: string, changes: Partial<RequirementEntry>) {
    setWork(current => ({ ...current, entries: current.entries.map(entry => entry.id === id ? { ...entry, ...changes } : entry) }));
  }
  function add() {
    if (work.entries.length >= MAX_REQUIREMENTS) return;
    let number = work.entries.length + 1;
    while (work.entries.some(entry => entry.id === `R${number}`)) number++;
    const id = `R${number}`;
    setWork(current => ({ ...current, entries: [...current.entries, emptyRequirement(id)] }));
    setNotice("A new requirement entry is ready.");
    requestAnimationFrame(() => entryRefs.current[id]?.focus());
  }
  async function openFile(file?: File) {
    if (!file) return;
    try {
      if (file.size > REQUIREMENTS_FILE_LIMIT) throw new Error("This working file is too large.");
      const candidate = readRequirementsCrosswalk(await file.text());
      setPending(candidate); setNotice("The file is ready to open. Keep a copy of your current notes before replacing them.");
    } catch (problem) { setPending(null); setNotice(problem instanceof Error ? problem.message : "The file could not be opened. Your current notes are unchanged."); }
  }
  function download(kind: "text" | "json") {
    const stem = unit.short.toLowerCase().replace(/\s+/g, "-");
    try {
      if (kind === "text") downloadText(text, `${stem}-requirements-review.txt`);
      else downloadText(JSON.stringify(work, null, 2), `${stem}-requirements-working-file.json`, "application/json");
      setNotice(kind === "text" ? "Your review summary is ready to download. Check the saved file before sharing." : "Your editable working file is ready to download. Open it here later to continue."); setFallback(null);
    } catch { setFallback(kind); setNotice("The download could not start. Your complete file is shown below to copy and save manually."); }
  }
  function startAgain() {
    if (!window.confirm("Start a new crosswalk? This clears the entries on this page. Save an editable working file first if you want to keep them.")) return;
    clear(); setFallback(null); setPending(null);
  }

  return <section className={styles.tool} aria-labelledby="requirements-working-title" data-private="">
    <h2 id="requirements-working-title">Connect each requirement with its evidence</h2>
    <p id="requirements-privacy" className="notice">Save an editable working file to continue on another day or in another browser. Use general descriptions, roles and references; keep confidential case, health and personnel information in approved systems.</p>
    <div className={styles.controls}>
      {storage.shared ? null : <label className={styles.consent}><input type="checkbox" checked={keep} disabled={!ready} onChange={event => setKeep(event.target.checked)} />Keep a draft on this device</label>}
      <p className={styles.help}>{storage.shared ? "On a shared device these entries stay on this page only. Save an editable working file before you leave." : "If you keep a draft, anyone using this browser profile may be able to open it."}</p>
      <p role="status" aria-live="polite" className={styles.status}>{notice || (storage.shared ? "" : "Your entries are open. Draft saving is off until you choose it.")}</p>
      {error ? <p role="alert" className={styles.error}>{error}</p> : null}
    </div>
    <details>
      <summary>Continue from a saved working file</summary>
      <label className={styles.fileLabel}>Choose your requirements working file<input type="file" accept=".json,application/json" onChange={event => { void openFile(event.target.files?.[0]); event.target.value = ""; }} /></label>
      {pending ? <div className="notice">
        <p>Ready to open: {pending.title || "Untitled work"}, revision {pending.revision}, {pending.entries.length} entries. Opening replaces the notes currently on this page.</p>
        <div className={styles.actions}>
          <button type="button" className="button" onClick={() => { setWork(pending); setPending(null); setFallback(null); setNotice(keep ? "Working file opened. It is kept as your draft on this device." : "Working file opened. Changes are not saved until you download again or keep a draft."); }}>Replace current notes with this file</button>
          <button type="button" className="button secondary" onClick={() => { setPending(null); setNotice("Current notes kept."); }}>Keep current notes</button>
        </div>
      </div> : null}
    </details>
    <div className={styles.field}><label htmlFor="requirements-title">Name of the work</label><input id="requirements-title" type="text" maxLength={300} value={work.title} onChange={event => { const title = event.target.value; setWork(current => ({ ...current, title })); }} /></div>
    <div className={styles.field}><label htmlFor="requirements-revision">Working revision</label><input id="requirements-revision" type="text" maxLength={80} value={work.revision} onChange={event => { const revision = event.target.value; setWork(current => ({ ...current, revision })); }} /></div>
    {work.entries.map((entry, index) => <fieldset key={entry.id} className={styles.entry}>
      <legend>Requirement {index + 1}</legend>
      {REQUIREMENT_FIELDS.map(field => <div className={styles.field} key={field.id}>
        <label htmlFor={`${entry.id}-${field.id}`}>{field.label}</label>
        <p id={`${entry.id}-${field.id}-help`} className={styles.help}>{field.help}</p>
        <textarea ref={field.id === "requirement" ? element => { entryRefs.current[entry.id] = element; } : undefined} id={`${entry.id}-${field.id}`} aria-describedby={`${entry.id}-${field.id}-help requirements-privacy`} rows={3} maxLength={4000} value={entry[field.id]} onChange={event => update(entry.id, { [field.id]: event.target.value })} />
      </div>)}
      <div className={styles.field}>
        <label htmlFor={`${entry.id}-status`}>Current review position</label>
        <select id={`${entry.id}-status`} value={entry.status} onChange={event => update(entry.id, { status: event.target.value as RequirementEntry["status"] })}>{REQUIREMENT_STATUSES.map(status => <option key={status}>{status}</option>)}</select>
      </div>
      <p className={styles.help}>This records the preparer&apos;s account. It does not establish compliance or verify a review. If work or sources change, revisit the affected requirement and update its position.</p>
    </fieldset>)}
    <div className={styles.actions}>
      <button type="button" className="button secondary" onClick={add} disabled={work.entries.length >= MAX_REQUIREMENTS}>Add another requirement</button>
      <button type="button" className="button" onClick={() => download("json")}>Save editable working file</button>
      <button type="button" className="button secondary" onClick={() => download("text")}>Download review summary</button>
      <button type="button" className="button secondary" onClick={startAgain}>Start a new crosswalk</button>
    </div>
    {fallback ? <div className={styles.field}><label htmlFor="requirements-copy">Complete {fallback === "json" ? "working file" : "review summary"}</label><textarea id="requirements-copy" rows={16} readOnly value={fallback === "json" ? JSON.stringify(work, null, 2) : text} onFocus={event => event.target.select()} /></div> : null}
  </section>;
}
