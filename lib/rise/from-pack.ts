/**
 * Course pack → Rise course. Mechanical: every string is copied as written, nothing is added to the teaching
 * and no answer is chosen or changed here. Pure functions with no React and no Next, so the original
 * application can use this file as it is.
 */
import { sanitizeHtml } from "./html.ts";
import type { CoursePack, PackBlock, PackLesson, RiseBlock, RiseCourse, RiseLesson } from "./types.ts";

/**
 * Interface wording around the pack's own words. The defaults are the labels the reading view already
 * prints for the same fields (scripts/curation/course-reading.mjs), so both views name things alike.
 */
export type RiseLabels = {
  objective: string; objectives: string; keyPoints: string; practice: string; scenario: string; transfer: string; check: string;
  control: string; failure: string; next: string;
  /** Shown when every item is sorted. A plain completion line; it says nothing about the learner. */
  sortingDone: string;
};
export const DEFAULT_LABELS: RiseLabels = {
  objective: "Learning objective", objectives: "Learning objectives", keyPoints: "Key points", practice: "Practice and reflection",
  scenario: "Practice situation", transfer: "Applying the learning", check: "Check your understanding",
  control: "Within your responsibility", failure: "What could go wrong", next: "A next step",
  sortingDone: "All of the items are sorted.",
};

/** Blocks a learner answers. A continue gate may stand only in front of one of these. */
export const GATED_KINDS: ReadonlySet<string> = new Set(["check", "reflection", "sorting", "scenario"]);
/** Blocks a learner operates. A lesson with none of these is a reading. */
export const INTERACTIVE_KINDS: ReadonlySet<string> = new Set(["check", "reflection", "sorting", "scenario", "flashcards", "accordion", "tabs"]);

const rich = sanitizeHtml;
const filled = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";

export function blockToRise(block: PackBlock, labels: RiseLabels = DEFAULT_LABELS): RiseBlock {
  switch (block.type) {
    case "text": return { kind: "html", ...(filled(block.heading) ? { heading: block.heading } : {}), html: rich(block.body) };
    case "image": return { kind: "image", image: { src: block.src, alt: block.alt }, ...(filled(block.caption) ? { caption: block.caption } : {}), ...(block.withheld ? { withheld: true as const } : {}) };
    case "statement": return { kind: "statement", text: rich(block.body) };
    case "quote": return { kind: "quote", text: rich(block.text), who: block.cite ?? "" };
    case "list": return block.ordered
      ? { kind: "numbered", heading: block.heading ?? "", items: block.items.map(rich) }
      : { kind: "list", heading: block.heading ?? "", items: block.items.map(rich) };
    case "accordion": return { kind: "accordion", heading: block.heading ?? "", items: block.items.map(item => ({ title: item.title, body: rich(item.body) })) };
    case "tabs": return { kind: "tabs", heading: block.heading ?? "", items: block.tabs.map(tab => ({ label: tab.label, body: rich(tab.body) })) };
    case "flashcards": return { kind: "flashcards", heading: block.heading ?? "", cards: block.cards.map(card => ({ front: rich(card.front), back: rich(card.back) })) };
    case "timeline": return { kind: "timeline", heading: block.heading ?? "", events: block.events.map(event => ({ year: event.year, title: event.title, body: rich(event.body) })) };
    case "knowledgeCheck": {
      // The pack decides which answer is marked. Without a marked answer there is nothing to check against.
      if (!block.options.some(option => option.correct)) return { kind: "reflection", heading: labels.check, question: rich(block.question), options: block.options.map(option => rich(option.text)), notes: [block.feedbackCorrect, block.feedbackIncorrect].filter(filled).map(rich) };
      return { kind: "check", heading: labels.check, question: rich(block.question), options: block.options.map(option => ({ text: rich(option.text), ...(option.correct ? { correct: true } : {}) })), right: rich(block.feedbackCorrect), wrong: rich(block.feedbackIncorrect) };
    }
    case "sorting": return { kind: "sorting", heading: block.heading ?? "", intro: "", categories: [...block.categories], done: labels.sortingDone,
      items: block.items.map(item => {
        const category = block.categories.indexOf(item.category);
        if (category < 0) throw new Error(`Sorting item has no matching category: ${item.category}`);
        return { text: rich(item.text), category };
      }) };
    case "leaderMove": return { kind: "leaderMove", heading: block.heading ?? "", parts: [
      { label: labels.control, text: rich(block.control) }, { label: labels.failure, text: rich(block.failure) }, { label: labels.next, text: rich(block.next) }] };
    case "artifact": return { kind: "artifact", artifact: block.kind, label: block.label, title: block.title, summary: rich(block.summary), fields: block.fields.map(field => ({ label: field.label, value: rich(field.value) })), action: rich(block.action) };
    default: throw new Error(`Unmapped course block: ${(block as { type: string }).type}`);
  }
}

/** A continue gate before each block the learner answers: a layout rule at boundaries the pack already has. */
export function withGates(blocks: RiseBlock[]): RiseBlock[] {
  const out: RiseBlock[] = [];
  for (const block of blocks) {
    if (block.kind === "continue") continue;
    if (GATED_KINDS.has(block.kind) && out.length && out[out.length - 1].kind !== "continue") out.push({ kind: "continue" });
    out.push(block);
  }
  return out;
}
export const withoutGates = (blocks: RiseBlock[]): RiseBlock[] => blocks.filter(block => block.kind !== "continue");

export function lessonBlocks(lesson: PackLesson, labels: RiseLabels = DEFAULT_LABELS): RiseBlock[] {
  const blocks: RiseBlock[] = [];
  const objectives = [...new Set([lesson.learning?.objective, ...(lesson.learning?.objectives ?? [])].filter(filled))];
  if (objectives.length) blocks.push({ kind: "list", role: "objectives", heading: objectives.length > 1 ? labels.objectives : labels.objective, items: objectives.map(rich) });
  for (const block of lesson.blocks ?? []) blocks.push(blockToRise(block, labels));
  const scenario = lesson.scenario;
  if (scenario) blocks.push({ kind: "scenario", title: labels.scenario, setup: rich(scenario.context), question: rich(scenario.prompt),
    options: scenario.options.map(option => ({ text: rich(option.label), feedback: rich(option.response), ...(option.recommended ? { best: true } : {}) })) });
  const takeaways = (lesson.learning?.takeaways ?? []).filter(filled);
  if (takeaways.length) blocks.push({ kind: "list", role: "keyPoints", heading: labels.keyPoints, items: takeaways.map(rich) });
  const practice = [lesson.learning?.evidence, lesson.learning?.appliedNextStep].filter(filled);
  if (practice.length) blocks.push({ kind: "list", role: "practice", heading: labels.practice, items: practice.map(rich) });
  const transfer = lesson.transfer;
  if (transfer && (filled(transfer.prompt) || transfer.options.some(filled))) blocks.push({ kind: "list", role: "reflection", heading: labels.transfer, ...(filled(transfer.prompt) ? { intro: rich(transfer.prompt) } : {}), items: transfer.options.filter(filled).map(rich) });
  return blocks;
}

export function lessonToRise(lesson: PackLesson, options: { labels?: RiseLabels; gates?: boolean } = {}): RiseLesson {
  const blocks = lessonBlocks(lesson, options.labels);
  return { id: lesson.id, title: lesson.title, summary: lesson.summary, minutes: lesson.minutes, blocks: options.gates === false ? blocks : withGates(blocks) };
}

export function packToRise(pack: CoursePack, options: { labels?: RiseLabels; gates?: boolean } = {}): RiseCourse {
  const course = pack.course;
  return {
    id: course.id, title: course.title, eyebrow: course.seriesLabel ?? "", summary: course.subtitle, description: [course.scope].filter(filled),
    cover: { src: course.coverImage, alt: course.coverAlt }, outcomes: [...(course.learning?.objectives ?? [])],
    sections: [{ title: "", lessons: course.lessons.map(lesson => lessonToRise(lesson, options)) }],
    sources: pack.sources.map(source => ({ title: source.title, href: source.href, note: source.note })),
  };
}
