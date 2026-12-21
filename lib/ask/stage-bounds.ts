import { isStatementTimeout } from "../db-interactive";

/** The parts of an answer that can be skipped without stopping it. */
export type AskStage = "search" | "graph" | "related" | "web" | "research";
export type StageOutcome = "ok" | "timeout" | "failed";

/**
 * Wait for one part of an answer for a limited time. The result says whether it finished, ran out of time or
 * failed, so a part that was skipped is recorded instead of looking the same as a part that found nothing.
 */
export async function bounded<T>(work: Promise<T>, ms: number, fallback: T): Promise<{ value: T; outcome: StageOutcome; error?: unknown }> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<{ value: T; outcome: StageOutcome }>(resolve => { timer = setTimeout(() => resolve({ value: fallback, outcome: "timeout" }), Math.max(0, ms)); });
  try {
    return await Promise.race([
      work.then(value => ({ value, outcome: "ok" as StageOutcome }), error => ({ value: fallback, outcome: failureOutcome(error), error })),
      late,
    ]);
  } finally { clearTimeout(timer); }
}

/** A database statement stopped at its time limit counts as a timeout; anything else as a failure. */
export function failureOutcome(error: unknown): StageOutcome {
  return isStatementTimeout(error) ? "timeout" : "failed";
}

/**
 * Record a skipped part in the answer's timings (numbers only, as the rest of them are) and write one log line.
 * Nothing about the question or the answer is logged.
 */
export function recordStage(timings: Record<string, number>, stage: AskStage, outcome: StageOutcome, ms: number, error?: unknown): void {
  if (outcome === "ok") return;
  timings[`${stage}_${outcome === "timeout" ? "timed_out" : "failed"}`] = 1;
  console.warn(JSON.stringify({ event: "ask_stage_skipped", stage, outcome, ms: Math.round(ms), ...(error instanceof Error ? { error: error.message.slice(0, 200) } : {}) }));
}

/**
 * How long an answer waits for the public web, counted from the moment the web search started (it runs beside the
 * library search). The full allowance applies when the person asked for current or outside information, or when the
 * library found too little to answer from. Otherwise the wait is shorter. In the 100 answers recorded on 2026-12-20,
 * every web result that was used on a quiet system had arrived within 4.4 seconds, and the web search had replied,
 * with or without results, within 5.4 seconds; so the shorter wait loses nothing that was seen and caps the wait
 * when the web search is slow or does not reply.
 */
export const SETTLED_WEB_WAIT_MS = 5000;
export function webWaitMs(options: { configuredMs: number; requested: boolean; explicit: boolean; libraryPassages: number; enoughPassages: number }): number {
  if (!options.requested) return 0;
  if (options.explicit || options.libraryPassages < options.enoughPassages) return options.configuredMs;
  return Math.min(options.configuredMs, SETTLED_WEB_WAIT_MS);
}
