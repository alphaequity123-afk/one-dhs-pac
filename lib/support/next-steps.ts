import data from "@/data/support/next-steps.json";

/**
 * Who to contact, or where to go next, for a Library page that would otherwise stop short (data/support/next-steps.json).
 * `source` and `from` say where each fact comes from. They are for maintenance and tests, and are never shown.
 */
export type NextStepItem = { title: string; href: string; text: string; phone?: string; email?: string; source: string };
export type NextStepComparison = {
  caption: string;
  columns: { title: string; slug: string; policy: string }[];
  rows: { label: string; cells: { text: string; from: string }[] }[];
  note: string;
};
export type NextStep = { id: string; slugs: string[]; heading: string; lead: string; source: string; items?: NextStepItem[]; comparison?: NextStepComparison };

export const NEXT_STEPS: NextStep[] = data.entries;

export function nextStepFor(slug: string): NextStep | undefined {
  return NEXT_STEPS.find(entry => entry.slugs.includes(slug));
}
