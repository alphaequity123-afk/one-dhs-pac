/**
 * The Slide builder's working copy of a slide course, and every change the owner can make to it
 * (docs/SLIDE-BUILDER.md).
 *
 * The working copy is the course itself, in the format of lib/slides/schema.ts. Every change goes through `apply`,
 * which makes the change on a copy and keeps it only when the course still fits the format. So whatever the editor
 * shows can always be saved, published and played. A change that would break the format comes back refused, with a
 * plain message, and the course is left as it was.
 *
 * Only the slide a change touches is copied; the rest of the course is shared with the state before it. That keeps
 * 200 steps of Undo small even for a long course.
 *
 * `record`, `undo`, `redo` and `seal` keep the history: the last 200 changes, each with its label. Typing in one field
 * is one change: changes that carry the same `merge` key, one after another, replace each other in the history.
 *
 * Imports here are relative, so scripts can load this file with Node as it is.
 */
import { APPLICATIONS, type Application } from "./applications.ts";
import { DOCUMENT_NAMES, KIND_NAMES, MEDIA_KIND_NAMES, QUESTION_KIND_NAMES, VALUE_KIND_NAMES, withKind, WORDS } from "./builder-words.ts";
import { captionsFromScript, readVtt, splitSentences, srtToVtt, writeVtt, type Cue } from "./captions.ts";
import { DESIGNS, openPicturePlace, type DesignId, type Placeholder, type PlaceholderRole } from "./designs.ts";
import { BUILT_IN_VALUES, collectIds, newId } from "./ids.ts";
import { parseMarks, valueMarks, writeMarks } from "./inline.ts";
import type { ValueNames } from "./restyle.ts";
import { LOOK_ID, MIN_BUTTON_UNITS, STAGE, TEXT_UNITS, type SlideBackground, BACKGROUND } from "./look.ts";
import { openSlideFile } from "./migrate.ts";
import { automaticOrder, type MediaLookup } from "./reading-order.ts";
import { downloadName, startOf, testsOf, valueByName, valueName, valueUses, type Branch, type Match, type Scalar } from "./rules.ts";
import {
  checkSlideCourse, checkSlideFile, FORMAT, VERSION, PARAGRAPH_STYLES,
  type Action, type ActionRule, type Look, type MediaItem, type Narration, type Panel, type Paragraph, type Question, type Section,
  type Slide, type SlideCourse, type SlideCourseFile, type SlideObject, type Test, type Value,
} from "./schema.ts";

export const HISTORY_LIMIT = 200;

export type Box = { x: number; y: number; w: number; h: number };
/** What the Objects tab adds: the plain kinds, a button that hands over a document, then each kind of practice question. Videos come later. */
export const QUESTION_KINDS = ["choose-one", "true-false", "choose-all", "sort"] as const;
export type QuestionKind = (typeof QUESTION_KINDS)[number];
export const ADD_KINDS = ["text", "picture", "shape", "button", "download", "cards", "title", ...QUESTION_KINDS] as const;
export type AddKind = (typeof ADD_KINDS)[number];
/** What each kind of new object is called in the Objects tab's Add list. */
export const addKindName = (kind: AddKind): string => (kind === "download" ? WORDS.objects.download : kind in QUESTION_KIND_NAMES ? QUESTION_KIND_NAMES[kind as QuestionKind] : KIND_NAMES[kind as keyof typeof KIND_NAMES]);
/** The one action a button's simple field sets: show a panel on this slide, or go to a slide. */
export type SimpleAction = { do: "show-panel"; panel: string } | { do: "go-to"; slide: string };
export type ParagraphStyle = (typeof PARAGRAPH_STYLES)[number];

/** Fields the Properties panel and the Objects list change. `null` removes an optional field. */
export type ObjectPatch = {
  name?: string;
  locked?: boolean;
  skip?: boolean;
  startHidden?: boolean;
  size?: "body" | "large" | number | null;
  align?: "start" | "center" | null;
  /** The rows of a text or a shape with a line between them, the number the first numbered row carries, and open boxes to tick. */
  ruled?: boolean;
  start?: number | null;
  marks?: "box" | null;
  shape?: "rectangle" | "rounded" | "circle" | "line" | "arrow";
  fill?: string | null;
  outline?: string | null;
  /** How a shape's outline, a line or an arrow is drawn: its thickness in units, dashed or not, and which way an arrow points. */
  stroke?: number | null;
  dashed?: boolean;
  direction?: "right" | "left" | "up" | "down" | null;
  description?: string | null;
  media?: string;
  fit?: "fill" | "fit";
  focus?: string | null;
  alt?: string | null;
  decorative?: boolean;
  label?: string;
  style?: "primary" | "secondary";
  prompt?: string | null;
  /** Appears at sentence n of the slide's narration; null shows it from the start. */
  cue?: number | null;
};

/** One change to a button's rules: what the actions editor in the Properties tab sends. */
export type RuleEdit =
  | { op: "add-rule"; action: Action }
  | { op: "remove-rule"; rule: number }
  | { op: "add-action"; rule: number; branch: Branch; action: Action }
  | { op: "set-action"; rule: number; branch: Branch; index: number; action: Action }
  | { op: "move-action"; rule: number; branch: Branch; index: number; by: -1 | 1 }
  | { op: "remove-action"; rule: number; branch: Branch; index: number }
  | { op: "match"; rule: number; match: Match; test?: Test }
  | { op: "add-test"; rule: number; test: Test }
  | { op: "set-test"; rule: number; index: number; test: Test }
  | { op: "remove-test"; rule: number; index: number };

/** One change to a practice question. There are no points, tries or pass marks to set. */
export type QuestionEdit =
  | { op: "prompt"; text: string }
  | { op: "type"; type: "choose-one" | "choose-all" }
  | { op: "shuffle"; on: boolean }
  | { op: "say-how-many"; on: boolean }
  | { op: "add-choice" }
  | { op: "choice"; choice: string; text?: string; feedback?: string; fits?: boolean }
  | { op: "move-choice"; choice: string; by: -1 | 1 }
  | { op: "remove-choice"; choice: string }
  | { op: "add-group" }
  | { op: "group"; group: string; name: string }
  | { op: "remove-group"; group: string }
  | { op: "add-item" }
  | { op: "item"; item: string; text?: string; group?: string; feedback?: string | null }
  | { op: "move-item"; item: string; by: -1 | 1 }
  | { op: "remove-item"; item: string };

export type Change =
  | { do: "course-details"; title?: string; summary?: string; slug?: string; coverAlt?: string | null; application?: Application }
  | { do: "add-section"; after?: string; title?: string }
  | { do: "rename-section"; section: string; title: string }
  | { do: "move-section"; section: string; by: -1 | 1 }
  | { do: "delete-section"; section: string }
  | { do: "add-slide"; design: DesignId; after?: string; section?: string }
  | { do: "rename-slide"; slide: string; title: string }
  | { do: "duplicate-slides"; slides: string[] }
  | { do: "move-slides"; slides: string[]; by: -1 | 1 }
  | { do: "move-slides-to-section"; slides: string[]; section: string }
  | { do: "change-design"; slides: string[]; design: DesignId }
  | { do: "reset-design"; slide: string }
  | { do: "set-background"; slide: string; background: SlideBackground }
  | { do: "delete-slides"; slides: string[] }
  | { do: "add-object"; slide: string; panel?: string; kind: AddKind; media?: string; box?: Box }
  | { do: "place"; slide: string; boxes: Record<string, Box> }
  | { do: "nudge"; slide: string; objects: string[]; dx: number; dy: number }
  | { do: "resize-by"; slide: string; objects: string[]; dw: number; dh: number }
  | { do: "delete-objects"; slide: string; objects: string[] }
  | { do: "duplicate-objects"; slide: string; objects: string[] }
  | { do: "restack"; slide: string; object: string; to: "forward" | "back" }
  | { do: "edit-object"; slide: string; object: string; patch: ObjectPatch }
  /** All the words of a text or of a shape, a line for each paragraph or list row. A shape given none has no words. */
  | { do: "set-words"; slide: string; object: string; text: string }
  /** How the lines of a text or of a shape are drawn: every line, or the one at `line`. */
  | { do: "line-style"; slide: string; object: string; style: ParagraphStyle; line?: number }
  /**
   * A picture file put on a slide in one step: kept in the course media, and drawn in place of the picture `object`, or
   * else as a new picture, in the place the slide's design keeps for one while that is open.
   */
  | { do: "use-picture"; slide: string; item: Omit<MediaItem, "id">; object?: string; panel?: string }
  /** A document of the author's own: kept in the course, listed for learners under More, and handed over by a new button. */
  | { do: "use-document"; slide: string; item: Omit<MediaItem, "id">; panel?: string }
  | { do: "button-action"; slide: string; object: string; action: SimpleAction | null }
  | { do: "rules"; slide: string; object: string; edit: RuleEdit }
  | { do: "add-value"; type: Value["type"]; name?: string }
  | { do: "edit-value"; value: string; name?: string; start?: Scalar }
  | { do: "remove-value"; value: string }
  | { do: "set-extra"; slide: string; extra: boolean }
  | { do: "narration"; slide: string; panel?: string; script?: string; media?: string | null; note?: string | null; captionsChecked?: boolean }
  | { do: "remove-narration"; slide: string; panel?: string }
  | { do: "captions-from-script"; slide: string; panel?: string }
  | { do: "import-captions"; slide: string; panel?: string; text: string }
  | { do: "edit-cue"; slide: string; panel?: string; index: number; start?: number; end?: number; text?: string }
  | { do: "question"; slide: string; object: string; edit: QuestionEdit }
  | { do: "add-card"; slide: string; object: string }
  | { do: "edit-card"; slide: string; object: string; card: string; front?: string; back?: string }
  | { do: "move-card"; slide: string; object: string; card: string; by: -1 | 1 }
  | { do: "remove-card"; slide: string; object: string; card: string }
  | { do: "add-look"; slide: string; object: string }
  | { do: "edit-look"; slide: string; object: string; look: string; name?: string; label?: string; text?: string; media?: string; alt?: string | null }
  | { do: "remove-look"; slide: string; object: string; look: string }
  | { do: "add-panel"; slide: string; kind: "panel" | "dialog" }
  | { do: "edit-panel"; slide: string; panel: string; name?: string; heading?: string; kind?: "panel" | "dialog"; area?: Box }
  | { do: "delete-panel"; slide: string; panel: string }
  | { do: "panel-opened-by"; slide: string; panel: string; button: string | "new" | null }
  | { do: "reading-move"; slide: string; object: string; by: -1 | 1 }
  | { do: "reading-automatic"; slide: string }
  | { do: "add-media"; item: Omit<MediaItem, "id"> }
  | { do: "edit-media"; media: string; alt?: string | null; decorative?: boolean; title?: string | null; transcript?: string | null; captions?: string | null }
  | { do: "remove-media"; media: string }
  | { do: "replace-course"; course: SlideCourse };

export type Applied =
  | { ok: true; course: SlideCourse; label: string; select?: string[]; created?: string }
  | { ok: false; problem: string };

export type ApplyOptions = {
  /** Ids used before in this session, beside those in the course, so none is given out twice. */
  used?: Set<string>;
  /** A random source for new ids (tests make it repeatable). */
  random?: (limit: number) => number;
  /**
   * The highest `nextNumber` the course has had while open. Undo, Redo and opening a course file bring back an earlier
   * course with its earlier `nextNumber`; new slides still take numbers from here, so no number is handed out twice.
   */
  nextNumber?: number;
};

// ---------------------------------------------------------------------------------------------------------------
// Making and opening courses

const slugOf = (title: string) => {
  const slug = title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
  return slug.length >= 3 ? slug : "slide-course";
};

/** A new course: one section with a title slide that shows the course's title. */
export function newCourse(title: string = WORDS.starter.courseTitle, options: ApplyOptions = {}): SlideCourse {
  const used = options.used ?? new Set<string>();
  const fresh = () => { const id = newId(used, options.random); used.add(id); return id; };
  const course: SlideCourse = {
    id: fresh(), slug: slugOf(title), title, summary: WORDS.starter.summary, language: "en", look: LOOK_ID, resume: "offer",
    nextNumber: 1, values: [], sections: [], downloads: [], media: [],
  };
  const slide = makeSlide(course, "title", fresh);
  slide.title = title;
  course.sections.push({ id: fresh(), title: WORDS.starter.section, slides: [slide] });
  return course;
}

/** The course as a file. */
export const toFile = (course: SlideCourse): SlideCourseFile => ({ format: FORMAT, version: VERSION, course });

/**
 * The course file's text, written the same way every time: fields in the format's own order, two-space indents and
 * a closing newline. Downloading, opening and downloading again gives the same bytes.
 */
export function fileText(course: SlideCourse): string {
  const checked = checkSlideFile(toFile(course));
  return `${JSON.stringify(checked.ok ? checked.file : toFile(course), null, 2)}\n`;
}

/** A course file's text or value, upgraded and checked. */
export function openCourse(value: unknown): { ok: true; course: SlideCourse; upgradedFrom?: number } | { ok: false; problems: string[] } {
  let parsed = value;
  if (typeof value === "string") {
    try { parsed = JSON.parse(value); } catch { return { ok: false, problems: [WORDS.list.unreadable] }; }
  }
  const opened = openSlideFile(parsed);
  if (!opened.ok) return opened;
  return opened.upgradedFrom ? { ok: true, course: opened.file.course, upgradedFrom: opened.upgradedFrom } : { ok: true, course: opened.file.course };
}

/** Every id the course holds. */
export const courseIds = (course: SlideCourse) => new Set(collectIds(course).map(entry => entry.id));

// ---------------------------------------------------------------------------------------------------------------
// History

export type Step = { course: SlideCourse; label: string };
export type History = { course: SlideCourse; past: Step[]; future: Step[]; merge?: string };

export const startHistory = (course: SlideCourse): History => ({ course, past: [], future: [] });

/** Keeps a change. A change with the same `merge` key as the one before it replaces it: one field's typing is one step. */
export function record(history: History, course: SlideCourse, label: string, merge?: string): History {
  if (merge && history.merge === merge && history.past.length) {
    const before = history.past[history.past.length - 1];
    return { course, past: [...history.past.slice(0, -1), { course: before.course, label }], future: [], merge };
  }
  const past = [...history.past, { course: history.course, label }];
  return { course, past: past.slice(Math.max(0, past.length - HISTORY_LIMIT)), future: [], merge };
}

/** Ends the run of typing in a field, so the next change is a step of its own. */
export const seal = (history: History): History => (history.merge ? { ...history, merge: undefined } : history);

export function undo(history: History): { history: History; label: string } | null {
  const last = history.past[history.past.length - 1];
  if (!last) return null;
  return { label: last.label, history: { course: last.course, past: history.past.slice(0, -1), future: [{ course: history.course, label: last.label }, ...history.future] } };
}

export function redo(history: History): { history: History; label: string } | null {
  const next = history.future[0];
  if (!next) return null;
  return { label: next.label, history: { course: next.course, past: [...history.past, { course: history.course, label: next.label }], future: history.future.slice(1) } };
}

// ---------------------------------------------------------------------------------------------------------------
// Finding things

export type Found = { section: Section; s: number; slide: Slide; l: number };

export function findSlide(course: SlideCourse, id: string): Found | undefined {
  for (let s = 0; s < course.sections.length; s++) {
    const l = course.sections[s].slides.findIndex(slide => slide.id === id);
    if (l >= 0) return { section: course.sections[s], s, slide: course.sections[s].slides[l], l };
  }
  return undefined;
}

export const allSlides = (course: SlideCourse) => course.sections.flatMap(section => section.slides);

/** Where an object sits on a slide: its list (the base or a panel's), its place in it, and its panel. */
export function locate(slide: Slide, objectId: string): { list: SlideObject[]; index: number; object: SlideObject; panel: Panel | null } | undefined {
  const index = slide.objects.findIndex(object => object.id === objectId);
  if (index >= 0) return { list: slide.objects, index, object: slide.objects[index], panel: null };
  for (const panel of slide.panels) {
    const at = panel.objects.findIndex(object => object.id === objectId);
    if (at >= 0) return { list: panel.objects, index: at, object: panel.objects[at], panel };
  }
  return undefined;
}

/** The area an object must stay inside: the stage, or its panel's area. */
export const areaOf = (panel: Panel | null): Box => (panel ? panel.area : { x: 0, y: 0, w: STAGE.width, h: STAGE.height });

const mediaLookup = (course: SlideCourse): MediaLookup => {
  const items = new Map(course.media.map(item => [item.id, item]));
  return id => items.get(id);
};

/** How many slides use a media item, as a picture, a look's picture, a recording, captions, or a file a button hands over. */
export function mediaUse(course: SlideCourse, mediaId: string): number {
  const ids = [mediaId, ...course.downloads.filter(entry => entry.media === mediaId).map(entry => entry.id)];
  return allSlides(course).filter(slide => ids.some(id => namedOn(slide).has(id))).length;
}

/** The ids a slide's parts name. Found once for each state of a slide: a change to a slide is made on a copy of it. */
const NAMED = new WeakMap<Slide, Set<string>>();
function namedOn(slide: Slide): Set<string> {
  let named = NAMED.get(slide);
  if (!named) {
    const text = JSON.stringify({ objects: slide.objects, panels: slide.panels, narration: slide.narration });
    NAMED.set(slide, named = new Set(Array.from(text.matchAll(/"([a-z][a-z0-9]{7,15})"/g), match => match[1])));
  }
  return named;
}

// ---------------------------------------------------------------------------------------------------------------
// Checking a box

/** Why a box cannot be used for an object, in words, or null when it fits. */
export function boxProblem(object: SlideObject, box: Box, panel: Panel | null): string | null {
  const area = areaOf(panel);
  const where = panel ? WORDS.refused.inPanel(panel.name) : WORDS.refused.onSlide;
  if (![box.x, box.y, box.w, box.h].every(Number.isInteger)) return `${WORDS.refused.whole} ${WORDS.refused.nothing}`;
  if (box.w < 1 || box.h < 1) return `${WORDS.refused.tooSmall} ${WORDS.refused.nothing}`;
  if (object.kind === "button" && box.h < MIN_BUTTON_UNITS) return WORDS.refused.button(MIN_BUTTON_UNITS);
  if (box.w > area.w) return WORDS.refused.wide(WORDS.properties.width, area.w, where);
  if (box.h > area.h) return WORDS.refused.wide(WORDS.properties.height, area.h, where);
  if (box.x < area.x || box.x + box.w > area.x + area.w) return WORDS.refused.across(WORDS.properties.x, area.x, area.x + area.w - box.w, where);
  if (box.y < area.y || box.y + box.h > area.y + area.h) return WORDS.refused.across(WORDS.properties.y, area.y, area.y + area.h - box.h, where);
  return null;
}

// ---------------------------------------------------------------------------------------------------------------
// The change function

class Refused extends Error {}
function refuse(message: string): never { throw new Refused(message); }

/**
 * Makes one change on a copy of the course and returns the new course, or a plain message saying why the change was
 * not made. The course passed in is never changed.
 */
export function apply(course: SlideCourse, change: Change, options: ApplyOptions = {}): Applied {
  // The ids in use are gathered only when a change needs a new one.
  let used: Set<string> | undefined;
  const fresh = () => {
    used ??= new Set<string>([...(options.used ?? []), ...courseIds(course)]);
    const id = newId(used, options.random);
    used.add(id);
    options.used?.add(id);
    return id;
  };
  const floor = options.nextNumber ?? 0;
  const raised = (entry: SlideCourse) => (floor > entry.nextNumber ? { ...entry, nextNumber: floor } : entry);
  let result: { course: SlideCourse; label: string; select?: string[]; created?: string };
  try {
    result = change.do === "replace-course" ? { course: raised(change.course), label: WORDS.done.replaced } : make(raised(course), change, fresh);
  } catch (error) {
    if (error instanceof Refused) return { ok: false, problem: error.message };
    throw error;
  }
  const checked = checkSlideCourse(result.course);
  if (!checked.ok) return { ok: false, problem: WORDS.refused.general(checked.problems[0]) };
  return { ok: true, ...result };
}

type Made = { course: SlideCourse; label: string; select?: string[]; created?: string };

/** A shallow copy of the course whose sections and slide lists can be changed without touching the original. */
function copyCourse(course: SlideCourse): SlideCourse {
  return { ...course, sections: course.sections.map(section => ({ ...section, slides: [...section.slides] })) };
}

/** Changes one slide: `edit` gets a deep copy to change in place, and returns the label. */
function onSlide(course: SlideCourse, slideId: string, edit: (slide: Slide, next: SlideCourse) => string | { label: string; select?: string[]; created?: string }): Made {
  const found = findSlide(course, slideId) ?? refuse(WORDS.refused.notFound);
  const next = copyCourse(course);
  const slide = structuredClone(found.slide);
  next.sections[found.s].slides[found.l] = slide;
  const outcome = edit(slide, next);
  keepReadingOrder(slide, mediaLookup(next));
  return typeof outcome === "string" ? { course: next, label: outcome } : { course: next, ...outcome };
}

/** Keeps an author's own reading order complete after a change: gone objects leave it, new ones join where they fall. */
export function keepReadingOrder(slide: Slide, media?: MediaLookup): void {
  if (!slide.readingOrder) return;
  const automatic = automaticOrder(slide, media);
  const reached = new Set(automatic);
  const order = slide.readingOrder.filter((id, i, all) => reached.has(id) && all.indexOf(id) === i);
  automatic.forEach((id, i) => {
    if (order.includes(id)) return;
    const before = automatic.slice(0, i).reverse().find(other => order.includes(other));
    order.splice(before ? order.indexOf(before) + 1 : 0, 0, id);
  });
  slide.readingOrder = order;
}

const words = (text: string | undefined, fallback?: string) => {
  if (text === undefined) return fallback;
  if (!/\S/.test(text)) refuse(WORDS.refused.words);
  return text;
};

/** A new slide of a design, with its title and its text placeholders. */
function makeSlide(course: SlideCourse, design: DesignId, fresh: () => string): Slide {
  const number = course.nextNumber;
  course.nextNumber = number + 1;
  const slide: Slide = { id: fresh(), number, title: WORDS.starter.slide, design, background: DESIGNS[design].background, objects: [], panels: [] };
  for (const placeholder of DESIGNS[design].placeholders) {
    const object = placeholderObject(design, placeholder.role, fresh);
    if (object) slide.objects.push(object);
  }
  return slide;
}

/** The object that fills a design's placeholder, when it can be made without the owner's choice (titles, words and questions). */
function placeholderObject(design: DesignId, role: PlaceholderRole, fresh: () => string): SlideObject | null {
  const placeholder = DESIGNS[design].placeholders.find(entry => entry.role === role);
  if (!placeholder) return null;
  const base = { id: fresh(), name: placeholder.name, role, box: { ...placeholder.box } };
  if (placeholder.kind === "title") return { kind: "title", ...base };
  if (placeholder.kind === "question") return { kind: "question", ...base, question: starterQuestion("choose-one", fresh) };
  if (placeholder.kind === "text" || placeholder.kind === "shape") {
    const words = {
      ...base, paragraphs: [{ style: "body" as const, runs: [{ text: placeholder.starter ?? WORDS.starter.text }] }],
      ...(placeholder.size ? { size: placeholder.size } : {}), ...(placeholder.ruled ? { ruled: true as const } : {}),
    };
    return placeholder.kind === "text" ? { kind: "text", ...words } : { kind: "shape", ...words, shape: "rectangle", ...(placeholder.fill ? { fill: placeholder.fill } : {}) };
  }
  return null;
}

/** What something says, whatever the order of its fields. */
const inOrder = (value: unknown): string => JSON.stringify(value, (_key, entry) => (
  entry && typeof entry === "object" && !Array.isArray(entry) ? Object.fromEntries(Object.entries(entry).sort(([a], [b]) => (a < b ? -1 : 1))) : entry));

/** Whether an object is a design's own words, still just as the design made them, and nothing on the slide uses it. */
function untouched(object: SlideObject, slide: Slide): object is Extract<SlideObject, { kind: "text" | "shape" }> {
  if ((object.kind !== "text" && object.kind !== "shape") || !object.role) return false;
  return inOrder(object) === inOrder(placeholderObject(slide.design, object.role, () => object.id))
    && !everyObject(slide).some(other => other !== object && inOrder(other).includes(object.id));
}

/** The fields a shape has and a text does not: they go when a design takes a slide's words off a field of colour. */
const SHAPE_ONLY = ["shape", "fill", "outline", "stroke", "dashed", "direction", "description"] as const;

/**
 * An object moved to a design's placeholder. Words move on to a field of colour, or off it, with everything the author
 * wrote. A size or ruled rows that came with the design before go with it; ones the author chose stay.
 */
function fitPlaceholder(object: SlideObject, placeholder: Placeholder, before: Placeholder | undefined): SlideObject {
  if (object.kind === placeholder.kind && object.kind !== "text" && object.kind !== "shape") return { ...object, box: { ...placeholder.box }, role: placeholder.role };
  const words = (kind: string) => kind === "text" || kind === "shape";
  if (!words(object.kind) || !words(placeholder.kind)) return object;
  const moved: Record<string, unknown> = { ...object, kind: placeholder.kind, box: { ...placeholder.box }, role: placeholder.role };
  for (const key of ["size", "ruled", "fill"] as const) {
    if (before?.[key] !== undefined && moved[key] === before[key]) delete moved[key];
    if (placeholder[key] !== undefined && moved[key] === undefined) moved[key] = placeholder[key];
  }
  if (placeholder.kind === "text") for (const key of SHAPE_ONLY) delete moved[key];
  else moved.shape ??= "rectangle";
  return moved as unknown as SlideObject;
}

/** Moves a slide's objects to a design's placeholders by role. `reset` also brings back missing text placeholders. */
function fitDesign(slide: Slide, design: DesignId, reset: boolean, fresh: () => string): void {
  const before = DESIGNS[slide.design].placeholders;
  slide.design = design;
  slide.background = DESIGNS[design].background;
  for (const placeholder of DESIGNS[design].placeholders) {
    const at = slide.objects.findIndex(entry => entry.role === placeholder.role);
    const found = at < 0 && placeholder.kind === "title" ? slide.objects.findIndex(entry => entry.kind === "title") : at;
    if (found >= 0) {
      slide.objects[found] = fitPlaceholder(slide.objects[found], placeholder, before.find(entry => entry.role === placeholder.role));
      continue;
    }
    if (placeholder.kind === "title" || (reset && placeholder.kind !== "picture")) {
      const made = placeholderObject(design, placeholder.role, fresh);
      if (made) slide.objects.push(made);
    }
  }
}

/** Every id inside a slide, given new ones, with the slide's own references to them changed to match. */
function renumberSlide(slide: Slide, fresh: () => string): void {
  const map = new Map<string, string>();
  const visit = (item: unknown) => {
    if (Array.isArray(item)) item.forEach(visit);
    else if (item && typeof item === "object") {
      const node = item as Record<string, unknown>;
      if (typeof node.id === "string") { const next = fresh(); map.set(node.id, next); node.id = next; }
      for (const [key, value] of Object.entries(node)) if (key !== "id" && value && typeof value === "object") visit(value);
    }
  };
  visit(slide.objects);
  visit(slide.panels);
  slide.id = fresh();
  const swap = (id: string) => map.get(id) ?? id;
  const rules = (rule: ActionRule) => {
    for (const action of [...rule.then, ...(rule.otherwise ?? [])]) {
      if (action.do === "show-panel") action.panel = swap(action.panel);
      if (action.do === "show") action.object = swap(action.object);
      if (action.do === "change-look") { action.object = swap(action.object); if (action.look !== "normal") action.look = swap(action.look); }
    }
    if (rule.onlyIf) for (const test of "all" in rule.onlyIf ? rule.onlyIf.all : rule.onlyIf.any) swapTest(test, swap);
  };
  for (const object of [...slide.objects, ...slide.panels.flatMap(panel => panel.objects)]) {
    if (object.kind === "button") object.when.forEach(rules);
    if (object.kind === "question" && object.question.type === "sort") object.question.items.forEach(item => { item.group = swap(item.group); });
  }
  if (slide.readingOrder) slide.readingOrder = slide.readingOrder.map(swap);
}

function swapTest(test: Test, swap: (id: string) => string) {
  if ("object" in test) test.object = swap(test.object);
  if ("panel" in test) test.panel = swap(test.panel);
}

/** What went from buttons when something was deleted: actions that pointed at it, and rules whose condition asked about it. */
export type Dropped = { actions: number; rules: number };

/**
 * Removes actions that point at things no longer there, and keeps each rule doing what the player would now do.
 *
 * A test about something deleted can never be true again (nothing deleted is selected, opened or viewed). So a rule
 * whose condition needs it ("all of these", or "any of these" with no other test left) can never run its actions,
 * and its "otherwise" actions always run: the rule becomes those actions, or goes when there are none. A rule left
 * with no actions of its own goes, its "otherwise" actions with it. Every such rule is counted, so the label can say so.
 */
function dropActions(objects: SlideObject[], gone: (action: { do: string; panel?: string; object?: string; slide?: string }) => boolean, goneTest: (test: Test) => boolean): Dropped {
  const dropped: Dropped = { actions: 0, rules: 0 };
  for (const object of objects) {
    if (object.kind !== "button") continue;
    const rules: ActionRule[] = [];
    for (const rule of object.when) {
      const then = rule.then.filter(action => !gone(action));
      const otherwise = rule.otherwise?.filter(action => !gone(action)) ?? [];
      dropped.actions += rule.then.length - then.length + (rule.otherwise?.length ?? 0) - otherwise.length;
      let onlyIf = rule.onlyIf;
      let never = false;
      if (onlyIf) {
        const all = "all" in onlyIf;
        const tests = all ? (onlyIf as { all: Test[] }).all : (onlyIf as { any: Test[] }).any;
        const kept = tests.filter(test => !goneTest(test));
        if (kept.length !== tests.length) {
          dropped.rules++;
          if (all || !kept.length) never = true;
          else onlyIf = { any: kept };
        }
      }
      if (never) {
        if (otherwise.length) rules.push({ then: otherwise });
        continue;
      }
      if (!then.length) {
        if (otherwise.length) dropped.rules++;
        continue;
      }
      rules.push({ ...(onlyIf ? { onlyIf } : {}), then, ...(otherwise.length ? { otherwise } : {}) });
    }
    object.when = rules;
  }
  return dropped;
}

/**
 * "Play narration" plays the narration where its button is: its panel's own, or else the slide's. Buttons left with
 * no narration to play lose that action.
 */
export const narrationFor = (slide: Pick<Slide, "narration">, panel: Pick<Panel, "narration"> | null) => panel?.narration ?? slide.narration;
function dropSilentPlays(slide: Slide): void {
  const plays = (action: { do: string }) => action.do === "play-narration";
  if (!narrationFor(slide, null)) dropActions(slide.objects, plays, () => false);
  for (const panel of slide.panels) if (!narrationFor(slide, panel)) dropActions(panel.objects, plays, () => false);
}

const everyObject = (slide: Slide) => [...slide.objects, ...slide.panels.flatMap(panel => panel.objects)];

/** The space between a new object and its neighbours, and inside a panel's edges. */
const GAP = 24;

/** The lines some words take where `most` letters fit on one. */
function linesOf(text: string, most: number): number {
  let lines = 1, used = 0;
  for (const word of text.split(/\s+/)) {
    if (used && used + 1 + word.length > most) { lines++; used = 0; }
    used += word.length + (used ? 1 : 0);
  }
  return lines;
}

/**
 * Where new objects go: inside the slide's margins, or inside a panel's edges and under its heading. The heading
 * stands beside Close, 43 units a line. Two lines are always kept for it, so one written later has them too.
 */
function roomIn(panel: Panel | null): Box {
  if (!panel) return { x: 80, y: 32, w: 1120, h: 656 };
  const { x, y, w, h } = panel.area, least = MIN_BUTTON_UNITS + 2 * GAP;
  if (w < least || h < least) return { ...panel.area };
  const lines = Math.max(2, linesOf(panel.heading, Math.floor((w - 192) / 20)));
  const top = Math.min(Math.ceil((20 + lines * 43 + 14) / 8) * 8, h - GAP - MIN_BUTTON_UNITS);
  return { x: x + GAP, y: y + top, w: w - 2 * GAP, h: h - top - GAP };
}

/** A button as wide as its words, and taller when they need more than one line. */
function buttonSize(label: string, most: number): { w: number; h: number } {
  const w = Math.min(most, Math.max(320, Math.ceil((label.length * 16 + 56) / 8) * 8));
  return { w, h: 72 + 40 * (Math.max(1, Math.ceil(label.length * 16 / Math.max(16, w - 56))) - 1) };
}

/** Words short enough for a button's label: whole, or up to the end of a word with an ellipsis after it. */
function asLabel(words: string, most = 80): string {
  if (words.length <= most) return words;
  const end = words.lastIndexOf(" ", most - 1);
  return `${words.slice(0, end > 0 ? end : most - 1)}…`;
}

const within = (box: Box, outer: Box) => box.x >= outer.x && box.y >= outer.y && box.x + box.w <= outer.x + outer.w && box.y + box.h <= outer.y + outer.h;
const meet = (a: Box, b: Box, gap: number) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;

/**
 * The part of its box that an object's words take, with a little to spare: rows with lines between them share the
 * whole height, words on a field and a single ruled row stand in the middle, and other words start at the top.
 * It is as wide as the box, or, when `snug`, as the longest of them.
 */
function wordsOf(object: Extract<SlideObject, { kind: "text" | "shape" }>, snug = false): Box {
  const { box, ruled } = object, size = typeof object.size === "number" ? object.size : TEXT_UNITS[object.size ?? "body"], letter = size / 2;
  const said = (object.paragraphs ?? []).map(entry => entry.runs.map(run => run.text).join("")), most = Math.max(1, Math.floor(box.w / letter));
  const h = ruled && said.length > 1 ? box.h : Math.min(box.h, said.reduce((sum, line) => sum + linesOf(line, most), 0) * size * 1.4);
  // Before the words stands a field's inner margin, or a row's mark.
  const w = snug ? Math.min(box.w, Math.max(0, ...said.map(line => line.length)) * letter + (object.kind === "shape" ? 80 : size)) : box.w;
  return { x: box.x, y: box.y + (ruled || object.kind === "shape" ? (box.h - h) / 2 : 0), w, h };
}

/**
 * Whether a new object can lie on another: on a field of colour, above or below the words of a tall field or of the
 * design's own text, and, for a button, on a photograph. It keeps off the edges that show.
 */
function holds(other: SlideObject, box: Box, button: boolean): boolean {
  const edge = other.kind === "text" ? 0 : GAP;
  if (!within({ x: box.x - edge, y: box.y - edge, w: box.w + 2 * edge, h: box.h + 2 * edge }, other.box) || (box.w === other.box.w && box.h === other.box.h)) return false;
  if (other.kind === "picture") return button;
  if (other.kind === "shape" && !other.paragraphs) return true;
  return (other.kind === "shape" || (other.kind === "text" && other.role !== undefined)) && other.box.h >= 2.5 * box.h && !meet(box, wordsOf(other), 8);
}

/**
 * The first free place for a new object: where it is asked for, else to the right, then further down, then further up.
 *
 * It keeps clear of the slide's objects and of the panels that open over them. When that leaves no place it keeps
 * clear of less, step by step: beside the design's own words in place of outside their box, then under a panel, then
 * close to its neighbours, then over the design's words. The title and what the author added are never covered while
 * any place is left. When none is, it goes down and right in steps, never exactly on another.
 */
function freePlace(want: Box, button: boolean, slide: Slide, panel: Panel | null): Box {
  const objects = panel ? panel.objects : slide.objects, area = areaOf(panel), room = roomIn(panel);
  const whole = { ...room, y: panel ? room.y : 8, h: area.y + area.h - 8 - (panel ? room.y : 8) };
  // A panel's Play button is at its foot. A dialog is closed before anything under it is pressed, so it covers nothing.
  const foot = panel?.narration ? [{ x: area.x, y: area.y + area.h - 86 - GAP / 2, w: 480, h: 86 + GAP / 2 }] : [];
  const over = panel ? [] : slide.panels.filter(entry => entry.kind === "panel").map(entry => entry.area);
  const steps = [
    { room, gap: GAP, over, design: "boxes" }, { room, gap: GAP, over, design: "words" }, { room, gap: GAP, over: [], design: "words" },
    { room: whole, gap: 8, over: [], design: "words" }, { room, gap: GAP, over: [], design: "nothing" }, { room: whole, gap: 8, over: [], design: "nothing" },
  ] as const;
  for (const step of steps) {
    const covers = (box: Box, other: SlideObject) => {
      if (other.role !== undefined && other.kind !== "title" && step.design !== "boxes") {
        if (step.design === "nothing") return false;
        if (other.kind === "text" || other.kind === "shape") return meet(box, wordsOf(other, true), step.gap);
      }
      return meet(box, other.box, step.gap) && !holds(other, box, button);
    };
    const free = (y: number): Box | null => {
      for (let x = want.x; x <= step.room.x + step.room.w - want.w; x += 8) {
        const box = { ...want, x, y };
        if (![...foot, ...step.over].some(part => meet(box, part, 0)) && !objects.some(other => covers(box, other))) return box;
      }
      return null;
    };
    for (let y = want.y; y <= step.room.y + step.room.h - want.h; y += 8) { const box = free(y); if (box) return box; }
    for (let y = want.y - 8; y >= step.room.y; y -= 8) { const box = free(y); if (box) return box; }
  }
  const next = { ...want };
  for (let tries = 0; tries < 12 && objects.some(other => other.box.x === next.x && other.box.y === next.y); tries++) { next.x += GAP; next.y += GAP; }
  return { ...next, x: Math.min(next.x, area.x + area.w - next.w), y: Math.min(next.y, area.y + area.h - next.h) };
}

/** A box of the given size placed within an area, as near its top left as the default asks. */
function boxIn(area: Box, want: Box): Box {
  const w = Math.min(want.w, area.w), h = Math.min(want.h, area.h);
  return { x: Math.min(Math.max(want.x, area.x), area.x + area.w - w), y: Math.min(Math.max(want.y, area.y), area.y + area.h - h), w, h };
}

/** A new practice question of a kind, with starter words the owner replaces. */
export function starterQuestion(kind: QuestionKind, fresh: () => string): Question {
  if (kind === "sort") {
    const starter = WORDS.starter.questions.sort;
    const groups = starter.groups.map(name => ({ id: fresh(), name }));
    return { type: "sort", prompt: starter.prompt, groups, items: starter.items.map(item => ({ id: fresh(), text: item.text, group: groups[item.group].id, feedback: item.feedback })) };
  }
  const starter = WORDS.starter.questions[kind];
  const choices = starter.choices.map(choice => ({ id: fresh(), ...choice }));
  return kind === "choose-all" ? { type: "choose-all", prompt: starter.prompt, choices } : { type: "choose-one", prompt: starter.prompt, choices };
}

/** Lists a document among the course's downloads, unless it is there: learners find it under More, and a button can hand it over. Works on the copy it is given. */
function offer(course: SlideCourse, item: MediaItem | undefined, fresh: () => string): void {
  if (item?.kind !== "document" || course.downloads.some(entry => entry.media === item.id)) return;
  course.downloads = [...course.downloads, { id: fresh(), title: mediaName(item).slice(0, 120), media: item.id }];
}

/** What each new object starts as. `asked` is the box or the button's words, when the change brings its own. */
function starterObject(kind: AddKind, course: SlideCourse, slide: Slide, panel: Panel | null, mediaId: string | undefined, fresh: () => string, asked: { box?: Box; label?: string } = {}): SlideObject {
  const { box } = asked, room = roomIn(panel);
  // On the slide, objects start under the title bar; buttons sit near the foot, and at a panel's foot.
  const inset = { x: room.x, y: panel ? room.y : 184 }, most = { w: room.w, h: panel ? room.h : 504 };
  const count = (k: SlideObject["kind"]) => everyObject(slide).filter(object => object.kind === k).length + 1;
  const name = (k: SlideObject["kind"]) => `${KIND_NAMES[k]} ${count(k)}`;
  const place = (want: Box) => box ?? freePlace(boxIn(room, want), kind === "button" || kind === "download", slide, panel);
  const atFoot = (label: string) => { const size = buttonSize(label, most.w); return place({ x: inset.x, y: (panel ? room.y + room.h : 632) - size.h, ...size }); };
  switch (kind) {
    case "title": {
      if (panel) refuse(WORDS.refused.titleInPanel);
      if (slide.objects.some(object => object.kind === "title")) refuse(WORDS.refused.oneTitle);
      const placeholder = DESIGNS[slide.design].placeholders.find(entry => entry.kind === "title");
      return { kind: "title", id: fresh(), name: KIND_NAMES.title, role: "title", box: box ?? { ...(placeholder?.box ?? { x: 0, y: 0, w: 1280, h: 136 }) } };
    }
    case "text":
      return { kind: "text", id: fresh(), name: name("text"), box: place({ ...inset, w: 560, h: 160 }), paragraphs: [{ style: "body", runs: [{ text: WORDS.starter.text }] }] };
    case "shape":
      return { kind: "shape", id: fresh(), name: name("shape"), box: place({ ...inset, w: 320, h: 176 }), shape: "rectangle", fill: "light" };
    case "button": {
      const label = asked.label ?? WORDS.starter.button;
      return { kind: "button", id: fresh(), name: name("button"), box: atFoot(label), label, style: "primary", when: [] };
    }
    case "download": {
      const file = course.downloads.find(entry => entry.media === mediaId) ?? refuse(WORDS.refused.document);
      // A title too long for one line is left to the slide's own words.
      const whole = WORDS.starter.download(downloadName(course, file.id)!), type = DOCUMENT_NAMES[course.media.find(entry => entry.id === mediaId)!.type];
      const label = whole.length <= 80 && buttonSize(whole, most.w).h === 72 ? whole : WORDS.starter.download(type ? `(${type})` : "").trim();
      return { kind: "button", id: fresh(), name: name("button"), box: atFoot(label), label, style: "primary", when: [{ then: [{ do: "download", file: file.id }] }] };
    }
    case "cards":
      return {
        kind: "cards", id: fresh(), name: name("cards"), box: place({ ...inset, w: most.w, h: 448 }),
        cards: [1, 2].map(n => ({ id: fresh(), ...WORDS.starter.card(n) })),
      };
    case "choose-one": case "true-false": case "choose-all": case "sort": {
      const placeholder = !panel && DESIGNS[slide.design].placeholders.find(entry => entry.kind === "question" && !slide.objects.some(object => object.role === entry.role));
      const question = starterQuestion(kind, fresh);
      const named = `${KIND_NAMES.question} ${count("question")}`;
      if (placeholder && !box) return { kind: "question", id: fresh(), name: placeholder.name, role: placeholder.role, box: { ...placeholder.box }, question };
      // A sorting question has a row for each statement and its feedback, and needs all the room under the title.
      return { kind: "question", id: fresh(), name: named, box: place({ ...inset, w: most.w, h: kind === "sort" ? 544 : 480 }), question };
    }
    case "picture": {
      const item = course.media.find(entry => entry.id === mediaId);
      if (!item || item.kind !== "picture") return refuse(WORDS.refused.notFound);
      const placeholder = !panel && openPicturePlace(slide);
      if (placeholder && !box) return { kind: "picture", id: fresh(), name: placeholder.name, role: placeholder.role, box: { ...placeholder.box }, media: item.id, fit: "fill" };
      // Its own shape, as large as there is room for up to 480 across.
      const { width, height } = item.width && item.height ? { width: item.width, height: item.height } : { width: 480, height: 320 };
      const scale = Math.min(480 / width, most.w / width, most.h / height), units = (size: number) => Math.max(8, Math.round(size * scale / 8) * 8);
      return { kind: "picture", id: fresh(), name: name("picture"), box: place({ ...inset, w: units(width), h: units(height) }), media: item.id, fit: "fit" };
    }
  }
}

/** The change itself, on copies. Throws Refused with a plain message when it cannot be made. */
function make(course: SlideCourse, change: Change, fresh: () => string): Made {
  switch (change.do) {
    case "course-details": {
      const next = { ...course };
      if (change.title !== undefined) next.title = words(change.title)!;
      if (change.summary !== undefined) next.summary = words(change.summary)!;
      if (change.slug !== undefined) {
        if (!/^[a-z0-9-]{3,60}$/.test(change.slug)) refuse(WORDS.refused.slug);
        next.slug = change.slug;
      }
      if (change.coverAlt !== undefined && next.cover) {
        const cover = { ...next.cover };
        if (change.coverAlt) cover.alt = words(change.coverAlt); else delete cover.alt;
        next.cover = cover;
      }
      const { application } = change;
      // One DSD is what a course is for when it names no application, so the field is taken out, not written.
      if (application === "dsd") delete next.application; else if (application !== undefined) next.application = application;
      // Chosen by itself, the change is called by the application's name. One the format does not know has no name:
      // the check of the whole course then refuses it.
      const alone = application !== undefined && change.title === undefined && change.summary === undefined && change.slug === undefined && change.coverAlt === undefined;
      const chosen = alone && Object.hasOwn(APPLICATIONS, application) ? APPLICATIONS[application].name : null;
      return { course: next, label: chosen ? WORDS.done.courseApplication(chosen) : WORDS.done.courseDetails };
    }

    case "add-section": {
      const next = copyCourse(course);
      const title = words(change.title, WORDS.starter.newSection)!;
      const slide = makeSlide(next, "title-and-text", fresh);
      const section: Section = { id: fresh(), title, slides: [slide] };
      const at = change.after ? next.sections.findIndex(entry => entry.id === change.after) + 1 : next.sections.length;
      next.sections.splice(at > 0 ? at : next.sections.length, 0, section);
      return { course: next, label: WORDS.done.addSection(title), created: slide.id, select: [slide.id] };
    }

    case "rename-section": {
      const next = copyCourse(course);
      const section = next.sections.find(entry => entry.id === change.section) ?? refuse(WORDS.refused.notFound);
      section.title = words(change.title)!;
      return { course: next, label: WORDS.done.renameSection(section.title) };
    }

    case "move-section": {
      const next = copyCourse(course);
      const at = next.sections.findIndex(entry => entry.id === change.section);
      if (at < 0) refuse(WORDS.refused.notFound);
      const to = at + change.by;
      if (to < 0 || to >= next.sections.length) refuse(WORDS.refused.nothing);
      const [section] = next.sections.splice(at, 1);
      next.sections.splice(to, 0, section);
      return { course: next, label: WORDS.done.moveSection(section.title, change.by < 0) };
    }

    case "delete-section": {
      if (course.sections.length < 2) refuse(WORDS.refused.lastSection);
      const next = copyCourse(course);
      const at = next.sections.findIndex(entry => entry.id === change.section);
      if (at < 0) refuse(WORDS.refused.notFound);
      const [section] = next.sections.splice(at, 1);
      const dropped = dropSlideReferences(next, new Set(section.slides.map(slide => slide.id)));
      return { course: next, label: WORDS.done.deleteSection(section.title, dropped) };
    }

    case "add-slide": {
      const next = copyCourse(course);
      const slide = makeSlide(next, change.design, fresh);
      let s = next.sections.length - 1, l = next.sections[s].slides.length;
      if (change.after) {
        const found = findSlide(next, change.after) ?? refuse(WORDS.refused.notFound);
        s = found.s; l = found.l + 1;
      } else if (change.section) {
        s = next.sections.findIndex(entry => entry.id === change.section);
        if (s < 0) refuse(WORDS.refused.notFound);
        l = next.sections[s].slides.length;
      }
      next.sections[s].slides.splice(l, 0, slide);
      return { course: next, label: WORDS.done.addSlide(slide.title, DESIGNS[change.design].name), created: slide.id, select: [slide.id] };
    }

    case "rename-slide":
      return onSlide(course, change.slide, slide => {
        slide.title = words(change.title)!;
        return WORDS.done.renameSlide(slide.title);
      });

    case "duplicate-slides": {
      const next = copyCourse(course);
      const made: string[] = [];
      for (const id of inCourseOrder(next, change.slides)) {
        const found = findSlide(next, id) ?? refuse(WORDS.refused.notFound);
        const copy = structuredClone(found.slide);
        renumberSlide(copy, fresh);
        copy.number = next.nextNumber;
        next.nextNumber++;
        copy.title = WORDS.starter.copy(found.slide.title).slice(0, 120);
        next.sections[found.s].slides.splice(found.l + 1, 0, copy);
        made.push(copy.id);
      }
      return { course: next, label: WORDS.done.duplicateSlides(made.length), select: made, created: made[0] };
    }

    case "move-slides": {
      const next = copyCourse(course);
      const chosen = new Set(change.slides);
      // The course as one list of slides with section breaks, moved as a block, then cut back into sections.
      type Place = { slide: Slide } | { section: Section };
      const flat: Place[] = next.sections.flatMap(section => [{ section }, ...section.slides.map(slide => ({ slide }))]);
      const order = change.by < 0 ? flat.map((_, i) => i) : flat.map((_, i) => flat.length - 1 - i);
      for (const i of order) {
        const entry = flat[i];
        if (!("slide" in entry) || !chosen.has(entry.slide.id)) continue;
        const j = i + change.by;
        if (j < 1 || j >= flat.length) refuse(WORDS.refused.nothing);
        const other = flat[j];
        if ("slide" in other && chosen.has(other.slide.id)) refuse(WORDS.refused.nothing);
        flat[i] = other; flat[j] = entry;
      }
      const sections: Section[] = [];
      for (const entry of flat) {
        if ("section" in entry) sections.push({ ...entry.section, slides: [] });
        else sections[sections.length - 1].slides.push(entry.slide);
      }
      const empty = sections.find(section => !section.slides.length);
      if (empty) refuse(WORDS.refused.emptySection(empty.title));
      next.sections = sections;
      return { course: next, label: WORDS.done.moveSlides(chosen.size, change.by < 0) };
    }

    case "move-slides-to-section": {
      const next = copyCourse(course);
      const target = next.sections.find(entry => entry.id === change.section) ?? refuse(WORDS.refused.notFound);
      const moving = inCourseOrder(next, change.slides).filter(id => !target.slides.some(slide => slide.id === id)).map(id => findSlide(next, id)!.slide);
      for (const section of next.sections) {
        if (section === target) continue;
        const kept = section.slides.filter(slide => !moving.includes(slide));
        if (!kept.length && section.slides.length) refuse(WORDS.refused.emptySection(section.title));
        section.slides = kept;
      }
      target.slides.push(...moving);
      return { course: next, label: WORDS.done.moveToSection(change.slides.length, target.title) };
    }

    case "change-design": {
      let next = course;
      for (const id of change.slides) next = onSlide(next, id, slide => { fitDesign(slide, change.design, false, fresh); return ""; }).course;
      return { course: next, label: WORDS.done.changeDesign(change.slides.length, DESIGNS[change.design].name) };
    }

    case "reset-design":
      return onSlide(course, change.slide, slide => {
        fitDesign(slide, slide.design, true, fresh);
        return WORDS.done.resetDesign(DESIGNS[slide.design].name);
      });

    case "set-background":
      return onSlide(course, change.slide, slide => {
        slide.background = change.background;
        return WORDS.done.background(BACKGROUND[change.background].name);
      });

    case "delete-slides": {
      const next = copyCourse(course);
      const gone = new Set(change.slides);
      if (allSlides(next).every(slide => gone.has(slide.id))) refuse(WORDS.refused.allSlides);
      const first = allSlides(next).find(slide => gone.has(slide.id));
      if (!first) refuse(WORDS.refused.notFound);
      for (const section of next.sections) {
        const kept = section.slides.filter(slide => !gone.has(slide.id));
        if (!kept.length) refuse(WORDS.refused.emptySection(section.title));
        section.slides = kept;
      }
      const dropped = dropSlideReferences(next, gone);
      return { course: next, label: WORDS.done.deleteSlides(gone.size, first!.title, dropped) };
    }

    case "add-object":
      return onSlide(course, change.slide, (slide, next) => {
        const panel = change.panel ? slide.panels.find(entry => entry.id === change.panel) ?? refuse(WORDS.refused.notFound) : null;
        if (change.kind === "download") offer(next, next.media.find(entry => entry.id === change.media), fresh);
        // Cards and questions fill a slide. The words its design started with give way to them, unless the author did anything with them.
        const waiting = !panel && (change.kind === "cards" || change.kind in QUESTION_KIND_NAMES) ? slide.objects.filter(entry => untouched(entry, slide)) : [];
        const object = starterObject(change.kind, next, { ...slide, objects: slide.objects.filter(entry => !(waiting as SlideObject[]).includes(entry)) }, panel, change.media, fresh, { box: change.box });
        const problem = boxProblem(object, object.box, panel);
        if (problem) refuse(problem);
        const covered: SlideObject[] = waiting.filter(entry => meet(object.box, wordsOf(entry, true), 0));
        slide.objects = slide.objects.filter(entry => !covered.includes(entry));
        (panel ? panel.objects : slide.objects).push(object);
        return { label: covered.length ? WORDS.done.addedInPlace(object) : WORDS.done.added(object), select: [object.id], created: object.id };
      });

    case "place":
      return onSlide(course, change.slide, slide => {
        const ids = Object.keys(change.boxes);
        let label = "";
        for (const id of ids) {
          const found = locate(slide, id) ?? refuse(WORDS.refused.notFound);
          if (found.object.locked) refuse(WORDS.refused.locked(found.object));
          const box = change.boxes[id];
          const problem = boxProblem(found.object, box, found.panel);
          if (problem) refuse(problem);
          const before = found.object.box;
          found.object.box = { x: box.x, y: box.y, w: box.w, h: box.h };
          const resized = before.w !== box.w || before.h !== box.h;
          label = ids.length > 1 ? (resized ? WORDS.done.resizedMany(ids.length) : WORDS.done.movedMany(ids.length))
            : resized ? WORDS.done.resized(found.object, box.w, box.h) : WORDS.done.moved(found.object, box.x, box.y);
        }
        return label || WORDS.refused.nothing;
      });

    case "nudge":
      return onSlide(course, change.slide, slide => {
        let moved = 0, label = "";
        for (const id of change.objects) {
          const found = locate(slide, id) ?? refuse(WORDS.refused.notFound);
          if (found.object.locked) refuse(WORDS.refused.locked(found.object));
          const area = areaOf(found.panel), box = found.object.box;
          const x = Math.min(Math.max(box.x + change.dx, area.x), area.x + area.w - box.w);
          const y = Math.min(Math.max(box.y + change.dy, area.y), area.y + area.h - box.h);
          if (x !== box.x || y !== box.y) moved++;
          found.object.box = { ...box, x, y };
          label = WORDS.done.moved(found.object, x, y);
        }
        if (!moved) refuse(change.objects.length === 1 ? WORDS.refused.edge(locate(slide, change.objects[0])!.object) : WORDS.refused.nothing);
        return change.objects.length > 1 ? WORDS.done.movedMany(change.objects.length) : label;
      });

    case "resize-by":
      return onSlide(course, change.slide, slide => {
        let changed = 0, label = "";
        for (const id of change.objects) {
          const found = locate(slide, id) ?? refuse(WORDS.refused.notFound);
          if (found.object.locked) refuse(WORDS.refused.locked(found.object));
          const area = areaOf(found.panel), box = found.object.box;
          const least = found.object.kind === "button" ? MIN_BUTTON_UNITS : 8;
          const w = Math.min(Math.max(box.w + change.dw, Math.min(8, box.w)), area.x + area.w - box.x);
          const h = Math.min(Math.max(box.h + change.dh, Math.min(least, box.h)), area.y + area.h - box.y);
          if (w !== box.w || h !== box.h) changed++;
          found.object.box = { ...box, w, h };
          label = WORDS.done.resized(found.object, w, h);
        }
        if (!changed) {
          const object = locate(slide, change.objects[0])!.object;
          refuse(change.dw < 0 || change.dh < 0 ? WORDS.refused.smallest(object) : WORDS.refused.edge(object));
        }
        return change.objects.length > 1 ? WORDS.done.resizedMany(change.objects.length) : label;
      });

    case "delete-objects":
      return onSlide(course, change.slide, slide => {
        const gone = new Set(change.objects);
        const named: { name: string }[] = [];
        for (const id of change.objects) named.push(locate(slide, id)?.object ?? refuse(WORDS.refused.notFound));
        slide.objects = slide.objects.filter(object => !gone.has(object.id));
        for (const panel of slide.panels) panel.objects = panel.objects.filter(object => !gone.has(object.id));
        const dropped = dropActions(everyObject(slide), action => action.object !== undefined && gone.has(action.object), test => "object" in test && gone.has(test.object));
        return { label: WORDS.done.deleted(named, dropped), select: [] };
      });

    case "duplicate-objects":
      return onSlide(course, change.slide, slide => {
        const made: SlideObject[] = [];
        for (const id of change.objects) {
          const found = locate(slide, id) ?? refuse(WORDS.refused.notFound);
          if (found.object.kind === "title") refuse(WORDS.refused.oneTitle);
          const copy = structuredClone(found.object);
          const map = new Map<string, string>();
          copy.id = fresh();
          copy.looks?.forEach(entry => { const next = fresh(); map.set(entry.id, next); entry.id = next; });
          if (copy.kind === "cards") copy.cards.forEach(card => { card.id = fresh(); });
          if (copy.kind === "question") {
            const q = copy.question;
            if (q.type === "sort") {
              q.groups.forEach(group => { const next = fresh(); map.set(group.id, next); group.id = next; });
              q.items.forEach(item => { item.id = fresh(); item.group = map.get(item.group) ?? item.group; });
            } else q.choices.forEach(choice => { choice.id = fresh(); });
          }
          // Actions come with the copy; those that changed the original's own looks now change the copy's.
          if (copy.kind === "button") for (const rule of copy.when) for (const action of [...rule.then, ...(rule.otherwise ?? [])]) {
            if (action.do === "change-look" && action.object === id) { action.object = copy.id; if (action.look !== "normal") action.look = map.get(action.look) ?? action.look; }
          }
          delete copy.role;
          copy.name = WORDS.starter.objectCopy(found.object.name).slice(0, 80);
          const area = areaOf(found.panel);
          copy.box = { ...copy.box, x: Math.min(copy.box.x + 24, area.x + area.w - copy.box.w), y: Math.min(copy.box.y + 24, area.y + area.h - copy.box.h) };
          found.list.splice(found.list.indexOf(found.object) + 1, 0, copy);
          made.push(copy);
        }
        return { label: WORDS.done.duplicated(change.objects.map(id => locate(slide, id)!.object)), select: made.map(object => object.id) };
      });

    case "restack":
      return onSlide(course, change.slide, slide => {
        const found = locate(slide, change.object) ?? refuse(WORDS.refused.notFound);
        const to = found.index + (change.to === "forward" ? 1 : -1);
        if (to < 0 || to >= found.list.length) refuse(WORDS.refused.nothing);
        found.list.splice(found.index, 1);
        found.list.splice(to, 0, found.object);
        return change.to === "forward" ? WORDS.done.forward(found.object) : WORDS.done.back(found.object);
      });

    case "edit-object":
      return onSlide(course, change.slide, slide => {
        const found = locate(slide, change.object) ?? refuse(WORDS.refused.notFound);
        const object = found.object as Record<string, unknown> & SlideObject;
        const patch = change.patch;
        const set = (key: string, value: unknown) => { if (value === null || value === undefined || value === false) delete object[key]; else object[key] = value; };
        const allowed = PATCH_FIELDS[object.kind];
        for (const key of Object.keys(patch) as (keyof ObjectPatch)[]) {
          if (!allowed.includes(key)) refuse(WORDS.refused.nothing);
          const value = patch[key];
          switch (key) {
            case "name": object.name = words(value as string)!; break;
            case "locked": set("locked", value ? true : undefined); break;
            case "startHidden": set("startHidden", value ? true : undefined); break;
            case "skip": set("reading", value ? "skip" : undefined); break;
            case "decorative": set("decorative", value ? true : undefined); break;
            case "description": case "prompt": case "alt": set(key, value === null || value === "" ? undefined : words(value as string)); break;
            case "focus":
              if (value !== null && value !== "" && !/^\d{1,3}% \d{1,3}%$/.test(String(value))) refuse(WORDS.refused.focus);
              set("focus", value || undefined);
              break;
            case "label": object.label = words(value as string); break;
            case "media":
              // What was said of the picture before is not true of another: its description, and the part to keep in view.
              if (value !== object.media) for (const said of ["alt", "focus", "decorative"]) if (!(said in patch)) delete object[said];
              set("media", value);
              break;
            case "cue":
              if (value !== null && found.panel) refuse(WORDS.refused.timedInPanel);
              set("cue", value ?? undefined);
              break;
            default: set(key, value);
          }
        }
        const changed = Object.keys(patch) as (keyof ObjectPatch)[];
        if (patch.name !== undefined && changed.length === 1) return WORDS.done.renamed(patch.name);
        const field = (["name", "cue", "media"] as const).find(key => patch[key] !== undefined) ?? changed[0], said = WORDS.done.fields[field];
        return typeof said === "string" ? WORDS.done.edited(found.object, said) : WORDS.done.stands(found.object, said[patch[field] ? 0 : 1]);
      });

    case "set-words":
      return onSlide(course, change.slide, slide => {
        const object = withWords(slide, change.object);
        const lines = readLines(course, change.text, object.paragraphs ?? []);
        if (lines.length) object.paragraphs = lines;
        else if (object.kind === "shape") delete object.paragraphs;
        else refuse(WORDS.refused.words);
        return WORDS.done.words(object);
      });

    case "line-style":
      return onSlide(course, change.slide, slide => {
        const object = withWords(slide, change.object), all = object.paragraphs ?? [];
        const lines = change.line === undefined ? all : all.slice(change.line, change.line + 1);
        if (!lines.length) refuse(WORDS.refused.notFound);
        for (const line of lines) line.style = change.style;
        return WORDS.done.edited(object, WORDS.properties.style.toLowerCase());
      });

    case "use-picture": {
      if (change.item.kind !== "picture") refuse(WORDS.refused.picture);
      const kept = make(course, { do: "add-media", item: change.item }, fresh), media = kept.created!, { slide, object, panel } = change;
      return make(kept.course, object === undefined ? { do: "add-object", slide, kind: "picture", media, ...(panel ? { panel } : {}) } : { do: "edit-object", slide, object, patch: { media } }, fresh);
    }

    case "use-document": {
      if (change.item.kind !== "document") refuse(WORDS.refused.document);
      const kept = make(course, { do: "add-media", item: change.item }, fresh), { slide, panel } = change;
      return make(kept.course, { do: "add-object", slide, kind: "download", media: kept.created!, ...(panel ? { panel } : {}) }, fresh);
    }

    case "button-action":
      return onSlide(course, change.slide, slide => {
        const found = locate(slide, change.object) ?? refuse(WORDS.refused.notFound);
        if (found.object.kind !== "button") refuse(WORDS.refused.notFound);
        (found.object as Extract<SlideObject, { kind: "button" }>).when = change.action ? [{ then: [change.action] }] : [];
        return WORDS.done.action(found.object);
      });

    case "add-card": case "edit-card": case "move-card": case "remove-card":
      return onSlide(course, change.slide, slide => {
        const found = locate(slide, change.object) ?? refuse(WORDS.refused.notFound);
        if (found.object.kind !== "cards") refuse(WORDS.refused.notFound);
        const cards = (found.object as Extract<SlideObject, { kind: "cards" }>).cards;
        if (change.do === "add-card") {
          cards.push({ id: fresh(), ...WORDS.starter.card(cards.length + 1) });
          return { label: WORDS.done.cards(found.object), created: cards[cards.length - 1].id };
        }
        const at = cards.findIndex(card => card.id === change.card);
        if (at < 0) refuse(WORDS.refused.notFound);
        if (change.do === "edit-card") {
          if (change.front !== undefined) cards[at].front = words(change.front)!;
          if (change.back !== undefined) cards[at].back = words(change.back)!;
        } else if (change.do === "move-card") {
          const to = at + change.by;
          if (to < 0 || to >= cards.length) refuse(WORDS.refused.nothing);
          cards.splice(to, 0, ...cards.splice(at, 1));
        } else cards.splice(at, 1);
        return WORDS.done.cards(found.object);
      });

    case "add-look": case "edit-look": case "remove-look":
      return onSlide(course, change.slide, slide => {
        const found = locate(slide, change.object) ?? refuse(WORDS.refused.notFound);
        const object = found.object;
        if (change.do === "add-look") {
          const look: Look = { id: fresh(), name: WORDS.starter.look((object.looks?.length ?? 0) + 1) };
          if (object.kind === "button") look.label = object.label;
          else if (object.kind === "text" || (object.kind === "shape" && object.paragraphs)) look.paragraphs = structuredClone(object.paragraphs!);
          else if (object.kind === "picture") look.media = object.media;
          else refuse(WORDS.refused.nothing);
          object.looks = [...(object.looks ?? []), look];
          return { label: WORDS.done.lookAdded(object), created: look.id };
        }
        const look = object.looks?.find(entry => entry.id === change.look) ?? refuse(WORDS.refused.notFound);
        if (change.do === "remove-look") {
          object.looks = object.looks!.filter(entry => entry !== look);
          if (!object.looks.length) delete object.looks;
          const dropped = dropActions(everyObject(slide), action => action.do === "change-look" && action.object === object.id && (action as { look?: string }).look === look.id, () => false);
          return WORDS.done.lookRemoved(object, dropped);
        }
        if (change.name !== undefined) look.name = words(change.name)!;
        if (change.label !== undefined) look.label = words(change.label);
        if (change.text !== undefined) look.paragraphs = readLines(course, words(change.text)!, look.paragraphs ?? []);
        if (change.media !== undefined) {
          if (change.media !== look.media) delete look.alt;
          look.media = change.media;
        }
        if (change.alt !== undefined) { if (change.alt) look.alt = words(change.alt); else delete look.alt; }
        return WORDS.done.lookChanged(object);
      });

    case "add-panel":
      return onSlide(course, change.slide, slide => {
        const n = slide.panels.filter(panel => panel.kind === change.kind).length + 1;
        const name = change.kind === "dialog" ? WORDS.starter.dialogName(n) : WORDS.starter.panelName(n);
        const area = change.kind === "dialog" ? { x: 240, y: 120, w: 800, h: 480 } : { x: 640, y: 160, w: 560, h: 480 };
        const panel: Panel = { id: fresh(), name, kind: change.kind, heading: WORDS.starter.panelHeading, area, objects: [] };
        slide.panels.push(panel);
        return { label: WORDS.done.addPanel(name), created: panel.id };
      });

    case "edit-panel":
      return onSlide(course, change.slide, slide => {
        const panel = slide.panels.find(entry => entry.id === change.panel) ?? refuse(WORDS.refused.notFound);
        if (change.name !== undefined) panel.name = words(change.name)!;
        if (change.heading !== undefined) panel.heading = words(change.heading)!;
        if (change.kind) panel.kind = change.kind;
        if (change.area) {
          const area = change.area;
          const problem = boxProblem({ kind: "shape", id: panel.id, name: panel.name, box: area, shape: "rectangle" }, area, null);
          if (problem) refuse(problem);
          // Objects move with the panel, keeping their place inside it, and must still fit.
          const dx = area.x - panel.area.x, dy = area.y - panel.area.y;
          panel.area = { ...area };
          for (const object of panel.objects) {
            const box = { ...object.box, x: object.box.x + dx, y: object.box.y + dy };
            const inside = boxProblem(object, box, panel);
            if (inside) refuse(inside);
            object.box = box;
          }
        }
        return WORDS.done.editPanel(panel.name);
      });

    case "delete-panel":
      return onSlide(course, change.slide, slide => {
        const panel = slide.panels.find(entry => entry.id === change.panel) ?? refuse(WORDS.refused.notFound);
        const inside = new Set(panel.objects.map(object => object.id));
        slide.panels = slide.panels.filter(entry => entry !== panel);
        const dropped = dropActions(everyObject(slide),
          action => (action.do === "show-panel" && action.panel === panel.id) || (action.object !== undefined && inside.has(action.object)),
          test => ("panel" in test && test.panel === panel.id) || ("object" in test && inside.has(test.object)));
        return { label: WORDS.done.deletePanel(panel.name, dropped), select: [] };
      });

    case "panel-opened-by":
      return onSlide(course, change.slide, slide => {
        const panel = slide.panels.find(entry => entry.id === change.panel) ?? refuse(WORDS.refused.notFound);
        // Buttons that open this panel now stop opening it; the chosen one opens it.
        for (const object of slide.objects) {
          if (object.kind !== "button") continue;
          const opens = object.when.some(rule => [...rule.then, ...(rule.otherwise ?? [])].some(action => action.do === "show-panel" && action.panel === panel.id));
          if (opens && object.id !== change.button) dropActions([object], action => action.do === "show-panel" && action.panel === panel.id, () => false);
        }
        if (change.button === null) return WORDS.done.openedBy(panel.name, null);
        let button: SlideObject | undefined;
        if (change.button === "new") {
          button = starterObject("button", { ...course, media: [] }, slide, null, undefined, fresh, { label: asLabel(panel.heading) });
          slide.objects.push(button);
        } else button = slide.objects.find(object => object.id === change.button);
        if (!button || button.kind !== "button") refuse(WORDS.refused.notFound);
        const target = button as Extract<SlideObject, { kind: "button" }>;
        if (!target.when.some(rule => rule.then.some(action => action.do === "show-panel" && action.panel === panel.id))) target.when = [{ then: [{ do: "show-panel", panel: panel.id }] }];
        return { label: WORDS.done.openedBy(panel.name, target.name), created: change.button === "new" ? target.id : undefined };
      });

    case "reading-move":
      return onSlide(course, change.slide, (slide, next) => {
        const media = mediaLookup(next);
        keepReadingOrder(slide, media);
        const order = slide.readingOrder ?? automaticOrder(slide, media);
        const at = order.indexOf(change.object);
        if (at < 0) refuse(WORDS.refused.notFound);
        const to = at + change.by;
        if (to < 0 || to >= order.length) refuse(WORDS.refused.nothing);
        const moved = [...order];
        moved.splice(to, 0, ...moved.splice(at, 1));
        slide.readingOrder = moved;
        return WORDS.done.readingMoved(locate(slide, change.object)!.object, to + 1);
      });

    case "reading-automatic":
      return onSlide(course, change.slide, slide => {
        delete slide.readingOrder;
        return WORDS.done.readingAutomatic;
      });

    case "add-media": {
      const existing = change.item.src ? course.media.find(item => item.src === change.item.src) : undefined;
      const item = existing ?? { id: fresh(), ...change.item } as MediaItem;
      const next = { ...course, media: existing ? course.media : [...course.media, item] };
      offer(next, item, fresh);
      const label = (item.kind === "document" ? WORDS.done.documentAdded : WORDS.done.mediaAdded)(mediaName(item));
      return { course: existing && next.downloads === course.downloads ? course : next, label, created: item.id };
    }

    case "edit-media": {
      const at = course.media.findIndex(item => item.id === change.media);
      if (at < 0) refuse(WORDS.refused.notFound);
      const item = { ...course.media[at] };
      if (change.alt !== undefined) { if (change.alt) item.alt = words(change.alt); else delete item.alt; }
      if (change.decorative !== undefined) { if (change.decorative) item.decorative = true; else delete item.decorative; }
      if (change.title !== undefined) { if (change.title) item.title = words(change.title); else delete item.title; }
      // A video's transcript: paragraphs separated by an empty line.
      if (change.transcript !== undefined) {
        const paragraphs = (change.transcript ?? "").split(/\n\s*\n/).map(text => text.trim()).filter(Boolean);
        if (paragraphs.length) item.transcript = paragraphs; else delete item.transcript;
      }
      if (change.captions !== undefined) {
        if (change.captions && !course.media.some(entry => entry.id === change.captions && entry.kind === "captions")) refuse(WORDS.refused.notFound);
        if (change.captions) item.captions = change.captions; else delete item.captions;
      }
      const media = [...course.media];
      media[at] = item;
      // A document's title is what learners read under More. With the field empty, they keep the last one.
      const { title } = item, downloads = title && change.title ? course.downloads.map(entry => (entry.media === item.id ? { ...entry, title } : entry)) : course.downloads;
      const next = copyCourse({ ...course, media, downloads });
      // A picture that becomes decorative, or stops being, changes what the slides that use it read.
      next.sections.forEach(section => section.slides.forEach((slide, i) => {
        if (!slide.readingOrder) return;
        const copy = structuredClone(slide);
        keepReadingOrder(copy, mediaLookup(next));
        if (JSON.stringify(copy.readingOrder) !== JSON.stringify(slide.readingOrder)) section.slides[i] = copy;
      }));
      return { course: next, label: WORDS.done.mediaChanged(mediaName(item)) };
    }

    case "remove-media": {
      const item = course.media.find(entry => entry.id === change.media) ?? refuse(WORDS.refused.notFound);
      const uses = mediaUse(course, item.id);
      if (uses || course.cover?.media === item.id) refuse(WORDS.refused.mediaInUse(mediaName(item), Math.max(1, uses)));
      return { course: { ...course, media: course.media.filter(entry => entry !== item), downloads: course.downloads.filter(entry => entry.media !== item.id) }, label: WORDS.done.mediaRemoved(mediaName(item)) };
    }

    case "rules":
      return onSlide(course, change.slide, slide => {
        const found = locate(slide, change.object) ?? refuse(WORDS.refused.notFound);
        if (found.object.kind !== "button") refuse(WORDS.refused.notFound);
        const button = found.object as Extract<SlideObject, { kind: "button" }>;
        button.when = editRules(button.when, change.edit);
        return WORDS.done.rules(button, ruleWhat(change.edit));
      });

    case "add-value": {
      const n = course.values.length + 1;
      let name = change.name ?? WORDS.starter.value(n);
      for (let k = n; !change.name && valueNameTaken(course, name); k++) name = WORDS.starter.value(k + 1);
      if (valueNameTaken(course, words(name)!)) refuse(WORDS.refused.valueName(name));
      const value: Value = { id: fresh(), name, type: change.type, start: startOf(change.type) };
      return { course: { ...course, values: [...course.values, value] }, label: WORDS.done.valueAdded(name), created: value.id };
    }

    case "edit-value": {
      const at = course.values.findIndex(entry => entry.id === change.value);
      if (at < 0) refuse(WORDS.refused.notFound);
      const value = { ...course.values[at] };
      if (change.name !== undefined) {
        if (valueNameTaken(course, words(change.name)!, value.id)) refuse(WORDS.refused.valueName(change.name.trim()));
        value.name = change.name;
      }
      if (change.start !== undefined) {
        const kind = typeof change.start === "boolean" ? "yes-no" : typeof change.start === "number" ? "number" : "text";
        if (kind !== value.type) refuse(WORDS.refused.valueKind(VALUE_KIND_NAMES[value.type]));
        if (typeof change.start === "number" && !Number.isFinite(change.start)) refuse(WORDS.refused.number);
        if (typeof change.start === "string") words(change.start);
        value.start = change.start;
      }
      const values = [...course.values];
      values[at] = value;
      return { course: { ...course, values }, label: WORDS.done.valueChanged(value.name) };
    }

    case "remove-value": {
      const value = course.values.find(entry => entry.id === change.value) ?? refuse(WORDS.refused.notFound);
      const uses = valueUses(course, value.id);
      if (uses.length) refuse(WORDS.refused.valueInUse(value.name, uses.length));
      return { course: { ...course, values: course.values.filter(entry => entry !== value) }, label: WORDS.done.valueRemoved(value.name) };
    }

    case "set-extra":
      return onSlide(course, change.slide, slide => {
        if (change.extra) slide.extra = true; else delete slide.extra;
        return WORDS.done.extra(slide.title, change.extra);
      });

    case "narration":
      return onSlide(course, change.slide, slide => {
        const { host, where } = narrationHost(slide, change.panel);
        const added = !host.narration;
        if (!host.narration) {
          if (change.script === undefined) refuse(WORDS.refused.noScript);
          host.narration = { script: words(change.script)! };
        }
        const narration = host.narration as Narration;
        if (change.script !== undefined) narration.script = words(change.script)!;
        if (change.media !== undefined) { if (change.media) narration.media = change.media; else delete narration.media; }
        if (change.note !== undefined) { if (change.note && /\S/.test(change.note)) narration.note = change.note; else delete narration.note; }
        if (change.captionsChecked !== undefined) { if (change.captionsChecked) narration.captionsChecked = true; else delete narration.captionsChecked; }
        // A shorter script keeps objects timed past its end: they appear at its last sentence instead.
        let moved = 0;
        if (!change.panel && change.script !== undefined) {
          const last = splitSentences(narration.script).length;
          for (const object of slide.objects) if (object.cue !== undefined && object.cue > last) { object.cue = last; moved++; }
        }
        if (moved) return WORDS.done.narrationRetimed(where, moved, splitSentences(narration.script).length);
        if (added) return WORDS.done.narrationAdded(where);
        if (change.captionsChecked !== undefined && Object.keys(change).length === 3 + (change.panel ? 1 : 0)) return WORDS.done.captionsChecked(change.captionsChecked);
        return WORDS.done.narrationChanged(where);
      });

    case "remove-narration":
      return onSlide(course, change.slide, slide => {
        const { host, where } = narrationHost(slide, change.panel);
        if (!host.narration) refuse(WORDS.refused.nothing);
        delete host.narration;
        let timed = 0;
        if (!change.panel) for (const object of slide.objects) if (object.cue !== undefined) { delete object.cue; timed++; }
        dropSilentPlays(slide);
        return { label: WORDS.done.narrationRemoved(where, timed) };
      });

    case "captions-from-script": case "import-captions":
      return onSlide(course, change.slide, (slide, next) => {
        const { host } = narrationHost(slide, change.panel);
        const narration = host.narration ?? refuse(WORDS.refused.noScript);
        let cues: Cue[];
        if (change.do === "captions-from-script") {
          const recording = narration.media ? next.media.find(item => item.id === narration.media) : undefined;
          cues = captionsFromScript(narration.script, recording?.seconds ?? spokenSeconds(narration.script));
        } else {
          try {
            const text = change.text.replace(/^\uFEFF/, "");
            cues = readVtt(/^WEBVTT/.test(text) ? text : srtToVtt(text));
          } catch (error) {
            return refuse(WORDS.refused.captions(error instanceof Error ? error.message : ""));
          }
          if (!cues.length) refuse(WORDS.refused.captions(""));
        }
        ownCaptions(next, narration, cues, slide.title, fresh);
        delete narration.captionsChecked;
        return change.do === "captions-from-script" ? WORDS.done.captionsMade(cues.length) : WORDS.done.captionsImported(cues.length);
      });

    case "edit-cue":
      return onSlide(course, change.slide, (slide, next) => {
        const { host } = narrationHost(slide, change.panel);
        const narration = host.narration ?? refuse(WORDS.refused.notFound);
        const item = next.media.find(entry => entry.id === narration.captions);
        const cues = item?.cues ? item.cues.map(entry => ({ ...entry })) : refuse(WORDS.refused.notFound);
        const cue = cues[change.index] ?? refuse(WORDS.refused.notFound);
        const time = (value: number) => Math.round(value * 1000) / 1000;
        if (change.start !== undefined) cue.start = time(change.start);
        if (change.end !== undefined) cue.end = time(change.end);
        if (change.text !== undefined) cue.text = words(change.text)!;
        if (!Number.isFinite(cue.start) || !Number.isFinite(cue.end) || cue.start < 0 || cue.end <= cue.start) refuse(WORDS.refused.cueTimes);
        ownCaptions(next, narration, cues, slide.title, fresh);
        delete narration.captionsChecked;
        return WORDS.done.cueChanged(change.index + 1);
      });

    case "question":
      return onSlide(course, change.slide, slide => {
        const found = locate(slide, change.object) ?? refuse(WORDS.refused.notFound);
        if (found.object.kind !== "question") refuse(WORDS.refused.notFound);
        const object = found.object as Extract<SlideObject, { kind: "question" }>;
        object.question = editQuestion(object.question, change.edit, fresh);
        return WORDS.done.question(object);
      });

    case "replace-course":
      return { course: change.course, label: WORDS.done.replaced };
  }
}

/** Typed words with marks, with {{Value name}} marks turned into value runs. A name the course does not have is refused. */
function withValues(course: SlideCourse, text: string): Paragraph["runs"] {
  for (const name of valueMarks(text)) if (!valueByName(course, name)) refuse(WORDS.refused.noValue(name));
  // A value's run keeps the value's own name as its words: what shows where the value cannot.
  return parseMarks(text, name => valueByName(course, name)).map(run => (run.value ? { ...run, text: valueName(course, run.value) ?? run.text } : run));
}

/** Whether another value (or one the player keeps) already has this name. */
function valueNameTaken(course: SlideCourse, name: string, except?: string): boolean {
  const wanted = name.trim().toLowerCase();
  return course.values.some(value => value.id !== except && value.name.trim().toLowerCase() === wanted)
    || Object.values(BUILT_IN_VALUES).some(builtIn => builtIn.toLowerCase() === wanted);
}

/** What a rule change is called in Undo. */
function ruleWhat(edit: RuleEdit): string {
  const what = WORDS.done.ruleWhat;
  switch (edit.op) {
    case "add-rule": return what.addRule;
    case "remove-rule": return what.removeRule;
    case "add-action": return what.addAction;
    case "set-action": return what.setAction;
    case "move-action": return what.moveAction(edit.by < 0);
    case "remove-action": return what.removeAction;
    case "match": return what.match;
    case "add-test": return what.addTest;
    case "set-test": return what.setTest;
    case "remove-test": return what.removeTest;
  }
}

/** A button's rules after one change from the actions editor. The schema then checks every target and value. */
export function editRules(when: ActionRule[], edit: RuleEdit): ActionRule[] {
  const rules = structuredClone(when);
  if (edit.op === "add-rule") return [...rules, { then: [edit.action] }];
  const rule = rules[edit.rule] ?? refuse(WORDS.refused.notFound);
  const list = (branch: Branch) => (branch === "then" ? rule.then : rule.otherwise ?? []);
  const setList = (branch: Branch, actions: Action[]) => {
    if (branch === "then") rule.then = actions;
    else if (actions.length) rule.otherwise = actions;
    else delete rule.otherwise;
  };
  const tests = testsOf(rule);
  const setTests = (next: Test[]) => {
    if (!next.length) refuse(WORDS.refused.lastTest);
    rule.onlyIf = rule.onlyIf && "any" in rule.onlyIf ? { any: next } : { all: next };
  };
  switch (edit.op) {
    case "remove-rule": rules.splice(edit.rule, 1); return rules;
    case "add-action":
      if (edit.branch === "otherwise" && !rule.onlyIf) refuse(WORDS.refused.nothing);
      setList(edit.branch, [...list(edit.branch), edit.action]);
      return rules;
    case "set-action": {
      const actions = [...list(edit.branch)];
      if (!actions[edit.index]) refuse(WORDS.refused.notFound);
      actions[edit.index] = edit.action;
      setList(edit.branch, actions);
      return rules;
    }
    case "move-action": {
      const actions = [...list(edit.branch)];
      const to = edit.index + edit.by;
      if (!actions[edit.index] || to < 0 || to >= actions.length) refuse(WORDS.refused.nothing);
      actions.splice(to, 0, ...actions.splice(edit.index, 1));
      setList(edit.branch, actions);
      return rules;
    }
    case "remove-action": {
      const actions = list(edit.branch).filter((_, i) => i !== edit.index);
      if (actions.length === list(edit.branch).length) refuse(WORDS.refused.notFound);
      if (edit.branch === "then" && !actions.length) refuse(WORDS.refused.lastAction);
      setList(edit.branch, actions);
      return rules;
    }
    case "match":
      if (edit.match === "always") { delete rule.onlyIf; delete rule.otherwise; return rules; }
      if (!tests.length && !edit.test) refuse(WORDS.refused.nothing);
      rule.onlyIf = edit.match === "all" ? { all: tests.length ? tests : [edit.test!] } : { any: tests.length ? tests : [edit.test!] };
      return rules;
    case "add-test":
      if (!rule.onlyIf) rule.onlyIf = { all: [edit.test] };
      else setTests([...tests, edit.test]);
      return rules;
    case "set-test": {
      if (!tests[edit.index]) refuse(WORDS.refused.notFound);
      const next = [...tests];
      next[edit.index] = edit.test;
      setTests(next);
      return rules;
    }
    case "remove-test": {
      if (!tests[edit.index]) refuse(WORDS.refused.notFound);
      setTests(tests.filter((_, i) => i !== edit.index));
      return rules;
    }
  }
}

/** A question after one change. Choose-one keeps one choice that fits at most: marking one unmarks the others. */
function editQuestion(question: Question, edit: QuestionEdit, fresh: () => string): Question {
  const q = structuredClone(question);
  const move = <T extends { id: string }>(list: T[], id: string, by: -1 | 1) => {
    const at = list.findIndex(entry => entry.id === id);
    if (at < 0) refuse(WORDS.refused.notFound);
    const to = at + by;
    if (to < 0 || to >= list.length) refuse(WORDS.refused.nothing);
    list.splice(to, 0, ...list.splice(at, 1));
  };
  switch (edit.op) {
    case "prompt": q.prompt = words(edit.text)!; return q;
    case "shuffle": if (q.type === "sort") refuse(WORDS.refused.nothing); if (edit.on) q.shuffle = true; else delete q.shuffle; return q;
    case "say-how-many": if (q.type !== "choose-all") refuse(WORDS.refused.nothing); if (edit.on) q.sayHowMany = true; else delete q.sayHowMany; return q;
    case "type": {
      if (q.type === "sort") refuse(WORDS.refused.nothing);
      if (edit.type === "choose-one" && q.choices.filter(choice => choice.fits).length > 1) refuse(WORDS.refused.oneFits);
      const next: Question = { type: edit.type, prompt: q.prompt, choices: q.choices, ...(q.shuffle ? { shuffle: true as const } : {}) };
      return next;
    }
    case "add-choice": case "choice": case "move-choice": case "remove-choice": {
      if (q.type === "sort") refuse(WORDS.refused.nothing);
      if (edit.op === "add-choice") {
        if (q.choices.length >= 8) refuse(WORDS.refused.choices);
        q.choices.push({ id: fresh(), ...WORDS.starter.choice(q.choices.length + 1) });
        return q;
      }
      const choice = q.choices.find(entry => entry.id === edit.choice) ?? refuse(WORDS.refused.notFound);
      if (edit.op === "move-choice") { move(q.choices, choice.id, edit.by); return q; }
      if (edit.op === "remove-choice") {
        if (q.choices.length <= 2) refuse(WORDS.refused.choices);
        q.choices = q.choices.filter(entry => entry !== choice);
        return q;
      }
      if (edit.text !== undefined) choice.text = words(edit.text)!;
      if (edit.feedback !== undefined) choice.feedback = words(edit.feedback)!;
      if (edit.fits !== undefined) {
        if (edit.fits && q.type === "choose-one") q.choices.forEach(entry => { delete entry.fits; });
        if (edit.fits) choice.fits = true; else delete choice.fits;
      }
      return q;
    }
    default: {
      if (q.type !== "sort") refuse(WORDS.refused.nothing);
      switch (edit.op) {
        case "add-group":
          if (q.groups.length >= 4) refuse(WORDS.refused.groups);
          q.groups.push({ id: fresh(), name: WORDS.starter.group(q.groups.length + 1) });
          return q;
        case "group": { const group = q.groups.find(entry => entry.id === edit.group) ?? refuse(WORDS.refused.notFound); group.name = words(edit.name)!; return q; }
        case "remove-group": {
          const group = q.groups.find(entry => entry.id === edit.group) ?? refuse(WORDS.refused.notFound);
          if (q.groups.length <= 2) refuse(WORDS.refused.groups);
          if (q.items.some(item => item.group === group.id)) refuse(WORDS.refused.groupInUse(group.name));
          q.groups = q.groups.filter(entry => entry !== group);
          return q;
        }
        case "add-item":
          if (q.items.length >= 12) refuse(WORDS.refused.items);
          q.items.push({ id: fresh(), text: WORDS.starter.item(q.items.length + 1), group: q.groups[0].id });
          return q;
        case "item": {
          const item = q.items.find(entry => entry.id === edit.item) ?? refuse(WORDS.refused.notFound);
          if (edit.text !== undefined) item.text = words(edit.text)!;
          if (edit.group !== undefined) { if (!q.groups.some(group => group.id === edit.group)) refuse(WORDS.refused.notFound); item.group = edit.group; }
          if (edit.feedback !== undefined) { if (edit.feedback && /\S/.test(edit.feedback)) item.feedback = edit.feedback; else delete item.feedback; }
          return q;
        }
        case "move-item": move(q.items, edit.item, edit.by); return q;
        case "remove-item":
          if (!q.items.some(entry => entry.id === edit.item)) refuse(WORDS.refused.notFound);
          if (q.items.length <= 2) refuse(WORDS.refused.items);
          q.items = q.items.filter(entry => entry.id !== edit.item);
          return q;
      }
    }
  }
}

/** Where narration lives: the slide itself or one of its panels, and how announcements name it. */
function narrationHost(slide: Slide, panelId?: string): { host: Slide | Panel; where: string } {
  if (!panelId) return { host: slide, where: WORDS.narration.slide.toLowerCase() };
  const panel = slide.panels.find(entry => entry.id === panelId) ?? refuse(WORDS.refused.notFound);
  return { host: panel, where: panel.name };
}

/** About how long a script takes to say, at 150 words a minute, for captions made before there is a recording. */
export const spokenSeconds = (script: string) => Math.max(2, Math.round(script.split(/\s+/).filter(Boolean).length / 2.5 * 10) / 10);

/** How many narrations and videos name a captions item. */
function captionUses(course: SlideCourse, id: string): number {
  let uses = course.media.filter(item => item.captions === id).length;
  for (const slide of allSlides(course)) for (const narration of [slide.narration, ...slide.panels.map(panel => panel.narration)]) if (narration?.captions === id) uses++;
  return uses;
}

/**
 * Puts cues into the narration's own captions item, kept in the course. An item another narration or a video also
 * uses is left as it is, and this narration gets a new one.
 */
function ownCaptions(course: SlideCourse, narration: Narration, cues: Cue[], title: string, fresh: () => string): void {
  const current = narration.captions ? course.media.find(item => item.id === narration.captions) : undefined;
  const bytes = new TextEncoder().encode(writeVtt(cues)).length;
  if (current && current.kind === "captions" && captionUses(course, current.id) <= 1) {
    // The cues are now kept in the course, so a file the item named before is no longer its source.
    course.media = course.media.map(item => {
      if (item !== current) return item;
      const kept: MediaItem = { ...item, cues, bytes, type: "text/vtt" };
      delete kept.src;
      return kept;
    });
    return;
  }
  const item: MediaItem = { id: fresh(), kind: "captions", type: "text/vtt", bytes, title: `${WORDS.narration.captions}: ${title}`.slice(0, 120), cues };
  course.media = [...course.media, item];
  narration.captions = item.id;
}

/** The sentences of a script, for "Appears at". */
export const scriptSentences = (script: string) => splitSentences(script);

/** The fields each kind of object lets the Properties panel and the Objects list change. */
const COMMON: (keyof ObjectPatch)[] = ["name", "locked", "skip", "startHidden", "cue"];
export const PATCH_FIELDS: Record<SlideObject["kind"], (keyof ObjectPatch)[]> = {
  title: [...COMMON],
  text: [...COMMON, "size", "align", "ruled", "start", "marks"],
  shape: [...COMMON, "shape", "fill", "outline", "stroke", "dashed", "direction", "size", "align", "ruled", "start", "marks", "description"],
  picture: [...COMMON, "media", "fit", "focus", "alt", "decorative"],
  button: [...COMMON, "label", "style"],
  cards: [...COMMON, "prompt"],
  question: [...COMMON],
  video: [...COMMON],
};

/** A media item's name in announcements: its title, the last part of its address, or what the picture shows. */
export function mediaName(item: Pick<MediaItem, "src" | "title" | "kind" | "alt">): string {
  return ownName(item) ?? shows(item) ?? item.kind;
}

/** The name a file came with. An added file is kept under a name made from what it holds, which says nothing to a person. */
function ownName(item: Pick<MediaItem, "src" | "title">): string | undefined {
  const last = item.src?.split("/").pop() ?? "";
  return item.title || (last.startsWith("bucket:") ? undefined : last || undefined);
}

/** The first sentence of a picture's description, cut between words where it is long. */
function shows(item: Pick<MediaItem, "alt">): string | undefined {
  const first = /^.*?[.!?](?=\s|$)/.exec(item.alt?.trim().replace(/\s+/g, " ") ?? "")?.[0].slice(0, -1) ?? item.alt?.trim();
  if (!first || first.length <= 64) return first || undefined;
  return `${first.slice(0, 64).replace(/[\s,;:]+\S*$/, "")}…`;
}

/**
 * A name for each of a course's files, for choosing one from a list: something a person can tell it by, and no two the
 * same. A file that came with a name goes by that. One without goes by what the picture shows, or by its kind and the
 * first slide it is on. A document's name says whether it is a PDF or a Word document.
 */
export function mediaNames(course: SlideCourse): Map<string, string> {
  const names = new Map<string, string>(), given = new Map<string, number>(), slides = allSlides(course);
  for (const item of course.media) {
    const kind = MEDIA_KIND_NAMES[item.kind], on = () => slides.find(slide => namedOn(slide).has(item.id))?.title;
    const plain = withKind(ownName(item) ?? shows(item) ?? [kind, on()].filter(Boolean).join(": "), item.type);
    const times = (given.get(plain) ?? 0) + 1;
    given.set(plain, times);
    names.set(item.id, times > 1 ? `${plain} (${times})` : plain);
  }
  return names;
}

/** A text or a shape on a slide, for changing its words. */
function withWords(slide: Slide, objectId: string): Extract<SlideObject, { kind: "text" | "shape" }> & { paragraphs?: Paragraph[] } {
  const object = locate(slide, objectId)?.object;
  return object?.kind === "text" || object?.kind === "shape" ? object : refuse(WORDS.refused.notFound);
}

/** How {{Value name}} marks are read and written for a course. */
export const valueNames = (course: SlideCourse): ValueNames => ({ values: name => valueByName(course, name), nameOf: id => valueName(course, id) });

/** The words of a text or of a shape as an author types them: a line for each paragraph or list row, with its marks. */
export const writeLines = (course: SlideCourse, paragraphs: readonly Paragraph[] | undefined): string =>
  (paragraphs ?? []).map(paragraph => writeMarks(paragraph.runs, id => valueName(course, id)).replace(/\s*\n\s*/g, " ")).join("\n");

/** A row of a list as other programs copy one: a bullet, or a number and a tab, before its words. */
const PASTED_ROW = /^(?:(?<bullet>[\u2022\u00b7\u25aa\u25ab\u25e6\u2023\u25cf\u25cb\uf0b7])|(?<number>\d{1,3}[.)])(?=\t))\s+(?=\S)/;

/**
 * Typed or pasted lines as paragraphs. A line that did not change keeps its paragraph as it was, and one that did keeps
 * its style. A new line has the style of the line before it, except that body text follows a heading. Empty lines are
 * passed over.
 */
function readLines(course: SlideCourse, text: string, before: readonly Paragraph[]): Paragraph[] {
  const lines = text.split(/\r\n|\r|\n/).map(line => line.trim()).filter(Boolean);
  const was = before.map(paragraph => writeLines(course, [paragraph]).trim());
  const most = Math.min(lines.length, was.length);
  let first = 0, last = 0;
  while (first < most && lines[first] === was[first]) first++;
  while (last < most - first && lines[lines.length - 1 - last] === was[was.length - 1 - last]) last++;
  const kept = before.slice(before.length - last), changed = before.slice(first, before.length - last), all = before.slice(0, first);
  lines.slice(first, lines.length - last).forEach((line, n) => {
    const row = PASTED_ROW.exec(line)?.groups, above = all.at(-1)?.style ?? "body";
    const style = row ? (row.bullet ? "list" : "numbered") : changed[n]?.style ?? (above === "heading" || above === "subheading" ? "body" : above);
    all.push({ style, runs: withValues(course, line.replace(PASTED_ROW, "")) });
  });
  return [...all, ...kept];
}

/** Slide ids in the order the course has them. */
function inCourseOrder(course: SlideCourse, ids: string[]): string[] {
  const chosen = new Set(ids);
  return allSlides(course).filter(slide => chosen.has(slide.id)).map(slide => slide.id);
}

/** After slides are removed: actions on other slides that went to them, and tests that asked about them, go too. */
function dropSlideReferences(course: SlideCourse, gone: Set<string>): Dropped {
  const dropped: Dropped = { actions: 0, rules: 0 };
  course.sections.forEach(section => section.slides.forEach((slide, i) => {
    const copy = structuredClone(slide);
    const count = dropActions(everyObject(copy), action => action.do === "go-to" && action.slide !== undefined && gone.has(action.slide), test => "slide" in test && gone.has(test.slide));
    if (JSON.stringify(copy) !== JSON.stringify(slide)) section.slides[i] = copy;
    dropped.actions += count.actions;
    dropped.rules += count.rules;
  }));
  return dropped;
}
