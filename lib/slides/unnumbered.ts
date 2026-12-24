/**
 * Learners never see slide numbers or counts (owner decision 2026-12-23): no "Slide 3 of 16", no "(2 of 3)" after a
 * title, no "Lesson 4 of 14" on an opening slide. The only number a course shows before it starts is its time, "About
 * 52 minutes", above Begin.
 *
 * Course files keep the titles their builders gave them, so nothing an author wrote is lost; the learner's copy
 * (learner.ts) passes every title and on-screen word through `unnumbered`. The first of a run of slides keeps the plain
 * title and the ones after it say "continued". Narration is spoken words, and is left as recorded.
 *
 * Imports here are relative, so scripts can load this file with Node as it is.
 */

const COUNTED = /\s*\((?:part\s+)?(\d+)\s+of\s+\d+\)/gi;
const PART_AT_END = /,\s*(?:part|page)\s+(\d+)$/i;
const LABEL = /\b(Lesson|Part|Question|Step|Card|Slide|Recording|Module|Section|Page)\s+\d+\s+of\s+\d+(\s*[·:,|-]\s*)?/g;

export function unnumbered(text: string): string {
  // The spaces at a run's ends part it from the runs beside it ("A. " then the choice), so they stay as they are.
  const [, lead, core, tail] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text) ?? ["", "", text, ""];
  let out = core.replace(COUNTED, (_whole, n: string) => (n === "1" ? "" : ", continued"));
  out = out.replace(PART_AT_END, (_whole, n: string) => (n === "1" ? "" : ", continued"));
  out = out.replace(LABEL, (whole, word: string, joint: string | undefined, at: number, all: string) => {
    // "Part 2 of 9 · CLAS standards 1, 2" keeps what follows; "Lesson 3 of 14" alone keeps its word.
    const rest = all.slice(at + whole.length).trim();
    return joint && rest ? "" : word + (joint ?? "");
  });
  if (out === core) return text;
  out = out.replace(/\s{2,}/g, " ").trim();
  return out ? lead + out + tail : text;
}

const SHOWN = new Set(["title", "label", "text", "prompt", "heading"]);
const SPOKEN = new Set(["narration", "sentences", "starts", "cues", "transcript"]);

/** A copy of a slide's objects, panels or any part of them, with every shown word unnumbered. */
export function unnumberedWords<T>(value: T): T {
  if (Array.isArray(value)) return value.map(unnumberedWords) as T;
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([key, entry]) => [
    key,
    SPOKEN.has(key) ? entry : typeof entry === "string" && SHOWN.has(key) ? unnumbered(entry) : unnumberedWords(entry),
  ])) as T;
}
