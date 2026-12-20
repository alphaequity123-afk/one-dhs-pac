/** Interactive or reading: decided from what a course contains, never from its name. No React, no Next. */
import { INTERACTIVE_KINDS } from "./from-pack.ts";
import type { RiseBlock } from "./types.ts";

export type CourseFormat = "interactive" | "reading";
export const INTERACTIVE_COUNT_KINDS = ["check", "reflection", "sorting", "scenario", "flashcards", "accordion", "tabs"] as const;
export type InteractiveCounts = Record<(typeof INTERACTIVE_COUNT_KINDS)[number], number>;

export function interactiveCounts(blocks: RiseBlock[]): InteractiveCounts {
  const counts = Object.fromEntries(INTERACTIVE_COUNT_KINDS.map(kind => [kind, 0])) as InteractiveCounts;
  for (const block of blocks) if (INTERACTIVE_KINDS.has(block.kind)) counts[block.kind as keyof InteractiveCounts]++;
  return counts;
}
export const isInteractive = (blocks: RiseBlock[]) => blocks.some(block => INTERACTIVE_KINDS.has(block.kind));

/** A course is a reading when none of its lessons has a block to operate; an owner's recorded choice comes first. */
export function courseFormat(lessons: RiseBlock[][], override?: string): CourseFormat {
  if (override === "reading" || override === "interactive") return override;
  return lessons.some(isInteractive) ? "interactive" : "reading";
}
