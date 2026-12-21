import type { WorkspaceStorage } from "@/components/use-workspace-storage";

/**
 * What the CLAS lessons remember, in the reader's own browser: progress, the playback position and speed of each
 * recording, and the working note for each part. The keys are the original application's, so what a reader kept
 * there is still found on the same site. On a shared device the values live only in the open page
 * (components/use-workspace-storage.ts).
 */
export const PROGRESS_KEY = "one-dsd-clas-curriculum-progress-v1";
export const POSITION_KEY_PREFIX = "one-dsd-clas-curriculum-position-v1:";
export const SPEED_KEY = "one-dsd-clas-curriculum-speed-v1";
export const NOTE_KEY_PREFIX = "one-dsd-clas-curriculum-note-v1:";
export const SPEEDS = [0.75, 1, 1.25, 1.5] as const;
export type Speed = (typeof SPEEDS)[number];

type Store = Pick<WorkspaceStorage, "getItem" | "setItem" | "removeItem">;

export const positionKey = (mediaId: string) => `${POSITION_KEY_PREFIX}${mediaId}`;
export const noteKey = (moduleId: string) => `${NOTE_KEY_PREFIX}${moduleId}`;

export function readPosition(store: Store, mediaId: string): number | null {
  try { const value = Number(store.getItem(positionKey(mediaId))); return Number.isFinite(value) && value > 0 ? value : null; } catch { return null; }
}
export function writePosition(store: Store, mediaId: string, seconds: number): void {
  try { store.setItem(positionKey(mediaId), String(Math.floor(seconds))); } catch { /* the position is not remembered */ }
}
export function clearPosition(store: Store, mediaId: string): void {
  try { store.removeItem(positionKey(mediaId)); } catch { /* nothing to clear */ }
}
export function readSpeed(store: Store): Speed {
  try { const value = Number(store.getItem(SPEED_KEY)); return (SPEEDS as readonly number[]).includes(value) ? (value as Speed) : 1; } catch { return 1; }
}
export function writeSpeed(store: Store, speed: Speed): void {
  try { store.setItem(SPEED_KEY, String(speed)); } catch { /* the speed is not remembered */ }
}
/** A remembered position worth resuming: past the opening and not at the very end. */
export function resumable(position: number | null, duration: number): number | null {
  if (position === null || position < 5) return null;
  if (Number.isFinite(duration) && duration > 0 && position > duration - 5) return null;
  return position;
}

/** Lesson ids marked complete, limited to the lessons that exist. */
export function readProgress(store: Store, ids: readonly string[]): string[] {
  const saved: unknown = JSON.parse(store.getItem(PROGRESS_KEY) || "[]");
  return Array.isArray(saved) ? [...new Set(saved.filter((id): id is string => typeof id === "string" && ids.includes(id)))] : [];
}

export function readNote(store: Store, moduleId: string): string {
  try { return store.getItem(noteKey(moduleId)) ?? ""; } catch { return ""; }
}
/** False when the browser refuses storage (private mode, quota); the note still works for this visit. */
export function writeNote(store: Store, moduleId: string, text: string): boolean {
  try {
    if (text) store.setItem(noteKey(moduleId), text); else store.removeItem(noteKey(moduleId));
    return true;
  } catch { return false; }
}
export function readAllNotes(store: Store, moduleIds: readonly string[]): Record<string, string> {
  return Object.fromEntries(moduleIds.map(id => [id, readNote(store, id)]));
}
export function clearNotes(store: Store, moduleIds: readonly string[]): boolean {
  try { moduleIds.forEach(id => store.removeItem(noteKey(id))); return true; } catch { return false; }
}
