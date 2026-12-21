"use client";

import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { isShared, onProfileChange } from "@/public/profile.js";
import {
  blankNotebook, createNotebook, unlockNotebook, notebookExists, notebookStorageKey, notebookSupported, removeNotebook, makeEntry,
  readJournalCopy, ENTRY_KINDS, MAX_ENTRIES, MAX_ENTRY_TEXT, MAX_ENTRY_TITLE, MIN_NOTEBOOK_PASSPHRASE, NotebookError,
  type EntryKind, type JournalEntry, type Notebook, type NotebookData,
} from "@/lib/private-notebook";
import { JOURNAL_FORMATS, journalFile, saveFile, type JournalFormat } from "@/lib/journal-export";
import { sendToAsk, takeJournalHandoff, type JournalHandoff } from "@/lib/journal-handoff";
import { findLegacyNotes, removeLegacyNotes, type LegacyNote } from "@/lib/legacy-notes";
import type { UnitId } from "@/lib/unit";
import styles from "./personal.module.css";

type Mode = "loading" | "shared" | "temporary" | "create" | "locked" | "open";
const LOCK_AFTER = 10 * 60_000;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
const PRIVATE_NOTE = "Leave out client, case, health and personnel details.";
const PAGE_FORMATS = [["docx", "Word"], ["pdf", "PDF"], ["html", "Web page"], ["txt", "Plain text"]] as const;

/** The private journal: create, unlock, write, keep a copy, think it through with Ask, lock. */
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
  const book = useRef<Notebook | null>(null);
  const current = useRef(data);
  const generation = useRef(0);
  const revision = useRef(0);
  const unsaved = useRef({ title: "", text: "", kind: "journal" as EntryKind, editing: null as string | null });
  unsaved.current = { title, text, kind, editing };
  const heading = useRef<HTMLHeadingElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);

  const lock = useCallback((why = "") => {
    generation.current++;
    book.current = null;
    current.current = blankNotebook();
    setData(current.current);
    setBusy(false);
    setEditing(null); setTitle(""); setText(""); setKind("journal");
    setMode(isShared(unit) ? "shared" : notebookSupported() ? "locked" : "temporary");
    setMessage(why);
  }, [unit]);

  useEffect(() => {
    let disposed = false;
    async function check() {
      generation.current++;
      book.current = null;
      if (isShared(unit)) { setMode("shared"); return; }
      if (!notebookSupported()) { setMode("temporary"); return; }
      const epoch = generation.current;
      try {
        const exists = await notebookExists(unit);
        if (disposed || epoch !== generation.current) return;
        setLegacy(findLegacyNotes());
        setMode(exists ? "locked" : "create");
      } catch { if (!disposed && epoch === generation.current) setMode("temporary"); }
    }
    function changed(e: StorageEvent) { if (!e.key || e.key === notebookStorageKey(unit)) void check(); }
    function hide() { if (book.current) lock(); }
    const handoff = takeJournalHandoff();
    if (handoff && !isShared(unit)) setArrival(handoff);
    void check();
    const stop = onProfileChange(() => { if (isShared(unit)) { setArrival(null); lock(); } void check(); }, unit);
    window.addEventListener("pagehide", hide);
    window.addEventListener("storage", changed);
    return () => {
      disposed = true;
      generation.current++;
      book.current = null;
      stop();
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("storage", changed);
    };
  }, [lock, unit]);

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

  // Lock after ten quiet minutes. Writing in progress is kept in the journal first, so nothing is lost.
  useEffect(() => {
    if (mode !== "open") return;
    let timer: number;
    const reset = () => { window.clearTimeout(timer); timer = window.setTimeout(async () => {
      const draft = unsaved.current;
      if (draft.text.trim() && !draft.editing && current.current.entries.length < MAX_ENTRIES) {
        await update({ ...current.current, entries: [makeEntry({ kind: draft.kind, title: draft.title || "Unfinished entry", text: draft.text }), ...current.current.entries] }, "");
      }
      lock("Your journal locked after 10 quiet minutes. Anything you were writing was kept as an entry.");
    }, LOCK_AFTER); };
    reset();
    const events = ["keydown", "pointerdown", "input", "wheel"];
    events.forEach(e => window.addEventListener(e, reset, { passive: true }));
    return () => { window.clearTimeout(timer); events.forEach(e => window.removeEventListener(e, reset)); };
  }, [mode, lock, update]);

  async function enter(passphrase: string, move: { copy: boolean; remove: boolean }) {
    if (busy || isShared(unit) || (mode !== "create" && mode !== "locked")) return;
    const epoch = generation.current;
    setBusy(true);
    setMessage(mode === "create" ? "Setting up your journal…" : "Opening your journal…");
    try {
      // Only an explicit choice copies earlier, unprotected notes in.
      const carried = mode === "create" && move.copy ? legacy : [];
      const start: NotebookData = { entries: carried.slice(0, MAX_ENTRIES).map(note => makeEntry({ kind: "draft", title: note.title, text: note.text })), advised: false };
      const opened = mode === "create" ? await createNotebook(unit, passphrase, start) : await unlockNotebook(unit, passphrase);
      if (generation.current !== epoch || isShared(unit)) return;
      if (carried.length && move.remove) removeLegacyNotes(carried);
      book.current = opened;
      current.current = opened.data;
      setData(opened.data);
      setMode("open");
      setLegacy(findLegacyNotes());
      setMessage(carried.length ? `Your journal is ready, with ${carried.length === 1 ? "one earlier note" : `${carried.length} earlier notes`} copied in.` : mode === "create" ? "Your journal is ready." : "");
      requestAnimationFrame(() => heading.current?.focus());
    } catch (error) {
      if (epoch !== generation.current) return;
      const code = error instanceof NotebookError ? error.code : "";
      if (code === "exists") setMode("locked");
      setMessage(code === "unlock" ? "That passphrase didn’t open your journal. Check it and try again." :
        code === "passphrase" ? `Please use at least ${MIN_NOTEBOOK_PASSPHRASE} characters. A few unrelated words work well.` :
        code === "exists" ? "There’s already a journal in this browser. Use its passphrase to open it." :
        code === "invalid" ? "Your journal in this browser couldn’t be read. It hasn’t been changed. If you have a downloaded copy, you can start a new journal and bring that copy in." :
        "We couldn’t open your journal just now. Nothing has been changed or removed. Try again in a moment.");
    } finally { if (generation.current === epoch) setBusy(false); }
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

  async function forget() {
    if (!window.confirm("Remove your journal from this browser? This can’t be undone, and no one can recover it. Download a copy first if you want to keep anything.")) return;
    try { await removeNotebook(unit); lock(""); setMode("create"); setMessage("Your journal was removed from this browser. You can start a new one whenever you like."); }
    catch { setMessage("The journal couldn’t be removed just now. Nothing has changed."); }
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
    <p className={styles.lead}>A private place for reflections, notes and practice drafts. It stays in this browser, encrypted, and opens only with a passphrase you choose.</p>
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

  if (mode === "create" || mode === "locked") return <div className={styles.page} data-private="">
    {intro}
    {arrival ? <p className={styles.notice}>Your notes from “{arrival.from.title}” are waiting. {mode === "create" ? "Set up your journal" : "Open your journal"} to keep them.</p> : null}
    <Unlock creating={mode === "create"} busy={busy} legacy={mode === "create" ? legacy : []} onEnter={enter} onMessage={setMessage} />
    {mode === "locked" ? <details className={styles.forgot}>
      <summary>Forgot your passphrase?</summary>
      <p>No one can open the journal without it, including us. You can remove this journal and start a new one. If you downloaded a copy earlier, you can bring it into the new journal.</p>
      <button type="button" className={styles.danger} onClick={() => void forget()}>Remove this journal and start again</button>
    </details> : null}
    {status}
  </div>;

  const entries = data.entries;
  return <div className={styles.page} data-private="">
    {intro}
    <div className={styles.bar}>
      <p className={styles.quiet}>Your journal locks when you leave this page or after 10 quiet minutes.</p>
      <button type="button" className={styles.secondary} onClick={() => lock("Your journal is locked.")}>Lock journal</button>
    </div>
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
      <p>Your journal lives only in this browser on this device. Clearing the browser or moving to another device leaves it behind. Download a copy whenever you want to keep one.</p>
      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={() => void download("docx")}>Download a Word copy</button>
        <button type="button" className={styles.secondary} onClick={() => void update({ ...current.current, advised: true }, "")}>Got it</button>
      </div>
    </aside> : null}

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
      <p>Download everything as a Word document, a web page or plain text whenever you want a copy that doesn’t depend on this browser. Copies are made here, in your browser.</p>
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

function Unlock({ creating, busy, legacy, onEnter, onMessage }: {
  creating: boolean; busy: boolean; legacy: LegacyNote[];
  onEnter: (passphrase: string, move: { copy: boolean; remove: boolean }) => void; onMessage: (text: string) => void;
}) {
  const uid = useId();
  const first = useRef<HTMLInputElement>(null);
  const again = useRef<HTMLInputElement>(null);
  const [copy, setCopy] = useState(false);
  const [drop, setDrop] = useState(false);
  function submit(event: FormEvent) {
    event.preventDefault();
    const phrase = first.current?.value ?? "";
    if (creating && Array.from(phrase).length < MIN_NOTEBOOK_PASSPHRASE) {
      onMessage(`Please use at least ${MIN_NOTEBOOK_PASSPHRASE} characters. A few unrelated words work well.`);
      first.current?.focus();
      return;
    }
    if (creating && phrase !== again.current?.value) {
      onMessage("The two passphrases are different. Please check them and try again.");
      again.current?.focus();
      return;
    }
    if (first.current) first.current.value = "";
    if (again.current) again.current.value = "";
    onEnter(phrase, { copy, remove: copy && drop });
  }
  return <form className={styles.unlock} onSubmit={submit} autoComplete="off" aria-labelledby={`${uid}-title`}>
    <h2 id={`${uid}-title`}>{creating ? "Set up your journal" : "Open your journal"}</h2>
    {creating ? <>
      <p>Choose a passphrase of at least {MIN_NOTEBOOK_PASSPHRASE} characters. A few unrelated words work well.</p>
      <p>Keep it somewhere safe. If it’s lost, no one can open the journal, including us. Downloading a copy now and then is the surest way to keep your work.</p>
    </> : <p>Enter the passphrase you chose for this journal.</p>}
    <label htmlFor={`${uid}-phrase`}>{creating ? "Passphrase" : "Your passphrase"}</label>
    <input id={`${uid}-phrase`} type="password" ref={first} required autoComplete={creating ? "new-password" : "current-password"} />
    {creating ? <>
      <label htmlFor={`${uid}-again`}>Repeat the passphrase</label>
      <input id={`${uid}-again`} type="password" ref={again} required autoComplete="new-password" />
    </> : null}
    {creating && legacy.length ? <fieldset className={styles.legacy}>
      <legend>Earlier notes in this browser</legend>
      <p>We found {legacy.length === 1 ? "one earlier note" : `${legacy.length} earlier notes`} that practice tools kept here without protection: {legacy.map(note => note.title).join("; ")}.</p>
      <label><input type="checkbox" checked={copy} onChange={e => { setCopy(e.target.checked); if (!e.target.checked) setDrop(false); }} /> Copy them into my journal. Only choose this if they’re yours.</label>
      <label><input type="checkbox" checked={drop} disabled={!copy} onChange={e => setDrop(e.target.checked)} /> Then remove the unprotected originals from this browser</label>
    </fieldset> : null}
    <div className={styles.actions}>
      <button type="submit" className={styles.primary} disabled={busy}>{busy ? (creating ? "Setting up…" : "Opening…") : creating ? "Set up my journal" : "Open my journal"}</button>
    </div>
  </form>;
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
