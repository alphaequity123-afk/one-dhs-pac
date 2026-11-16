import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { applyEditorialRevisions, type EditorialRevision } from "../lib/kb/editorial";
import fields from "../data/editorial/course-partial-field-revisions.json";
import readings from "../data/editorial/partial-course-resource-revisions.json";
import complete from "../data/editorial/resource-revisions.json";

describe("partial course instruction review", () => {
  it("changes only the accepted repeated instruction and keeps whole-course coverage separate", () => {
    expect(fields.courses).toHaveLength(34);
    expect(readings.revisions).toHaveLength(34);
    const source = JSON.parse(gunzipSync(readFileSync("data/kb/source/course-parent-reading.json.gz")).toString("utf8"));
    const fullSlugs = new Set(complete.revisions.map(r => r.slug));
    for (const course of fields.courses) {
      expect(course.changes.map(c => c.path.join(".")).sort()).toEqual([
        "course.governance.toolkitQuestion", "course.learning.appliedNextStep", "jobAid.use.doNext",
      ]);
      const original = source.entries.find((r: { href: string }) => r.href === `/courses/${course.courseId}`);
      const revised = readings.revisions.find(r => r.courseId === course.courseId)!;
      expect(fullSlugs.has(revised.slug)).toBe(false);
      const change = course.changes[0];
      expect(original.body.split(change.before)).toHaveLength(2);
      expect(revised.body).toBe(original.body.replace(change.before, change.after));
      expect(revised.scope).toBe("partial_instruction_fields_only");
    }
    const coverage = JSON.parse(gunzipSync(readFileSync("data/editorial/coverage.json.gz")).toString("utf8"));
    // The accepted main-branch coverage includes the five additional reviews completed November 16.
    expect(coverage.reviewedCoursePages).toBe(89);
    expect(coverage.partiallyRevisedCourseParents).toBe(34);
    expect(coverage.acceptedCourseInstructionFields).toBe(102);
    for (const row of coverage.entries.filter((r: { partialCourseInstructionReview: boolean }) => r.partialCourseInstructionReview)) {
      expect(row.status).toBe("editorial_review_pending");
    }
  });
  it("rejects overlap instead of replacing a full reviewed course with partial source text", () => {
    const revision = readings.revisions[0] as EditorialRevision;
    expect(() => applyEditorialRevisions([], [revision, revision])).toThrow("Duplicate editorial revision");
  });
});
