/**
 * Undo and Redo. Every change is one step, named for what it did ("block 3, Sorting, deleted"), so an author hears what
 * Undo put back, and the builder can move to the place that changed. Typing in one place is one step, not one for every
 * letter. Several changes made at once (a Replace all, blocks moved together) are one step.
 */
import { changeKind, toCourse, type Action, type Draft } from "./draft";
import { usedNames } from "./in-file";
import { kindEntry } from "./kinds";

/** The place a step changed: a lesson, a block in it, or the outline and course details. */
export type Where = { lesson?: string; block?: string; outline?: boolean };
export type Step = { draft: Draft; name: string; where: Where };
export type History = { draft: Draft; past: Step[]; future: Step[]; merge: string; at: number };

const LIMIT = 50;
export const startHistory = (draft: Draft): History => ({ draft, past: [], future: [], merge: "", at: 0 });

const lessonAt = (draft: Draft, id: string) => draft.course.lessons.findIndex(lesson => lesson.id === id);
function blockName(draft: Draft, lesson: string, key: string): string {
  const blocks = draft.course.lessons.find(item => item.id === lesson)?.blocks ?? [];
  const at = blocks.findIndex(entry => entry.key === key);
  return at < 0 ? "a block" : `block ${at + 1}, ${kindEntry(blocks[at].block.kind).name}`;
}
function lessonName(draft: Draft, id: string): string {
  const at = lessonAt(draft, id);
  return at < 0 ? "a lesson" : `lesson ${at + 1}, ${draft.course.lessons[at].title}`;
}
const blocks = (n: number) => n === 1 ? "1 block" : `${n} blocks`;

/** What a change did, said plainly. `before` is the course before it, `after` the course after it. */
export function describe(action: Action, before: Draft, after: Draft): string {
  switch (action.type) {
    case "set": case "insert": case "remove": case "move": case "mark": case "removeCategory": {
      const target = action.target;
      if (target.at === "course") return "course details changed";
      if (target.at === "lesson") return `${lessonName(before, target.lesson)}, changed`;
      return `${blockName(before, target.lesson, target.block)}, changed`;
    }
    case "addLesson": {
      const added = after.course.lessons.find(lesson => !before.course.lessons.some(other => other.id === lesson.id));
      return added ? `${lessonName(after, added.id)}, added` : "lesson added";
    }
    case "duplicateLesson": return `${lessonName(before, action.lesson)}, copied`;
    case "moveLesson": case "placeLesson": return `${lessonName(before, action.lesson)}, moved to ${lessonName(after, action.lesson).replace(/,.*$/, "")}, in ${after.course.lessons.find(lesson => lesson.id === action.lesson)?.section ?? "its section"}`;
    case "deleteLesson": return `${lessonName(before, action.lesson)}, deleted`;
    case "addSection": return `section “${action.name.trim()}” added`;
    case "renameSection": return `section ${action.index + 1} renamed`;
    case "moveSection": return `section “${before.course.sections[action.index]}” moved ${action.by < 0 ? "up" : "down"}`;
    case "removeSection": return `section “${before.course.sections[action.index]}” removed`;
    case "addBlock": return `block ${action.index + 1}, ${kindEntry(action.kind).name}, added to ${lessonName(before, action.lesson)}`;
    case "insertBlocks": return `${blocks(action.blocks.length)} added from pasted text`;
    case "moveBlock": return `${blockName(before, action.lesson, action.block)}, moved ${action.by < 0 ? "up" : "down"}`;
    case "duplicateBlock": return `${blockName(before, action.lesson, action.block)}, copied`;
    case "deleteBlock": return `${blockName(before, action.lesson, action.block)}, deleted`;
    case "background": return `${blockName(before, action.lesson, action.block)}, background changed`;
    case "changeKind": {
      const name = blockName(before, action.lesson, action.block);
      return `${name.replace(/,.*$/, "")}, changed from ${name.replace(/^[^,]*, /, "")} to ${kindEntry(action.kind).name}`;
    }
    case "moveBlocks": return action.to === action.lesson ? `${blocks(action.blocks.length)} moved` : `${blocks(action.blocks.length)} moved to ${lessonName(after, action.to)}`;
    case "backgroundBlocks": return `${blocks(action.blocks.length)} given a background`;
    case "duplicateBlocks": return `${blocks(action.blocks.length)} copied`;
    case "deleteBlocks": return `${blocks(action.blocks.length)} deleted`;
    case "batch": return action.name;
    case "cover": return "cover photograph changed";
    case "replaceFile": return "file replaced";
    case "addNotes": return action.notes.length === 1 ? "note added" : `${action.notes.length} notes added`;
    case "resolveNote": return action.resolved ? "note resolved" : "note reopened";
    case "removeNote": return "note removed";
    case "reviewName": return "name on your notes changed";
    default: return action satisfies never;
  }
}

/** The place a change was made. */
export function whereOf(action: Action): Where {
  switch (action.type) {
    case "set": case "insert": case "remove": case "move": case "mark": case "removeCategory":
      return action.target.at === "course" ? { outline: true } : action.target.at === "lesson" ? { lesson: action.target.lesson } : { lesson: action.target.lesson, block: action.target.block };
    case "addLesson": case "addSection": case "renameSection": case "moveSection": case "removeSection": case "cover": case "replaceFile": case "reviewName": return { outline: true };
    case "duplicateLesson": case "moveLesson": case "placeLesson": case "deleteLesson": return { outline: true, lesson: action.lesson };
    case "addBlock": case "insertBlocks": return { lesson: action.lesson };
    case "moveBlock": case "duplicateBlock": case "deleteBlock": case "background": case "changeKind": return { lesson: action.lesson, block: action.block };
    case "moveBlocks": case "backgroundBlocks": case "duplicateBlocks": case "deleteBlocks": return { lesson: action.lesson, block: action.blocks[0] };
    case "batch": return action.actions.length ? whereOf(action.actions[0]) : {};
    case "addNotes": return action.notes.length ? { lesson: action.notes[0].lesson, block: action.notes[0].block } : {};
    case "resolveNote": case "removeNote": return {};
    default: return action satisfies never;
  }
}

/** Typing in one place joins one step: the same part, changed again within a few seconds. */
function mergeKey(action: Action): string {
  if (action.type === "set") return JSON.stringify(["set", action.target, action.path]);
  if (action.type === "renameSection") return JSON.stringify(["renameSection", action.index]);
  if (action.type === "reviewName") return "reviewName";
  if (action.type === "cover") return JSON.stringify(["cover", action.photo && ("base" in action.photo ? action.photo.base : action.photo.src), action.photo?.focus]);
  return "";
}

/** The history after a change was made: `after` is the course the change gave. */
export function record(history: History, action: Action, after: Draft, time = Date.now()): History {
  const merge = mergeKey(action);
  const joins = merge !== "" && merge === history.merge && time - history.at < 3000;
  const step: Step = { draft: history.draft, name: describe(action, history.draft, after), where: whereOf(action) };
  return { draft: after, past: joins ? history.past : [...history.past.slice(-(LIMIT - 1)), step], future: [], merge, at: time };
}

/** One step back, or forward. `said` is what an author hears: "Undone: block 3, Sorting, deleted." */
export function undo(history: History): { history: History; said: string; where: Where } | null {
  const step = history.past.at(-1);
  if (!step) return null;
  return {
    history: { draft: step.draft, past: history.past.slice(0, -1), future: [...history.future, { draft: history.draft, name: step.name, where: step.where }], merge: "", at: 0 },
    said: `Undone: ${step.name}.`, where: step.where,
  };
}
export function redo(history: History): { history: History; said: string; where: Where } | null {
  const step = history.future.at(-1);
  if (!step) return null;
  return {
    history: { draft: step.draft, past: [...history.past, { draft: history.draft, name: step.name, where: step.where }], future: history.future.slice(0, -1), merge: "", at: 0 },
    said: `Redone: ${step.name}.`, where: step.where,
  };
}

/** The words of the Change to choice, said before the change: what carries over and what does not. */
export function changeNote(action: Extract<Action, { type: "changeKind" }>, draft: Draft): { lost: string[]; added: string[] } | null {
  const entry = draft.course.lessons.find(lesson => lesson.id === action.lesson)?.blocks.find(item => item.key === action.block);
  const made = entry && changeKind(entry.block, action.kind);
  return made ? { lost: made.lost, added: made.added } : null;
}

/** The own files each state of the course names, worked out once for each: states never change once made. */
const named = new WeakMap<Draft, string[]>();
const namesIn = (draft: Draft) => named.get(draft) ?? (named.set(draft, usedNames(toCourse(draft))), named.get(draft)!);

/**
 * The author's own files that Undo or Redo can bring back: those named in any earlier or later state of the course. They
 * are not offered for removal while the page is open, so Undo never brings back a block whose file is gone.
 */
export function historyFiles(history: History): Set<string> {
  return new Set([...history.past, ...history.future].flatMap(step => namesIn(step.draft)));
}
