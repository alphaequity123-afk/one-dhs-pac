/**
 * Whether each safeguard on an answer actually did anything.
 *
 * The obligations Ask enforces — scope stays as the person stated it, an
 * instructional example is not attributed to published policy, a figure no
 * source supplies is removed — are applied by rewriting the answer after the
 * model has written it. When the wording does not match what a transform
 * expects, the transform returns the text unchanged, nothing is raised, and
 * the guarantee is absent for that answer. Nothing in the logs has
 * distinguished "this answer needed no correction" from "the correction did
 * not fire."
 *
 * This records which ones changed the answer and by how much, so the two can
 * be told apart and the quieter guards can be examined before anything is
 * built on top of them.
 *
 * Nothing about the question or the answer is stored (owner decision,
 * 2026-11-16). Only a name, a flag and a character count leave this file.
 */

export type GuardReport = Record<string, number>;

/**
 * Run a guard's result past the record: 1 when it changed the answer, 0 when
 * it left it alone. Returns the text, so it drops into the existing chain.
 */
export function observeGuard(name: string, before: string, after: string, into: GuardReport): string {
  const fired = before !== after;
  into[`guard_${name}`] = fired ? 1 : 0;
  if (fired) into[`guard_${name}_chars`] = after.length - before.length;
  return after;
}

/** Note a guard that was not reached at all, so silence is not read as "did nothing". */
export function skipGuard(name: string, into: GuardReport): void {
  into[`guard_${name}`] = -1;
}

/**
 * One line per answer, countable in the logs: which guards fired, which were
 * silent, and which did not apply to this kind of question.
 */
export function logGuards(into: GuardReport): void {
  const fired: string[] = [], silent: string[] = [], skipped: string[] = [];
  for (const [key, value] of Object.entries(into)) {
    if (!key.startsWith("guard_") || key.endsWith("_chars")) continue;
    const name = key.slice("guard_".length);
    if (value === 1) fired.push(name);
    else if (value === 0) silent.push(name);
    else if (value === -1) skipped.push(name);
  }
  if (!fired.length && !silent.length && !skipped.length) return;
  console.info(JSON.stringify({ event: "ask_guards", fired, silent, skipped }));
}
