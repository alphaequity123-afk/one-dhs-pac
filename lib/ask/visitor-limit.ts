/**
 * Ask calls a paid model, so a script that sends question after question could run up the bill. Two ceilings, kept
 * in memory per server instance, well above what a person asks:
 *   - per visitor address: 60 questions in 10 minutes (one every 10 seconds, sustained);
 *   - for the whole instance: 600 questions in 10 minutes.
 * Many staff can share one agency address, so the per-visitor ceiling is generous; it stops a runaway script, not a
 * busy office. A refusal says plainly to wait. Nothing about the question is kept: only arrival times.
 */
const WINDOW_MS = 10 * 60_000;
export const PER_VISITOR = 60;
export const PER_INSTANCE = 600;

const byVisitor = new Map<string, number[]>();
let everyone: number[] = [];

export function visitorKey(header: (name: string) => string | null): string {
  return header("x-forwarded-for")?.split(",")[0]?.trim() || header("x-real-ip")?.trim() || "unknown";
}

/** True when this question may go ahead; records it when it does. */
export function askAllowed(visitor: string, now = Date.now()): boolean {
  everyone = everyone.filter(at => now - at < WINDOW_MS);
  const times = (byVisitor.get(visitor) ?? []).filter(at => now - at < WINDOW_MS);
  if (times.length >= PER_VISITOR || everyone.length >= PER_INSTANCE) {
    byVisitor.set(visitor, times);
    return false;
  }
  times.push(now); everyone.push(now); byVisitor.set(visitor, times);
  if (byVisitor.size > 10_000) for (const [key, value] of byVisitor) if (!value.some(at => now - at < WINDOW_MS)) byVisitor.delete(key);
  return true;
}

/** For tests only. */
export function resetAskLimits() { byVisitor.clear(); everyone = []; }
