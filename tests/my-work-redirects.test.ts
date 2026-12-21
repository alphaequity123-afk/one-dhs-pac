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
  it("leaves the practice plan and the action plan with the pages that supply them, on both sites", async () => {
    for (const path of ["/my-work/plan", "/my-work/action-plan", "/my-work/plan/print"]) {
      expect(await destination("dsd", path), path).toBeUndefined();
      expect(await destination("dhs", path), path).toBeUndefined();
    }
  });
});

/** One-codebase plan, step 5: One DHS follows One DSD, except where people kept drafts in this browser (step 11). */
describe("My work addresses on One DHS", () => {
  it("opens Your work for the duplicate hub and its course finder", async () => {
    for (const path of ["/my-work", "/my-work/explore"]) expect(await destination("dhs", path), path).toBe("/work");
  });
  it("leaves the tools that hold a person's drafts with the pages that supply them until step 11", async () => {
    for (const path of ["/my-work/reflections", "/my-work/decision-records", "/my-work/transfer"]) {
      expect(await destination("dhs", path), path).toBeUndefined();
    }
  });
});
