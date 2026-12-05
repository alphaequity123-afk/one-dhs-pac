/**
 * Anonymous page counts and the optional usefulness question (owner decision 2026-12-02).
 * The program promises that learning is private: these tallies count pages, never people. They carry a page
 * address and, for the question, one of three answers. Nothing identifies a person, a device or a visit.
 */
export const PULSE_ANSWERS = {
  very: "Very useful",
  somewhat: "Somewhat useful",
  not_yet: "Not useful yet",
} as const;
export type PulseAnswer = keyof typeof PULSE_ANSWERS;

/** The fewest visits or answers the owner report shows for one page. Smaller counts are grouped, never listed. */
export const SMALLEST_SHOWN = 10;

/** A published page address: lower-case words joined by hyphens, no query, no repeated slashes. */
export function tallyTarget(target: unknown): target is string {
  return typeof target === "string" && target.length <= 240 && /^\/(?:[a-z0-9][a-z0-9-]*(?:\/[a-z0-9][a-z0-9-]*)*)?$/.test(target) && !/^\/(?:api|manage)(?:\/|$)/.test(target);
}

export function pulseAnswer(answer: unknown): answer is PulseAnswer {
  return typeof answer === "string" && Object.hasOwn(PULSE_ANSWERS, answer);
}

export type Tallies = { visits: Array<{ target: string; count: number }>; pulse: Array<{ target: string; answer: PulseAnswer; count: number }> };

const MAX_ROWS = 2000;
const MAX_COUNT = 100000;
const validCount = (count: unknown): count is number => typeof count === "number" && Number.isSafeInteger(count) && count > 0 && count <= MAX_COUNT;

/** Read a batch sent by the front door. Anything outside the expected shape rejects the whole batch. */
export function parseTallies(body: unknown): Tallies | undefined {
  if (!body || typeof body !== "object" || Array.isArray(body)) return undefined;
  const fields = body as Record<string, unknown>;
  if (Object.keys(fields).some((key) => !["visits", "pulse"].includes(key))) return undefined;
  const visits = fields.visits ?? [], pulse = fields.pulse ?? [];
  if (!Array.isArray(visits) || !Array.isArray(pulse) || visits.length > MAX_ROWS || pulse.length > MAX_ROWS) return undefined;
  const out: Tallies = { visits: [], pulse: [] };
  for (const row of visits) {
    if (!row || typeof row !== "object" || Object.keys(row).some((k) => !["target", "count"].includes(k))) return undefined;
    const { target, count } = row as Record<string, unknown>;
    if (!tallyTarget(target) || !validCount(count)) return undefined;
    out.visits.push({ target, count });
  }
  for (const row of pulse) {
    if (!row || typeof row !== "object" || Object.keys(row).some((k) => !["target", "answer", "count"].includes(k))) return undefined;
    const { target, answer, count } = row as Record<string, unknown>;
    if (!tallyTarget(target) || !pulseAnswer(answer) || !validCount(count)) return undefined;
    out.pulse.push({ target, answer, count });
  }
  return out;
}
