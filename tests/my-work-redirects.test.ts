import { afterEach, describe, expect, it, vi } from "vitest";
// @ts-expect-error Next ships this matcher without types; it is the one Next applies to `source`.
import { pathToRegexp } from "next/dist/compiled/path-to-regexp";
import config from "../next.config";

afterEach(() => vi.unstubAllEnvs());

async function destination(unit: string, path: string) {
  vi.stubEnv("PAC_UNIT", unit);
  const rules = await config.redirects!();
  return rules.find(rule => pathToRegexp(rule.source).test(path))?.destination;
}

/** Smoke report 2026-12-20, bug 8: course pages link to the two plan tools, and One DSD sent them to Your work. */
describe("My work addresses on One DSD", () => {
  it("opens Your work for the duplicate hub and its other old addresses", async () => {
    for (const path of ["/my-work", "/my-work/saved", "/my-work/planner", "/my-work/a/b"]) expect(await destination("dsd", path), path).toBe("/work");
  });
  it("leaves the practice plan and the action plan with the pages that supply them, as on One DHS", async () => {
    for (const path of ["/my-work/plan", "/my-work/action-plan", "/my-work/plan/print"]) {
      expect(await destination("dsd", path), path).toBeUndefined();
      expect(await destination("dhs", path), path).toBeUndefined();
    }
    // One DHS keeps its My work hub and the four personal tools (plan step 11 moved them into this application).
    for (const path of ["/my-work", "/my-work/reflections", "/my-work/decision-records"]) expect(await destination("dhs", path), path).toBeUndefined();
  });
  it("opens Your work on One DHS for the original's two pages that were not moved", async () => {
    for (const path of ["/my-work/explore", "/my-work/transfer"]) expect(await destination("dhs", path), path).toBe("/work");
  });
});
