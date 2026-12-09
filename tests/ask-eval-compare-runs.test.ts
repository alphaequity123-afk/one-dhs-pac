import { describe, expect, it } from "vitest";
// @ts-expect-error -- plain JavaScript helper shared with the eval runner
import { diffRuns, summarize } from "../evals/ask/compare-runs.mjs";

const run = (results: unknown[], summary: Record<string, unknown> = {}) => ({
  summary: { checks: {}, passRate: 0.5, meanExpectedSourceHitRate: 0.2, medianSeconds: 25, ...summary },
  results,
});

describe("comparing two runs case by case", () => {
  it("names the cases that newly found their source", () => {
    const before = run([{ id: "lib-001", checks: { citedExpectedSource: false } }]);
    const after = run([{ id: "lib-001", checks: { citedExpectedSource: true } }]);
    expect(diffRuns(before, after).gained).toEqual(["lib-001"]);
    expect(diffRuns(before, after).lost).toEqual([]);
  });

  it("names the cases that lost a source they used to find", () => {
    const before = run([{ id: "lib-002", checks: { citedExpectedSource: true } }]);
    const after = run([{ id: "lib-002", checks: { citedExpectedSource: false } }]);
    expect(diffRuns(before, after).lost).toEqual(["lib-002"]);
  });

  it("does not count a case that was already passing", () => {
    const before = run([{ id: "a", checks: { citedExpectedSource: true } }]);
    const after = run([{ id: "a", checks: { citedExpectedSource: true } }]);
    const out = diffRuns(before, after);
    expect(out.gained).toEqual([]);
    expect(out.lost).toEqual([]);
  });

  it("ignores a case that only one run contains", () => {
    const before = run([{ id: "a", checks: { citedExpectedSource: false } }]);
    const after = run([{ id: "b", checks: { citedExpectedSource: true } }]);
    expect(diffRuns(before, after).gained).toEqual([]);
  });

  it("flags a case that became markedly slower", () => {
    const before = run([{ id: "a", seconds: 20, checks: {} }]);
    const after = run([{ id: "a", seconds: 26, checks: {} }]);
    expect(diffRuns(before, after).slower).toEqual([{ id: "a", before: 20, after: 26 }]);
  });

  it("does not flag ordinary variation", () => {
    const before = run([{ id: "a", seconds: 20, checks: {} }]);
    const after = run([{ id: "a", seconds: 22, checks: {} }]);
    expect(diffRuns(before, after).slower).toEqual([]);
  });
});

describe("the headline numbers", () => {
  it("puts the retrieval check first, since that is what the change targets", () => {
    const before = run([], { checks: { citedExpectedSource: 0.24, factCoverage: 0.78 } });
    const after = run([], { checks: { citedExpectedSource: 0.4, factCoverage: 0.8 } });
    expect(summarize(before, after).rows[0].check).toBe("citedExpectedSource");
  });

  it("carries the pass rate, hit rate and median through", () => {
    const before = run([], { passRate: 0.42, meanExpectedSourceHitRate: 0.18, medianSeconds: 25.2 });
    const after = run([], { passRate: 0.6, meanExpectedSourceHitRate: 0.35, medianSeconds: 27.9 });
    const s = summarize(before, after);
    expect(s.passRate).toEqual({ before: 0.42, after: 0.6 });
    expect(s.hitRate).toEqual({ before: 0.18, after: 0.35 });
    expect(s.medianSeconds).toEqual({ before: 25.2, after: 27.9 });
  });
});
