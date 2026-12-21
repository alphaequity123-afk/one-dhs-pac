"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useWorkspaceStorage, type WorkspaceStorage } from "@/components/use-workspace-storage";
import { offerToJournal } from "@/lib/journal-handoff";
import { CLAS_FIELD_MAX_LENGTH, CLAS_PLANNING_FIELDS, clasPlanningText, readClasNotes, type ClasNotes } from "@/lib/planning/clas";
import { downloadText } from "./files";
import { useKeptDraft } from "./use-kept-draft";
import styles from "./planning.module.css";

/** Where "Keep a draft on this device" keeps the notes. The original page kept nothing, so there is no earlier key. */
export const CLAS_DRAFT_KEY = "one-dsd-clas-planning-draft-v1";

export function ClasWorksheet() {
  const storage = useWorkspaceStorage("local");
  return <Worksheet key={storage.mode} storage={storage} />;
}

function Worksheet({ storage }: { storage: WorkspaceStorage }) {
  const router = useRouter();
  const { draft: values, setDraft: setValues, keep, setKeep, ready, notice, setNotice, error, clear } = useKeptDraft<ClasNotes>(storage, CLAS_DRAFT_KEY, () => ({}), readClasNotes);
  const [fallback, setFallback] = useState(false);
  const text = clasPlanningText(values);
  const written = Object.values(values).some(value => value?.trim());

  async function copy() {
    try { await navigator.clipboard.writeText(text); setNotice("Working notes copied."); setFallback(false); }
    catch { setNotice("Copy was unavailable. Select and copy the notes below."); setFallback(true); }
  }
  function download() {
    try { downloadText(text, "cultural-language-access-working-notes.txt"); setNotice("Your editable working-notes download is ready."); }
    catch { setNotice("The download could not start. Select and copy the notes below."); setFallback(true); }
  }
  function journal() {
    if (!written) { setNotice("Add a note before keeping it in your journal."); return; }
    if (offerToJournal({ kind: "draft", title: "Cultural and language access planning", text, from: { title: "Cultural and language access planning", href: "/practice/clas" } })) router.push("/journal");
    else setNotice("Your notes could not be carried to your journal. Download a copy instead.");
  }
  function startAgain() {
    if (written && !window.confirm("Clear these working notes? Download or copy them first if you want to keep them.")) return;
    clear(); setFallback(false);
  }

  return <section className={styles.tool} aria-labelledby="clas-notes-title" data-private="">
    <h2 id="clas-notes-title">Prepare your working notes</h2>
    <p id="clas-privacy" className="notice">Download, copy or keep in your journal what you want to keep. Use general service information and responsible roles; leave out names, health, case, personnel and confidential records.</p>
    <div className={styles.controls}>
      {storage.shared ? null : <label className={styles.consent}><input type="checkbox" checked={keep} disabled={!ready} onChange={event => setKeep(event.target.checked)} />Keep a draft on this device</label>}
      <p className={styles.help}>{storage.shared ? "On a shared device these notes stay on this page only. Download or copy them before you leave." : "If you keep a draft, anyone using this browser profile may be able to open it."}</p>
      <p role="status" className={styles.status}>{notice || (storage.shared ? "" : "Your notes are open. Draft saving is off until you choose it.")}</p>
      {error ? <p role="alert" className={styles.error}>{error}</p> : null}
    </div>
    {CLAS_PLANNING_FIELDS.map(field => <div className={styles.field} key={field.id}>
      <label htmlFor={"clas-" + field.id}>{field.label}</label>
      <p id={"clas-" + field.id + "-help"} className={styles.help}>{field.help}</p>
      <textarea id={"clas-" + field.id} aria-describedby={"clas-" + field.id + "-help clas-privacy"} rows={4} maxLength={CLAS_FIELD_MAX_LENGTH} value={values[field.id] ?? ""} onChange={event => { const value = event.target.value; setValues(current => ({ ...current, [field.id]: value })); }} />
    </div>)}
    <div className={styles.actions}>
      <button type="button" className="button" onClick={() => void copy()}>Copy working notes</button>
      <button type="button" className="button secondary" onClick={download}>Download editable notes</button>
      {storage.shared ? null : <button type="button" className="button secondary" onClick={journal}>Keep in my journal</button>}
      <button type="button" className="button secondary" onClick={startAgain}>Clear notes</button>
    </div>
    {fallback ? <div className={styles.field}><label htmlFor="clas-notes-copy">Your working notes</label><textarea id="clas-notes-copy" rows={14} readOnly value={text} onFocus={event => event.target.select()} /></div> : null}
  </section>;
}
