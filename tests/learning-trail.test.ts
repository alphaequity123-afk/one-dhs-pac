import { describe, expect, it } from "vitest";
import { validTrail, trailHref } from "../components/use-learning-trail";
import { LEARNING_PATHS } from "../lib/learning/paths";
const titles = Object.fromEntries(LEARNING_PATHS.map(p => [p.id, p.title]));
describe("remembered pathway navigation", () => {
  it("returns each pathway with its selected role", () => {
    for (const path of LEARNING_PATHS) {
      const trail = validTrail({ path: path.id, family: path.families[0] }, titles)!;
      const url = new URL(trailHref(trail), "https://example.test");
      expect(url.pathname).toBe("/learn");
      expect(url.searchParams.get("task")).toBe(path.id);
      expect(url.searchParams.get("family")).toBe(path.families[0]);
    }
  });
  it("rejects corrupted storage and unrecognized paths", () => {
    for (const value of [null, "bad", {}, { path: "constructor" }, { path: "https://other.example" }]) expect(validTrail(value, titles)).toBeNull();
    expect(validTrail({ path: "interpret-evidence", family: "unknown" }, titles)).toEqual({ path: "interpret-evidence" });
  });
});
