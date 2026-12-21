"use client";

import { useEffect, useRef, useState } from "react";
import type { WorkspaceStorage } from "@/components/use-workspace-storage";

/**
 * A worksheet's notes, kept on this device only when the person chooses "Keep a draft on this device" (the
 * structural review's pattern). The saved copy is `{ keep: true, draft }` under the tool's key. On a shared device
 * nothing is written; the notes live in the open page.
 */
export function useKeptDraft<T>(storage: WorkspaceStorage, key: string, empty: () => T, read: (value: unknown) => T | null) {
  const [draft, setDraftState] = useState<T>(empty);
  const [keep, setKeepState] = useState(false);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const savingAllowed = useRef(false);
  const generation = useRef(0);
  const readRef = useRef(read);

  useEffect(() => {
    let cancelled = false;
    // Read after hydration so the server and the first render agree.
    void Promise.resolve().then(() => {
      if (cancelled) return;
      try {
        const saved = storage.getItem(key);
        if (saved) {
          const envelope = JSON.parse(saved) as { keep?: unknown; draft?: unknown };
          const restored = envelope.keep === true ? readRef.current(envelope.draft) : null;
          if (!restored) throw new Error("Unrecognized saved copy");
          savingAllowed.current = true;
          setDraftState(restored); setKeepState(true); setNotice("Your saved draft is open.");
        }
      } catch {
        setError("Your saved draft could not be opened. It has not been replaced. You can continue here.");
      }
      setReady(true);
    });
    return () => { cancelled = true; };
  }, [storage, key]);

  useEffect(() => {
    if (storage.shared || !ready || !keep) return;
    const version = generation.current;
    const timer = setTimeout(() => {
      if (!savingAllowed.current || version !== generation.current) return;
      try { storage.setItem(key, JSON.stringify({ keep: true, draft })); setNotice("Draft saved on this device."); }
      catch { setError("This device could not save your draft. Your work is still open. Download a copy to keep it."); }
    }, 250);
    return () => clearTimeout(timer);
  }, [draft, keep, ready, storage, key]);

  function setKeep(enabled: boolean) {
    generation.current++; savingAllowed.current = enabled; setKeepState(enabled); setError("");
    if (enabled) { setNotice("Draft saving is on. Changes are kept on this device."); return; }
    try { storage.removeItem(key); setNotice("Draft saving is off, and the saved draft was removed. Download a copy if you want to keep this work."); }
    catch { setError("This device could not remove the saved draft. Your open work is unchanged."); }
  }

  /** Replaces the notes on the page; a kept draft follows. */
  function setDraft(next: T | ((current: T) => T)) { setDraftState(next); }

  /** Starts again: clears the page and any saved draft. */
  function clear() {
    generation.current++; savingAllowed.current = keep;
    setDraftState(empty());
    if (keep) { try { storage.removeItem(key); } catch { /* The next save replaces it. */ } }
    setNotice("The notes on this page were cleared.");
  }

  return { draft, setDraft, keep, setKeep, ready, notice, setNotice, error, setError, clear };
}
