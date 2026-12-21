"use client";

import { useEffect, useMemo, useState } from "react";
import { useWorkspaceStorage, type WorkspaceStorage } from "@/components/use-workspace-storage";
import { emptyRecord, FIELDS_FOR, fileName, loadBook, localDate, lookBackDue, RECORD_LABEL, RECORD_STORAGE_KEYS, recordText, recordWordDocument, type LocalRecord, type RecordBook, type RecordKind } from "@/lib/planning/records";
import { downloadText } from "./files";
import styles from "./planning.module.css";

function newId(): string { return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now()); }

/**
 * Action plans, decision records and reflections, kept on this device under the original application's keys
 * (lib/planning/records.ts), so records made on the original pages open here. On a shared device they stay on this
 * page only. `prefillFrom` names the field that `?from=` (a lesson or course title) fills when a new record starts.
 */
export function RecordWorkbench({ kind, prefillFrom }: { kind: RecordKind; prefillFrom?: { field: string; titlePrefix: string } }) {
  const storage = useWorkspaceStorage("local");
  return <Workbench key={storage.mode} storage={storage} kind={kind} prefillFrom={prefillFrom} />;
}

function Workbench({ storage, kind, prefillFrom }: { storage: WorkspaceStorage; kind: RecordKind; prefillFrom?: { field: string; titlePrefix: string } }) {
  const key = RECORD_STORAGE_KEYS[kind];
  const [book, setBook] = useState<RecordBook>({ version: 1, records: [] });
  const [activeId, setActiveId] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [ready, setReady] = useState(false);
  const fields = FIELDS_FOR[kind];
  const label = RECORD_LABEL[kind].toLowerCase();
  const field = prefillFrom?.field;
  const titlePrefix = prefillFrom?.titlePrefix;

  function read(): RecordBook {
    try { return loadBook(storage.getItem(key)); } catch { return { version: 1, records: [] }; }
  }
  function write(next: RecordBook): boolean {
    try { storage.setItem(key, JSON.stringify(next)); return true; } catch { return false; }
  }

  // Saved records are read after hydration so the server and the first render agree.
  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      let loaded: RecordBook;
      try { loaded = loadBook(storage.getItem(key)); } catch { loaded = { version: 1, records: [] }; }
      const source = field ? (new URLSearchParams(window.location.search).get("from") ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 200) : "";
      if (source && field) {
        const record = emptyRecord(kind, newId(), new Date(), { [field]: source, title: `${titlePrefix ?? ""}${source}`.slice(0, 160) });
        loaded = { version: 1, records: [record, ...loaded.records] };
        try { storage.setItem(key, JSON.stringify(loaded)); }
        catch { setStatus("This browser could not save the new record. Keep this page open and download a copy before leaving."); }
        setActiveId(record.id);
        // A reload must not start a second copy of the same record.
        try { window.history.replaceState(null, "", window.location.pathname); } catch { /* keep going */ }
      } else setActiveId(loaded.records[0]?.id ?? null);
      setBook(loaded);
      setReady(true);
    });
    return () => { cancelled = true; };
  }, [storage, key, kind, field, titlePrefix]);

  const active = useMemo(() => book.records.find(record => record.id === activeId) ?? null, [book, activeId]);
  // Anything whose look-back date has come, so a person who returns is shown what is ready to revisit. Nothing is sent as a reminder.
  const due = useMemo(() => { const today = localDate(); return book.records.filter(record => lookBackDue(record, today)); }, [book]);

  function commit(next: RecordBook, message: string) {
    setBook(next);
    setStatus(write(next) ? message : "This browser would not save. Download a copy so you do not lose your work.");
  }
  function update(change: Partial<LocalRecord> & { fields?: Record<string, string> }) {
    if (!active) return;
    const record = { ...active, ...change, fields: { ...active.fields, ...(change.fields ?? {}) }, updatedAt: new Date().toISOString() };
    const latest = read();
    // Keep records another tab added since this page opened.
    const records = book.records.map(item => item.id === record.id ? record : item);
    for (const item of latest.records) if (!records.some(existing => existing.id === item.id)) records.push(item);
    commit({ version: 1, records }, storage.shared ? "Kept on this page." : "Saved in this browser profile.");
  }
  function startNew() {
    const record = emptyRecord(kind, newId(), new Date());
    commit({ version: 1, records: [record, ...book.records] }, `New ${label} started.`);
    setActiveId(record.id);
  }
  function remove() {
    if (!active || !window.confirm(`Remove "${active.title}" from this browser profile? Exported or shared copies will remain.`)) return;
    const records = book.records.filter(item => item.id !== active.id);
    commit({ version: 1, records }, "Removed from this browser profile.");
    setActiveId(records[0]?.id ?? null);
  }
  function save(name: string, type: string, body: string) {
    try { downloadText(body, name, type); setStatus("Download requested. Check your downloads."); }
    catch { setStatus("The download could not start. Your work is still here."); }
  }

  if (!ready) return <p className="meta" role="status">Opening your saved work…</p>;

  return <div className={styles.tool} data-private="">
    <div className={styles.actions}>
      <button type="button" className="button" onClick={startNew}>Start a new {label}</button>
      {book.records.length > 1 ? <select aria-label={`Choose a saved ${label}`} className={styles.picker} value={activeId ?? ""} onChange={event => setActiveId(event.target.value)}>{book.records.map(record => <option key={record.id} value={record.id}>{record.title}</option>)}</select> : null}
    </div>
    {due.length ? <div className={styles.due} role="note">
      <p><strong>Ready to look back.</strong> The date you set has come for {due.length === 1 ? "this one" : "these"}. Open it and write what you notice now.</p>
      <ul>{due.slice(0, 6).map(record => <li key={record.id}><button type="button" className="button secondary" onClick={() => setActiveId(record.id)}>{record.title}</button></li>)}</ul>
    </div> : null}
    {!active ? <p className="meta">Nothing saved yet. Start one when you are ready.</p> : <form onSubmit={event => event.preventDefault()}>
      <p className="notice">Leave out client, case, health and personnel details. {storage.shared ? "On a shared device, entries stay on this page only; download a copy before you leave." : "Entries save automatically in this browser profile, where others using the profile may see them."} Downloaded, printed or shared copies are separate.</p>
      <div className={styles.field}><label htmlFor="record-title">Title</label><input id="record-title" type="text" value={active.title} maxLength={160} onChange={event => update({ title: event.target.value })} /></div>
      {fields.map(item => <div className={styles.field} key={item.key}>
        <label htmlFor={`field-${item.key}`}>{item.label}</label>
        <p className={styles.help} id={`help-${item.key}`}>{item.help}</p>
        {item.kind === "long" ? <textarea id={`field-${item.key}`} aria-describedby={`help-${item.key}`} maxLength={4000} value={active.fields[item.key] ?? ""} onChange={event => update({ fields: { [item.key]: event.target.value } })} />
          : item.kind === "choice" ? <select id={`field-${item.key}`} aria-describedby={`help-${item.key}`} value={active.fields[item.key] ?? ""} onChange={event => update({ fields: { [item.key]: event.target.value } })}>{item.choices!.map(choice => <option key={choice} value={choice}>{choice || "Choose one"}</option>)}</select>
          : <input id={`field-${item.key}`} type={item.kind === "date" ? "date" : "text"} aria-describedby={`help-${item.key}`} maxLength={4000} value={active.fields[item.key] ?? ""} onChange={event => update({ fields: { [item.key]: event.target.value } })} />}
      </div>)}
      <div className={styles.actions}>
        <button type="button" className="button secondary" onClick={() => save(fileName(active, "doc"), "application/msword", recordWordDocument(active))}>Download for Word</button>
        <button type="button" className="button secondary" onClick={() => save(fileName(active, "txt"), "text/plain;charset=utf-8", recordText(active))}>Download as text</button>
        <button type="button" className="button secondary" onClick={() => window.print()}>Print</button>
        <button type="button" className="button danger" onClick={remove}>Remove</button>
      </div>
    </form>}
    <p role="status" aria-live="polite" className="meta">{status}</p>
  </div>;
}
