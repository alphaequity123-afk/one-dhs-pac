import { describe, expect, it } from "vitest";
import { courseReadingTarget } from "../lib/kb/course-reading-target";
import revisions from "../data/editorial/resource-revisions.json";

describe("course reading identity", () => {
  const href = "/courses/intercultural-conflict-styles/cs-notice";
  it("selects a lesson when later media excerpts have the same URL", () => {
    const lesson = { legacy_href: href, kind: "lesson", slug: "lesson" };
    const media = { legacy_href: href, kind: "transcript", slug: "audio-excerpt" };
    expect(courseReadingTarget([lesson, media], href, "lesson")).toBe(lesson);
    expect(courseReadingTarget([media, lesson], href, "lesson")).toBe(lesson);
  });
  it("fails rather than substituting media or choosing an ambiguous lesson", () => {
    const lesson = { legacy_href: href, kind: "lesson" };
    expect(() => courseReadingTarget([{ legacy_href: href, kind: "transcript" }], href, "lesson")).toThrow();
    expect(() => courseReadingTarget([lesson, { ...lesson }], href, "lesson")).toThrow();
  });
  it("supports courses moved to Reference without selecting a transcript", () => {
    const parent = { legacy_href: "/courses/example", kind: "reading" };
    expect(courseReadingTarget([parent, { ...parent, kind: "transcript" }], parent.legacy_href, "course")).toBe(parent);
  });
  it("does not activate the former media-excerpt target", () => {
    expect(revisions.revisions.some(r => r.slug === "intercultural-conflict-styles--practice-conversation-4")).toBe(false);
  });
});
