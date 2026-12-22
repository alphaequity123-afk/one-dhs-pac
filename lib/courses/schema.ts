/**
 * The one format for a course: what a lesson holds and every kind of block a lesson can be built from.
 *
 * A course is a JSON file in data/courses/. This schema checks it (scripts/courses/build.ts and
 * tests/course-format.test.ts), and the types the player is written against come from the same schema
 * (browser/equity-toolkit-player/types.d.ts), so there is a single place to change when a block is added:
 *   1. describe the block here and add it to `block`;
 *   2. draw it in the player's renderBlock (the type check lists the kind until it is drawn);
 *   3. use it in the course's JSON and run `node scripts/courses/build.ts`.
 * See docs/COURSE-FORMAT.md.
 */
import { z } from "zod";

const text = z.string().trim().min(1);
/** A file this application serves, from the site's root. */
const file = z.string().regex(/^\/[\w./-]+$/, "Use an address on this site, starting with /.");
const link = z.union([file, z.url({ protocol: /^https$/ })]);

/** The widths scripts/courses/photos.ts writes for every photograph. */
export const PHOTO_WIDTHS: readonly number[] = [960, 1600, 2560, 3840];
export const WEBP_WIDTHS: readonly number[] = [960, 1600, 2560];

/** The part of a picture to keep in view when a wide band trims it: a CSS object-position, such as "50% 20%". */
const focus = z.string().regex(/^\d{1,3}% \d{1,3}%$/);

/** A photograph kept in several sizes: `base` is its address without the width and file type. */
export const photo = z.strictObject({
  base: file,
  alt: text,
  width: z.int().positive(),
  height: z.int().positive(),
  focus: focus.optional(),
});

/**
 * A picture kept as one file, in one size: `src` is its address. An author's own photograph is kept this way, inside
 * the course file (docs/COURSE-BUILDER.md); the player draws it as one picture.
 */
export const picture = z.strictObject({
  src: file,
  alt: text,
  width: z.int().positive(),
  height: z.int().positive(),
  focus: focus.optional(),
});

/** The address that names a photograph or a picture: the same photograph is used once in a course. */
export const pictureAddress = (item: { base: string } | { src: string }) => "base" in item ? item.base : item.src;

/** A recording and the exact words spoken in it, one entry for each paragraph. */
export const recording = z.strictObject({
  title: text,
  src: file,
  seconds: z.int().positive(),
  transcript: z.array(text).min(1),
  /** Anything a reader of the transcript should know that is not speech, such as music. */
  note: text.optional(),
});

/** A tab, a process step or an accordion item. */
const panel = z.strictObject({ label: text.optional(), title: text.optional(), body: text });
const answer = z.strictObject({ text, feedback: text, best: z.boolean().optional() });
const checkAnswer = z.strictObject({ text, correct: z.boolean().optional() });
/** Fields every block may carry. */
const common = { heading: text.optional(), intro: text.optional() };

export const block = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("text"), ...common, paragraphs: z.array(text).min(1) }),
  /** A photograph across the full width of the page: one kept in several sizes, or a picture in one size. */
  z.strictObject({ kind: z.literal("image"), photo: z.union([photo, picture]) }),
  z.strictObject({ kind: z.literal("statement"), text }),
  z.strictObject({ kind: z.literal("quote"), text, who: text }),
  z.strictObject({ kind: z.literal("note"), lead: text, text }),
  z.strictObject({ kind: z.literal("numbered"), ...common, items: z.array(text).min(1) }),
  z.strictObject({ kind: z.literal("accordion"), ...common, items: z.array(panel.required({ title: true })).min(1) }),
  z.strictObject({ kind: z.literal("tabs"), ...common, items: z.array(panel).min(2) }),
  z.strictObject({ kind: z.literal("process"), ...common, steps: z.array(panel).min(2) }),
  z.strictObject({ kind: z.literal("flashcards"), ...common, cards: z.array(z.strictObject({ front: text, back: text })).min(1) }),
  z.strictObject({ kind: z.literal("twoColumn"), columns: z.array(z.strictObject({ heading: text, text })).length(2) }),
  /** A short scene with a question. Each answer carries its own feedback; `cast` is the speaker's portrait. */
  z.strictObject({
    kind: z.literal("scenario"), ...common, setup: text,
    lines: z.array(z.strictObject({ cast: z.int().positive(), role: text, text })),
    question: text, options: z.array(answer).min(2),
  }),
  /** An unscored question: one answer fits, and either choice is explained. */
  z.strictObject({ kind: z.literal("check"), question: text, options: z.array(checkAnswer).min(2), right: text, wrong: text }),
  z.strictObject({
    kind: z.literal("sorting"), ...common, categories: z.array(text).min(2),
    items: z.array(z.strictObject({ text, category: z.int().nonnegative() })).min(1), done: text,
  }),
  z.strictObject({ kind: z.literal("continue") }),
  z.strictObject({ kind: z.literal("recording"), heading: text.optional(), recording }),
  z.strictObject({
    kind: z.literal("downloads"), ...common,
    items: z.array(z.strictObject({ title: text, type: z.enum(["Word", "PDF"]), pages: z.int().positive(), href: file })).min(1),
  }),
  /** A line that credits someone else's work: plain words and links, in order. */
  z.strictObject({ kind: z.literal("credit"), parts: z.array(z.strictObject({ text: z.string().min(1), href: link.optional() })).min(1) }),
  /** The link from a lesson to the tool a person uses for their own work; `toolStep` is the step it opens at. */
  z.strictObject({
    kind: z.literal("useAtWork"), tool: text, step: text, href: link, toolStep: z.int().positive(), text,
    also: z.array(z.strictObject({ label: text, href: link })).optional(),
  }),
]);

export const lesson = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: text,
  minutes: z.int().positive(),
  /** One of the course's `sections`. */
  section: text,
  /** Spoken at the top of the lesson (optional): the player shows it only when there is one. */
  introduction: recording.optional(),
  /** The lesson's own words read aloud, where a recording matches the page. */
  narration: recording.optional(),
  blocks: z.array(block).min(1),
});

const courseFields = z.strictObject({
  title: text,
  /** A shorter name for the cover and the lesson list. Without it the title is shown. */
  shortTitle: text.optional(),
  /**
   * The picture on the first page: one file (`src`), or a photograph kept in several sizes (`base`), as an image
   * block holds either.
   */
  cover: z.union([picture, photo]).optional(),
  /**
   * How the first page shows the cover: `beside` the title (the default, when this is left out), `above` it across the
   * top, or `none`, with no picture even when the course has one.
   */
  coverLayout: z.enum(["beside", "above", "none"]).optional(),
  summary: text,
  description: z.array(text).min(1),
  outcomes: z.array(text).min(1),
  sources: z.array(z.strictObject({ title: text, href: link, note: text })),
  sections: z.array(text).min(1),
  lessons: z.array(lesson).min(1),
});

/** Rules that reach across a course: sections exist, ids are unique, and no photograph is used twice. */
function checkCourse(value: z.infer<typeof courseFields>, context: z.RefinementCtx) {
  const ids = new Set<string>();
  const photos = new Set<string>();
  const problem = (message: string, ...path: (string | number)[]) => context.addIssue({ code: "custom", message, path });
  value.lessons.forEach((item, l) => {
    if (!value.sections.includes(item.section)) problem(`"${item.section}" is not one of the course's sections.`, "lessons", l, "section");
    if (ids.has(item.id)) problem(`Two lessons use the id ${item.id}.`, "lessons", l, "id");
    ids.add(item.id);
    item.blocks.forEach((entry, b) => {
      if (entry.kind === "image") {
        const address = pictureAddress(entry.photo);
        if (photos.has(address)) problem(`${address} is already used in this course.`, "lessons", l, "blocks", b);
        photos.add(address);
      }
      if (entry.kind === "check" && entry.options.filter(o => o.correct).length !== 1) problem("A check needs exactly one answer that fits.", "lessons", l, "blocks", b);
      if (entry.kind === "scenario" && !entry.options.some(o => o.best)) problem("A scenario needs an answer that works best.", "lessons", l, "blocks", b);
      if (entry.kind === "sorting" && entry.items.some(i => i.category >= entry.categories.length)) problem("An item is sorted into a category that does not exist.", "lessons", l, "blocks", b);
    });
  });
}

/** Any course. */
export const course = courseFields.superRefine(checkCourse);

const question = z.strictObject({
  id: text, prompt: text, help: z.string(),
  sourceRefs: z.array(z.strictObject({ sourceId: text, locator: text, startLine: z.int().optional(), endLine: z.int().optional() })),
});
const stage = z.strictObject({ id: text, title: text, description: text, questions: z.array(question) });
/** One worksheet: the full analysis or the adapted scan. */
const instrument = z.strictObject({
  id: text, title: text, version: text, authorityNote: text, preparationIntro: text,
  preparation: z.array(question), stages: z.array(stage).min(1),
});

/** The Equity Analysis Toolkit course: a course, with the analysis tool's own questions beside it. */
export const toolkitCourse = z.strictObject({
  ...courseFields.shape,
  full: instrument,
  scan: instrument,
  /** For each step of the analysis tool, the number of the lesson it belongs to. */
  mapping: z.array(z.int().positive()),
}).superRefine(checkCourse);

export type Photo = z.infer<typeof photo>;
export type Picture = z.infer<typeof picture>;
export type Recording = z.infer<typeof recording>;
export type Panel = z.infer<typeof panel>;
export type Block = z.infer<typeof block>;
export type Lesson = z.infer<typeof lesson>;
export type Course = z.infer<typeof course>;
export type Cover = NonNullable<Course["cover"]>;
export type CoverLayout = NonNullable<Course["coverLayout"]>;
export type Question = z.infer<typeof question>;
export type ToolkitCourse = z.infer<typeof toolkitCourse>;
