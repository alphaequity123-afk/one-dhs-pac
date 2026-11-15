import { describe, it, expect } from "vitest";
import { assertCourseFieldChange } from "../lib/kb/course-field-guards";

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
    for (const path of [["course", "introTranscript"], ["course", "lessons", 0, "correct"], ["course", "src"]]) {
      expect(() => assertCourseFieldChange({ ...change, path }, [{ ...repair, path }])).toThrow("Protected");
    }
    for (const after of ["javascript:alert(1)", "http://example.org", "https://127.0.0.1/file", "https://user:pass@example.org/file"]) {
      expect(() => assertCourseFieldChange({ ...change, after }, [{ ...repair, after }])).toThrow();
    }
  });
});
