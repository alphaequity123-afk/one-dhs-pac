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
 * course and saving it again changes nothing. See docs/COURSE-BUILDER-REFERENCE.md.
 */
import { z } from "zod";
import { countedPhoto, course as courseSchema, photo as photoSchema, schemaFor, toolkitParts, picture as pictureSchema, pictureAddress, type Block, type Course, type Cover, type DocumentType, type Lesson, type Recording } from "@/lib/courses/schema";
import { fileEntries, missingProblem, usedNames, type FileEntry, type InFile } from "./in-file";
import { FILE_FORMAT, FILE_VERSION, readCourseFile, type Background, type Look } from "./look";
import { copyNote, NOTE_LIMIT, readNotes, readReview, writeNotes, type Note, type Notes, type Review } from "./notes";

export { BACKGROUNDS, FILE_FORMAT, type Background } from "./look";
export type { Note, Notes, Review } from "./notes";
export type Kind = Block["kind"];

/**
 * A block in the working copy: `key` names it while the builder is open and is never saved. Its background and its
 * notes for authors travel with it; neither is part of the course.
 */
export type DraftBlock = { key: string; background: Background; block: Block; notes?: Note[] };
/** A lesson in the working copy, with its notes for authors beside it. toCourse() leaves the notes out. */
export type DraftLesson = Omit<Lesson, "blocks"> & { blocks: DraftBlock[]; notes?: Note[] };
export type DraftCourse = Omit<Course, "lessons"> & { lessons: DraftLesson[] };
export type Draft = {
  course: DraftCourse;
  /** The lessons' order when a course with a step-to-lesson table was opened, to notice when that table needs review. */
  openedOrder?: string[];
  /** A copy sent for review: its words stay as they are, and notes can be added (notes.ts). */
  review?: Review;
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
  /** Notes for authors, lesson by lesson and in step with each lesson's blocks (notes.ts). Never part of the course. */
  notes?: Notes;
  /** Present in a copy made for review (notes.ts). */
  review?: Review;
};

/** The kinds of document whose length is counted in pages. Another kind shows its size. */
export const PAGED = new Set<DocumentType>(["Word", "PDF"]);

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
  caption: "Say what this shows.",
  columnName: "Column name",
  cell: "Write what goes here.",
  chartLabel: "Label",
  date: "When it happened",
  eventTitle: "Name this event",
  part: "Name this part",
  says: "Write what this person says to you.",
  choice: "Write something a person could say back.",
  response: "Write how the conversation goes after this choice.",
  closing: "Write the closing message for this path.",
  // Words the starting patterns begin with (patterns.ts).
  opening: "Say what this lesson is about, and why it matters in a person's work.",
  lessonOutcome: "Name one thing a person can do after this lesson.",
  step: "Write a step a person can take.",
  workText: "Describe a situation at work where a person could use this lesson.",
} as const;
const STARTERS = new Set<string>(Object.values(STARTER));
export const isStarter = (value: unknown) => typeof value === "string" && STARTERS.has(value.trim());

/** A reading pace for words spoken aloud, to estimate a recording that has not been made. */
const WORDS_A_SECOND = 2.5;
export const estimateSeconds = (transcript: string[]) =>
  Math.max(1, Math.round(transcript.filter(line => !isStarter(line)).join(" ").split(/\s+/).filter(Boolean).length / WORDS_A_SECOND));

const slug = (value: string) => value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

/** New keys for blocks, after the highest the working copy has. */
function newKeys(draft: Draft, count: number): string[] {
  let highest = 0;
  for (const lesson of draft.course.lessons) for (const entry of lesson.blocks) highest = Math.max(highest, Number(entry.key.slice(1)) || 0);
  return Array.from({ length: count }, (_, i) => `b${highest + 1 + i}`);
}
const nextKey = (draft: Draft) => newKeys(draft, 1)[0];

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

/** A photograph still to be chosen, at an address of its own. */
const waitingPhoto = (name: string) => ({ base: `${TO_ADD}photos/${name}`, alt: STARTER.alt, width: 3840, height: 2560 });

/** A new block of each kind, with starter words, already fitting the format. `name` makes its file addresses unique. */
export function starterBlock(kind: Kind, name: string): Block {
  const panel = (extra: object) => ({ ...extra, body: STARTER.body });
  switch (kind) {
    case "text": return { kind, paragraphs: [STARTER.paragraph] };
    case "image": return { kind, photo: waitingPhoto(name) };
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
    case "bulleted": return { kind, items: [STARTER.item, STARTER.item] };
    case "table": return { kind, caption: STARTER.caption, columns: [STARTER.columnName, STARTER.columnName], rows: [[STARTER.cell, STARTER.cell], [STARTER.cell, STARTER.cell]] };
    case "barChart": case "lineChart": return { kind, caption: STARTER.caption, values: [{ label: STARTER.chartLabel, value: 10 }, { label: STARTER.chartLabel, value: 20 }] };
    case "wholePicture": return { kind, photo: waitingPhoto(name) };
    case "pictureBeside": return { kind, paragraphs: [STARTER.paragraph], photo: waitingPhoto(name) };
    case "timeline": return { kind, events: [{ date: STARTER.date, title: STARTER.eventTitle, body: STARTER.body }, { date: STARTER.date, title: STARTER.eventTitle, body: STARTER.body }] };
    case "divider": return { kind };
    case "conversation": return { kind, steps: [{ id: "s1", role: STARTER.role, says: STARTER.says, choices: [
      { text: STARTER.choice, response: STARTER.response, end: STARTER.closing }, { text: STARTER.choice, response: STARTER.response, end: STARTER.closing }] }] };
    default: return kind satisfies never;
  }
}

/**
 * Kinds whose parts carry over from one to another: Panels, Tabs and Steps; Text, Numbered list and Bulleted list
 * (paragraphs and points); Key message, Quotation and Note; Picture, whole and Picture beside words; Bar chart and
 * Line chart. A block changes only within its own family (`changeKind`).
 */
const FAMILIES: Kind[][] = [
  ["accordion", "tabs", "process"], ["text", "numbered", "bulleted"], ["statement", "quote", "note"], ["wholePicture", "pictureBeside"], ["barChart", "lineChart"],
];
export const changesFor = (kind: Kind): Kind[] => FAMILIES.find(family => family.includes(kind))?.filter(other => other !== kind) ?? [];

type Panel = { label?: string; title?: string; body: string };
const panelsOf = (block: Block): Panel[] | undefined =>
  block.kind === "accordion" || block.kind === "tabs" ? block.items : block.kind === "process" ? block.steps : undefined;
const common = (block: Block) => {
  const { heading, intro } = block as { heading?: string; intro?: string };
  return { ...(heading !== undefined ? { heading } : {}), ...(intro !== undefined ? { intro } : {}) };
};

/** What a block becomes as another kind of its family, and the words that will not carry over and the parts that start new. */
export function changeKind(block: Block, kind: Kind): { block: Block; lost: string[]; added: string[] } | undefined {
  if (!changesFor(block.kind).includes(kind)) return undefined;
  const lost: string[] = [], added: string[] = [];
  const panels = panelsOf(block);
  if (panels) {
    const name = block.kind === "tabs" ? "Tab" : block.kind === "process" ? "Step" : "Panel";
    if (kind === "accordion") {
      const items = panels.map((panel, i) => {
        const title = panel.label ?? panel.title ?? `${name} ${i + 1}`;
        if (panel.label && panel.title && panel.title !== panel.label) lost.push(`The heading inside ${name.toLowerCase()} ${i + 1}: “${panel.title}”`);
        return { title, body: panel.body };
      });
      return { block: { kind, ...common(block), items }, lost, added };
    }
    // To Tabs or Steps: a panel's heading becomes the name on its button. Tabs and Steps have the same parts.
    const items: Panel[] = block.kind === "accordion" ? panels.map(panel => ({ label: panel.title!, body: panel.body })) : panels.map(panel => ({ ...panel }));
    if (items.length < 2) {
      items.push(kind === "tabs" ? { label: STARTER.tabLabel, body: STARTER.body } : { title: STARTER.stepTitle, body: STARTER.body });
      added.push(kind === "tabs" ? "A second tab, with starter words to replace" : "A second step, with starter words to replace");
    }
    return { block: kind === "tabs" ? { kind, ...common(block), items } : { kind: "process", ...common(block), steps: items }, lost, added };
  }
  if (block.kind === "text" && (kind === "numbered" || kind === "bulleted")) {
    if (block.level === 3 && block.heading) lost.push("The smaller heading size: the heading becomes a main heading");
    const items = [...block.paragraphs];
    if (!items.length) { items.push(STARTER.item); added.push("A point, with starter words to replace"); }
    return { block: { kind, ...common(block), items }, lost, added };
  }
  if ((block.kind === "numbered" || block.kind === "bulleted") && kind === "text") return { block: { kind, ...common(block), paragraphs: [...block.items] }, lost, added };
  if ((block.kind === "numbered" || block.kind === "bulleted") && (kind === "numbered" || kind === "bulleted")) return { block: { kind, ...common(block), items: [...block.items] }, lost, added };
  if (block.kind === "barChart" || block.kind === "lineChart") {
    const { kind: _kind, ...parts } = structuredClone(block);
    return { block: { kind: kind as "barChart" | "lineChart", ...parts }, lost, added };
  }
  if (block.kind === "wholePicture" || block.kind === "pictureBeside") {
    const words = { ...(block.caption !== undefined ? { caption: block.caption } : {}), ...(block.credit !== undefined ? { credit: block.credit } : {}) };
    if (kind === "pictureBeside") {
      added.push("A paragraph beside the picture, with starter words to replace");
      return { block: { kind, paragraphs: [STARTER.paragraph], photo: structuredClone(block.photo), ...words }, lost, added };
    }
    if (block.kind === "pictureBeside") {
      if (block.heading) lost.push(`The heading: “${block.heading}”`);
      block.paragraphs.forEach((paragraph, i) => lost.push(`Paragraph ${i + 1}: “${paragraph}”`));
    }
    return { block: { kind: "wholePicture", photo: structuredClone(block.photo), ...words }, lost, added };
  }
  if (block.kind === "statement" || block.kind === "quote" || block.kind === "note") {
    if (block.kind === "quote") lost.push(`Who said it: “${block.who}”`);
    if (block.kind === "note") lost.push(`The lead-in: “${block.lead}”`);
    if (kind === "quote") { added.push("Who said it, with starter words to replace"); return { block: { kind, text: block.text, who: STARTER.who }, lost, added }; }
    if (kind === "note") { added.push("A lead-in, with starter words to replace"); return { block: { kind, lead: STARTER.lead, text: block.text }, lost, added }; }
    return { block: { kind: "statement", text: block.text }, lost, added };
  }
  return undefined;
}
const convertBlock = (block: Block, kind: Kind): Block | undefined => changeKind(block, kind)?.block;

/**
 * A block placed somewhere new, with addresses of its own for files still to add. `copy`: a copy of a block that is
 * still in the course, so a block with a photograph (Photograph, Picture, whole, Picture beside words) waits for a
 * photograph of its own, with a new description (a photograph is used once in a course). Otherwise a photograph still
 * to add keeps the description it came with.
 */
function placed(block: Block, name: string, copy: boolean): Block {
  const next = structuredClone(block);
  const photo = countedPhoto(next);
  if (photo && (next.kind === "image" || next.kind === "wholePicture" || next.kind === "pictureBeside")) {
    const waiting = waitingPhoto(name);
    if (copy) next.photo = waiting;
    else if (isToAdd(pictureAddress(photo))) next.photo = { ...waiting, alt: photo.alt };
  }
  if (next.kind === "recording" && isToAdd(next.recording.src)) next.recording.src = `${TO_ADD}audio/${name}.mp3`;
  return next;
}
/** A recording of a lesson copied to a new lesson: one still to be made gets its own address. */
const placedRecording = (item: Recording | undefined, name: string): Recording | undefined =>
  item && isToAdd(item.src) ? { ...item, src: `${TO_ADD}audio/${name}.mp3` } : item;

/**
 * A new lesson. A spoken introduction is optional (owner decision), so a new lesson starts without one. It starts with
 * one text block, or with the blocks a starting pattern or pasted text gives (patterns.ts, paste.ts).
 */
function starterLesson(draft: Draft, title: string, section: string, blocks?: Block[]): DraftLesson {
  const id = lessonId(draft, title);
  const given = blocks?.length ? blocks : [starterBlock("text", id)];
  const keys = newKeys(draft, given.length);
  return { id, title, minutes: 5, section, blocks: given.map((block, i) => ({ key: keys[i], background: "white", block: placed(block, `${id}-${keys[i]}`, false) })) };
}

/** A course to start writing in: one section, one lesson, one text block. */
export function newCourse(title = "Untitled course"): Draft {
  const empty: Draft = { course: { title, summary: STARTER.summary, description: [STARTER.description], outcomes: [STARTER.outcome], sources: [], sections: ["Lessons"], lessons: [] } };
  empty.course.lessons.push(starterLesson(empty, "Lesson 1", "Lessons"));
  return empty;
}

/** The course as the format describes it: what the player, the export step and a saved file hold. Notes for authors are left out. */
export function toCourse(draft: Draft): Course {
  return { ...draft.course, lessons: draft.course.lessons.map(({ notes: _notes, ...l }) => ({ ...l, blocks: l.blocks.map(b => b.block) })) };
}

/**
 * The course file for a draft. With `files`, the file holds every file the course uses, in base64, as the file a person
 * downloads does; files nothing uses are left out.
 */
export function toFile(draft: Draft, files?: Record<string, InFile>): CourseFile {
  const backgrounds: Record<string, Background[]> = {};
  for (const l of draft.course.lessons) if (l.blocks.some(b => b.background !== "white")) backgrounds[l.id] = l.blocks.map(b => b.background);
  const course = toCourse(draft);
  const notes = writeNotes(draft.course.lessons);
  return {
    format: FILE_FORMAT, version: FILE_VERSION, course, look: { backgrounds }, ...(notes ? { notes } : {}), ...(draft.review ? { review: draft.review } : {}),
    ...(files ? { media: fileEntries(course, files) } : {}),
  };
}

export const COURSE_FIELDS = new Set(["title", "shortTitle", "cover", "coverLayout", "application", "summary", "description", "outcomes", "sources", "sections", "lessons"]);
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

/**
 * The course as the preview is given it: the fields the format describes, and the Equity Analysis Toolkit's three
 * parts only when they have the Toolkit's own form. Any other part at the top of a course file is carried and saved,
 * and is never handed to the page that draws the course: a file from someone else is drawn only from parts that
 * have been checked.
 */
export function forPreview<T extends object>(course: T): T {
  const { full, scan, mapping } = course as Record<string, unknown>;
  const toolkit = toolkitParts.safeParse({ full, scan, mapping });
  return { ...knownFields(course as Record<string, unknown>), ...(toolkit.success ? toolkit.data : {}) } as T;
}

/** The course without the parts the builder carries but does not edit, as a copy of it starts. */
export function withoutCarried(draft: Draft): Draft {
  const carried = new Set(carriedParts(draft));
  const course = Object.fromEntries(Object.entries(draft.course).filter(([name]) => !carried.has(name))) as DraftCourse;
  return { course };
}

/** An opened file: the draft, and the files it holds (version 2), by their name under /course-media/in-file/. */
export type Opened = { ok: true; draft: Draft; files: Record<string, InFile>; absent: string[] } | { ok: false; problem: string };

/**
 * Open a saved file: one the builder wrote (version 1 or 2), or a course in the format on its own
 * (data/courses/*.json). A file a person opens must hold every file its course names, each of a kind a course can
 * hold. A course this browser keeps keeps its files in the store, so `kept` opens its file without asking for them.
 */
export function openFile(value: unknown, { kept = false }: { kept?: boolean } = {}): Opened {
  const file = readCourseFile(value);
  if (!file) return { ok: false, problem: "This file does not hold a course." };
  if (file.newer) return { ok: false, problem: `This course file was written by a newer Course Builder than this one (the file is of form ${file.newer}; this Course Builder reads up to form ${FILE_VERSION}). Opening it here could leave parts of the course out, so it is not opened. Install the current Course Builder, then open the file again. The file itself is not changed.` };
  const source = file.course;
  if (file.filesProblem) return { ok: false, problem: file.filesProblem };
  const missing = kept ? "" : missingProblem(source, file.files, file.absent);
  if (missing) return { ok: false, problem: `${missing} Download the course file again where it was written, and open that one.` };
  const checked = courseSchema.safeParse(knownFields(source));
  if (!checked.success) return { ok: false, problem: `This file does not fit the course format. ${sayIssue(checked.error.issues[0], source)}` };
  // Backgrounds the file gives in a shape the builder does not know are left out: the blocks start on white.
  const backgrounds = file.look.backgrounds;
  let count = 0;
  const original = structuredClone(source) as unknown as Course;
  // Notes for authors are kept beside the course, only in a file the builder wrote.
  const wrapper = file.wrapped ? value as { notes?: unknown; review?: unknown } : {};
  const notes = readNotes(wrapper.notes, original.lessons);
  const withNotes = <T extends object>(item: T, list: Note[] | undefined): T => list?.length ? { ...item, notes: list } : item;
  const course: DraftCourse = {
    ...original,
    lessons: original.lessons.map(l => withNotes({
      ...l,
      blocks: l.blocks.map((block, i) => withNotes({ key: `b${++count}`, background: backgrounds[l.id]?.[i] ?? "white", block } as DraftBlock, notes.get(l.id)?.blocks[i])),
    } as DraftLesson, notes.get(l.id)?.lesson)),
  };
  const draft: Draft = { course };
  if ("mapping" in source) draft.openedOrder = course.lessons.map(l => l.id);
  const review = readReview(wrapper.review);
  if (review) draft.review = review;
  // Files the course names that this file does not hold: kept in this browser already, or written as absent.
  return { ok: true, draft, files: file.files, absent: usedNames(source).filter(name => !(name in file.files)) };
}

/** Where a change is made. */
export type Target = { at: "course" } | { at: "lesson"; lesson: string } | { at: "block"; lesson: string; block: string };
export type Path = (string | number)[];

/** A note placed on a lesson, or on one of its blocks. */
export type NotePlace = { lesson: string; block?: string; note: Note };

export type Action =
  /** Put a value at a path. `undefined` removes a part the format lets a course leave out. */
  | { type: "set"; target: Target; path: Path; value: unknown }
  | { type: "insert"; target: Target; path: Path; value: unknown; index?: number }
  | { type: "remove"; target: Target; path: Path; index: number }
  | { type: "move"; target: Target; path: Path; index: number; by: -1 | 1 }
  /** Mark an answer as the one that fits (`only`: the others are unmarked). */
  | { type: "mark"; target: Target; path: Path; index: number; flag: "correct" | "best"; on: boolean; only: boolean }
  | { type: "removeCategory"; target: Target; index: number }
  /**
   * Add a lesson: at the end, or at `index` of the lessons; in `section`, or the section of the lesson before it. It
   * starts with one text block, or with `blocks` (a starting pattern, or pasted text).
   */
  | { type: "addLesson"; title: string; index?: number; section?: string; blocks?: Block[] }
  /** A copy of a lesson, directly below it, titled "<title> (copy)". */
  | { type: "duplicateLesson"; lesson: string }
  /** One place up or down. A lesson at the edge of its section moves past the section's heading, into the next section. */
  | { type: "moveLesson"; lesson: string; by: -1 | 1 }
  /** Put a lesson at `index` of the other lessons, in `section`. Without `index`, at the nearer end of that section. */
  | { type: "placeLesson"; lesson: string; section: string; index?: number }
  | { type: "deleteLesson"; lesson: string }
  /**
   * A new section starting at lesson `at`: that lesson and the rest of its section move into it. At the end of the
   * course (`at` is the number of lessons), the section starts with a new lesson titled `lesson`.
   */
  | { type: "addSection"; name: string; at: number; lesson?: string }
  | { type: "renameSection"; index: number; name: string }
  /** A section and its lessons move together, one place up or down. */
  | { type: "moveSection"; index: number; by: -1 | 1 }
  /** Its lessons join the section before it (or, for the first section, the one after it). */
  | { type: "removeSection"; index: number }
  | { type: "addBlock"; lesson: string; index: number; kind: Kind }
  /** Blocks made from pasted text (paste.ts), put in at `index` as one step. */
  | { type: "insertBlocks"; lesson: string; index: number; blocks: Block[] }
  | { type: "moveBlock"; lesson: string; block: string; by: -1 | 1 }
  | { type: "duplicateBlock"; lesson: string; block: string }
  | { type: "deleteBlock"; lesson: string; block: string }
  | { type: "background"; lesson: string; block: string; value: Background }
  /** Change a block into another kind whose parts carry over (kinds.ts, kindsFor). */
  | { type: "changeKind"; lesson: string; block: string; kind: Kind }
  /** Several blocks of one lesson at once. `index` is a place among the blocks of `to` that are not moving. */
  | { type: "moveBlocks"; lesson: string; blocks: string[]; to: string; index: number }
  | { type: "backgroundBlocks"; lesson: string; blocks: string[]; value: Background }
  | { type: "duplicateBlocks"; lesson: string; blocks: string[] }
  | { type: "deleteBlocks"; lesson: string; blocks: string[] }
  /** Several changes as one step, such as Replace all, or pasted lines made into items. `name` says what it was. */
  | { type: "batch"; name: string; actions: Action[] }
  /** Choose the cover photograph, or take it away. Its description is edited with `set` at ["cover", "alt"]. */
  | { type: "cover"; photo: Cover | undefined }
  /**
   * Put a new file in place of one the course keeps inside itself, everywhere the course uses it. A photograph keeps
   * its description and focus, a recording its transcript, a document its shown name; their sizes, length and pages
   * are the new file's.
   */
  | { type: "replaceFile"; from: string; to: string; width?: number; height?: number; seconds?: number; pages?: number; bytes?: number; document?: DocumentType }
  /** Notes for authors (notes.ts). These are the only changes a copy for review takes. */
  /** `brought`: notes from a returned copy, kept as they were written, whatever their length. */
  | { type: "addNotes"; notes: NotePlace[]; brought?: boolean }
  | { type: "resolveNote"; id: string; resolved: boolean }
  | { type: "removeNote"; id: string }
  /** The name a reviewer chooses to show on their notes. */
  | { type: "reviewName"; name: string };

export type Applied = { draft: Draft; refused?: string };

const COURSE_EDITS = new Set(["title", "shortTitle", "cover", "coverLayout", "application", "summary", "description", "outcomes", "sources"]);
const LESSON_EDITS = new Set(["title", "minutes", "section", "introduction", "narration"]);
/** The changes a copy for review takes: its words stay as they are. */
const NOTE_ACTIONS = new Set<Action["type"]>(["addNotes", "resolveNote", "removeNote", "reviewName"]);
export const isNoteAction = (action: Action) => NOTE_ACTIONS.has(action.type);
export const REVIEW_REFUSAL = "This is a copy for review, so its words stay as they are. Add a note for the authors instead.";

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

/** A copy of a block for the same course: a key of its own, a photograph of its own to come, and its notes copied. */
function copyOf(entry: DraftBlock, key: string, name: string): DraftBlock {
  const { notes, ...rest } = entry;
  return { ...rest, key, block: placed(entry.block, name, true), ...(notes?.length ? { notes: notes.map(item => copyNote(item, key)) } : {}) };
}

/** Where each section's lessons are in the course, and what breaks the rule that keeps them together, in order. */
export type OutlineProblem = { kind: "empty" | "apart" | "order"; section: string; lessons: number[]; after?: string };

/**
 * The rule the outline keeps: each section has at least one lesson, a section's lessons are next to each other, and
 * the sections come in the order the course lists them, which is the order the player shows them in.
 */
export function outlineProblems(course: { sections: string[]; lessons: { section: string }[] }): OutlineProblem[] {
  const problems: OutlineProblem[] = [];
  const numbers = (name: string) => course.lessons.flatMap((lesson, i) => lesson.section === name ? [i + 1] : []);
  let last = 0;
  course.sections.forEach((name, s) => {
    const at = numbers(name);
    if (!at.length) { problems.push({ kind: "empty", section: name, lessons: [] }); return; }
    if (at.at(-1)! - at[0] + 1 !== at.length) problems.push({ kind: "apart", section: name, lessons: at });
    else if (at[0] < last) problems.push({ kind: "order", section: name, lessons: at, after: course.sections[s - 1] });
    last = Math.max(last, at.at(-1)!);
  });
  return problems;
}

/** "lessons 1, 2 and 5" */
const lessonList = (numbers: number[]) => numbers.length === 1 ? `lesson ${numbers[0]}` : `lessons ${numbers.slice(0, -1).join(", ")} and ${numbers.at(-1)}`;

/** What an author reads about a problem in the outline of a course that was opened that way (checks.ts). */
export function sayOutline(problem: OutlineProblem): string {
  if (problem.kind === "empty") return `The section “${problem.section}” has no lessons. Remove it, or move a lesson into it.`;
  if (problem.kind === "apart") return `The lessons of “${problem.section}” are not together in the outline (${lessonList(problem.lessons)}). Move them next to each other: the learner's menu shows a section's lessons together.`;
  return `“${problem.section}” comes after “${problem.after}” in the list of sections, and its lessons come before. Move the section, or its lessons, so the two orders match.`;
}

/** The lesson at a place among the others, with its section, once `lesson` is taken out. */
function placeIn(lessons: DraftLesson[], lesson: DraftLesson, index: number, section: string): DraftLesson[] {
  const others = lessons.filter(item => item.id !== lesson.id);
  const at = Math.max(0, Math.min(index, others.length));
  return [...others.slice(0, at), { ...lesson, section }, ...others.slice(at)];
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
      return onTarget(draft, action.target, root => updateIn(root, action.path, list => Array.isArray(list) ? list.filter((_, i) => i !== action.index) : list));
    case "move":
      if (!allowed(action.target, action.path)) return null;
      return onTarget(draft, action.target, root => updateIn(root, action.path, list => Array.isArray(list) ? swap(list, action.index, action.by) ?? list : list));
    case "mark":
      if (!allowed(action.target, action.path)) return null;
      // A part that is not a list is left as it is.
      return onTarget(draft, action.target, root => updateIn(root, action.path, list => !Array.isArray(list) ? list : (list as Record<string, unknown>[]).map((option, i) => {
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
      const lessons = draft.course.lessons;
      const title = action.title.trim();
      if (!title) return "A lesson needs a title.";
      if (action.blocks && !action.blocks.length) return "A lesson needs at least one block.";
      const index = Math.max(0, Math.min(action.index ?? lessons.length, lessons.length));
      const section = action.section ?? lessons[index - 1]?.section ?? lessons[index]?.section ?? draft.course.sections[0];
      if (!draft.course.sections.includes(section)) return null;
      const lesson = starterLesson(draft, title, section, action.blocks);
      return lessonsOf(draft, list => [...list.slice(0, index), lesson, ...list.slice(index)]);
    }
    case "duplicateLesson": {
      const at = draft.course.lessons.findIndex(l => l.id === action.lesson);
      if (at < 0) return null;
      const original = draft.course.lessons[at];
      const title = `${original.title} (copy)`;
      const id = lessonId(draft, title);
      const keys = newKeys(draft, original.blocks.length);
      const { notes, ...rest } = original;
      const copy: DraftLesson = {
        ...rest, id, title,
        ...(original.introduction ? { introduction: placedRecording(original.introduction, `${id}-introduction`) } : {}),
        ...(original.narration ? { narration: placedRecording(original.narration, `${id}-narration`) } : {}),
        blocks: original.blocks.map((entry, i) => copyOf(entry, keys[i], `${id}-${keys[i]}`)),
        ...(notes?.length ? { notes: notes.map(item => copyNote(item, id)) } : {}),
      };
      return lessonsOf(draft, list => [...list.slice(0, at + 1), copy, ...list.slice(at + 1)]);
    }
    case "moveLesson": {
      const lessons = draft.course.lessons;
      const i = lessons.findIndex(l => l.id === action.lesson);
      if (i < 0) return null;
      const me = lessons[i];
      const neighbour = lessons[i + action.by];
      if (neighbour && neighbour.section === me.section) return lessonsOf(draft, list => swap(list, i, action.by));
      // At the edge of its section: past the section's heading, into the section before or after it.
      const s = draft.course.sections.indexOf(me.section);
      const into = draft.course.sections[s + action.by];
      if (s < 0 || into === undefined) return neighbour ? lessonsOf(draft, list => swap(list, i, action.by)) : null;
      return lessonsOf(draft, list => list.map(l => l.id === me.id ? { ...l, section: into } : l));
    }
    case "placeLesson": {
      const lessons = draft.course.lessons;
      const lesson = lessons.find(l => l.id === action.lesson);
      const s = draft.course.sections.indexOf(action.section);
      if (!lesson || s < 0) return null;
      let index = action.index;
      if (index === undefined) {
        // The nearer end of the section: its end when it comes before the lesson's own section, its start otherwise.
        const own = draft.course.sections.indexOf(lesson.section);
        const others = lessons.filter(l => l.id !== lesson.id);
        const rank = (l: DraftLesson) => draft.course.sections.indexOf(l.section);
        index = others.filter(l => s < own || s === own ? rank(l) <= s && (s !== own || lessons.indexOf(l) < lessons.indexOf(lesson)) : rank(l) < s).length;
        if (s === own) return null;
      }
      return lessonsOf(draft, list => placeIn(list, lesson, index, action.section));
    }
    case "deleteLesson":
      if (draft.course.lessons.length === 1) return "A course needs at least one lesson, so the last one stays.";
      return lessonsOf(draft, lessons => lessons.filter(l => l.id !== action.lesson));
    case "addSection": {
      const name = action.name.trim();
      if (!name) return "A section needs a name.";
      if (draft.course.sections.includes(name)) return "There is already a section with that name.";
      const lessons = draft.course.lessons;
      if (action.at >= lessons.length) {
        const title = action.lesson?.trim();
        if (!title) return "A new section at the end starts with a lesson: give the lesson a title.";
        const withSection: Draft = { ...draft, course: { ...draft.course, sections: [...draft.course.sections, name] } };
        return lessonsOf(withSection, list => [...list, starterLesson(withSection, title, name)]);
      }
      const from = lessons[action.at];
      if (!from) return null;
      const s = draft.course.sections.indexOf(from.section);
      const sections = [...draft.course.sections.slice(0, s + 1), name, ...draft.course.sections.slice(s + 1)];
      let inSection = true;
      const moved = lessons.map((l, i) => {
        if (i < action.at) return l;
        inSection = inSection && l.section === from.section;
        return inSection ? { ...l, section: name } : l;
      });
      return { ...draft, course: { ...draft.course, sections, lessons: moved } };
    }
    case "renameSection": {
      const old = draft.course.sections[action.index];
      const name = action.name;
      if (old === undefined) return null;
      if (!name.trim()) return "A section needs a name.";
      if (draft.course.sections.some((s, i) => i !== action.index && s === name)) return "There is already a section with that name.";
      return { ...draft, course: { ...draft.course, sections: draft.course.sections.map((s, i) => i === action.index ? name : s), lessons: draft.course.lessons.map(l => l.section === old ? { ...l, section: name } : l) } };
    }
    case "moveSection": {
      const sections = swap(draft.course.sections, action.index, action.by);
      if (!sections) return null;
      // A section's lessons go with it: the lessons are put in the order of the sections, each keeping its place in its own.
      const rank = (l: DraftLesson) => sections.indexOf(l.section);
      const lessons = draft.course.lessons.map((l, i) => ({ l, i })).sort((a, b) => rank(a.l) - rank(b.l) || a.i - b.i).map(x => x.l);
      return { ...draft, course: { ...draft.course, sections, lessons } };
    }
    case "removeSection": {
      const old = draft.course.sections[action.index];
      if (old === undefined) return null;
      if (draft.course.sections.length === 1) return "A course needs at least one section, so the last one stays.";
      const sections = draft.course.sections.filter((_, i) => i !== action.index);
      const into = sections[Math.max(0, action.index - 1)];
      return { ...draft, course: { ...draft.course, sections, lessons: draft.course.lessons.map(l => l.section === old ? { ...l, section: into } : l) } };
    }
    case "addBlock":
      return blocksOf(draft, action.lesson, (blocks, lesson) => {
        const key = nextKey(draft);
        const copy = [...blocks];
        copy.splice(Math.max(0, Math.min(action.index, blocks.length)), 0, { key, background: "white", block: starterBlock(action.kind, `${lesson.id}-${key}`) });
        return copy;
      });
    case "insertBlocks":
      if (!action.blocks.length) return "There is nothing to add.";
      return blocksOf(draft, action.lesson, (blocks, lesson) => {
        const keys = newKeys(draft, action.blocks.length);
        const made = action.blocks.map((block, i) => ({ key: keys[i], background: "white" as Background, block: placed(block, `${lesson.id}-${keys[i]}`, false) }));
        const at = Math.max(0, Math.min(action.index, blocks.length));
        return [...blocks.slice(0, at), ...made, ...blocks.slice(at)];
      });
    case "moveBlock":
      return blocksOf(draft, action.lesson, blocks => swap(blocks, blocks.findIndex(b => b.key === action.block), action.by));
    case "duplicateBlock":
      return blocksOf(draft, action.lesson, blocks => {
        const at = blocks.findIndex(b => b.key === action.block);
        if (at < 0) return null;
        const key = nextKey(draft);
        return [...blocks.slice(0, at + 1), copyOf(blocks[at], key, `${action.lesson}-${key}`), ...blocks.slice(at + 1)];
      });
    case "deleteBlock": {
      const lesson = draft.course.lessons.find(l => l.id === action.lesson);
      if (lesson?.blocks.length === 1) return "A lesson needs at least one block, so the last one stays.";
      return blocksOf(draft, action.lesson, blocks => blocks.filter(b => b.key !== action.block));
    }
    case "background":
      return blocksOf(draft, action.lesson, blocks => blocks.map(b => b.key === action.block ? { ...b, background: action.value } : b));
    case "changeKind":
      return blocksOf(draft, action.lesson, blocks => {
        const at = blocks.findIndex(b => b.key === action.block);
        if (at < 0) return null;
        const next = convertBlock(blocks[at].block, action.kind);
        if (!next) return null;
        const copy = [...blocks];
        copy[at] = { ...blocks[at], block: next };
        return copy;
      });
    case "moveBlocks": {
      const from = draft.course.lessons.find(l => l.id === action.lesson);
      const to = draft.course.lessons.find(l => l.id === action.to);
      if (!from || !to) return null;
      const chosen = new Set(action.blocks);
      const moving = from.blocks.filter(b => chosen.has(b.key));
      if (!moving.length || moving.length !== chosen.size) return null;
      if (moving.length === from.blocks.length && from.id !== to.id) return "A lesson needs at least one block, so at least one stays where it is.";
      return lessonsOf(draft, lessons => lessons.map(l => {
        if (l.id !== from.id && l.id !== to.id) return l;
        const staying = l.blocks.filter(b => !chosen.has(b.key));
        if (l.id !== to.id) return { ...l, blocks: staying };
        const at = Math.max(0, Math.min(action.index, staying.length));
        return { ...l, blocks: [...staying.slice(0, at), ...moving, ...staying.slice(at)] };
      }));
    }
    case "backgroundBlocks": {
      const chosen = new Set(action.blocks);
      return blocksOf(draft, action.lesson, blocks => blocks.some(b => chosen.has(b.key)) ? blocks.map(b => chosen.has(b.key) ? { ...b, background: action.value } : b) : null);
    }
    case "duplicateBlocks": {
      const chosen = new Set(action.blocks);
      return blocksOf(draft, action.lesson, blocks => {
        const count = blocks.filter(b => chosen.has(b.key)).length;
        if (!count) return null;
        const keys = newKeys(draft, count);
        let n = 0;
        // Each copy comes directly after the block it copies.
        return blocks.flatMap(b => chosen.has(b.key) ? [b, copyOf(b, keys[n], `${action.lesson}-${keys[n++]}`)] : [b]);
      });
    }
    case "deleteBlocks": {
      const chosen = new Set(action.blocks);
      const lesson = draft.course.lessons.find(l => l.id === action.lesson);
      if (lesson && lesson.blocks.every(b => chosen.has(b.key))) return "A lesson needs at least one block, so they cannot all be deleted.";
      return blocksOf(draft, action.lesson, blocks => blocks.some(b => chosen.has(b.key)) ? blocks.filter(b => !chosen.has(b.key)) : null);
    }
    case "batch": {
      let next: Draft = draft;
      for (const step of action.actions) {
        const made = change(next, step);
        if (made === null || typeof made === "string") return made;
        next = made;
      }
      return action.actions.length ? next : null;
    }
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
        if (item.href === from && typeof item.title === "string" && typeof item.type === "string") {
          // A document: its kind, pages and size are the new file's. Pages are kept only for kinds of file that have them.
          found = true;
          const type = action.document ?? item.type;
          const { pages: _pages, bytes: _bytes, ...rest } = item;
          const pages = PAGED.has(type as DocumentType) ? action.pages ?? (type === item.type ? item.pages : undefined) : undefined;
          const bytes = action.bytes ?? (item.href === to ? item.bytes : undefined);
          return { ...rest, href: to, type, ...(pages !== undefined ? { pages } : {}), ...(bytes !== undefined ? { bytes } : {}) };
        }
        // Notes for authors are words, not files.
        return Object.fromEntries(Object.entries(item).map(([key, inner]) => [key, key === "notes" ? inner : swap(inner)]));
      };
      const course = swap(draft.course) as DraftCourse;
      return found ? { ...draft, course: inPlace(draft.course, course) } : "Nothing in the course uses that file.";
    }
    case "addNotes": {
      if (!action.notes.length) return null;
      if (action.notes.some(item => !item.note.text.trim())) return "A note needs some words.";
      const long = action.brought ? undefined : action.notes.find(item => [...item.note.text.trim()].length > NOTE_LIMIT);
      if (long) return `A note can be up to ${NOTE_LIMIT.toLocaleString("en-US")} characters, and this one has ${[...long.note.text.trim()].length.toLocaleString("en-US")}. Split it into two notes.`;
      let lessons = draft.course.lessons;
      for (const { lesson, block, note } of action.notes) {
        const l = lessons.findIndex(x => x.id === lesson);
        if (l < 0) return null;
        const copy = [...lessons];
        const b = block ? copy[l].blocks.findIndex(x => x.key === block) : -1;
        if (b >= 0) {
          const blocks = [...copy[l].blocks];
          blocks[b] = { ...blocks[b], notes: [...(blocks[b].notes ?? []), note] };
          copy[l] = { ...copy[l], blocks };
        } else copy[l] = { ...copy[l], notes: [...(copy[l].notes ?? []), note] };
        lessons = copy;
      }
      return { ...draft, course: { ...draft.course, lessons } };
    }
    case "resolveNote": case "removeNote": {
      let found = false;
      const edit = (list: Note[] | undefined): Note[] | undefined => {
        if (!list?.some(item => item.id === action.id)) return list;
        found = true;
        const next = action.type === "removeNote" ? list.filter(item => item.id !== action.id)
          : list.map(item => item.id !== action.id ? item : action.resolved ? { ...item, resolved: true } : (({ resolved: _r, ...rest }) => rest)(item));
        return next.length ? next : undefined;
      };
      const tidy = <T extends { notes?: Note[] }>(item: T): T => {
        const notes = edit(item.notes);
        if (notes === item.notes) return item;
        const { notes: _old, ...rest } = item;
        return (notes ? { ...rest, notes } : rest) as T;
      };
      const lessons = draft.course.lessons.map(l => tidy({ ...l, blocks: l.blocks.map(tidy) }));
      return found ? { ...draft, course: { ...draft.course, lessons } } : null;
    }
    case "reviewName": {
      if (!draft.review) return null;
      const name = action.name.trim().slice(0, 80);
      const { name: _old, ...rest } = draft.review;
      return { ...draft, review: name ? { ...rest, name } : rest };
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

/**
 * The course as both packages carry it, checked against the format the command line checks it against (schemaFor):
 * the Equity Analysis Toolkit's for a course that carries its worksheets, the general one for any other. Parts the
 * builder carries that neither format knows cannot go into a package, so they are named.
 */
export function forPackages(draft: Draft): { ok: true; course: Course } | { ok: false; problem: string } {
  const course = toCourse(draft);
  const result = schemaFor(course).safeParse(course);
  if (result.success) return { ok: true, course: result.data };
  const issue = result.error.issues[0];
  if (issue?.code === "unrecognized_keys" && !issue.path.length) {
    const parts = (issue as { keys: string[] }).keys.map(carriedName);
    return { ok: false, problem: `This course carries ${parts.length === 1 ? "a part" : "parts"} a package cannot hold: ${parts.join(", ")}. Make a copy of the course, which leaves ${parts.length === 1 ? "it" : "them"} out, and publish the copy.` };
  }
  return { ok: false, problem: `${carriedParts(draft).length ? "A part the builder carries without editing does not fit the format. " : ""}${sayIssue(issue, course)}` };
}

/** Why a change that would break the outline's rule is refused. */
function sayRefusedOutline(problem: OutlineProblem): string {
  if (problem.kind === "empty") return `That would leave the section “${problem.section}” without a lesson. Remove the section first, or move another lesson into it.`;
  return `That would split the lessons of “${problem.section}”. Each section keeps its lessons together, in the order of the sections.`;
}

/**
 * Make a change, if the course still fits the format afterwards. Otherwise the course is unchanged and `refused` says
 * why. A change keeps the outline's rule (each section's lessons together, in section order, none empty) when the
 * course kept it before; a course opened without it is named in the checks list and can be put right step by step.
 * A copy for review takes notes only.
 */
export function apply(draft: Draft, action: Action): Applied {
  if (draft.review && !isNoteAction(action)) return { draft, refused: REVIEW_REFUSAL };
  const next = change(draft, action);
  if (typeof next === "string") return { draft, refused: next };
  if (!next) return { draft, refused: "That change could not be made." };
  const checked = validate(next);
  if (!checked.ok) return { draft, refused: `${checked.problem} Nothing was changed.` };
  if (!outlineProblems(draft.course).length) {
    const [problem] = outlineProblems(next.course);
    if (problem) return { draft, refused: sayRefusedOutline(problem) };
  }
  return { draft: next };
}
