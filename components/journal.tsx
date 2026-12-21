"use client";

import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { isShared, onProfileChange } from "@/public/profile.js";
import {
  blankNotebook, openNotebook, notebookStorageKey, notebookSupported, removeNotebook, makeEntry,
  readJournalCopy, ENTRY_KINDS, MAX_ENTRIES, MAX_ENTRY_TEXT, MAX_ENTRY_TITLE, NotebookError,
  type EntryKind, type JournalEntry, type Notebook, type NotebookData,
} from "@/lib/private-notebook";
import { JOURNAL_FORMATS, journalFile, saveFile, type JournalFormat } from "@/lib/journal-export";
import { sendToAsk, takeJournalHandoff, type JournalHandoff } from "@/lib/journal-handoff";
import { findLegacyNotes, removeLegacyNotes, type LegacyNote } from "@/lib/legacy-notes";
import type { UnitId } from "@/lib/unit";
import styles from "./personal.module.css";

// "legacy": an older test journal from the passphrase version. "damaged": a journal that can't be read. Neither is changed.
type Mode = "loading" | "shared" | "temporary" | "legacy" | "damaged" | "open";
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
const PRIVATE_NOTE = "Leave out client, case, health and personnel details.";
const PAGE_FORMATS = [["docx", "Word"], ["pdf", "PDF"], ["html", "Web page"], ["txt", "Plain text"]] as const;

/** The private journal: it simply opens on a personal device. Write, keep a copy, think it through with Ask. */
export function Journal({ unit }: { unit: UnitId }) {
  const router = useRouter();
  const uid = useId();
  const [mode, setMode] = useState<Mode>("loading");
  const [data, setData] = useState<NotebookData>(blankNotebook);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [legacy, setLegacy] = useState<LegacyNote[]>([]);
  const [arrival, setArrival] = useState<JournalHandoff | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [kind, setKind] = useState<EntryKind>("journal");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [removing, setRemoving] = useState<string | null>(null);
  const [formats, setFormats] = useState<string | null>(null);
  const [offerLegacy, setOfferLegacy] = useState(true);
  const [dropLegacy, setDropLegacy] = useState(false);
  const book = useRef<Notebook | null>(null);
  const current = useRef(data);
  const generation = useRef(0);
  const revision = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);

  // On a shared device, put away everything on the page: nothing personal stays in view or in memory.
  const close = useCallback(() => {
    generation.current++;
    book.current = null;
    current.current = blankNotebook();
    setData(current.current);
    setBusy(false);
    setEditing(null); setTitle(""); setText(""); setKind("journal");
    setArrival(null);
    setMode("shared");
    setMessage("");
  }, []);

  // Open the journal, or make a new one the first time. There is nothing to unlock.
  const check = useCallback(async () => {
    generation.current++;
    book.current = null;
    if (isShared(unit)) { close(); return; }
    if (!notebookSupported()) { setMode("temporary"); return; }
    const epoch = generation.current;
    try {
      const opened = await openNotebook(unit);
      if (epoch !== generation.current || isShared(unit)) return;
      book.current = opened;
      current.current = opened.data;
      setData(opened.data);
      setLegacy(findLegacyNotes());
      setMode("open");
    } catch (error) {
      if (epoch !== generation.current) return;
      const code = error instanceof NotebookError ? error.code : "";
      setMode(code === "legacy" ? "legacy" : code === "invalid" ? "damaged" : "temporary");
    }
  }, [close, unit]);

  useEffect(() => {
    // Another tab changed or removed the journal: read it again, so this page never writes over newer entries.
    function changed(e: StorageEvent) { if (!e.key || e.key === notebookStorageKey(unit)) void check(); }
    const handoff = takeJournalHandoff();
    if (handoff && !isShared(unit)) setArrival(handoff);
    void check();
    const stop = onProfileChange(() => void check(), unit);
    window.addEventListener("storage", changed);
    return () => {
      generation.current++;
      book.current = null;
      stop();
      window.removeEventListener("storage", changed);
    };
  }, [check, unit]);

  const update = useCallback((next: NotebookData, success: string) => {
    const open = book.current;
    if (!open || isShared(unit)) return Promise.resolve(false);
    current.current = next;
    setData(next);
    const epoch = generation.current;
    const count = ++revision.current;
    return open.save(next).then(() => {
      if (generation.current === epoch && count === revision.current) setMessage(success);
      return true;
    }, () => {
      if (generation.current === epoch && count === revision.current)
        setMessage("That change couldn’t be kept in this browser. Your words are still on the page. Download a copy before you leave.");
      return false;
    });
  }, [unit]);

  async function copyLegacy() {
    if (busy || !legacy.length) return;
    const room = MAX_ENTRIES - current.current.entries.length;
    if (room <= 0) { setMessage(`Your journal holds ${MAX_ENTRIES} entries. Remove some to make room first.`); return; }
    // Only an explicit choice copies earlier, unprotected notes in, and only a second one removes the originals.
    const carried = legacy.slice(0, room);
    setBusy(true);
    const ok = await update({ ...current.current, entries: [...carried.map(note => makeEntry({ kind: "draft", title: note.title, text: note.text })), ...current.current.entries] },
      `${carried.length === 1 ? "One earlier note was" : `${carried.length} earlier notes were`} copied into your journal.`);
    setBusy(false);
    if (ok && dropLegacy) removeLegacyNotes(carried);
    if (ok) setLegacy(findLegacyNotes());
  }

  async function saveEntry(event: FormEvent) {
    event.preventDefault();
    if (!text.trim()) { setMessage("Write something before saving the entry."); composer.current?.focus(); return; }
    const now = new Date().toISOString();
    const entries = current.current.entries;
    if (!editing && entries.length >= MAX_ENTRIES) { setMessage(`Your journal holds ${MAX_ENTRIES} entries. Download a copy and remove older entries to make room.`); return; }
    const next = editing
      ? entries.map(entry => entry.id === editing ? { ...entry, kind, title: title.replace(/\s+/g, " ").trim().slice(0, MAX_ENTRY_TITLE), text: text.slice(0, MAX_ENTRY_TEXT), updated: now } : entry)
      : [makeEntry({ kind, title, text }), ...entries];
    const ok = await update({ ...current.current, entries: next }, editing ? "Your changes are in your journal." : "Your entry is in your journal.");
    if (ok) { setEditing(null); setTitle(""); setText(""); setKind("journal"); }
  }

  function edit(entry: JournalEntry) {
    setEditing(entry.id); setKind(entry.kind); setTitle(entry.title); setText(entry.text); setMessage("");
    requestAnimationFrame(() => { composer.current?.focus(); composer.current?.scrollIntoView({ block: "center" }); });
  }

  async function remove(entry: JournalEntry) {
    const ok = await update({ ...current.current, entries: current.current.entries.filter(item => item.id !== entry.id) }, `“${entry.title || ENTRY_KINDS[entry.kind]}” was removed from your journal.`);
    if (ok) { setRemoving(null); heading.current?.focus(); }
  }

  async function keepArrival() {
    if (!arrival) return;
    if (current.current.entries.length >= MAX_ENTRIES) { setMessage(`Your journal holds ${MAX_ENTRIES} entries. Remove one to make room.`); return; }
    const ok = await update({ ...current.current, entries: [makeEntry({ kind: arrival.kind, title: arrival.title, text: arrival.text, from: arrival.from }), ...current.current.entries] }, `Your notes from “${arrival.from.title}” are in your journal.`);
    if (ok) setArrival(null);
  }

  async function download(format: JournalFormat, entries?: JournalEntry[], name?: string) {
    try {
      saveFile(await journalFile(unit, current.current, format, entries, name));
      setMessage(format === "json" ? "Your copy is downloading. Keep it somewhere safe; anyone who opens the file can read it." : "Your copy is downloading. It was made in this browser.");
      if (!current.current.advised) void update({ ...current.current, advised: true }, "");
    } catch { setMessage("That copy couldn’t be made in this browser. Try the web page or plain text copy."); }
  }

  async function bringBack(file: File | undefined) {
    if (!file) return;
    if (file.size > 5_000_000) { setMessage("That file is larger than a journal copy can be."); return; }
    try {
      const { added, skipped } = readJournalCopy(await file.text(), current.current);
      if (!added.length) { setMessage(skipped ? "Every entry in that copy is already in your journal." : "That file has no journal entries to bring in."); return; }
      const room = MAX_ENTRIES - current.current.entries.length;
      if (room <= 0) { setMessage(`Your journal holds ${MAX_ENTRIES} entries. Remove some to make room first.`); return; }
      if (!window.confirm(`Add ${added.length === 1 ? "one entry" : `${Math.min(added.length, room)} entries`} from “${file.name}” to your journal? Entries already here stay as they are.`)) return;
      await update({ ...current.current, entries: [...current.current.entries, ...added.slice(0, room)] }, `${Math.min(added.length, room) === 1 ? "One entry was" : `${Math.min(added.length, room)} entries were`} added from your copy.`);
    } catch { setMessage("That file isn’t a journal copy from this site, so nothing was added."); }
  }

  async function forget(older = false) {
    if (!window.confirm(older ? "Remove the older test journal from this browser? This can’t be undone."
      : "Remove your journal from this browser? This can’t be undone, and no one can recover it. Download a copy first if you want to keep anything.")) return;
    try {
      await removeNotebook(unit);
      setEditing(null); setTitle(""); setText(""); setKind("journal");
      await check();
      setMessage(!book.current ? "The journal was removed from this browser." : older ? "The older journal was removed. Your journal is ready."
        : "Your journal was removed from this browser. A new, empty one is ready whenever you want it.");
      requestAnimationFrame(() => heading.current?.focus());
    } catch { setMessage("The journal couldn’t be removed just now. Nothing has changed."); }
  }

  function think(entry: JournalEntry) {
    try {
      sendToAsk(entry);
      router.push("/ask");
    } catch { setMessage("This browser couldn’t carry the entry to Ask. You can copy the words you want and ask there."); }
  }

  const status = <p className={styles.status} role="status">{message}</p>;
  const intro = <header className={styles.head}>
    <h1 ref={heading} tabIndex={-1}>Your journal</h1>
    <p className={styles.lead}>A private place for reflections, notes and practice drafts. What you write is kept in this browser on this device, encrypted, and isn’t sent anywhere.</p>
  </header>;

  if (mode === "loading") return <div className={styles.page} data-private="">{intro}<p className={styles.quiet}>Opening…</p></div>;

  if (mode === "shared" || mode === "temporary") return <div className={styles.page} data-private="">
    {intro}
    <section className={styles.panel} aria-labelledby={`${uid}-why`}>
      <h2 id={`${uid}-why`}>{mode === "shared" ? "This is set up as a shared device" : "This browser can’t keep a journal"}</h2>
      <p>{mode === "shared"
        ? "On a shared device, nothing personal is kept, so the journal stays closed. You can still write below and download a copy before you leave."
        : "Private browsing or storage settings can prevent this. You can still write below; download a copy to keep it, because nothing here is saved."}</p>
      {mode === "shared" ? <p><a href="/personal-settings">Change this in your name and privacy settings</a></p> : null}
    </section>
    <ScratchPad unit={unit} />
  </div>;

  if (mode === "legacy" || mode === "damaged") return <div className={styles.page} data-private="">
    {intro}
    <section className={styles.panel} aria-labelledby={`${uid}-older`}>
      <h2 id={`${uid}-older`}>{mode === "legacy" ? "An older test journal" : "Your journal couldn’t be read"}</h2>
      <p>{mode === "legacy"
        ? "This browser has a journal from an earlier test version of this page, which this version can’t open."
        : "The journal in this browser couldn’t be read, and it hasn’t been changed. You can remove it and start again, then bring back any copy you downloaded."}</p>
      <div className={styles.actions}>
        <button type="button" className={styles.danger} onClick={() => void forget(mode === "legacy")}>{mode === "legacy" ? "Remove it and start my journal" : "Remove it and start again"}</button>
      </div>
    </section>
    {status}
  </div>;

  const entries = data.entries;
  return <div className={styles.page} data-private="">
    {intro}
    {status}
    {arrival ? <section className={styles.arrival} aria-labelledby={`${uid}-arrival`}>
      <h2 id={`${uid}-arrival`}>Notes from your practice</h2>
      <p className={styles.meta}>From <a href={arrival.from.href}>{arrival.from.title}</a></p>
      <p className={styles.preview}>{arrival.text.length > 400 ? arrival.text.slice(0, 400) + "…" : arrival.text}</p>
      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={() => void keepArrival()}>Keep in my journal</button>
        <button type="button" className={styles.secondary} onClick={() => setArrival(null)}>Leave them out</button>
      </div>
    </section> : null}
    {entries.length > 0 && !data.advised ? <aside className={styles.advice} aria-labelledby={`${uid}-advice`}>
      <h2 id={`${uid}-advice`}>Keeping a copy</h2>
      <p>Your journal lives only in this browser on this device. Clearing the browser removes it, and it doesn’t follow you to another device. Download a copy whenever you want to keep one.</p>
      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={() => void download("docx")}>Download a Word copy</button>
        <button type="button" className={styles.secondary} onClick={() => void update({ ...current.current, advised: true }, "")}>Got it</button>
      </div>
    </aside> : null}
    {/* Offered while the journal is still empty, as it was when a journal was first set up, so it never nags. */}
    {legacy.length && offerLegacy && !entries.length ? <section className={styles.advice} aria-labelledby={`${uid}-legacy`}>
      <h2 id={`${uid}-legacy`}>Earlier notes in this browser</h2>
      <p>We found {legacy.length === 1 ? "one earlier note" : `${legacy.length} earlier notes`} that practice tools kept here without protection: {legacy.map(note => note.title).join("; ")}. You can copy them into your journal. Only choose this if they’re yours.</p>
      <label className={styles.check}><input type="checkbox" checked={dropLegacy} onChange={e => setDropLegacy(e.target.checked)} /> Then remove the unprotected originals from this browser</label>
      <div className={styles.actions}>
        <button type="button" className={styles.primary} disabled={busy} onClick={() => void copyLegacy()}>Copy them into my journal</button>
        <button type="button" className={styles.secondary} onClick={() => setOfferLegacy(false)}>Not now</button>
      </div>
    </section> : null}

    <form className={styles.compose} onSubmit={saveEntry} aria-labelledby={`${uid}-compose`}>
      <h2 id={`${uid}-compose`}>{editing ? "Edit entry" : "New entry"}</h2>
      <fieldset className={styles.kinds}>
        <legend>Kind of entry</legend>
        {(Object.keys(ENTRY_KINDS) as EntryKind[]).map(k => <label key={k} className={styles.kind}>
          <input type="radio" name={`${uid}-kind`} value={k} checked={kind === k} onChange={() => setKind(k)} />{ENTRY_KINDS[k]}
        </label>)}
      </fieldset>
      <label htmlFor={`${uid}-title`}>Title <span className={styles.optional}>optional</span></label>
      <input id={`${uid}-title`} type="text" value={title} maxLength={MAX_ENTRY_TITLE} onChange={e => setTitle(e.target.value)} autoComplete="off" />
      <label htmlFor={`${uid}-text`}>What’s on your mind?</label>
      <textarea id={`${uid}-text`} ref={composer} value={text} maxLength={MAX_ENTRY_TEXT} rows={7} onChange={e => setText(e.target.value)} aria-describedby={`${uid}-private`} />
      <p className={styles.hint} id={`${uid}-private`}>{PRIVATE_NOTE}</p>
      <div className={styles.actions}>
        <button type="submit" className={styles.primary}>{editing ? "Save changes" : "Save entry"}</button>
        {editing ? <button type="button" className={styles.secondary} onClick={() => { setEditing(null); setTitle(""); setText(""); setKind("journal"); }}>Cancel</button> : null}
      </div>
    </form>

    <section className={styles.entries} aria-labelledby={`${uid}-entries`}>
      <h2 id={`${uid}-entries`}>{entries.length ? `Entries (${entries.length})` : "Entries"}</h2>
      {entries.length ? <ul className={styles.list}>{entries.map(entry => <li key={entry.id}>
        <article className={styles.entry} aria-labelledby={`${uid}-${entry.id}`}>
          <h3 id={`${uid}-${entry.id}`}>{entry.title || ENTRY_KINDS[entry.kind]}</h3>
          <p className={styles.meta}>{ENTRY_KINDS[entry.kind]}, {day(entry.updated)}</p>
          <p className={styles.text}>{entry.text}</p>
          {entry.from ? <div className={styles.from}>
            <p>From <a href={entry.from.href}>{entry.from.title}</a></p>
            <p className={styles.formats}><span>Download that page:</span> {PAGE_FORMATS.map(([format, label]) =>
              <a key={format} href={`/api/downloads/page?path=${encodeURIComponent(entry.from!.href)}&format=${format}`} download aria-label={`${label} copy of ${entry.from!.title}`}>{label}</a>)}</p>
          </div> : null}
          <div className={styles.actions}>
            <button type="button" className={styles.primary} onClick={() => think(entry)}>Think this through with Ask</button>
            <button type="button" className={styles.secondary} onClick={() => edit(entry)}>Edit</button>
            <button type="button" className={styles.link} aria-expanded={formats === entry.id} aria-controls={`${uid}-${entry.id}-formats`} onClick={() => setFormats(formats === entry.id ? null : entry.id)}>Download</button>
            {removing === entry.id ? <span className={styles.confirm} role="group" aria-label="Confirm removal">
              <span>Remove this entry?</span>
              <button type="button" className={styles.danger} onClick={() => void remove(entry)}>Remove</button>
              <button type="button" className={styles.secondary} onClick={() => setRemoving(null)}>Keep it</button>
            </span> : <button type="button" className={styles.link} onClick={() => setRemoving(entry.id)}>Remove</button>}
          </div>
          <div id={`${uid}-${entry.id}-formats`} className={styles.formats} hidden={formats !== entry.id} role="group" aria-label={`Download ${entry.title || ENTRY_KINDS[entry.kind]}`}>
            <span>Download this entry as</span>{JOURNAL_FORMATS.filter(f => f.id !== "json").map(f => <button key={f.id} type="button" className={styles.link} onClick={() => void download(f.id, [entry], entry.title || ENTRY_KINDS[entry.kind])}>{f.label}</button>)}
          </div>
        </article>
      </li>)}</ul> : <p className={styles.quiet}>Nothing here yet. Your first entry can be as short as a sentence.</p>}
      <p className={styles.hint}>Think this through with Ask places the entry in Ask’s question box. Nothing is sent until you review it and press Send.</p>
    </section>

    <section className={styles.keep} aria-labelledby={`${uid}-keep`}>
      <h2 id={`${uid}-keep`}>Keep a copy</h2>
      <p>Your entries live only in this browser on this device. Download everything as a Word document, a web page or plain text whenever you want a copy that doesn’t depend on this browser. Copies are made here, in your browser.</p>
      <div className={styles.actions} role="group" aria-label="Download everything">{JOURNAL_FORMATS.map(f => <button key={f.id} type="button" className={f.id === "docx" ? styles.primary : styles.secondary} disabled={!entries.length} onClick={() => void download(f.id)}>{f.id === "json" ? f.label : `${f.label}`}</button>)}</div>
      <p className={styles.hint}>The copy to bring back later is a plain file you can add to a journal on this or another browser. Anyone who opens it can read it.</p>
      <label className={styles.file} htmlFor={`${uid}-import`}>Bring back a copy you downloaded</label>
      <input id={`${uid}-import`} type="file" accept=".json,application/json" onChange={e => { void bringBack(e.target.files?.[0]); e.target.value = ""; }} />
    </section>

    <details className={styles.forgot}>
      <summary>Remove this journal from this browser</summary>
      <p>Removing the journal deletes every entry from this browser. It can’t be undone. Download a copy first if you want to keep anything.</p>
      <button type="button" className={styles.danger} onClick={() => void forget()}>Remove my journal</button>
    </details>
  </div>;
}

/** A page of writing that lives only in memory: for shared devices and browsers that keep nothing. */
function ScratchPad({ unit }: { unit: UnitId }) {
  const uid = useId();
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  async function keep(format: JournalFormat) {
    if (!text.trim()) { setNote("Write something first."); return; }
    try {
      const entry = makeEntry({ kind: "journal", title: "Notes", text });
      saveFile(await journalFile(unit, { entries: [entry], advised: true }, format, [entry], "My notes"));
      setNote("Your copy is downloading. It was made in this browser.");
    } catch { setNote("That copy couldn’t be made. Try plain text."); }
  }
  return <section className={styles.compose} aria-labelledby={`${uid}-title`}>
    <h2 id={`${uid}-title`}>Write for now</h2>
    <label htmlFor={`${uid}-text`}>What’s on your mind?</label>
    <textarea id={`${uid}-text`} rows={7} maxLength={MAX_ENTRY_TEXT} value={text} onChange={e => setText(e.target.value)} aria-describedby={`${uid}-hint`} />
    <p className={styles.hint} id={`${uid}-hint`}>{PRIVATE_NOTE} This page doesn’t keep what you write.</p>
    <div className={styles.actions}>{JOURNAL_FORMATS.filter(f => f.id !== "json").map(f => <button key={f.id} type="button" className={f.id === "docx" ? styles.primary : styles.secondary} onClick={() => void keep(f.id)}>Download as {f.label}</button>)}</div>
    <p className={styles.status} role="status">{note}</p>
  </section>;
}
