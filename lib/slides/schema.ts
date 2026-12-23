/**
 * The slide course format: one versioned JSON document holding a course of sections, slides, objects and panels.
 * docs/SLIDE-FORMAT.md describes every field.
 *
 * Every object here is strict, so an unknown field is an error. Rules that reach across the course (ids, references,
 * boxes, reading order, sense rules) are refinements in `checkCourse`. The types the editor and the player are
 * written against come from this schema, so there is one place to change when something is added.
 *
 * `checkSlideFile` checks a whole file and returns plain messages, each naming the section, slide and object.
 *
 * Imports here are relative, so scripts can load this file with Node as it is.
 */
import { z } from "zod";
import { DESIGN_IDS, PLACEHOLDER_ROLES } from "./designs.ts";
import { collectIds, ID_PATTERN, isBuiltInValue } from "./ids.ts";
import { isAllowedLink } from "./inline.ts";
import { LOOK_ID, MIN_BUTTON_UNITS, SLIDE_BACKGROUNDS, STAGE, SWATCHES, TEXT_UNITS } from "./look.ts";
import { checkReadingOrder, slideObjects } from "./reading-order.ts";
import { splitSentences } from "./captions.ts";

export const FORMAT = "slide-course";
export const VERSION = 1;
/**
 * The largest number a slide can have. A learner's saved progress keeps one bit for each number ever given out, and a
 * SCORM 1.2 learning system has to keep only 4,096 characters of it (browser/slide-player/saving.ts): at this bound
 * the viewed slides take 1,684 characters, which leaves room for the marks and the recording places.
 */
export const MOST_SLIDE_NUMBER = 9_999;

const id = z.string().regex(ID_PATTERN, "Use an id of 8 to 16 small letters and numbers that starts with a letter.");
/** Words: any text with at least one visible character. Never trimmed, so what is saved is what was typed. */
const words = (most?: number) => {
  const text = z.string().regex(/\S/, "Write some words here.");
  return most ? text.max(most, `Use at most ${most} characters here.`) : text;
};
const box = z.strictObject({ x: z.int().min(0), y: z.int().min(0), w: z.int().min(1), h: z.int().min(1) });
const link = z.string().refine(isAllowedLink, "Use an https: address, or an address on this site that starts with /.");
const scalar = z.union([z.boolean(), z.number(), z.string()]);

export const run = z.strictObject({
  text: z.string().min(1, "A run needs at least one character."),
  strong: z.literal(true).optional(),
  em: z.literal(true).optional(),
  href: link.optional(),
  /** Shows a value's current words in place of `text`. */
  value: id.optional(),
});

export const PARAGRAPH_STYLES = ["heading", "subheading", "body", "list", "numbered", "quote"] as const;
export const paragraph = z.strictObject({
  style: z.enum(PARAGRAPH_STYLES),
  runs: z.array(run).min(1, "A paragraph needs at least one run of words."),
});

/** A custom look: another label for a button, other words for a text or shape, or another picture. */
export const look = z.strictObject({
  id, name: words(60),
  label: words(80).optional(),
  paragraphs: z.array(paragraph).min(1).optional(),
  media: id.optional(),
  alt: words(300).optional(),
});

export const test = z.union([
  z.strictObject({ value: id, is: z.enum(["equal", "not-equal", "at-least", "at-most"]), to: scalar }),
  z.strictObject({ object: id, was: z.literal("selected") }),
  z.strictObject({ panel: id, was: z.literal("opened") }),
  z.strictObject({ slide: id, was: z.literal("viewed") }),
]);
export const condition = z.union([z.strictObject({ all: z.array(test).min(1) }), z.strictObject({ any: z.array(test).min(1) })]);

export const action = z.discriminatedUnion("do", [
  z.strictObject({ do: z.literal("show-panel"), panel: id }),
  z.strictObject({ do: z.literal("close-panel") }),
  z.strictObject({ do: z.literal("go-to"), slide: z.union([z.literal("next"), z.literal("previous"), id]) }),
  z.strictObject({ do: z.literal("show"), object: id }),
  z.strictObject({ do: z.literal("change-look"), object: id, look: z.union([z.literal("normal"), id]) }),
  z.strictObject({ do: z.literal("set-value"), value: id, to: scalar }),
  z.strictObject({ do: z.literal("add-to-value"), value: id, amount: z.number() }),
  z.strictObject({ do: z.literal("switch-value"), value: id }),
  z.strictObject({ do: z.literal("play-narration") }),
  /** Hands the learner one of the course's downloads. */
  z.strictObject({ do: z.literal("download"), file: id }),
]);
export const ACTIONS = ["show-panel", "close-panel", "go-to", "show", "change-look", "set-value", "add-to-value", "switch-value", "play-narration", "download"] as const;

/** The one event, "when the learner selects this": the actions run in order, or `otherwise` when `onlyIf` fails. */
export const actionRule = z.strictObject({
  onlyIf: condition.optional(),
  then: z.array(action).min(1, "Give at least one action."),
  otherwise: z.array(action).min(1).optional(),
});

const choice = z.strictObject({ id, text: words(300), fits: z.literal(true).optional(), feedback: words(600) });
export const question = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("choose-one"), prompt: words(400), choices: z.array(choice).min(2).max(8), shuffle: z.literal(true).optional() }),
  z.strictObject({ type: z.literal("choose-all"), prompt: words(400), choices: z.array(choice).min(2).max(8), sayHowMany: z.literal(true).optional(), shuffle: z.literal(true).optional() }),
  z.strictObject({
    type: z.literal("sort"), prompt: words(400),
    groups: z.array(z.strictObject({ id, name: words(80) })).min(2).max(4),
    items: z.array(z.strictObject({ id, text: words(300), group: id, feedback: words(600).optional() })).min(2).max(12),
  }),
]);

const common = {
  id,
  name: words(80),
  box,
  role: z.enum(PLACEHOLDER_ROLES).optional(),
  startHidden: z.literal(true).optional(),
  reading: z.literal("skip").optional(),
  locked: z.literal(true).optional(),
  /** Appears at sentence n of the slide's narration, only while narration plays. */
  cue: z.int().min(1).optional(),
  looks: z.array(look).optional(),
};

/** How the paragraphs of a text, or of a shape with words, are laid out as rows. */
const rows = {
  /** A ruled list: the paragraphs and list rows share the box's height, with a hairline between them. */
  ruled: z.literal(true).optional(),
  /** The number the first numbered row carries, for a list that goes on from the slide before. Left out: 1. */
  start: z.int().min(1).max(999).optional(),
  /** What stands before each row of a ruled list. "box": an open box, for rows that are things to do. Left out: a small square. */
  marks: z.enum(["box"]).optional(),
};

export const OBJECT_KINDS = ["title", "text", "shape", "picture", "button", "cards", "question", "video"] as const;
export const slideObject = z.discriminatedUnion("kind", [
  /** Draws slide.title as the slide's h1. At most one on a slide. */
  z.strictObject({ kind: z.literal("title"), ...common }),
  z.strictObject({
    kind: z.literal("text"), ...common,
    paragraphs: z.array(paragraph).min(1, "A text needs at least one paragraph."),
    /** "body" (28 units) or "large" (32 units); a number sets the size in units, from 24 to 240. */
    size: z.union([z.enum(["body", "large"]), z.int().min(TEXT_UNITS.minimum, `Text is never smaller than ${TEXT_UNITS.minimum} units.`).max(TEXT_UNITS.maximum, `Text is at most ${TEXT_UNITS.maximum} units.`)]).optional(),
    align: z.enum(["start", "center"]).optional(),
    ...rows,
  }),
  z.strictObject({
    kind: z.literal("shape"), ...common,
    shape: z.enum(["rectangle", "rounded", "circle", "line", "arrow"]),
    fill: z.enum(SWATCHES).optional(),
    outline: z.enum(SWATCHES).optional(),
    /** What the shape means. A shape with no words and no description is decorative. */
    description: words(300).optional(),
    paragraphs: z.array(paragraph).min(1).optional(),
    /** How thick the outline, or a line or an arrow's shaft, is drawn, in units. Left out: 4 for an outline; a line or a block arrow fills its box. */
    stroke: z.int().min(1).max(16).optional(),
    /** A dashed outline or line: something missing, or still to come. */
    dashed: z.literal(true).optional(),
    /** Which way an arrow points. Left out: right. */
    direction: z.enum(["right", "left", "up", "down"]).optional(),
    /** The size of the shape's words, as for a text. Left out: body. */
    size: z.union([z.enum(["body", "large"]), z.int().min(TEXT_UNITS.minimum, `Text is never smaller than ${TEXT_UNITS.minimum} units.`).max(TEXT_UNITS.maximum, `Text is at most ${TEXT_UNITS.maximum} units.`)]).optional(),
    /** How the shape's words sit across it. Left out: at the start, or in the middle of a small shape such as a number mark. */
    align: z.enum(["start", "center"]).optional(),
    ...rows,
  }),
  z.strictObject({
    kind: z.literal("picture"), ...common,
    media: id,
    fit: z.enum(["fill", "fit"]),
    /** The part to keep in view when the picture is trimmed: a CSS object-position, such as "50% 20%". */
    focus: z.string().regex(/^\d{1,3}% \d{1,3}%$/, 'Give the part to keep in view as two percentages, such as "50% 20%".').optional(),
    alt: words(300).optional(),
    decorative: z.literal(true).optional(),
  }),
  z.strictObject({ kind: z.literal("button"), ...common, label: words(80), style: z.enum(["primary", "secondary"]), when: z.array(actionRule) }),
  /** Reveal cards: each card is a button that shows its back in place, and can be turned back. */
  z.strictObject({
    kind: z.literal("cards"), ...common,
    prompt: words(400).optional(),
    cards: z.array(z.strictObject({ id, front: words(200), back: words(600) })).min(2, "Reveal cards need at least two cards.").max(8, "Use at most eight reveal cards."),
  }),
  /** A practice question: optional, never scored. */
  z.strictObject({ kind: z.literal("question"), ...common, question }),
  z.strictObject({ kind: z.literal("video"), ...common, media: id, poster: id.optional() }),
]);

export const narration = z.strictObject({
  /** The recording, MP3 or M4A. Absent while it is still to be recorded. */
  media: id.optional(),
  /** The exact words spoken, paragraphs separated by a blank line: also the transcript. */
  script: words(),
  /** How to say it, for narration made by a speech service (deferred). Never shown. */
  sayAs: words().optional(),
  /** A captions media item, made from the script or uploaded. */
  captions: id.optional(),
  /** The author listened and checked the captions against the recording. */
  captionsChecked: z.literal(true).optional(),
  /** What a transcript reader should know that is not speech, such as music. */
  note: words(300).optional(),
});

export const panel = z.strictObject({
  id, name: words(80),
  kind: z.enum(["panel", "dialog"]),
  /** The panel's h2. Focus lands here when it opens. */
  heading: words(120),
  /** Where it sits on the stage. */
  area: box,
  /** Positioned in stage units, inside `area`. */
  objects: z.array(slideObject),
  narration: narration.optional(),
});

export const slide = z.strictObject({
  id,
  /** Permanent and unique, below the course's nextNumber: the slide's place in saved progress. */
  number: z.int().min(1).max(MOST_SLIDE_NUMBER, `A slide number is at most ${MOST_SLIDE_NUMBER.toLocaleString("en-US")}, so that a learner's saved progress fits in every learning system.`),
  /** The slide's h1, its Contents entry and part of the window title. */
  title: words(120),
  design: z.enum(DESIGN_IDS),
  background: z.enum(SLIDE_BACKGROUNDS),
  /** A "go deeper" slide: reachable and listed, but not needed to complete the course. */
  extra: z.literal(true).optional(),
  /** The base of the slide, back to front. */
  objects: z.array(slideObject),
  panels: z.array(panel),
  narration: narration.optional(),
  /** Only when the author changed the automatic order. */
  readingOrder: z.array(id).optional(),
  /** Design notes and source references. Never exported. */
  authorNote: z.string().optional(),
});

export const section = z.strictObject({ id, title: words(120), slides: z.array(slide).min(1, "A section needs at least one slide.") });

export const cue = z.strictObject({ start: z.number().min(0), end: z.number().min(0), text: words() });

export const MEDIA_KINDS = ["picture", "audio", "video", "captions", "document"] as const;
export const mediaItem = z.strictObject({
  id,
  kind: z.enum(MEDIA_KINDS),
  /** "/site/path.ext", a file the application serves, or "bucket:<sha256>.<ext>", an uploaded file. */
  src: z.string().regex(/^(?:\/(?!\/)\S+|bucket:[a-f0-9]{64}\.[a-z0-9]{2,5})$/, 'Give "/" and the file\'s address on this site, or a "bucket:" name.').optional(),
  type: z.string().regex(/^[a-z]+\/[a-z0-9.+-]+$/, "Give the file's type, such as audio/mpeg."),
  bytes: z.int().min(0),
  width: z.int().positive().optional(),
  height: z.int().positive().optional(),
  seconds: z.number().positive().optional(),
  /** Pictures: the description every use starts from. */
  alt: words(300).optional(),
  decorative: z.literal(true).optional(),
  /** Audio or video used outside narration: the words, one entry for each paragraph. */
  transcript: z.array(words()).min(1).optional(),
  /** Video: its captions. */
  captions: id.optional(),
  /** Documents: "Planning sheet". */
  title: words(120).optional(),
  credit: words(300).optional(),
  /** Captions made from a script and kept in the course rather than in a file. */
  cues: z.array(cue).min(1).optional(),
});

export const value = z.strictObject({ id, name: words(60), type: z.enum(["yes-no", "number", "text"]), start: scalar });

const courseFields = z.strictObject({
  /** Permanent: the SCORM manifest identifier is "course-<id>". */
  id,
  /** Names the packages and the One DSD address. May change. */
  slug: z.string().regex(/^[a-z0-9-]{3,60}$/, "Use 3 to 60 small letters, numbers and hyphens."),
  title: words(120),
  shortTitle: words(60).optional(),
  /**
   * Which application the course is for: `dsd` (One DSD, the default, when this is left out) or `dhs` (One DHS). The
   * header of every package, and the address its links to the application open, follow it (lib/slides/applications.ts).
   */
  application: z.enum(["dsd", "dhs"], 'Write "dsd" for One DSD or "dhs" for One DHS, or leave this out for One DSD.').optional(),
  /** On the start slide. */
  summary: words(300),
  minutes: z.int().min(1).max(600).optional(),
  language: z.literal("en"),
  cover: z.strictObject({ media: id, alt: words(300).optional() }).optional(),
  look: z.literal(LOOK_ID),
  resume: z.enum(["offer", "start-over"]),
  nextNumber: z.int().min(2).max(MOST_SLIDE_NUMBER + 1, `A course gives out at most ${MOST_SLIDE_NUMBER.toLocaleString("en-US")} slide numbers, so its next number is at most ${(MOST_SLIDE_NUMBER + 1).toLocaleString("en-US")}.`),
  values: z.array(value),
  sections: z.array(section).min(1, "A course needs at least one section."),
  /** Files learners take away. Each is listed under More, and a button can hand it over ("download", above). */
  downloads: z.array(z.strictObject({ id, title: words(120), media: id })),
  media: z.array(mediaItem),
});

export type Run = z.infer<typeof run>;
export type Paragraph = z.infer<typeof paragraph>;
export type Look = z.infer<typeof look>;
export type Test = z.infer<typeof test>;
export type Condition = z.infer<typeof condition>;
export type Action = z.infer<typeof action>;
export type ActionRule = z.infer<typeof actionRule>;
export type Question = z.infer<typeof question>;
export type Choice = z.infer<typeof choice>;
export type SlideObject = z.infer<typeof slideObject>;
export type ObjectKind = SlideObject["kind"];
export type Narration = z.infer<typeof narration>;
export type Panel = z.infer<typeof panel>;
export type Slide = z.infer<typeof slide>;
export type Section = z.infer<typeof section>;
export type Cue = z.infer<typeof cue>;
export type MediaItem = z.infer<typeof mediaItem>;
export type Value = z.infer<typeof value>;
export type SlideCourse = z.infer<typeof courseFields>;
export type SlideCourseFile = { format: typeof FORMAT; version: typeof VERSION; course: SlideCourse };

type Path = (string | number)[];
const kindOf = (start: unknown) => typeof start === "boolean" ? "yes-no" : typeof start === "number" ? "number" : "text";
const article = (word: string) => (/^[aeiou]/.test(word) ? "an " : "a ") + word;

/** Rules that reach across the course. Each problem points at the section, slide and object it is about. */
function checkCourse(course: SlideCourse, context: z.RefinementCtx) {
  const problem = (message: string, path: Path) => context.addIssue({ code: "custom", message, path });

  // Ids: unique across the course, and none of the player's own.
  const seen = new Set<string>();
  for (const { id: found, path } of collectIds(course)) {
    if (found === "previous" || isBuiltInValue(found)) problem(`"${found}" is kept for the player. Use another id.`, path);
    else if (seen.has(found)) problem(`The id ${found} is used twice. Every id in a course is different.`, path);
    seen.add(found);
  }

  const media = new Map(course.media.map(item => [item.id, item]));
  const needMedia = (mediaId: string, kinds: MediaItem["kind"][], path: Path, what: string) => {
    const item = media.get(mediaId);
    if (!item) problem(`${what} uses media ${mediaId}, which is not in the course's media list.`, path);
    else if (!kinds.includes(item.kind)) problem(`${what} needs ${kinds.map(article).join(" or ")} file, and media ${mediaId} is ${article(item.kind)} file.`, path);
  };
  course.media.forEach((item, m) => {
    const at: Path = ["media", m];
    if (item.kind === "captions" ? !item.src && !item.cues : !item.src) problem(item.kind === "captions" ? "Captions need a WebVTT file or cues." : "This media item needs the address of its file.", at);
    if (item.cues && item.kind !== "captions") problem("Only captions keep cues.", at);
    item.cues?.forEach((entry, c) => { if (entry.end < entry.start) problem(`Cue ${c + 1} ends before it starts.`, [...at, "cues", c]); });
    if (item.captions) needMedia(item.captions, ["captions"], at, "This video");
    if (item.captions && item.kind !== "video") problem("Only a video names its captions here; narration names them in the slide.", at);
  });
  if (course.cover) needMedia(course.cover.media, ["picture"], ["cover"], "The cover");
  course.downloads.forEach((entry, d) => needMedia(entry.media, ["document", "picture", "audio", "video"], ["downloads", d], "This download"));
  const downloads = new Set(course.downloads.map(entry => entry.id));

  const values = new Map(course.values.map(entry => [entry.id, entry]));
  course.values.forEach((entry, v) => {
    if (kindOf(entry.start) !== entry.type) problem(`A ${entry.type} value needs a ${entry.type} start, such as ${entry.type === "yes-no" ? "false" : entry.type === "number" ? "0" : '""'}.`, ["values", v]);
  });

  const slideIds = new Set<string>();
  const numbers = new Map<number, string>();
  let mainPath = 0;
  course.sections.forEach(entry => entry.slides.forEach(item => slideIds.add(item.id)));

  course.sections.forEach((entry, s) => entry.slides.forEach((item, l) => {
    const at: Path = ["sections", s, "slides", l];
    if (!item.extra) mainPath++;
    if (numbers.has(item.number)) problem(`Slide number ${item.number} is already used by another slide. Each slide keeps its own number.`, [...at, "number"]);
    numbers.set(item.number, item.id);
    if (item.number >= course.nextNumber) problem(`The slide number ${item.number} is not below the course's next number (${course.nextNumber}). Raise nextNumber, or take the number from it.`, [...at, "number"]);
    checkSlide(item, at);
  }));
  if (!mainPath) problem("Every slide is marked extra. At least one slide must be on the main path.", ["sections"]);

  function checkNarration(entry: Narration, at: Path) {
    if (entry.media) needMedia(entry.media, ["audio"], [...at, "media"], "The narration");
    if (entry.captions) needMedia(entry.captions, ["captions"], [...at, "captions"], "The narration");
    if (entry.captionsChecked && !entry.captions) problem("Captions are marked as checked, but the narration has no captions.", at);
  }

  function checkSlide(item: Slide, at: Path) {
    const everything = slideObjects(item);
    const objects = new Map(everything.map(({ object }) => [object.id, object]));
    const panels = new Map(item.panels.map(entry => [entry.id, entry]));
    const titles = everything.filter(({ object }) => object.kind === "title");
    // Each title after the first is named, so the message points at the one to remove.
    for (const { object, panel: home } of titles.slice(1)) {
      const where: Path = home ? [...at, "panels", item.panels.indexOf(home), "objects", home.objects.indexOf(object)] : [...at, "objects", item.objects.indexOf(object)];
      problem(`This slide has ${titles.length} title objects. A slide has at most one; it draws the slide's title as its heading.`, where);
    }
    const sentences = item.narration ? splitSentences(item.narration.script).length : 0;
    if (item.narration) checkNarration(item.narration, [...at, "narration"]);

    const placeObject = (object: SlideObject, path: Path, area: { x: number; y: number; w: number; h: number }, inPanel: string | null) => {
      const { x, y, w, h } = object.box;
      if (inPanel === null && (x + w > STAGE.width || y + h > STAGE.height)) problem(`The box reaches ${x + w} across and ${y + h} down. It must sit inside the ${STAGE.width} by ${STAGE.height} stage.`, [...path, "box"]);
      if (inPanel !== null && (x < area.x || y < area.y || x + w > area.x + area.w || y + h > area.y + area.h)) problem(`The box (${x}, ${y}, ${w} by ${h}) must sit inside its panel's area (${area.x}, ${area.y}, ${area.w} by ${area.h}).`, [...path, "box"]);
      if (object.kind === "title" && inPanel !== null) problem("A title object belongs on the slide itself, not in a panel.", path);
      if (object.cue !== undefined) {
        if (inPanel !== null) problem("Objects in a panel cannot be timed: panels have no timeline of their own.", [...path, "cue"]);
        else if (!item.narration) problem(`This object appears at sentence ${object.cue}, but the slide has no narration script.`, [...path, "cue"]);
        else if (object.cue > sentences) problem(`This object appears at sentence ${object.cue}, and the narration has ${sentences} ${sentences === 1 ? "sentence" : "sentences"}.`, [...path, "cue"]);
      }
      const runs = (paragraphs: Paragraph[] | undefined, where: Path) => paragraphs?.forEach((p, i) => p.runs.forEach((r, j) => {
        if (r.value && !values.has(r.value) && !isBuiltInValue(r.value)) problem(`These words show value ${r.value}, which the course does not have.`, [...where, i, "runs", j, "value"]);
      }));
      if (object.kind === "text" || object.kind === "shape") runs(object.paragraphs, [...path, "paragraphs"]);
      if (object.kind === "picture") needMedia(object.media, ["picture"], [...path, "media"], "This picture");
      if (object.kind === "video") {
        needMedia(object.media, ["video"], [...path, "media"], "This video");
        if (object.poster) needMedia(object.poster, ["picture"], [...path, "poster"], "The video's poster");
      }
      if (object.kind === "button" && h < MIN_BUTTON_UNITS) problem(`A button is at least ${MIN_BUTTON_UNITS} units tall, so it stays at least 44 pixels on the smallest slide. This one is ${h}.`, [...path, "box"]);
      object.looks?.forEach((entry, k) => {
        const where: Path = [...path, "looks", k];
        if (entry.label && object.kind !== "button") problem("Only a button's look can change its label.", where);
        if (entry.paragraphs && object.kind !== "text" && object.kind !== "shape") problem("Only a text or a shape's look can change its words.", where);
        if ((entry.media || entry.alt) && object.kind !== "picture") problem("Only a picture's look can change its picture.", where);
        if (entry.media) needMedia(entry.media, ["picture"], [...where, "media"], "This look");
        runs(entry.paragraphs, [...where, "paragraphs"]);
      });
      if (object.kind === "question") {
        const q = object.question;
        if (q.type === "choose-one" && q.choices.filter(c => c.fits).length > 1) problem(`This choose-one question has ${q.choices.filter(c => c.fits).length} choices that fit. At most one fits; use "choose all that apply" for more.`, [...path, "question", "choices"]);
        if (q.type === "sort") {
          const groups = new Set(q.groups.map(g => g.id));
          q.items.forEach((entry, i) => { if (!groups.has(entry.group)) problem(`The item "${entry.text}" is sorted into group ${entry.group}, which this question does not have.`, [...path, "question", "items", i, "group"]); });
        }
      }
      if (object.kind === "button") object.when.forEach((rule, r) => {
        const where: Path = [...path, "when", r];
        if (rule.onlyIf) ("all" in rule.onlyIf ? rule.onlyIf.all : rule.onlyIf.any).forEach((entry, t) => checkTest(entry, [...where, "onlyIf", "all" in rule.onlyIf! ? "all" : "any", t]));
        rule.then.forEach((entry, a) => checkAction(entry, [...where, "then", a], inPanel));
        rule.otherwise?.forEach((entry, a) => checkAction(entry, [...where, "otherwise", a], inPanel));
      });
    };

    const valueRule = (valueId: string, path: Path, kinds?: Value["type"][], to?: unknown) => {
      const entry = values.get(valueId);
      if (!entry) return problem(`Value ${valueId} is not one of the course's values.`, path);
      if (kinds && !kinds.includes(entry.type)) problem(`Value "${entry.name}" is ${article(entry.type)} value; this needs ${kinds.map(article).join(" or ")} value.`, path);
      if (to !== undefined && kindOf(to) !== entry.type) problem(`Value "${entry.name}" is ${article(entry.type)} value, and ${JSON.stringify(to)} is not.`, path);
    };

    /** `home` is the panel the button is in, or null on the slide itself. */
    function checkAction(entry: Action, path: Path, home: string | null) {
      switch (entry.do) {
        case "show-panel": if (!panels.has(entry.panel)) problem(`The action opens panel ${entry.panel}, which is not on this slide.`, path); break;
        case "go-to": if (entry.slide !== "next" && entry.slide !== "previous" && !slideIds.has(entry.slide)) problem(`The action goes to slide ${entry.slide}, which is not in the course.`, path); break;
        case "show": {
          const target = objects.get(entry.object);
          if (!target) problem(`The action shows object ${entry.object}, which is not on this slide.`, path);
          break;
        }
        case "change-look": {
          const target = objects.get(entry.object);
          if (!target) problem(`The action changes the look of object ${entry.object}, which is not on this slide.`, path);
          else if (entry.look !== "normal" && !target.looks?.some(l => l.id === entry.look)) problem(`Object "${target.name}" has no look ${entry.look}.`, path);
          break;
        }
        case "set-value": valueRule(entry.value, path, undefined, entry.to); break;
        case "add-to-value": valueRule(entry.value, path, ["number"]); break;
        case "switch-value": valueRule(entry.value, path, ["yes-no"]); break;
        // It plays the narration where its button is: the panel's own, or else the slide's.
        case "play-narration": if (!item.narration && !(home !== null && panels.get(home)?.narration)) problem(home === null ? "The action plays the slide's narration, and this slide has none. A button in a panel with narration can play the panel's." : "The action plays narration, and neither this panel nor its slide has any.", path); break;
        case "download": if (!downloads.has(entry.file)) problem(`The action downloads file ${entry.file}, which is not one of the course's downloads.`, path); break;
        case "close-panel": break;
      }
    }

    function checkTest(entry: Test, path: Path) {
      if ("value" in entry) valueRule(entry.value, path, entry.is === "at-least" || entry.is === "at-most" ? ["number"] : undefined, entry.to);
      else if ("object" in entry) { if (!objects.has(entry.object)) problem(`The condition asks about object ${entry.object}, which is not on this slide.`, path); }
      else if ("panel" in entry) { if (!panels.has(entry.panel)) problem(`The condition asks about panel ${entry.panel}, which is not on this slide.`, path); }
      else if (!slideIds.has(entry.slide)) problem(`The condition asks about slide ${entry.slide}, which is not in the course.`, path);
    }

    item.objects.forEach((object, o) => placeObject(object, [...at, "objects", o], { x: 0, y: 0, w: STAGE.width, h: STAGE.height }, null));
    item.panels.forEach((entry, p) => {
      const { x, y, w, h } = entry.area;
      if (x + w > STAGE.width || y + h > STAGE.height) problem(`The panel's area reaches ${x + w} across and ${y + h} down. It must sit inside the ${STAGE.width} by ${STAGE.height} stage.`, [...at, "panels", p, "area"]);
      if (entry.narration) checkNarration(entry.narration, [...at, "panels", p, "narration"]);
      entry.objects.forEach((object, o) => placeObject(object, [...at, "panels", p, "objects", o], entry.area, entry.id));
    });

    if (item.readingOrder) {
      const lookup = (mediaId: string) => media.get(mediaId);
      const { missing, extra, repeated } = checkReadingOrder(item, item.readingOrder, lookup);
      const named = (ids: string[]) => ids.map(entry => objects.get(entry) ? `"${objects.get(entry)!.name}" (${entry})` : entry).join(", ");
      const parts = [
        missing.length ? `it leaves out ${named(missing)}` : "",
        extra.length ? `it lists ${named(extra)}, which ${extra.length === 1 ? "is" : "are"} not read on this slide` : "",
        repeated.length ? `it lists ${named(repeated)} more than once` : "",
      ].filter(Boolean);
      if (parts.length) problem(`The reading order must list every object that is read on this slide exactly once: ${parts.join("; ")}.`, [...at, "readingOrder"]);
    }
  }
}

export const slideCourse = courseFields.superRefine(checkCourse);
export const slideCourseFile = z.strictObject({ format: z.literal(FORMAT), version: z.literal(VERSION), course: slideCourse });

/** Where a problem is, in words: the section, slide, panel and object, from the path the check gave. */
export function describePath(file: unknown, path: readonly PropertyKey[]): { where: string; field: string } {
  const parts: string[] = [];
  let node: unknown = file;
  let field: string[] = [];
  const read = (key: PropertyKey) => (node && typeof node === "object" ? (node as Record<PropertyKey, unknown>)[key] : undefined);
  const text = (value: unknown, key: string) => {
    const entry = value && typeof value === "object" ? (value as Record<string, unknown>)[key] : undefined;
    return typeof entry === "string" ? entry : "";
  };
  for (let i = 0; i < path.length; i++) {
    const key = path[i], next = path[i + 1];
    if (i === 0 && key === "course") { node = read(key); continue; }
    if (typeof next === "number" && ["sections", "slides", "objects", "panels", "media", "values", "downloads"].includes(String(key))) {
      const list = read(key);
      const item = Array.isArray(list) ? list[next] : undefined;
      const name = text(item, "title") || text(item, "name");
      const idText = text(item, "id");
      switch (key) {
        case "sections": parts.push(`Section ${next + 1}${name ? ` "${name}"` : ""}`); break;
        case "slides": parts.push(`slide ${next + 1}${name ? ` "${name}"` : ""}`); break;
        case "panels": parts.push(`panel "${name || idText || next + 1}"`); break;
        case "objects": parts.push(`object "${name || next + 1}"${idText ? ` (${idText})` : ""}`); break;
        case "media": parts.push(`media item ${idText || next + 1}`); break;
        case "values": parts.push(`value "${name || idText || next + 1}"`); break;
        case "downloads": parts.push(`download "${name || idText || next + 1}"`); break;
      }
      node = item;
      field = [];
      i++;
      continue;
    }
    field.push(String(key));
    node = read(key);
  }
  return { where: parts.length ? parts.join(", ") : "The course", field: field.join(".") };
}

const KINDS: Record<string, string> = { string: "words", number: "a number", int: "a whole number", boolean: "true or false", array: "a list", object: "a group of fields" };

/** What is wrong, in a plain sentence, wherever the format above gives no sentence of its own. */
function plainly(issue: z.core.$ZodRawIssue): string {
  const count = (n: unknown, one: string, many: string) => `${Number(n).toLocaleString("en-US")} ${Number(n) === 1 ? one : many}`;
  switch (issue.code) {
    case "invalid_type": return issue.input === undefined ? "This is missing." : `This must be ${KINDS[issue.expected] ?? "of another kind"}.`;
    case "too_small":
      return issue.origin === "string" ? `This needs at least ${count(issue.minimum, "character", "characters")}.`
        : issue.origin === "array" ? `This needs at least ${count(issue.minimum, "entry", "entries")}.`
        : `This must be ${issue.inclusive === false ? "more than" : "at least"} ${issue.minimum}.`;
    case "too_big":
      return issue.origin === "string" ? `This can have at most ${count(issue.maximum, "character", "characters")}.`
        : issue.origin === "array" ? `This can have at most ${count(issue.maximum, "entry", "entries")}.`
        : `This must be ${issue.inclusive === false ? "less than" : "at most"} ${issue.maximum}.`;
    case "invalid_value": return issue.values.length === 1 ? `This can only be ${String(issue.values[0])}.` : `This must be one of these: ${issue.values.map(String).join(", ")}.`;
    case "unrecognized_keys": return `${issue.keys.map(key => `"${key}"`).join(", ")} ${issue.keys.length === 1 ? "is not a field" : "are not fields"} of the slide course format.`;
    case "invalid_union": return "This is not one of the forms the format allows here.";
    default: return "This does not fit the slide course format.";
  }
}

/** One message for each problem. */
function messages(file: unknown, issues: readonly z.core.$ZodIssue[]): string[] {
  return issues.map(issue => {
    const { where, field } = describePath(file, issue.path);
    return `${where}: ${field && issue.code !== "custom" ? `${field}: ` : ""}${issue.message}`;
  });
}

/** Checks a whole slide course file. The file comes back unchanged when it fits; otherwise every problem is listed. */
export function checkSlideFile(value: unknown): { ok: true; file: SlideCourseFile } | { ok: false; problems: string[] } {
  const result = slideCourseFile.safeParse(value, { error: plainly });
  if (result.success) return { ok: true, file: result.data as SlideCourseFile };
  return { ok: false, problems: messages(value, result.error.issues) };
}

/** Checks a course on its own, as the editor holds it. */
export function checkSlideCourse(value: unknown): { ok: true; course: SlideCourse } | { ok: false; problems: string[] } {
  const result = slideCourse.safeParse(value, { error: plainly });
  if (result.success) return { ok: true, course: result.data };
  return { ok: false, problems: messages({ course: value }, result.error.issues.map(issue => ({ ...issue, path: ["course", ...issue.path] }))) };
}
