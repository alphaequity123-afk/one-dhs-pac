/**
 * Notes for authors: what a reviewer or a co-author writes on a lesson or a block, for the people writing the course.
 * Notes are never part of the course. They are kept in the course file beside the look (`notes`), lesson by lesson and
 * in step with each lesson's blocks, as backgrounds are; toCourse(), the export and both packages never carry them, so
 * no learner ever sees one. See docs/COURSE-BUILDER-REFERENCE.md.
 *
 * In the working copy a lesson's notes sit on the lesson and a block's notes on the block, so they follow a block
 * when it moves, is copied, or changes its kind. This file reads and writes them; it imports only types from draft.ts,
 * which imports it.
 */
import { z } from "zod";
import type { Draft, DraftLesson } from "./draft";

export type Note = {
  id: string;
  text: string;
  /** The name the writer chose to show on their notes, if any. */
  by?: string;
  /** When it was written, in milliseconds since 1970. */
  time: number;
  resolved?: boolean;
  /** Where a note brought in from a returned copy was, when that place has changed: "This note was on block 3, which has changed." */
  was?: string;
};

/** The notes of each lesson that has any: its own, and each block's, one list for every block of the lesson. */
export type Notes = Record<string, { lesson: Note[]; blocks: Note[][] }>;

/**
 * A copy sent for review. Its words cannot be changed in the builder; notes can be added. `of` names the course it was
 * made from; `name` is the name the reviewer chose to show on their notes.
 */
export type Review = { of?: string; name?: string };

/** A new note can be up to this many characters (draft.ts refuses a longer one, saying so). */
export const NOTE_LIMIT = 5000;
/** The longest name shown on a note, and the longest line saying where a note was. */
export const BY_LIMIT = 80;
export const WAS_LIMIT = 300;
/** Words cut to a length, with an ellipsis where they were cut. */
export const shortened = (words: string, most: number) => [...words].length <= most ? words : `${[...words].slice(0, most - 1).join("").trimEnd()}…`;

/**
 * A note as a course file gives it. A note is never left out for being long: a name or a "was" line that is longer than
 * the builder writes is shortened, and the words of a note are kept whole (an earlier builder took notes of any length).
 */
const note = z.object({
  id: z.string().regex(/^[\w-]{1,80}$/),
  text: z.string().trim().min(1),
  by: z.string().trim().min(1).transform(by => shortened(by, BY_LIMIT)).optional(),
  time: z.number().int().nonnegative(),
  resolved: z.boolean().optional(),
  was: z.string().trim().min(1).transform(was => shortened(was, WAS_LIMIT)).optional(),
});
/** The notes a file gives, each read on its own: one in a shape the builder does not know is left out, and the rest kept. */
function readGiven(value: unknown): Record<string, { lesson: Note[]; blocks: Note[][] }> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const list = (items: unknown): Note[] => Array.isArray(items) ? items.flatMap(item => { const read = note.safeParse(item); return read.success ? [read.data] : []; }) : [];
  return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([id, given]) => {
    const entry = (given && typeof given === "object" ? given : {}) as { lesson?: unknown; blocks?: unknown };
    return [id, { lesson: list(entry.lesson), blocks: Array.isArray(entry.blocks) ? entry.blocks.map(list) : [] }];
  }));
}
const reviewSchema = z.object({ of: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/).optional(), name: z.string().trim().max(80).optional() });

/** A new note's id: letters and numbers, unique enough within a course. */
export function newNoteId(now = Date.now()): string {
  const bytes = new Uint8Array(5);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  return `n${now.toString(36)}${[...bytes].map(byte => byte.toString(36).padStart(2, "0")).join("")}`;
}

/** A note copied with a lesson or block: the same words under an id of its own. */
export const copyNote = (item: Note, suffix: string): Note => ({ ...item, id: `${item.id}-${suffix}`.slice(-80) });

/** The notes of a working copy, as the course file keeps them: listed only for lessons that have any. */
export function writeNotes(lessons: DraftLesson[]): Notes | undefined {
  const notes: Notes = {};
  for (const lesson of lessons) {
    const own = lesson.notes ?? [];
    const blocks = lesson.blocks.map(entry => entry.notes ?? []);
    if (own.length || blocks.some(list => list.length)) notes[lesson.id] = { lesson: own, blocks };
  }
  return Object.keys(notes).length ? notes : undefined;
}

/**
 * The notes a course file holds, placed on its lessons and blocks. Notes the file gives for a block the lesson does not
 * have are kept on the lesson, and notes for a lesson the course does not have are kept on its first lesson, each
 * saying where it was. Notes in a shape the builder does not know are left out.
 */
export function readNotes(value: unknown, lessons: { id: string; title: string; blocks: unknown[] }[]): Map<string, { lesson: Note[]; blocks: Note[][] }> {
  const placed = new Map(lessons.map(lesson => [lesson.id, { lesson: [] as Note[], blocks: lesson.blocks.map(() => [] as Note[]) }]));
  if (!lessons.length) return placed;
  for (const [id, given] of Object.entries(readGiven(value))) {
    const here = placed.get(id);
    if (!here) {
      const first = placed.get(lessons[0].id)!;
      const all = [...given.lesson, ...given.blocks.flat()];
      first.lesson.push(...all.map(item => ({ ...item, was: item.was ?? `This note was on a lesson this course does not have (${id}).` })));
      continue;
    }
    here.lesson.push(...given.lesson);
    given.blocks.forEach((list, b) => {
      if (b < here.blocks.length) here.blocks[b].push(...list);
      else here.lesson.push(...list.map(item => ({ ...item, was: item.was ?? `This note was on block ${b + 1}, which this lesson no longer has.` })));
    });
  }
  return placed;
}

/** A copy for review named in a course file, or nothing. */
export function readReview(value: unknown): Review | undefined {
  if (!value || typeof value !== "object") return undefined;
  const parsed = reviewSchema.safeParse(value);
  if (!parsed.success) return {};
  const { of, name } = parsed.data;
  return { ...(of ? { of } : {}), ...(name?.trim() ? { name: name.trim() } : {}) };
}

/** Every note in a working copy, in the order of the course: each lesson's own, then its blocks' in order. */
export type Placed = { lesson: string; block?: string; note: Note };
export function allNotes(draft: Draft): Placed[] {
  return draft.course.lessons.flatMap(lesson => [
    ...(lesson.notes ?? []).map(item => ({ lesson: lesson.id, note: item })),
    ...lesson.blocks.flatMap(entry => (entry.notes ?? []).map(item => ({ lesson: lesson.id, block: entry.key, note: item }))),
  ]);
}

export const openNotes = (draft: Draft) => allNotes(draft).filter(item => !item.note.resolved).length;

/**
 * The notes of a returned copy, placed in the course as it is now. A lesson is matched by its id; a block by its place
 * and its words: the block at the same place when its words are the same, or else the one block in the lesson whose
 * words are the same. A note whose block has changed is placed on its lesson, saying where it was. Notes already in
 * the course (the same id) are left as they are.
 */
export function bringIn(current: Draft, returned: Draft): { placed: Placed[]; already: number; moved: number } {
  const have = new Set(allNotes(current).map(item => item.note.id));
  const placed: Placed[] = [];
  let already = 0, moved = 0;
  const words = (value: unknown) => JSON.stringify(value);
  const add = (lesson: string, item: Note, block?: string) => {
    if (have.has(item.id)) { already++; return; }
    have.add(item.id);
    placed.push({ lesson, ...(block ? { block } : {}), note: item });
  };
  const first = current.course.lessons[0];
  for (const lesson of returned.course.lessons) {
    const here = current.course.lessons.find(item => item.id === lesson.id);
    if (!here) {
      for (const item of [...(lesson.notes ?? []), ...lesson.blocks.flatMap(entry => entry.notes ?? [])]) {
        if (have.has(item.id)) { already++; continue; }
        moved++;
        add(first.id, { ...item, was: `This note was on the lesson “${shortened(lesson.title, 120)}”, which this course no longer has.` });
      }
      continue;
    }
    for (const item of lesson.notes ?? []) add(here.id, item);
    lesson.blocks.forEach((entry, b) => {
      if (!entry.notes?.length) return;
      const sameWords = words(entry.block);
      let target = here.blocks[b] && words(here.blocks[b].block) === sameWords ? here.blocks[b] : undefined;
      if (!target) {
        const alike = here.blocks.filter(other => words(other.block) === sameWords);
        if (alike.length === 1) target = alike[0];
      }
      for (const item of entry.notes) {
        if (target) { add(here.id, item, target.key); continue; }
        if (have.has(item.id)) { already++; continue; }
        moved++;
        add(here.id, { ...item, was: `This note was on block ${b + 1}, which has changed.` });
      }
    });
  }
  return { placed, already, moved };
}
