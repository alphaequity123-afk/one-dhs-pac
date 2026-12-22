/**
 * The One DSD copy of the finished Rise course "DHS Equity Analysis Toolkit": the same lessons, in the same order,
 * built from the same kinds of block as the course made in Articulate Rise 360, so the player can draw each block the
 * way Rise draws it (browser/equity-toolkit-player/rise.ts). The course's text is in
 * data/courses/equity-analysis-toolkit-rise.json; the text exported from Rise, which it reproduces, is kept beside it
 * (equity-analysis-toolkit-rise-export.txt) and tests/rise-course.test.ts compares the two.
 *
 * Every activity is practice: nothing is scored, nothing has to be finished, and nothing on a page waits for a click
 * before the rest of the page can be read. The block kinds below are named after Rise's own.
 *
 * Text is plain, with two marks a reader never sees as typed: **words** are shown in bold and [words](address) is a
 * link. A body is a list of paragraphs and bulleted lists; a list item can hold a list of its own.
 */
import { z } from "zod";
import { photo, recording } from "./schema.ts";

const text = z.string().trim().min(1);
const file = z.string().regex(/^\/[\w./-]+$/, "Use an address on this site, starting with /.");

const listItem = z.union([text, z.strictObject({ text, list: z.array(text).min(1) })]);
/** One paragraph, or one bulleted list. */
const part = z.union([text, z.strictObject({ list: z.array(listItem).min(1) })]);
const body = z.array(part).min(1);
const panel = z.strictObject({ title: text, body });

export const riseBlock = z.discriminatedUnion("kind", [
  /** multimedia/audio: a recording with its exact words, on light blue. `caption` is the line Rise shows under it. */
  z.strictObject({ kind: z.literal("audio"), recording, caption: text.optional() }),
  /** text/heading paragraph */
  z.strictObject({ kind: z.literal("heading"), heading: text, body }),
  /** text/paragraph */
  z.strictObject({ kind: z.literal("paragraph"), body }),
  /** image/full: the photograph across the whole width of the lesson. */
  z.strictObject({ kind: z.literal("image"), photo }),
  /** list/numbered */
  z.strictObject({ kind: z.literal("numbered"), items: z.array(text).min(1) }),
  /** impact/b: a key message in large type on navy. */
  z.strictObject({ kind: z.literal("impact"), body }),
  /** interactive/accordion */
  z.strictObject({ kind: z.literal("accordion"), items: z.array(panel).min(1) }),
  /** interactive/tabs */
  z.strictObject({ kind: z.literal("tabs"), items: z.array(panel).min(2) }),
  /** flashcard/flashcard: cards that turn over, on navy. */
  z.strictObject({ kind: z.literal("flashcards"), cards: z.array(z.strictObject({ front: text, back: text })).min(1) }),
  /** interactive-fullscreen/process: an introduction, the steps, and a summary, one card at a time. */
  z.strictObject({ kind: z.literal("process"), intro: panel, steps: z.array(panel).min(2), summary: panel }),
  /**
   * knowledgeCheck/multiple choice: practice, never scored. Each answer can carry its own feedback; a question whose
   * answers have none uses `right` and `wrong`.
   */
  z.strictObject({
    kind: z.literal("check"), question: text,
    options: z.array(z.strictObject({ text, feedback: text.optional(), correct: z.boolean().optional() })).min(2),
    right: text.optional(), wrong: text.optional(),
  }),
  /** interactive-fullscreen/sorting: cards to sort into piles. `pile` is the number of the pile a card belongs in. */
  z.strictObject({
    kind: z.literal("sorting"), piles: z.array(text).min(2),
    cards: z.array(z.strictObject({ text, pile: z.int().nonnegative() })).min(1),
  }),
  /**
   * continue/continue: in Rise, a button that hid the rest of the lesson until it was pressed. Kept so the lesson
   * lists every block Rise had; the player shows nothing for it, so nothing waits for a click.
   */
  z.strictObject({ kind: z.literal("continue"), label: text }),
  /** multimedia/attachment: a file to download. */
  z.strictObject({
    kind: z.literal("attachment"), name: text, href: file, type: z.enum(["Word", "PDF"]), pages: z.int().positive(),
  }),
]);

/** Where a lesson meets the analysis tool: the step it opens at, and other places in the application that help. */
const atWork = z.strictObject({
  title: text,
  text,
  toolStep: z.int().min(1).max(6),
  also: z.array(z.strictObject({ label: text, href: file })).optional(),
});

export const riseLesson = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: text,
  blocks: z.array(riseBlock).min(1),
  /** Shown after the lesson's last block: the link from the lesson to the same step in the analysis tool. */
  atWork,
});

const riseCourseFields = z.strictObject({
  title: text,
  /** The course description on the cover. */
  description: text,
  /** The photograph on the cover, beside the title. */
  cover: photo,
  lessons: z.array(riseLesson).min(1),
});

/** Rules that reach across the course: ids are unique, a question has one answer that fits, cards go in real piles. */
function checkRiseCourse(value: z.infer<typeof riseCourseFields>, context: z.RefinementCtx) {
  const ids = new Set<string>();
  const problem = (message: string, ...path: (string | number)[]) => context.addIssue({ code: "custom", message, path });
  value.lessons.forEach((item, l) => {
    if (ids.has(item.id)) problem(`Two lessons use the id ${item.id}.`, "lessons", l, "id");
    ids.add(item.id);
    item.blocks.forEach((entry, b) => {
      if (entry.kind === "check") {
        if (entry.options.filter(o => o.correct).length !== 1) problem("A question needs exactly one answer that fits.", "lessons", l, "blocks", b);
        if (entry.options.some(o => !o.feedback) && !(entry.right && entry.wrong)) problem("Every answer needs feedback, or the question needs `right` and `wrong`.", "lessons", l, "blocks", b);
      }
      if (entry.kind === "sorting" && entry.cards.some(c => c.pile >= entry.piles.length)) problem("A card is sorted into a pile that does not exist.", "lessons", l, "blocks", b);
    });
  });
}

export const riseCourse = riseCourseFields.superRefine(checkRiseCourse);

export type RiseCourse = z.infer<typeof riseCourse>;
export type RiseLesson = z.infer<typeof riseLesson>;
export type RiseBlock = z.infer<typeof riseBlock>;
export type RiseBody = z.infer<typeof body>;
export type RisePanel = z.infer<typeof panel>;
