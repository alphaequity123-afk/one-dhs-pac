import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  courses,
  families,
  guidedLessons,
  guides,
  photos,
  podcasts,
} from "../lib/leadership/collection";

describe("Leading Others collection", () => {
  it("provides each approved course with a distinct decision and a relevant photograph", () => {
    expect(courses).toHaveLength(73);
    expect(courses.filter((c) => c.id.startsWith("lo-"))).toHaveLength(51);
    expect(new Set(courses.map((c) => c.id)).size).toBe(73);
    expect(new Set(courses.map((c) => c.scenario)).size).toBe(73);
    expect(new Set(courses.map((c) => photos[c.id]?.src)).size).toBe(73);
    expect(new Set(courses.map((c) => c.guide)).size).toBe(8);
    for (const c of courses) {
      expect(c.teaching.length, c.id).toBeGreaterThanOrEqual(2);
      expect(c.choices.length, c.id).toBeGreaterThanOrEqual(2);
      expect(
        c.choices.every((a) => a.feedback.trim() && a.label.trim()),
        c.id,
      ).toBe(true);
      expect(
        [
          c.perspective,
          c.reconsider,
          c.transfer,
          c.followup,
          c.reflection,
        ].every(Boolean),
        c.id,
      ).toBe(true);
      expect(
        c.roles.every((r) => families.some((f) => f.title === r)),
        c.id,
      ).toBe(true);
      expect(photos[c.id].alt.length, c.id).toBeGreaterThan(12);
      expect(existsSync(join("public", photos[c.id].src)), c.id).toBe(true);
      expect(existsSync(join("public", guides[c.guide - 1].src)), c.id).toBe(
        true,
      );
    }
  });
});
