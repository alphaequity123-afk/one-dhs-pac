import { describe, it, expect } from "vitest";
import { applyEditorialRevisions, editorialSourceHash } from "../lib/kb/editorial";
import type { ImportResource } from "../scripts/kb/build-import";
import { assertCourseFieldChange, type ReferenceRepair, type AssetRepair } from "../lib/kb/course-field-guards";
import fieldBundle from "../data/editorial/course-field-revisions.json";
import resourceBundle from "../data/editorial/resource-revisions.json";

const source = { slug: "example", title: "Original", summary: "Source summary", body: "Source body", status: "unpublished", source_url: "https://example.org/source", links: [{ to_slug: "related", kind: "supports" }] } as ImportResource;
const revision = { slug: source.slug, beforeSha256: editorialSourceHash(source), title: "Revised", summary: "Revised summary", body: "Revised body", review: { status: "accepted" as const, date: "2026-11-15", method: "Independent review" } };
describe("reviewed editorial revisions", () => {
  it("changes prose without changing publication, sources or relationships", () => {
    const [result] = applyEditorialRevisions([source], [revision]);
    expect(result.body).toBe(revision.body);
    expect(result.status).toBe(source.status);
    expect(result.source_url).toBe(source.source_url);
    expect(result.links).toEqual(source.links);
    expect(source.body).toBe("Source body");
  });
  it("rejects source drift instead of overwriting later work", () => {
    expect(() => applyEditorialRevisions([{ ...source, body: "Later owner wording" }], [revision])).toThrow("source changed");
  });
  it("rejects duplicate revisions", () => {
    expect(() => applyEditorialRevisions([source], [revision, revision])).toThrow("Duplicate");
  });
  it("contains only thirteen reviewed courses and preserves their recorded media fields", () => {
    expect(fieldBundle.courses).toHaveLength(13);
    expect(resourceBundle.revisions).toHaveLength(84);
    for (const course of fieldBundle.courses) {
      expect(course.review.status).toBe("accepted");
      for (const change of course.changes) {
        expect(change.path.some(key => ["introTranscript", "introAudio", "transcript", "captions", "correct", "recommended"].includes(String(key)))).toBe(false);
        expect(() => assertCourseFieldChange(change, (course as { referenceRepairs?: ReferenceRepair[] }).referenceRepairs, (course as { assetRepairs?: AssetRepair[] }).assetRepairs, course.courseId)).not.toThrow();
        expect(change.before).not.toBe(change.after);
      }
    }
    expect(resourceBundle.revisions.every(r => !/assertive-communication/.test(r.slug))).toBe(true);
  });
});
