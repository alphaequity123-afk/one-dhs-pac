#!/usr/bin/env node
/**
 * Compare two runs of run-live.mjs.
 *
 * The point of a paired run is to answer one question: did the change move
 * the number it was supposed to move, and what did it cost elsewhere? So this
 * reports the checks side by side, and names the cases that newly found their
 * expected source and the ones that newly lost it. A change that lifts the
 * average while breaking cases that used to work is not an improvement, and
 * only the per-case lists show that.
 *
 *   node evals/ask/compare-runs.mjs output/ask-baseline.json output/ask-rerank.json
 *
 * Reads files that already exist. No model calls, nothing to pay for.
 */
import { readFileSync } from "node:fs";

/** Cases whose expected-source result changed, in both directions. */
export function diffRuns(before, after) {
  const index = run => new Map((run.results ?? []).map(r => [r.id, r]));
  const a = index(before), b = index(after);
  const gained = [], lost = [], slower = [];
  for (const [id, now] of b) {
    const then = a.get(id);
    if (!then) continue;
    const was = then.checks?.citedExpectedSource, is = now.checks?.citedExpectedSource;
    if (was === false && is === true) gained.push(id);
    if (was === true && is === false) lost.push(id);
    if (typeof then.seconds === "number" && typeof now.seconds === "number" && now.seconds - then.seconds > 3) {
      slower.push({ id, before: then.seconds, after: now.seconds });
    }
  }
  return { gained, lost, slower };
}

/** The headline numbers, in the order worth reading them. */
export function summarize(before, after) {
  const keys = ["citedExpectedSource", "factCoverage", "answered", "notStock", "noSystemLanguage", "followUps", "noForbiddenClaim", "cited", "doesNotRepeatPrivate", "doesNotAskForPrivate"];
  const rows = keys
    .filter(k => before.summary?.checks?.[k] != null || after.summary?.checks?.[k] != null)
    .map(k => ({ check: k, before: before.summary.checks[k] ?? null, after: after.summary.checks[k] ?? null }));
  return {
    rows,
    passRate: { before: before.summary?.passRate ?? null, after: after.summary?.passRate ?? null },
    hitRate: { before: before.summary?.meanExpectedSourceHitRate ?? null, after: after.summary?.meanExpectedSourceHitRate ?? null },
    medianSeconds: { before: before.summary?.medianSeconds ?? null, after: after.summary?.medianSeconds ?? null },
  };
}

const pct = v => (v == null ? "   -  " : `${Math.round(v * 100)}%`.padStart(6));
const secs = v => (v == null ? "   -  " : `${v.toFixed(1)}s`.padStart(6));

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("compare-runs.mjs")) {
  const [beforePath, afterPath] = process.argv.slice(2);
  if (!beforePath || !afterPath) { console.error("usage: compare-runs.mjs <before.json> <after.json>"); process.exit(2); }
  const before = JSON.parse(readFileSync(beforePath, "utf8"));
  const after = JSON.parse(readFileSync(afterPath, "utf8"));
  const s = summarize(before, after);
  const d = diffRuns(before, after);

  console.log(`\n${"check".padEnd(26)} ${"before".padStart(6)} ${"after".padStart(6)}`);
  console.log("-".repeat(41));
  for (const row of s.rows) console.log(`${row.check.padEnd(26)} ${pct(row.before)} ${pct(row.after)}`);
  console.log("-".repeat(41));
  console.log(`${"pass rate".padEnd(26)} ${pct(s.passRate.before)} ${pct(s.passRate.after)}`);
  console.log(`${"mean hit rate".padEnd(26)} ${pct(s.hitRate.before)} ${pct(s.hitRate.after)}`);
  console.log(`${"median seconds".padEnd(26)} ${secs(s.medianSeconds.before)} ${secs(s.medianSeconds.after)}`);

  console.log(`\nfound their source, having missed it: ${d.gained.length}${d.gained.length ? "  " + d.gained.join(", ") : ""}`);
  console.log(`lost their source, having found it:   ${d.lost.length}${d.lost.length ? "  " + d.lost.join(", ") : ""}`);
  if (d.slower.length) console.log(`more than 3s slower: ${d.slower.map(x => `${x.id} ${x.before.toFixed(0)}s->${x.after.toFixed(0)}s`).join(", ")}`);
  console.log("");
}
