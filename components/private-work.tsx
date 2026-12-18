"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { isShared, onProfileChange } from "@/public/profile.js";
import { FOLIO_STORAGE_KEY, type FolioEntry } from "@/lib/consultative/work-packets";
import { PROGRAM_REFLECTION_STORAGE_KEY } from "@/lib/consultative/living-program";
import {
  createNotebook, unlockNotebook, notebookExists, notebookStorageKey, MIN_NOTEBOOK_PASSPHRASE,
  NotebookError, type Notebook, type NotebookData,
} from "@/lib/private-notebook";
import styles from "./private-work.module.css";

const blank = (): NotebookData => ({ folio: [], reflections: {} });
type Draft = Pick<FolioEntry, "title" | "packetId" | "unit" | "draft">;

function addDraft(data: NotebookData, item: Draft): NotebookData {
  // Never silently discard an older entry to make space.
  const entry: FolioEntry = { ...item, id: crypto.randomUUID(), savedAt: new Date().toLocaleDateString("en-US",
    { month: "short", day: "numeric", year: "numeric" }), status: "Open", reviewDate: "", reflection: "" };
  return { ...data, folio: [entry, ...data.folio] };
}

export function usePrivateWork(unitShort: string) {
  const unit = unitShort === "One DSD" ? "dsd" : "dhs";
  const [mode, setMode] = useState<"loading" | "temporary" | "create" | "locked" | "open">("loading");
  const [data, setData] = useState<NotebookData>(blank);
  const [message, setMessage] = useState("");
  const [legacy, setLegacy] = useState(false);
  const [busy, setBusy] = useState(false);
  const book = useRef<Notebook | null>(null);
  const current = useRef(data);
  const generation = useRef(0);
  const revision = useRef(0);
  const lock = useCallback(() => {
    generation.current++;
    book.current = null;
    current.current = blank();
    setData(current.current);
    setBusy(false);
    setMode(isShared(unit) ? "temporary" : "locked");
    setMessage("");
  }, [unit]);

  useEffect(() => {
    let disposed = false;
    async function check() {
      lock();
      if (isShared(unit)) return;
      setMode("loading");
      const epoch = generation.current;
      try {
        const exists = await notebookExists(unit);
        if (disposed || epoch !== generation.current) return;
        setLegacy(!!(localStorage.getItem(FOLIO_STORAGE_KEY) || localStorage.getItem(PROGRAM_REFLECTION_STORAGE_KEY)));
        setMode(exists ? "locked" : "create");
      } catch { if (!disposed && epoch === generation.current) setMode("temporary"); }
    }
    function changed(e: StorageEvent) {
      if (!e.key || e.key === notebookStorageKey(unit)) void check();
    }
    function hide() { if (book.current) lock(); }
    void check();
    const stop = onProfileChange(check);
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

  useEffect(() => {
    if (mode !== "open") return;
    let timer: number;
    const reset = () => { window.clearTimeout(timer); timer = window.setTimeout(lock, 10 * 60_000); };
    reset();
    const events = ["keydown", "pointerdown", "input", "wheel"];
    events.forEach(e => window.addEventListener(e, reset, { passive: true }));
    return () => { window.clearTimeout(timer); events.forEach(e => window.removeEventListener(e, reset)); };
  }, [mode, lock]);

  async function enter(passphrase: string, move: boolean) {
    if (busy || isShared(unit) || (mode !== "create" && mode !== "locked")) return;
    const epoch = generation.current;
    setBusy(true);
    setMessage("");
    try {
      const older = mode === "create" && move ? [
        localStorage.getItem(FOLIO_STORAGE_KEY), localStorage.getItem(PROGRAM_REFLECTION_STORAGE_KEY)
      ] : [];
      // Only an explicit choice imports the browser's old, unprotected records.
      const start = older.length ? {
        folio: JSON.parse(older[0] || "[]").map((row: FolioEntry) => ({
          ...row, status: row.status ?? "Open", reviewDate: row.reviewDate ?? "", reflection: row.reflection ?? "",
        })),
        reflections: JSON.parse(older[1] || "{}"),
      } : blank();
      const opened = mode === "create" ? await createNotebook(unit, passphrase, start) : await unlockNotebook(unit, passphrase);
      if (generation.current !== epoch || isShared(unit)) return;
      if (older.length) {
        [FOLIO_STORAGE_KEY, PROGRAM_REFLECTION_STORAGE_KEY].forEach((key, i) => {
          if (older[i] && localStorage.getItem(key) === older[i]) localStorage.removeItem(key);
        });
      }
      book.current = opened;
      const pending = current.current.reflections;
      if (Object.keys(pending).length) {
        const reflections = { ...opened.data.reflections };
        for (const [id, note] of Object.entries(pending)) {
          const before = reflections[id]?.note;
          reflections[id] = { ...note, note: before && before !== note.note
            ? [before, note.note].filter(Boolean).join("\n\n") : note.note };
        }
        update({ ...opened.data, reflections });
      } else {
        current.current = opened.data;
        setData(opened.data);
      }
      setMode("open");
      setLegacy(!!(localStorage.getItem(FOLIO_STORAGE_KEY) || localStorage.getItem(PROGRAM_REFLECTION_STORAGE_KEY)));
    } catch (error) {
      if (epoch !== generation.current) return;
      const code = error instanceof NotebookError ? error.code : "";
      if (code === "exists") setMode("locked");
      setMessage(code === "unlock" ? "That passphrase didn’t open your work. Check it and try again." :
        code === "passphrase" ? "Please choose at least 15 characters. A few unrelated words work well." :
        code === "exists" ? "There’s already a protected folio here. Use its passphrase to open it." :
        "We couldn’t open your folio. Any earlier work is still in this browser. You can still use the page.");
    } finally { if (generation.current === epoch) setBusy(false); }
  }

  function update(next: NotebookData, success = "Saved in your protected folio.") {
    const open = book.current;
    if (isShared(unit) && open) { lock(); return; }
    current.current = next;
    setData(next);
    if (!open) return;
    const epoch = generation.current;
    const count = ++revision.current;
    setMessage("");
    open.save(next).then(() => {
      if (generation.current === epoch && count === revision.current) setMessage(success);
    }, () => {
      if (generation.current === epoch && count === revision.current)
        setMessage("Your last change couldn’t be saved. Keep a copy before you leave or lock your work.");
    });
  }

  function saveDraft(item: Draft) {
    if (!book.current) return;
    if (current.current.folio.length >= 30) {
      setMessage("Your folio holds 30 drafts. Keep a copy and remove an older draft to make room.");
      return;
    }
    update(addDraft(current.current, item), "Saved to My Work Folio.");
  }
  return { mode, data, update, lock, message, setMessage, busy, legacy, enter, saveDraft };
}

export function PrivateWork({ work, purpose }: {
  work: ReturnType<typeof usePrivateWork>; purpose: "draft" | "note" | "folio";
}) {
  const { mode, message, busy, legacy } = work;
  const first = useRef<HTMLInputElement>(null);
  const again = useRef<HTMLInputElement>(null);
  const move = useRef<HTMLInputElement>(null);
  const creating = mode === "create";
  const label = purpose === "draft" ? "Keep this draft in My Work Folio" :
    purpose === "note" ? "Keep reflections in My Work Folio" : "Open My Work Folio";
  function submit(e: FormEvent) {
    e.preventDefault();
    const phrase = first.current?.value ?? "";
    if (creating && phrase !== again.current?.value) {
      work.setMessage("The two passphrases differ. Please check them and try again.");
      again.current?.focus();
      return;
    }
    if (first.current) first.current.value = "";
    if (again.current) again.current.value = "";
    void work.enter(phrase, !!move.current?.checked);
  }

  if (mode === "loading") return null;
  if (mode === "temporary") return <p data-private="">Your folio is unavailable in this browser or on a shared device. You can still work here. Keep a copy before leaving.</p>;
  return <div data-private="" className={styles.area}>
    {mode === "open" ? <>
      <button type="button" className="pac-btn-secondary" onClick={work.lock}>Lock My Work Folio</button>
      <span> Your folio locks when you leave this page or after 10 minutes of inactivity.</span>
      {legacy && <p>Older items saved outside the folio are still unprotected in this browser.</p>}
    </> : <details key={mode} open={purpose === "folio" || undefined}>
      <summary>{label}</summary>
      <p>Only saved drafts and reflections need a passphrase. They’re encrypted in this browser. Clearing site data removes them. Keep names and case details out of your writing.</p>
      {creating && <p>Choose at least 15 characters. A few unrelated words work well. Keep the phrase somewhere safe. We can’t recover it for you.</p>}
      {Object.keys(work.data.reflections).length > 0 && <p>Opening the folio will add the notes you’ve written on this page to your reflections.</p>}
      <form autoComplete="off" onSubmit={submit}>
        <label>{creating ? "Choose a passphrase" : "Your passphrase"}
          <input type="password" ref={first} required autoComplete={creating ? "new-password" : "current-password"} />
        </label>
        {creating && <label>Repeat the passphrase<input type="password" ref={again} required minLength={MIN_NOTEBOOK_PASSPHRASE} autoComplete="new-password" /></label>}
        {creating && legacy && <label>
          <input type="checkbox" ref={move} /> Move my earlier folio and Practice Tracks notes into this protected space. Only select this if they’re yours. Otherwise those earlier copies stay unprotected.
        </label>}
        <button type="submit" className="pac-btn-primary" disabled={busy}>
          {busy ? "Opening…" : creating ? "Protect my folio" : "Unlock my folio"}
        </button>
      </form>
    </details>}
    <span role="status">{message}</span>
  </div>;
}
