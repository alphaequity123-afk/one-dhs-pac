import { describe, it, expect } from "vitest";
import { assertCourseFieldChange, type AssetRepair } from "../lib/kb/course-field-guards";

const change = { path: ["sources", 0, "href"], before: "#", after: "https://libguides.pratt.edu/anti-racism" };
const repair = { ...change, review: { status: "accepted", evidence: "Independent reading of the exact source." } };

describe("explicit source-reference repair", () => {
  it("requires exact accepted metadata rather than allowing general href edits", () => {
    expect(() => assertCourseFieldChange(change, [repair])).not.toThrow();
    expect(() => assertCourseFieldChange(change)).toThrow("acceptance");
    expect(() => assertCourseFieldChange({ ...change, before: "https://other.example" }, [repair])).toThrow("acceptance");
    expect(() => assertCourseFieldChange(change, [{ ...repair, review: { ...repair.review, status: "pending" } }])).toThrow("acceptance");
  });
  it("cannot authorize a media, assessment or nonpublic URL mutation", () => {
    for (const path of [["course", "introTranscript"], ["course", "lessons", 0, "correct"], ["course", "src"], ["course", "lessons", 0, "blocks", 0, "items", 0, "category"]]) {
      expect(() => assertCourseFieldChange({ ...change, path }, [{ ...repair, path }])).toThrow("Protected");
    }
    for (const after of ["javascript:alert(1)", "http://example.org", "https://127.0.0.1/file", "https://user:pass@example.org/file"]) {
      expect(() => assertCourseFieldChange({ ...change, after }, [{ ...repair, after }])).toThrow();
    }
  });
});

it("permits only the exact independently accepted Somali static diagram replacement", () => {
  const image = { path: ["course", "lessons", 2, "blocks", 0, "src"], before: "/images/course-sm/iceberg.png", after: "/images/course-sm/observation-inquiry-service.svg" };
  const approved: AssetRepair = { ...image, courseId: "somali-minnesota-brief", kind: "illustrative-image", review: { status: "accepted", evidence: "Actual old image contains group assumptions contradicted by the revised lesson; new diagram reviewed." } };
  expect(() => assertCourseFieldChange(image, [], [approved], approved.courseId)).not.toThrow();
  expect(() => assertCourseFieldChange(image, [], [], approved.courseId)).toThrow("Protected");
  expect(() => assertCourseFieldChange(image, [], [approved], "another-course")).toThrow("Protected");
  expect(() => assertCourseFieldChange(image, [], [{ ...approved, review: { ...approved.review, status: "pending" } }], approved.courseId)).toThrow("Protected");
  for (const path of [["course", "introAudio"], ["course", "lessons", 3, "blocks", 0, "src"]]) {
    expect(() => assertCourseFieldChange({ ...image, path }, [], [{ ...approved, path }], approved.courseId)).toThrow("Protected");
  }
  expect(() => assertCourseFieldChange({ ...image, after: "/media/new.mp3" }, [], [{ ...approved, after: "/media/new.mp3" }], approved.courseId)).toThrow("Protected");
});
