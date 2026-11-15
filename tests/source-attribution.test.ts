import { describe, expect, it } from "vitest";
import { syncCourseSourceAttribution } from "../lib/kb/source-attribution";
import type { ImportResource } from "../scripts/kb/build-import";

const row = (over: Partial<ImportResource>) => ({ slug: "c", legacy_href: "/courses/c", kind: "course", source_name: "Old", source_url: "https://old.example/", ...over }) as ImportResource;
const accepted = { status: "accepted" };
const course = { courseId: "c", review: accepted, referenceRepairs: [
  { path: ["sources", 0, "title"], before: "Old", after: "New full title", review: accepted },
  { path: ["sources", 0, "href"], before: "https://old.example/", after: "https://old.example/guide.pdf", review: accepted },
] };

describe("course source attribution", () => {
  it("carries an accepted first-source repair to the course page", () => {
    const { resources, updated } = syncCourseSourceAttribution([row({})], [course]);
    expect(resources[0]).toMatchObject({ source_name: "New full title", source_url: "https://old.example/guide.pdf" });
    expect(updated).toEqual(["c"]);
  });
  it("leaves pages alone when the value differs, the repair is pending, or the row is a lesson", () => {
    const pending = { ...course, referenceRepairs: course.referenceRepairs.map(r => ({ ...r, review: { status: "pending" } })) };
    expect(syncCourseSourceAttribution([row({ source_name: "Other" , source_url: "https://other/" })], [course]).updated).toEqual([]);
    expect(syncCourseSourceAttribution([row({})], [pending]).updated).toEqual([]);
    expect(syncCourseSourceAttribution([row({ kind: "lesson" })], [course]).updated).toEqual([]);
  });
});
