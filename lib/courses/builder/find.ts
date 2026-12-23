/**
 * Find and replace across a course: the course details, section names, lesson titles, every block's words, the words of
 * recordings (transcripts) and the descriptions of photographs. Addresses of files and links, and the parts a course
 * carries that the builder does not edit (such as the Toolkit's worksheets), are never searched or changed. A Replace
 * all is one change, so one Undo puts every match back. See docs/COURSE-BUILDER-REFERENCE.md.
 */
import { COURSE_FIELDS, type Action, type Draft, type Path, type Target } from "./draft";
import { kindEntry, type Field } from "./kinds";

export type FindOptions = { matchCase?: boolean; wholeWords?: boolean };

export type Match = {
  /** Where the words are, as a change names it. A section name is changed with renameSection. */
  target: Target;
  path: Path;
  section?: number;
  /** For grouping: the lesson and block it is in (neither for the course details and sections). */
  lesson?: string;
  block?: string;
  /** The part, as the author knows it: "Paragraph 2", "Title of the lesson". */
  part: string;
  start: number;
  end: number;
  before: string;
  found: string;
  after: string;
};

/** Parts that hold an address, a number, a choice or a mark, never words to find. */
const NOT_WORDS = new Set(["kind", "src", "base", "href", "focus", "type", "cast", "category", "toolStep", "pages", "width", "height", "seconds", "correct", "best", "minutes", "id", "section", "coverLayout",
  "next", "look", "side", "level", "restart", "rowHeaders", "bytes", "value"]);

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export function pattern(query: string, options: FindOptions = {}): RegExp | null {
  if (!query) return null;
  const body = escape(query);
  return new RegExp(options.wholeWords ? `(?<![\\p{L}\\p{N}_])${body}(?![\\p{L}\\p{N}_])` : body, `g${options.matchCase ? "" : "i"}u`);
}

/** The words around a match, cut at a word. */
function around(text: string, start: number, end: number) {
  const reach = 40;
  let before = text.slice(Math.max(0, start - reach), start), after = text.slice(end, end + reach);
  if (start > reach) before = `…${before.replace(/^\S*\s/, "")}`;
  if (end + reach < text.length) after = `${after.replace(/\s\S*$/, "")}…`;
  return { before, after };
}

const ordinal = (path: Path, at: number) => typeof path[at] === "number" ? ` ${(path[at] as number) + 1}` : "";

function recordingPart(name: string, rest: Path): string {
  if (rest[0] === "transcript") return `${name}, transcript paragraph${ordinal(rest, 1)}`;
  if (rest[0] === "title") return `${name}, name`;
  return `${name}, ${String(rest[0])}`;
}

function coursePart(path: Path): string {
  const [first] = path;
  if (first === "title") return "Course title";
  if (first === "shortTitle") return "Short title";
  if (first === "summary") return "Summary";
  if (first === "description") return `Description, paragraph${ordinal(path, 1)}`;
  if (first === "outcomes") return `Outcome${ordinal(path, 1)}`;
  if (first === "sources") return `Source${ordinal(path, 1)}, ${path[2] === "title" ? "name" : "what a person will find there"}`;
  if (first === "cover") return "Description of the cover photograph";
  return String(first);
}

function lessonPart(path: Path): string {
  if (path[0] === "title") return "Title of the lesson";
  if (path[0] === "introduction") return recordingPart("Spoken introduction", path.slice(1));
  if (path[0] === "narration") return recordingPart("Narration", path.slice(1));
  return String(path[0]);
}

function fieldPart(fields: Field[], path: Path): string {
  // A table's column headings are edited with its cells.
  const field = fields.find(item => item.key === path[0]) ?? (path[0] === "columns" ? fields.find(item => item.type === "table") : undefined);
  if (!field) return String(path[0]);
  if (field.type === "lines") return `${field.item}${ordinal(path, 1)}`;
  if (field.type === "list") return `${field.item}${ordinal(path, 1)}${path.length > 2 ? `, ${fieldPart(field.fields, path.slice(2)).toLowerCase()}` : ""}`;
  if (field.type === "photo") return field.optional ? "Description of the picture" : "Description of the photograph";
  if (field.type === "table") return path[0] === "columns" ? `Heading of column ${Number(path[1]) + 1}` : `Row ${Number(path[1]) + 1}, column ${Number(path[2]) + 1}`;
  if (field.type === "conversation") {
    const part = path[2] === "choices"
      ? `choice ${Number(path[3]) + 1}, ${path[4] === "text" ? "what a person can say" : path[4] === "response" ? "the response" : "closing message"}`
      : path[2] === "role" ? "who is speaking" : path[2] === "says" ? "what they say" : "description of the portrait";
    return `Step ${Number(path[1]) + 1}, ${part}`;
  }
  if (field.type === "face") return "Description of the portrait";
  if (field.type === "recording") return recordingPart("Recording", path.slice(1));
  return field.label;
}

/** Every string worth searching under a value, with its path. */
function strings(value: unknown, path: Path = []): { path: Path; text: string }[] {
  if (typeof value === "string") return [{ path, text: value }];
  if (Array.isArray(value)) return value.flatMap((item, i) => strings(item, [...path, i]));
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, inner]) => NOT_WORDS.has(key) ? [] : strings(inner, [...path, key]));
}

/** Every match in the course, in the order of the course: its details, its sections, then each lesson and its blocks. */
export function findMatches(draft: Draft, query: string, options: FindOptions = {}): Match[] {
  const search = pattern(query, options);
  if (!search) return [];
  const matches: Match[] = [];
  const look = (text: string, where: Omit<Match, "start" | "end" | "before" | "found" | "after">) => {
    for (const found of text.matchAll(search)) {
      const start = found.index, end = start + found[0].length;
      if (end === start) continue;
      matches.push({ ...where, start, end, found: found[0], ...around(text, start, end) });
    }
  };
  const course = draft.course as unknown as Record<string, unknown>;
  for (const name of COURSE_FIELDS) {
    if (name === "lessons" || name === "sections" || !(name in course)) continue;
    for (const item of strings(course[name], [name])) look(item.text, { target: { at: "course" }, path: item.path, part: coursePart(item.path) });
  }
  draft.course.sections.forEach((name, index) => look(name, { target: { at: "course" }, path: ["sections", index], section: index, part: `Section ${index + 1}, name` }));
  for (const lesson of draft.course.lessons) {
    const target: Target = { at: "lesson", lesson: lesson.id };
    look(lesson.title, { target, path: ["title"], lesson: lesson.id, part: lessonPart(["title"]) });
    for (const part of ["introduction", "narration"] as const) {
      for (const item of strings(lesson[part], [part])) look(item.text, { target, path: item.path, lesson: lesson.id, part: lessonPart(item.path) });
    }
    for (const entry of lesson.blocks) {
      const fields = kindEntry(entry.block.kind).fields;
      for (const item of strings(entry.block)) {
        look(item.text, { target: { at: "block", lesson: lesson.id, block: entry.key }, path: item.path, lesson: lesson.id, block: entry.key, part: fieldPart(fields, item.path) });
      }
    }
  }
  return matches;
}

const read = (draft: Draft, match: Match): string | undefined => {
  if (match.section !== undefined) return draft.course.sections[match.section];
  const root: unknown = match.target.at === "course" ? draft.course
    : match.target.at === "lesson" ? draft.course.lessons.find(lesson => lesson.id === (match.target as { lesson: string }).lesson)
    : draft.course.lessons.find(lesson => lesson.id === (match.target as { lesson: string }).lesson)?.blocks.find(entry => entry.key === (match.target as { block: string }).block)?.block;
  const value = match.path.reduce<unknown>((at, step) => (at && typeof at === "object" ? (at as Record<string | number, unknown>)[step] : undefined), root);
  return typeof value === "string" ? value : undefined;
};

/**
 * The change that puts `replacement` in place of the given matches, as one step. Matches in the same words are
 * replaced from the last to the first, so each keeps its place.
 */
export function replaceMatches(draft: Draft, matches: Match[], replacement: string, name: string): Action | null {
  const groups = new Map<string, Match[]>();
  for (const match of matches) {
    const key = JSON.stringify([match.target, match.path]);
    groups.set(key, [...(groups.get(key) ?? []), match]);
  }
  const actions: Action[] = [];
  for (const group of groups.values()) {
    const text = read(draft, group[0]);
    if (text === undefined) continue;
    let next = text;
    for (const match of [...group].sort((a, b) => b.start - a.start)) {
      if (next.slice(match.start, match.end) !== match.found) continue;
      next = next.slice(0, match.start) + replacement + next.slice(match.end);
    }
    if (next === text) continue;
    const first = group[0];
    actions.push(first.section !== undefined ? { type: "renameSection", index: first.section, name: next } : { type: "set", target: first.target, path: first.path, value: next });
  }
  return actions.length ? { type: "batch", name, actions } : null;
}
