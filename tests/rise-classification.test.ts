import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, it, expect } from "vitest";
import { courseFormat, interactiveCounts, INTERACTIVE_COUNT_KINDS, type CourseFormat } from "../lib/rise/classify";
import type { RiseBlock } from "../lib/rise/types";

type Line = { courseId: string; title: string; lessons: number; counts: Record<string, number>; interactiveBlocks: number; format: CourseFormat; decidedBy: string };
const classification = JSON.parse(readFileSync("data/kb/source/course-format-classification.json", "utf8")) as { totals: { courses: number; interactive: number; reading: number }; courses: Line[] };
const overrides = JSON.parse(readFileSync("data/kb/source/course-format-overrides.json", "utf8")) as Record<string, string>;
const snapshot = JSON.parse(gunzipSync(readFileSync("data/kb/source/course-lesson-blocks.json.gz")).toString("utf8")) as { courses: Array<{ courseId: string; lessons: Array<{ blocks: RiseBlock[] }> }> };

describe("interactive or reading, from the course's own blocks", () => {
  it("lists every course once, with counts taken from its blocks", () => {
    expect(classification.courses).toHaveLength(snapshot.courses.length);
    expect(classification.totals).toEqual({ courses: 653, interactive: classification.courses.filter(line => line.format === "interactive").length, reading: classification.courses.filter(line => line.format === "reading").length });
    const lines = new Map(classification.courses.map(line => [line.courseId, line]));
    for (const course of snapshot.courses) {
      const line = lines.get(course.courseId)!;
      const blocks = course.lessons.map(lesson => lesson.blocks);
      expect(line.lessons).toBe(course.lessons.length);
      expect(line.counts).toEqual(interactiveCounts(blocks.flat()));
      expect(Object.keys(line.counts)).toEqual([...INTERACTIVE_COUNT_KINDS]);
      expect(line.format).toBe(courseFormat(blocks, overrides[course.courseId]));
      expect(line.decidedBy).toBe(overrides[course.courseId] ? "owner override" : "content");
    }
  });

  it("honours only the two formats in the owner's override file, and only for courses that exist", () => {
    const ids = new Set(snapshot.courses.map(course => course.courseId));
    for (const [id, value] of Object.entries(overrides)) { expect(ids.has(id)).toBe(true); expect(["reading", "interactive"]).toContain(value); }
  });

  it("gives the owner one line per course to overrule", () => {
    const doc = readFileSync("docs/RISE-COURSE-FORMAT.md", "utf8");
    const table = doc.slice(doc.indexOf("<!-- BEGIN:course-format-table -->"), doc.indexOf("<!-- END:course-format-table -->"));
    for (const line of classification.courses) expect(table).toContain(`| ${line.courseId} | `);
    expect(table.split("\n").filter(row => row.startsWith("| ") && !row.startsWith("| Course id")).length).toBe(653);
    expect(doc).toContain("pac-rise:<course slug>");
    expect(doc).toContain("course-format-overrides.json");
  });
});
