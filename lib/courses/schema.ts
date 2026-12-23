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
 * the course file (docs/COURSE-BUILDER-REFERENCE.md); the player draws it as one picture.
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
/** A picture a block shows: a photograph kept in several sizes, or a picture in one size. */
const anyPicture = z.union([photo, picture]);
/**
 * A square portrait beside someone's words: one of the application's cast pictures (`cast`), or the author's own
 * picture in one size. Its description is optional: where the person's name or role is written beside it, the
 * portrait adds nothing a screen reader needs.
 */
export const portrait = z.union([
  z.strictObject({ cast: z.int().positive() }),
  z.strictObject({ src: file, alt: text.optional(), width: z.int().positive(), height: z.int().positive() }),
]);

/** The kinds of file a Download block offers. */
export const DOCUMENT_TYPES = ["Word", "PDF", "Excel", "PowerPoint", "Plain text"] as const;
/** The most columns and rows a table holds, and the most values a chart shows. */
export const TABLE_COLUMNS = 6;
export const TABLE_ROWS = 30;
export const CHART_VALUES = 12;
export const CHART_LABEL = 30;

/** A chart's values: a label and a number for each, with the unit of the number where it differs from the chart's. */
const chartValue = z.strictObject({ label: z.string().max(CHART_LABEL), value: z.number().min(0).max(1e12), unit: text.optional() });
const chart = { caption: text, unit: text.optional(), values: z.array(chartValue).min(1).max(40) };

/** One step of a practice conversation: who speaks, what they say, and two or three choices. */
const conversationChoice = z.strictObject({
  text, response: text,
  /** The step this choice goes to, by its id. */
  next: z.string().optional(),
  /** The closing message, for a choice that ends the conversation. */
  end: text.optional(),
});
const conversationStep = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  role: text,
  portrait: portrait.optional(),
  says: text,
  choices: z.array(conversationChoice).min(2).max(3),
});
const answer = z.strictObject({ text, feedback: text, best: z.boolean().optional() });
const checkAnswer = z.strictObject({ text, correct: z.boolean().optional() });
/** Fields every block may carry. */
const common = { heading: text.optional(), intro: text.optional() };

const problem = (context: z.RefinementCtx, message: string, ...path: (string | number)[]) => context.addIssue({ code: "custom", message, path });

export const block = z.discriminatedUnion("kind", [
  /**
   * A heading and paragraphs. The paragraphs may be left out when there is a heading. `level` 3 draws the heading
   * smaller, as a heading inside the part before it.
   */
  z.strictObject({ kind: z.literal("text"), ...common, level: z.literal(3).optional(), paragraphs: z.array(text) })
    .superRefine((value, context) => { if (!value.heading && !value.paragraphs.length) problem(context, "A text block needs a heading or a paragraph.", "paragraphs"); }),
  /** A photograph across the full width of the page: one kept in several sizes, or a picture in one size. */
  z.strictObject({ kind: z.literal("image"), photo: anyPicture }),
  /** One sentence set large: with a bar above it (the usual look), centred between two lines, or on a tinted panel. */
  z.strictObject({ kind: z.literal("statement"), text, look: z.enum(["lines", "panel"]).optional() }),
  /**
   * Someone's words, with who said them; `role` is a second line for their role or community, and `portrait` a
   * square picture of them. `look`: large (the usual look) or on a tinted panel.
   */
  z.strictObject({ kind: z.literal("quote"), text, who: text, role: text.optional(), portrait: portrait.optional(), look: z.literal("panel").optional() }),
  z.strictObject({ kind: z.literal("note"), lead: text, text }),
  z.strictObject({ kind: z.literal("numbered"), ...common, items: z.array(text).min(1) }),
  z.strictObject({ kind: z.literal("bulleted"), ...common, items: z.array(text).min(1) }),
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
  /** Documents to download. `pages` where pages apply; otherwise the file's size in bytes is shown, when it is known. */
  z.strictObject({
    kind: z.literal("downloads"), ...common,
    items: z.array(z.strictObject({ title: text, type: z.enum(DOCUMENT_TYPES), pages: z.int().positive().optional(), bytes: z.int().positive().optional(), href: file })).min(1),
  }),
  /** A line that credits someone else's work: plain words and links, in order. */
  z.strictObject({ kind: z.literal("credit"), parts: z.array(z.strictObject({ text: z.string().min(1), href: link.optional() })).min(1) }),
  /** The link from a lesson to the tool a person uses for their own work; `toolStep` is the step it opens at. */
  z.strictObject({
    kind: z.literal("useAtWork"), tool: text, step: text, href: link, toolStep: z.int().positive(), text,
    also: z.array(z.strictObject({ label: text, href: link })).optional(),
  }),
  /**
   * A table: a caption, a row of column headings, and rows of cells. With `rowHeaders`, the first cell of each row
   * names the row. Cells may be empty; the course builder's checks name them.
   */
  z.strictObject({
    kind: z.literal("table"), ...common, caption: text,
    columns: z.array(z.string()).min(1).max(TABLE_COLUMNS),
    rows: z.array(z.array(z.string())).min(1).max(TABLE_ROWS),
    rowHeaders: z.literal(true).optional(),
  }).superRefine((value, context) => {
    value.rows.forEach((row, r) => { if (row.length !== value.columns.length) problem(context, `Row ${r + 1} has ${row.length} cells, and the table has ${value.columns.length} columns.`, "rows", r); });
  }),
  /** Numbers drawn as bars, with each label and value written beside its bar. */
  z.strictObject({ kind: z.literal("barChart"), ...common, ...chart }),
  /** Numbers drawn as a line, with each label and value written on the chart. */
  z.strictObject({ kind: z.literal("lineChart"), ...common, ...chart }),
  /** A picture at its own proportions, never cropped, with an optional caption and credit under it. */
  z.strictObject({ kind: z.literal("wholePicture"), photo: anyPicture, caption: text.optional(), credit: text.optional() }),
  /** A picture beside a heading and paragraphs, on the left (the usual side) or the right. The words come first in reading order. */
  z.strictObject({
    kind: z.literal("pictureBeside"), heading: text.optional(), paragraphs: z.array(text).min(1), photo: anyPicture,
    side: z.literal("right").optional(), caption: text.optional(), credit: text.optional(),
  }),
  /** Dated events in order, each with a title, words and an optional picture. */
  z.strictObject({
    kind: z.literal("timeline"), ...common,
    events: z.array(z.strictObject({ date: text, title: text, body: text, picture: anyPicture.optional() })).min(1),
  }),
  /** A plain line between parts of a lesson; with `part`, a numbered part heading ("Part 2: Reading the data"). */
  z.strictObject({ kind: z.literal("divider"), part: text.optional(), restart: z.literal(true).optional() }),
  /**
   * A practice conversation: steps in which someone speaks and a person chooses what to say. Each choice has a
   * response, and goes on to another step (`next`) or ends the conversation (`end`). Nothing is scored.
   */
  z.strictObject({ kind: z.literal("conversation"), ...common, steps: z.array(conversationStep).min(1) }).superRefine((value, context) => {
    const ids = new Set<string>();
    value.steps.forEach((step, s) => {
      if (ids.has(step.id)) problem(context, `Two steps use the id ${step.id}.`, "steps", s, "id");
      ids.add(step.id);
    });
    value.steps.forEach((step, s) => step.choices.forEach((choice, c) => {
      if ((choice.next === undefined) === (choice.end === undefined)) problem(context, "A choice goes on to another step or ends the conversation.", "steps", s, "choices", c);
      else if (choice.next !== undefined && !ids.has(choice.next)) problem(context, `A choice goes to a step the conversation does not have: ${choice.next}.`, "steps", s, "choices", c, "next");
    }));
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
  /**
   * Which application the course is for: `dsd` (One DSD, the default, when this is left out) or `dhs` (One DHS). The
   * header of every package, and the address its links to the application open, follow it.
   */
  application: z.enum(["dsd", "dhs"]).optional(),
  summary: text,
  description: z.array(text).min(1),
  outcomes: z.array(text).min(1),
  sources: z.array(z.strictObject({ title: text, href: link, note: text })),
  sections: z.array(text).min(1),
  lessons: z.array(lesson).min(1),
});

/**
 * The photograph a block shows across the page or on its own: a Photograph, a Picture, whole, or a Picture beside
 * words. Each is used once in a course. Portraits and the pictures of a timeline are not counted: the same person
 * may speak twice.
 */
export function countedPhoto(item: { kind: string; photo?: Photo | Picture }): Photo | Picture | undefined {
  return item.kind === "image" || item.kind === "wholePicture" || item.kind === "pictureBeside" ? item.photo : undefined;
}

/** Every picture a block shows, with its place in the block: its photograph, a timeline's pictures, the portraits. */
export function picturesOf(item: Block): { picture: Photo | Picture | Portrait; path: (string | number)[] }[] {
  switch (item.kind) {
    case "image": case "wholePicture": case "pictureBeside": return [{ picture: item.photo, path: ["photo"] }];
    case "timeline": return item.events.flatMap((event, e) => event.picture ? [{ picture: event.picture, path: ["events", e, "picture"] }] : []);
    case "quote": return item.portrait ? [{ picture: item.portrait, path: ["portrait"] }] : [];
    case "conversation": return item.steps.flatMap((step, s) => step.portrait ? [{ picture: step.portrait, path: ["steps", s, "portrait"] }] : []);
    default: return [];
  }
}

/** The address of a cast portrait, as the player and the packages name it. */
export const castAddress = (cast: number) => `/equity-toolkit-player/images/C${cast}.webp`;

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
      const counted = countedPhoto(entry);
      if (counted) {
        const address = pictureAddress(counted);
        if (photos.has(address)) problem(`${address} is already used in this course.`, "lessons", l, "blocks", b);
        photos.add(address);
      }
      if (entry.kind === "check" && entry.options.filter(o => o.correct).length !== 1) problem("A check needs exactly one answer that fits.", "lessons", l, "blocks", b);
      if (entry.kind === "scenario" && !entry.options.some(o => o.best)) problem("A worked example needs an answer that works best.", "lessons", l, "blocks", b);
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

/** The three parts the Equity Analysis Toolkit course carries beside a course, on their own. */
export const toolkitParts = z.strictObject({ full: instrument, scan: instrument, mapping: z.array(z.int().positive()) });

/**
 * The format a course is checked against before it is packaged: the Equity Analysis Toolkit's, when the course carries
 * the analysis tool's worksheets, otherwise the general one. The command line (scripts/courses/export.ts) and the
 * builder's Publish both choose this way, so the same course makes the same packages in either place.
 */
export const schemaFor = (value: object): z.ZodType<Course> => "full" in value ? toolkitCourse : course;

/** The Equity Analysis Toolkit course's page in the application. */
export const TOOLKIT_PAGE = "/learn/equity-toolkit";

/**
 * The application page a package treats as the course's own overview, so a link to it stays inside the package: the
 * Toolkit's page for a course with the Toolkit's worksheets, none for any other course. The command line and the
 * builder's Publish both ask here.
 */
export const homeFor = (value: object): string => "full" in value ? TOOLKIT_PAGE : "";

export type Photo = z.infer<typeof photo>;
export type Picture = z.infer<typeof picture>;
export type Portrait = z.infer<typeof portrait>;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];
export type Recording = z.infer<typeof recording>;
export type Panel = z.infer<typeof panel>;
export type Block = z.infer<typeof block>;
export type Lesson = z.infer<typeof lesson>;
export type Course = z.infer<typeof course>;
export type Cover = NonNullable<Course["cover"]>;
export type CoverLayout = NonNullable<Course["coverLayout"]>;
export type Question = z.infer<typeof question>;
export type ToolkitCourse = z.infer<typeof toolkitCourse>;
