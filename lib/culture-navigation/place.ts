import type { Situation } from "./model.ts";
import { SITUATIONS, situationsFor } from "./situations.ts";

// These numbers survive edits to the order in which situations appear. Never reuse a number.
const cases = new Map<string, number>([
  ["priorities-and-capacity", 1],
  ["opportunity-and-access", 2],
  ["participation-and-choice", 3],
  ["the-son-looks-to-his-mother", 4],
  ["quiet-in-the-meeting", 5],
  ["the-caller-who-said-yes", 6],
  ["the-quiet-listening-session", 7],
  ["the-blunt-email", 8],
  ["who-speaks-at-the-visit", 9],
  ["resistance-dsd-staff", 10],
  ["resistance-dsd-leadership", 11],
  ["resistance-dhs-staff", 12],
  ["resistance-dhs-leadership", 13],
]);

type Phase = "prepare" | "interpret" | "moment" | "variation" | "reflect";

/** A question and its coaching share a place. No answer is needed to return to the question. */
export function practicePlace(s: Situation, phase: Phase, index: number) {
  const number = cases.get(s.id);
  if (!number || s.generated || !SITUATIONS.includes(s) || phase === "prepare") return null;
  const step = phase === "interpret" ? 0 : phase === "moment" ? index + 1
    : s.moments.length + (phase === "variation" ? 1 : 2);
  const part = phase === "interpret" ? "First impressions" : phase === "moment" ? `Question ${step} of ${s.moments.length}`
    : phase === "variation" ? "A change in the situation" : "Reflect and plan";
  return { position: [number, step], detail: `${s.title} · ${part}` };
}

export function resumePractice(unit: "dsd" | "dhs", position: number[]) {
  if (!Array.isArray(position) || position.length !== 2) return null;
  const [number, step] = position;
  if (!Number.isInteger(number) || !Number.isInteger(step)) return null;
  const situation = situationsFor(unit).find(s => cases.get(s.id) === number);
  if (!situation || step < (situation.interpret ? 0 : 1) || step > situation.moments.length + 2) return null;
  return {
    situation,
    readingDone: step > 0,
    // Use the same sentinel as "Skip this question". Ask and downloads omit these responses.
    path: situation.moments.slice(0, Math.max(0, step - 1)).map(() => -1),
    varied: step === situation.moments.length + 2,
  };
}
