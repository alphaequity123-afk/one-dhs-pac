"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { parseProgress, riseProgressKey, type RiseProgress } from "@/lib/rise/progress";

/* Progress stays in this browser only (owner rule: no one's learning activity is recorded). Key: pac-rise:<course slug>. */
const listeners = new Set<() => void>();
function subscribe(callback: () => void) {
  listeners.add(callback);
  window.addEventListener("storage", callback);
  return () => { listeners.delete(callback); window.removeEventListener("storage", callback); };
}
/* Where the browser will not store anything (some private modes), the lesson still opens part by part for this visit. */
const unsaved = new Map<string, string>();
function read(courseSlug: string): string {
  try { const stored = localStorage.getItem(riseProgressKey(courseSlug)); if (stored !== null) return stored; } catch { /* fall through */ }
  return unsaved.get(courseSlug) ?? "";
}

/**
 * A course's progress and a way to change it. `ready` is false while the page is still the server's copy,
 * so nothing is decided from progress that has not been read yet.
 */
export function useRiseProgress(courseSlug: string) {
  const raw = useSyncExternalStore(subscribe, () => read(courseSlug), () => "");
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const progress = useMemo(() => parseProgress(raw), [raw]);
  const update = useCallback((change: (current: RiseProgress) => RiseProgress) => {
    const current = parseProgress(read(courseSlug));
    const next = change(current);
    if (next === current) return;
    const value = JSON.stringify(next);
    try { localStorage.setItem(riseProgressKey(courseSlug), value); unsaved.delete(courseSlug); } catch { unsaved.set(courseSlug, value); }
    listeners.forEach(listener => listener());
  }, [courseSlug]);
  return { progress, update, ready };
}
