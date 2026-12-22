/**
 * The course builder's working copy of a course, and every change an author can make to it.
 *
 * The working copy is the course itself, in the format of lib/courses/schema.ts, with one thing beside it that the
 * format has no place for: each block's background (the "look", lib/courses/builder/look.ts). Every change goes through
 * `apply`, which makes the change on a copy and keeps it only when the course still fits the format. So there is one
 * place that guarantees the promise the builder makes: whatever is on the screen can be saved as a valid course.
 *
 * A course that is opened is kept as it was written. Its fields stay in their order and anything the builder does
 * not edit (the Equity Analysis Toolkit's worksheet questions, for one) is carried through untouched, so opening a
 * course and saving it again changes nothing. See docs/COURSE-BUILDER.md.
 */
import { z } from "zod";
import { course as courseSchema, photo as photoSchema, picture as pictureSchema, type Block, type Course, type Cover, type Lesson, type Recording } from "@/lib/courses/schema";
import { fileEntries, missingProblem, type FileEntry, type InFile } from "./in-file";
import { FILE_FORMAT, FILE_VERSION, readCourseFile, type Background, type Look } from "./look";

export { BACKGROUNDS, FILE_FORMAT, type Background } from "./look";
export type Kind = Block["kind"];

/** A block in the working copy: `key` names it while the builder is open and is never saved. */
export type DraftBlock = { key: string; background: Background; block: Block };
export type DraftLesson = Omit<Lesson, "blocks"> & { blocks: DraftBlock[] };
export type DraftCourse = Omit<Course, "lessons"> & { lessons: DraftLesson[] };
export type Draft = {
  course: DraftCourse;
  /** The lessons' order when a course with a step-to-lesson table was opened, to notice when that table needs review. */
  openedOrder?: string[];
};

/**
 * What the builder saves and opens: the course, the look beside it, and the files the author added. `id` names the
 * course among the courses kept in this browser (lib/courses/builder/store.ts); a file without one is given one when
 * it is opened. Version 1 had no `media`. A course kept in this browser keeps its files beside the course file, in the
 * store, so `media` is filled only in the file a person downloads.
 */
export type CourseFile = {
  format: typeof FILE_FORMAT;
  version: 1 | 2;
  id?: string;
  course: Course;
  look: Look;
  /** The files the course uses, by their name under /course-media/in-file/, each in base64 (in-file.ts). */
  media?: Record<string, FileEntry>;
};

/** Where a picture, recording or download will be once somebody adds the file. The checks list names each one. */
export const TO_ADD = "/course-media/to-add/";
export const isToAdd = (address: string) => address.startsWith(TO_ADD);

/** Words a new block starts with. A block that still shows them is reported as empty. */
export const STARTER = {
  summary: "Say in a sentence or two what this course helps a person do.",
  description: "Describe the course: who it is for and what it covers.",
  outcome: "Name one thing a person can do after this course.",
  paragraph: "Write your text here.",
  alt: "Describe what the photograph shows.",
  statement: "Write the one message to remember.",
  quote: "Write the quotation here.",
  who: "Who said it",
  lead: "A few words that lead in",
  note: "Write the note here.",
  item: "Write a point.",
  panelTitle: "Name this panel",
  tabLabel: "Tab name",
  stepTitle: "Name this step",
  body: "Write what a person reads when they open this.",
  front: "Front of the card",
  back: "Back of the card",
  columnHeading: "Column heading",
  setup: "Describe the situation in a sentence or two.",
  role: "Who is speaking",
  line: "Write what this person says.",
  question: "Write the question.",
  answer: "Write an answer a person could choose.",
  feedback: "Write what a person reads after choosing this answer.",
  right: "Write what a person reads after choosing the answer that fits.",
  wrong: "Write what a person reads after choosing another answer.",
  category: "Category name",
  card: "Write a card to sort.",
  done: "Write what a person reads when every card is sorted.",
  recordingTitle: "Name this recording",
  transcript: "Write the exact words spoken in the recording.",
  downloadTitle: "Name of the document",
  credit: "Write the credit line.",
  useStep: "Name the step of the analysis tool",
  useText: "Say what to do in the analysis tool.",
  linkLabel: "Name of the link",
  sourceTitle: "Name of the source",
  sourceNote: "Say what a person will find there.",
} as const;
const STARTERS = new Set<string>(Object.values(STARTER));
export const isStarter = (value: unknown) => typeof value === "string" && STARTERS.has(value.trim());

/** A reading pace for words spoken aloud, to estimate a recording that has not been made. */
const WORDS_A_SECOND = 2.5;
export const estimateSeconds = (transcript: string[]) =>
  Math.max(1, Math.round(transcript.filter(line => !isStarter(line)).join(" ").split(/\s+/).filter(Boolean).length / WORDS_A_SECOND));

const slug = (value: string) => value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

function nextKey(draft: Draft): string {
  let highest = 0;
  for (const lesson of draft.course.lessons) for (const entry of lesson.blocks) highest = Math.max(highest, Number(entry.key.slice(1)) || 0);
  return `b${highest + 1}`;
}

function lessonId(draft: Draft, title: string): string {
  const base = slug(title) || "lesson";
  const taken = new Set(draft.course.lessons.map(l => l.id));
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  return id;
}

/** A recording that is still to be made: its words come first, and the checks list names it until a file is chosen. */
export const plannedRecording = (title: string, name: string): Recording =>
  ({ title, src: `${TO_ADD}audio/${name}.mp3`, seconds: 1, transcript: [STARTER.transcript] });

/** A new block of each kind, with starter words, already fitting the format. `name` makes its file addresses unique. */
export function starterBlock(kind: Kind, name: string): Block {
  const panel = (extra: object) => ({ ...extra, body: STARTER.body });
  switch (kind) {
    case "text": return { kind, paragraphs: [STARTER.paragraph] };
    case "image": return { kind, photo: { base: `${TO_ADD}photos/${name}`, alt: STARTER.alt, width: 3840, height: 2560 } };
    case "statement": return { kind, text: STARTER.statement };
    case "quote": return { kind, text: STARTER.quote, who: STARTER.who };
    case "note": return { kind, lead: STARTER.lead, text: STARTER.note };
    case "numbered": return { kind, items: [STARTER.item, STARTER.item] };
    case "accordion": return { kind, items: [panel({ title: STARTER.panelTitle }), panel({ title: STARTER.panelTitle })] as { title: string; body: string }[] };
    case "tabs": return { kind, items: [panel({ label: STARTER.tabLabel }), panel({ label: STARTER.tabLabel })] };
    case "process": return { kind, steps: [panel({ title: STARTER.stepTitle }), panel({ title: STARTER.stepTitle })] };
    case "flashcards": return { kind, cards: [{ front: STARTER.front, back: STARTER.back }, { front: STARTER.front, back: STARTER.back }] };
    case "twoColumn": return { kind, columns: [{ heading: STARTER.columnHeading, text: STARTER.paragraph }, { heading: STARTER.columnHeading, text: STARTER.paragraph }] };
    case "scenario": return {
      kind, setup: STARTER.setup, lines: [{ cast: 1, role: STARTER.role, text: STARTER.line }], question: STARTER.question,
      options: [{ text: STARTER.answer, feedback: STARTER.feedback, best: true }, { text: STARTER.answer, feedback: STARTER.feedback }],
    };
    case "check": return { kind, question: STARTER.question, options: [{ text: STARTER.answer, correct: true }, { text: STARTER.answer }], right: STARTER.right, wrong: STARTER.wrong };
    case "sorting": return { kind, categories: [STARTER.category, STARTER.category], items: [{ text: STARTER.card, category: 0 }, { text: STARTER.card, category: 1 }], done: STARTER.done };
    case "continue": return { kind };
    case "recording": return { kind, recording: plannedRecording(STARTER.recordingTitle, name) };
    case "downloads": return { kind, items: [{ title: STARTER.downloadTitle, type: "PDF", pages: 1, href: `${TO_ADD}downloads/${name}.pdf` }] };
    case "credit": return { kind, parts: [{ text: STARTER.credit }] };
    case "useAtWork": return { kind, tool: "DHS Equity Analysis Toolkit", step: STARTER.useStep, href: "/equity-review/toolkit", toolStep: 1, text: STARTER.useText };
    default: return kind satisfies never;
  }
}

/** A new lesson. A spoken introduction is optional (owner decision), so a new lesson starts without one. */
function starterLesson(draft: Draft, title: string, section: string): DraftLesson {
  const id = lessonId(draft, title);
  return { id, title, minutes: 5, section, blocks: [{ key: nextKey(draft), background: "white", block: starterBlock("text", id) }] };
}

/** A course to start writing in: one section, one lesson, one text block. */
export function newCourse(title = "Untitled course"): Draft {
  const empty: Draft = { course: { title, summary: STARTER.summary, description: [STARTER.description], outcomes: [STARTER.outcome], sources: [], sections: ["Lessons"], lessons: [] } };
  empty.course.lessons.push(starterLesson(empty, "Lesson 1", "Lessons"));
  return empty;
}

/** The course as the format describes it: what the player, the export step and a saved file hold. */
export function toCourse(draft: Draft): Course {
  return { ...draft.course, lessons: draft.course.lessons.map(l => ({ ...l, blocks: l.blocks.map(b => b.block) })) };
}

/**
 * The course file for a draft. With `files`, the file holds every file the course uses, in base64, as the file a person
 * downloads does; files nothing uses are left out.
 */
export function toFile(draft: Draft, files?: Record<string, InFile>): CourseFile {
  const backgrounds: Record<string, Background[]> = {};
  for (const l of draft.course.lessons) if (l.blocks.some(b => b.background !== "white")) backgrounds[l.id] = l.blocks.map(b => b.background);
  const course = toCourse(draft);
  return { format: FILE_FORMAT, version: FILE_VERSION, course, look: { backgrounds }, ...(files ? { media: fileEntries(course, files) } : {}) };
}

const COURSE_FIELDS = new Set(["title", "shortTitle", "cover", "coverLayout", "summary", "description", "outcomes", "sources", "sections", "lessons"]);
/** A lesson's fields in the order the format lists them. */
const LESSON_FIELDS = ["id", "title", "minutes", "section", "introduction", "narration", "blocks"];
/** The part of a course file the general course format describes. Other parts are carried, not checked or edited. */
function knownFields(value: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(value).filter(([name]) => COURSE_FIELDS.has(name)));
}
/**
 * A course or lesson with a field the author has just added (a short title, a cover, a spoken introduction) placed
 * where the format lists it, after the fields that come before it, so a saved file reads in the expected order.
 * Other fields keep their places.
 */
function inPlace<T extends object>(before: T, after: T, order: string[] = [...COURSE_FIELDS]): T {
  const added = Object.keys(after).filter(name => !(name in before));
  if (!added.length) return after;
  const names = Object.keys(after).filter(name => !added.includes(name));
  for (const name of added) {
    const rank = order.indexOf(name);
    let at = 0;
    names.forEach((other, i) => { const r = order.indexOf(other); if (r >= 0 && r < rank) at = i + 1; });
    names.splice(at, 0, name);
  }
  return Object.fromEntries(names.map(name => [name, after[name as keyof T]])) as T;
}

/** The parts of an opened course that the builder carries without editing. */
export const carriedParts = (draft: Draft) => Object.keys(draft.course).filter(name => !COURSE_FIELDS.has(name));

/** What an author reads for a carried part: the Equity Analysis Toolkit's are named; any other by its name in the file. */
const CARRIED_NAME: Record<string, string> = {
  full: "the full analysis worksheet",
  scan: "the adapted scan worksheet",
  mapping: "the table that ties each step of the analysis tool to a lesson",
};
export const carriedName = (part: string) => CARRIED_NAME[part] ?? `“${part}”`;

/** The course without the parts the builder carries but does not edit, as a copy of it starts. */
export function withoutCarried(draft: Draft): Draft {
  const carried = new Set(carriedParts(draft));
  const course = Object.fromEntries(Object.entries(draft.course).filter(([name]) => !carried.has(name))) as DraftCourse;
  return { course };
}

/** An opened file: the draft, and the files it holds (version 2), by their name under /course-media/in-file/. */
export type Opened = { ok: true; draft: Draft; files: Record<string, InFile> } | { ok: false; problem: string };

/**
 * Open a saved file: one the builder wrote (version 1 or 2), or a course in the format on its own
 * (data/courses/*.json). A file a person opens must hold every file its course names, each of a kind a course can
 * hold. A course this browser keeps keeps its files in the store, so `kept` opens its file without asking for them.
 */
export function openFile(value: unknown, { kept = false }: { kept?: boolean } = {}): Opened {
  const file = readCourseFile(value);
  if (!file) return { ok: false, problem: "This file does not hold a course." };
  const source = file.course;
  if (file.filesProblem) return { ok: false, problem: file.filesProblem };
  const missing = kept ? "" : missingProblem(source, file.files);
  if (missing) return { ok: false, problem: `${missing} Download the course file again where it was written, and open that one.` };
  const checked = courseSchema.safeParse(knownFields(source));
  if (!checked.success) return { ok: false, problem: `This file does not fit the course format. ${sayIssue(checked.error.issues[0], source)}` };
  // Backgrounds the file gives in a shape the builder does not know are left out: the blocks start on white.
  const backgrounds = file.look.backgrounds;
  let count = 0;
  const original = structuredClone(source) as unknown as Course;
  const course: DraftCourse = {
    ...original,
    lessons: original.lessons.map(l => ({ ...l, blocks: l.blocks.map((block, i) => ({ key: `b${++count}`, background: backgrounds[l.id]?.[i] ?? "white", block })) })),
  };
  const draft: Draft = { course };
  if ("mapping" in source) draft.openedOrder = course.lessons.map(l => l.id);
  return { ok: true, draft, files: file.files };
}

/** Where a change is made. */
export type Target = { at: "course" } | { at: "lesson"; lesson: string } | { at: "block"; lesson: string; block: string };
export type Path = (string | number)[];

export type Action =
  /** Put a value at a path. `undefined` removes a part the format lets a course leave out. */
  | { type: "set"; target: Target; path: Path; value: unknown }
  | { type: "insert"; target: Target; path: Path; value: unknown; index?: number }
  | { type: "remove"; target: Target; path: Path; index: number }
  | { type: "move"; target: Target; path: Path; index: number; by: -1 | 1 }
  /** Mark an answer as the one that fits (`only`: the others are unmarked). */
  | { type: "mark"; target: Target; path: Path; index: number; flag: "correct" | "best"; on: boolean; only: boolean }
  | { type: "removeCategory"; target: Target; index: number }
  | { type: "addLesson"; title: string }
  | { type: "moveLesson"; lesson: string; by: -1 | 1 }
  | { type: "deleteLesson"; lesson: string }
  | { type: "addSection"; name: string }
  | { type: "renameSection"; index: number; name: string }
  | { type: "removeSection"; index: number }
  | { type: "addBlock"; lesson: string; index: number; kind: Kind }
  | { type: "moveBlock"; lesson: string; block: string; by: -1 | 1 }
  | { type: "duplicateBlock"; lesson: string; block: string }
  | { type: "deleteBlock"; lesson: string; block: string }
  | { type: "background"; lesson: string; block: string; value: Background }
  /** Choose the cover photograph, or take it away. Its description is edited with `set` at ["cover", "alt"]. */
  | { type: "cover"; photo: Cover | undefined }
  /**
   * Put a new file in place of one the course keeps inside itself, everywhere the course uses it. A photograph keeps
   * its description and focus, a recording its transcript, a document its shown name; their sizes, length and pages
   * are the new file's.
   */
  | { type: "replaceFile"; from: string; to: string; width?: number; height?: number; seconds?: number; pages?: number; document?: "Word" | "PDF" };

export type Applied = { draft: Draft; refused?: string };

const COURSE_EDITS = new Set(["title", "shortTitle", "cover", "coverLayout", "summary", "description", "outcomes", "sources"]);
const LESSON_EDITS = new Set(["title", "minutes", "section", "introduction", "narration"]);

function getIn(root: unknown, path: Path): unknown {
  return path.reduce<unknown>((at, step) => (at && typeof at === "object" ? (at as Record<string | number, unknown>)[step] : undefined), root);
}

/** A copy of `root` with `change` made to whatever is at `path`. */
function updateIn<T>(root: T, path: Path, change: (value: unknown) => unknown): T {
  if (!path.length) return change(root) as T;
  const [step, ...rest] = path;
  if (Array.isArray(root)) {
    const copy = [...root];
    copy[step as number] = updateIn(copy[step as number], rest, change);
    return copy as T;
  }
  const copy = { ...(root as Record<string, unknown>) };
  const next = updateIn(copy[step as string], rest, change);
  if (next === undefined) delete copy[step as string]; else copy[step as string] = next;
  return copy as T;
}

const swap = <T,>(list: T[], index: number, by: number): T[] | null => {
  const to = index + by;
  if (index < 0 || to < 0 || index >= list.length || to >= list.length) return null;
  const copy = [...list];
  [copy[index], copy[to]] = [copy[to], copy[index]];
  return copy;
};

/** Keep the length of a recording that has not been made in step with its words. */
function estimated(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(estimated);
  if (!value || typeof value !== "object") return value;
  const record = value as Record<string, unknown>;
  if (typeof record.src === "string" && isToAdd(record.src) && Array.isArray(record.transcript)) {
    const seconds = estimateSeconds(record.transcript as string[]);
    return seconds === record.seconds ? value : { ...record, seconds };
  }
  return value;
}

function onTarget(draft: Draft, target: Target, change: (root: unknown) => unknown): Draft | null {
  if (target.at === "course") return { ...draft, course: change(draft.course) as DraftCourse };
  const l = draft.course.lessons.findIndex(x => x.id === target.lesson);
  if (l < 0) return null;
  const lessons = [...draft.course.lessons];
  if (target.at === "lesson") {
    const next = { ...(change(lessons[l]) as DraftLesson) };
    if (next.introduction) next.introduction = estimated(next.introduction) as Recording;
    if (next.narration) next.narration = estimated(next.narration) as Recording;
    lessons[l] = inPlace(lessons[l], next, LESSON_FIELDS);
  } else {
    const b = lessons[l].blocks.findIndex(x => x.key === target.block);
    if (b < 0) return null;
    const blocks = [...lessons[l].blocks];
    const next = change(blocks[b].block) as Block;
    blocks[b] = { ...blocks[b], block: next.kind === "recording" ? { ...next, recording: estimated(next.recording) as Recording } : next };
    lessons[l] = { ...lessons[l], blocks };
  }
  return { ...draft, course: { ...draft.course, lessons } };
}

function allowed(target: Target, path: Path): boolean {
  if (!path.length) return false;
  if (target.at === "course") return COURSE_EDITS.has(String(path[0]));
  if (target.at === "lesson") return LESSON_EDITS.has(String(path[0]));
  return path[0] !== "kind";
}

function lessonsOf(draft: Draft, change: (lessons: DraftLesson[]) => DraftLesson[] | null): Draft | null {
  const lessons = change(draft.course.lessons);
  return lessons ? { ...draft, course: { ...draft.course, lessons } } : null;
}

function blocksOf(draft: Draft, lesson: string, change: (blocks: DraftBlock[], lesson: DraftLesson) => DraftBlock[] | null): Draft | null {
  return lessonsOf(draft, lessons => {
    const l = lessons.findIndex(x => x.id === lesson);
    if (l < 0) return null;
    const blocks = change(lessons[l].blocks, lessons[l]);
    if (!blocks) return null;
    const copy = [...lessons];
    copy[l] = { ...copy[l], blocks };
    return copy;
  });
}

function change(draft: Draft, action: Action): Draft | null | string {
  switch (action.type) {
    case "set": {
      if (!allowed(action.target, action.path)) return null;
      const next = onTarget(draft, action.target, root => updateIn(root, action.path, () => action.value));
      return next && action.target.at === "course" ? { ...next, course: inPlace(draft.course, next.course) } : next;
    }
    case "insert":
      if (!allowed(action.target, action.path)) return null;
      return onTarget(draft, action.target, root => updateIn(root, action.path, list => {
        const copy = Array.isArray(list) ? [...list] : [];
        copy.splice(action.index ?? copy.length, 0, action.value);
        return copy;
      }));
    case "remove":
      if (!allowed(action.target, action.path)) return null;
      return onTarget(draft, action.target, root => updateIn(root, action.path, list => (list as unknown[]).filter((_, i) => i !== action.index)));
    case "move":
      if (!allowed(action.target, action.path)) return null;
      return onTarget(draft, action.target, root => updateIn(root, action.path, list => swap(list as unknown[], action.index, action.by) ?? list));
    case "mark":
      if (!allowed(action.target, action.path)) return null;
      return onTarget(draft, action.target, root => updateIn(root, action.path, list => (list as Record<string, unknown>[]).map((option, i) => {
        const copy = { ...option };
        if (i === action.index) { if (action.on) copy[action.flag] = true; else delete copy[action.flag]; }
        else if (action.only && action.on) delete copy[action.flag];
        return copy;
      })));
    case "removeCategory":
      return onTarget(draft, action.target, root => {
        const block = root as Extract<Block, { kind: "sorting" }>;
        if (block.kind !== "sorting") return root;
        // Cards in the category that goes move to the first one that stays; the others keep their category.
        const moved = (category: number) => category === action.index ? 0 : category > action.index ? category - 1 : category;
        return { ...block, categories: block.categories.filter((_, i) => i !== action.index), items: block.items.map(item => ({ ...item, category: moved(item.category) })) };
      });
    case "addLesson": {
      const last = draft.course.lessons.at(-1);
      const title = action.title.trim();
      if (!title) return "A lesson needs a title.";
      return lessonsOf(draft, lessons => [...lessons, starterLesson(draft, title, last?.section ?? draft.course.sections[0])]);
    }
    case "moveLesson":
      return lessonsOf(draft, lessons => swap(lessons, lessons.findIndex(l => l.id === action.lesson), action.by));
    case "deleteLesson":
      if (draft.course.lessons.length === 1) return "A course needs at least one lesson, so the last one stays.";
      return lessonsOf(draft, lessons => lessons.filter(l => l.id !== action.lesson));
    case "addSection": {
      const name = action.name.trim();
      if (!name) return "A section needs a name.";
      if (draft.course.sections.includes(name)) return "There is already a section with that name.";
      return { ...draft, course: { ...draft.course, sections: [...draft.course.sections, name] } };
    }
    case "renameSection": {
      const old = draft.course.sections[action.index];
      const name = action.name;
      if (old === undefined) return null;
      if (!name.trim()) return "A section needs a name.";
      if (draft.course.sections.some((s, i) => i !== action.index && s === name)) return "There is already a section with that name.";
      return { ...draft, course: { ...draft.course, sections: draft.course.sections.map((s, i) => i === action.index ? name : s), lessons: draft.course.lessons.map(l => l.section === old ? { ...l, section: name } : l) } };
    }
    case "removeSection": {
      const old = draft.course.sections[action.index];
      if (old === undefined) return null;
      if (draft.course.sections.length === 1) return "A course needs at least one section, so the last one stays.";
      const sections = draft.course.sections.filter((_, i) => i !== action.index);
      return { ...draft, course: { ...draft.course, sections, lessons: draft.course.lessons.map(l => l.section === old ? { ...l, section: sections[0] } : l) } };
    }
    case "addBlock":
      return blocksOf(draft, action.lesson, (blocks, lesson) => {
        const key = nextKey(draft);
        const copy = [...blocks];
        copy.splice(Math.max(0, Math.min(action.index, blocks.length)), 0, { key, background: "white", block: starterBlock(action.kind, `${lesson.id}-${key}`) });
        return copy;
      });
    case "moveBlock":
      return blocksOf(draft, action.lesson, blocks => swap(blocks, blocks.findIndex(b => b.key === action.block), action.by));
    case "duplicateBlock":
      return blocksOf(draft, action.lesson, blocks => {
        const at = blocks.findIndex(b => b.key === action.block);
        if (at < 0) return null;
        const copy = [...blocks];
        const key = nextKey(draft);
        const block = structuredClone(blocks[at].block);
        // A photograph is used once in a course, so the copy waits for one of its own. A recording still to be made gets its own address.
        if (block.kind === "image") block.photo = (starterBlock("image", `${action.lesson}-${key}`) as Extract<Block, { kind: "image" }>).photo;
        if (block.kind === "recording" && isToAdd(block.recording.src)) block.recording.src = `${TO_ADD}audio/${action.lesson}-${key}.mp3`;
        copy.splice(at + 1, 0, { ...blocks[at], key, block });
        return copy;
      });
    case "deleteBlock": {
      const lesson = draft.course.lessons.find(l => l.id === action.lesson);
      if (lesson?.blocks.length === 1) return "A lesson needs at least one block, so the last one stays.";
      return blocksOf(draft, action.lesson, blocks => blocks.filter(b => b.key !== action.block));
    }
    case "background":
      return blocksOf(draft, action.lesson, blocks => blocks.map(b => b.key === action.block ? { ...b, background: action.value } : b));
    case "cover": {
      if (!action.photo) { const { cover: _gone, ...rest } = draft.course; return { ...draft, course: rest }; }
      if (!photoSchema.safeParse(action.photo).success && !pictureSchema.safeParse(action.photo).success) return "That photograph needs an address on this site, a description, and its width and height.";
      return { ...draft, course: inPlace(draft.course, { ...draft.course, cover: action.photo }) };
    }
    case "replaceFile": {
      const { from, to } = action;
      let found = false;
      const swap = (value: unknown): unknown => {
        if (Array.isArray(value)) return value.map(swap);
        if (!value || typeof value !== "object") return value;
        const item = value as Record<string, unknown>;
        if (item.src === from && typeof item.width === "number") { found = true; return { ...item, src: to, width: action.width ?? item.width, height: action.height ?? item.height }; }
        if (item.src === from && Array.isArray(item.transcript)) { found = true; return { ...item, src: to, seconds: action.seconds ?? item.seconds }; }
        if (item.href === from && typeof item.pages === "number") { found = true; return { ...item, href: to, pages: action.pages ?? item.pages, type: action.document ?? item.type }; }
        return Object.fromEntries(Object.entries(item).map(([key, inner]) => [key, swap(inner)]));
      };
      const course = swap(draft.course) as DraftCourse;
      return found ? { ...draft, course: inPlace(draft.course, course) } : "Nothing in the course uses that file.";
    }
    default: return action satisfies never;
  }
}

/** A plain sentence for the first thing the format refused. */
function sayIssue(issue: z.core.$ZodIssue | undefined, course: unknown): string {
  if (!issue) return "";
  const at = getIn(course, issue.path as Path);
  if (issue.code === "too_small" && (issue as { origin?: string }).origin === "array") return `This needs at least ${(issue as { minimum?: number }).minimum}.`;
  if (issue.code === "too_small" && (issue as { origin?: string }).origin === "string") return "This part needs some words.";
  if (issue.code === "too_small" || (issue.code === "invalid_type" && typeof at === "number")) return "This needs a whole number above zero.";
  if (issue.code === "invalid_type" && at === undefined) return "This part cannot be left out.";
  if (issue.code === "invalid_format") return "Use an address on this site, starting with /, or a full address starting with https://.";
  if (issue.code === "custom") {
    if (/already used/.test(issue.message)) return "A photograph can be used once in a course, and that one is already in it.";
    if (/exactly one answer/.test(issue.message)) return "A question needs exactly one answer that fits.";
    if (/works best/.test(issue.message)) return "At least one answer needs to be marked as the one that works best.";
    return issue.message;
  }
  return "That does not fit the course format.";
}

/** Whether the working copy fits the course format, and the first reason when it does not. */
export function validate(draft: Draft): { ok: true } | { ok: false; problem: string } {
  const course = toCourse(draft);
  const result = courseSchema.safeParse(knownFields(course as unknown as Record<string, unknown>));
  return result.success ? { ok: true } : { ok: false, problem: sayIssue(result.error.issues[0], course) };
}

/** Make a change, if the course still fits the format afterwards. Otherwise the course is unchanged and `refused` says why. */
export function apply(draft: Draft, action: Action): Applied {
  const next = change(draft, action);
  if (typeof next === "string") return { draft, refused: next };
  if (!next) return { draft, refused: "That change could not be made." };
  const checked = validate(next);
  return checked.ok ? { draft: next } : { draft, refused: `${checked.problem} Nothing was changed.` };
}
