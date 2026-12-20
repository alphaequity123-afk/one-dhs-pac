/**
 * Where a learner is in a Rise course. Pure functions; the browser component stores the result in
 * localStorage under `pac-rise:<course slug>` and nowhere else. No score is kept: only how far each
 * lesson has been opened and whether its end was reached.
 */
import type { RiseBlock } from "./types.ts";

export const RISE_PROGRESS_PREFIX = "pac-rise:";
export const riseProgressKey = (courseSlug: string) => `${RISE_PROGRESS_PREFIX}${courseSlug}`;

export type LessonProgress = { part: number; done: boolean };
export type RiseProgress = { v: 1; lessons: Record<string, LessonProgress>; last?: string };
export const EMPTY_PROGRESS: RiseProgress = { v: 1, lessons: {} };

/** Read stored progress. Anything unexpected is treated as no progress rather than an error. */
export function parseProgress(raw: string | null | undefined): RiseProgress {
  if (!raw) return EMPTY_PROGRESS;
  try {
    const value = JSON.parse(raw) as Partial<RiseProgress> | null;
    if (!value || typeof value !== "object" || value.v !== 1 || !value.lessons || typeof value.lessons !== "object" || Array.isArray(value.lessons)) return EMPTY_PROGRESS;
    const lessons: Record<string, LessonProgress> = {};
    for (const [id, entry] of Object.entries(value.lessons)) {
      if (!entry || typeof entry !== "object") continue;
      const part = Number((entry as LessonProgress).part);
      lessons[id] = { part: Number.isInteger(part) && part > 0 ? part : 0, done: (entry as LessonProgress).done === true };
    }
    return { v: 1, lessons, ...(typeof value.last === "string" ? { last: value.last } : {}) };
  } catch { return EMPTY_PROGRESS; }
}

/** A lesson's blocks split at its continue gates. There is always at least one part. */
export function lessonParts(blocks: RiseBlock[]): RiseBlock[][] {
  const parts: RiseBlock[][] = [[]];
  for (const block of blocks) block.kind === "continue" ? parts.push([]) : parts[parts.length - 1].push(block);
  return parts.filter((part, index) => part.length > 0 || index === 0);
}

/** How many parts of a lesson are open: the first, plus each one a continue gate has opened. A finished lesson is fully open. */
export function openParts(progress: RiseProgress, lessonId: string, total: number): number {
  const entry = progress.lessons[lessonId];
  if (!entry) return Math.min(1, total);
  return entry.done ? total : Math.max(1, Math.min(total, entry.part + 1));
}

/** The learner opened this lesson (it becomes the place to resume). */
export function withVisit(progress: RiseProgress, lessonId: string): RiseProgress {
  const entry = progress.lessons[lessonId] ?? { part: 0, done: false };
  return progress.last === lessonId && progress.lessons[lessonId] ? progress : { v: 1, lessons: { ...progress.lessons, [lessonId]: entry }, last: lessonId };
}

/** A continue gate was pressed: part index `part` (counted from 0) is now open. Progress never moves backwards. */
export function withPartOpen(progress: RiseProgress, lessonId: string, part: number): RiseProgress {
  const entry = progress.lessons[lessonId] ?? { part: 0, done: false };
  return { v: 1, lessons: { ...progress.lessons, [lessonId]: { part: Math.max(entry.part, part), done: entry.done } }, last: lessonId };
}

/** The learner reached the end of the lesson. */
export function withLessonDone(progress: RiseProgress, lessonId: string, totalParts: number): RiseProgress {
  const entry = progress.lessons[lessonId];
  if (entry?.done) return progress;
  return { v: 1, lessons: { ...progress.lessons, [lessonId]: { part: Math.max(entry?.part ?? 0, totalParts - 1), done: true } }, last: progress.last ?? lessonId };
}

export type LessonState = "done" | "started" | "new";
export function lessonState(progress: RiseProgress, lessonId: string): LessonState {
  const entry = progress.lessons[lessonId];
  return entry?.done ? "done" : entry ? "started" : "new";
}
/** Completion in words, never a mark or a symbol. */
export const LESSON_STATE_WORDS: Record<LessonState, string> = { done: "Done", started: "Started", new: "Not started" };

export type CourseSummary = { done: number; total: number; percent: number; state: "new" | "started" | "finished"; resume: string | undefined };
/** Course progress over the lessons that can be followed, and the lesson to open next. */
export function courseSummary(progress: RiseProgress, lessonIds: string[]): CourseSummary {
  const done = lessonIds.filter(id => progress.lessons[id]?.done).length;
  const total = lessonIds.length;
  const touched = lessonIds.some(id => progress.lessons[id]);
  const state = total > 0 && done === total ? "finished" : touched ? "started" : "new";
  const last = progress.last && lessonIds.includes(progress.last) && !progress.lessons[progress.last]?.done ? progress.last : undefined;
  const resume = state === "finished" ? lessonIds[0] : last ?? lessonIds.find(id => !progress.lessons[id]?.done) ?? lessonIds[0];
  return { done, total, percent: total ? Math.round(100 * done / total) : 0, state, resume };
}
