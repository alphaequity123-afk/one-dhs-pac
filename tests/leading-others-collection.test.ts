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
  it("pairs each spoken case and conversation with the written words and timed captions", () => {
    const textOnly = (s: string) =>
      s
        .replace(/<[^>]+>/g, "")
        .replace(/\s+/g, " ")
        .trim();
    const getCues = (loc: string) =>
      readFileSync(loc, "utf8")
        .split(/\r?\n/)
        .filter(
          (l) =>
            l.trim() &&
            l !== "WEBVTT" &&
            !l.includes("-->") &&
            !/^\d+$/.test(l),
        )
        .join(" ");
    expect(guidedLessons).toHaveLength(73);
    for (const c of courses) {
      const dir = join("public/learning-media/leading-others", c.id);
      expect(existsSync(join(dir, "audio.mp3")), c.id).toBe(true);
      const words = textOnly(c.scenario + " " + c.decision);
      expect(
        textOnly(readFileSync(join(dir, "transcript.txt"), "utf8")),
        c.id,
      ).toBe(words);
      expect(textOnly(getCues(join(dir, "captions.vtt"))), c.id).toBe(words);
      const lesson = guidedLessons.find((l) => l.id === c.id)!;
      const spoken = textOnly(lesson.paragraphs.join(" "));
      expect(existsSync(join(dir, "lesson/audio.mp3")), c.id).toBe(true);
      expect(
        textOnly(readFileSync(join(dir, "lesson/transcript.txt"), "utf8")),
        c.id,
      ).toBe(spoken);
      expect(textOnly(getCues(join(dir, "lesson/captions.vtt"))), c.id).toBe(
        spoken,
      );
    }
    for (const p of podcasts) {
      const base = join("public/learning-media/leading-others/podcasts", p.id);
      expect(existsSync(base + ".mp3"), p.id).toBe(true);
      expect(textOnly(getCues(base + ".vtt")), p.id).toBe(
        textOnly(p.turns.map((t) => t.text).join(" ")),
      );
      expect(new Set(p.turns.map((t) => t.speaker)).size).toBe(2);
      expect(p.courseIds.every((id) => courses.some((c) => c.id === id))).toBe(
        true,
      );
    }
  });
});
