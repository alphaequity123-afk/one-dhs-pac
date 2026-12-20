import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import manifest from "../data/media/assertive-communication.json";
import { checkReleases } from "../scripts/media/check-releases";
import { findAddedCourse } from "../lib/kb/added-courses";
import { AddedCourseView } from "../components/added-course";

describe("approved Part 2 release", () => {
  it("keeps the finished recording, chapters and exact spoken transcript together", () => {
    expect(() => checkReleases()).not.toThrow();
  });
  it.each(["video", "audio", "captions", "transcript", "poster"])("blocks a stale %s even when other files are current", field => {
    const stale = structuredClone(manifest);
    const part = stale.parts[1] as unknown as Record<string, unknown>;
    part[field] = (part[field] as string).replace("/v3/", "/v2/");
    expect(() => checkReleases(stale)).toThrow("approved release");
  });
  it("blocks old chapter times", () => {
    const stale = structuredClone(manifest);
    stale.parts[1].chapters[1].start = 47.63;
    expect(() => checkReleases(stale)).toThrow("chapter titles or times");
  });
  it("renders the spoken transitions and reflection instructions in the transcript", () => {
    const course = findAddedCourse("assertive-communication")!.course;
    const html = renderToStaticMarkup(createElement(AddedCourseView, { course, part: course.parts[1] }));
    const transcript = html.slice(html.indexOf('<details class="transcript">'));
    expect(transcript).toContain("Here are two questions to use in practice.");
    expect(transcript).toContain("Pause here if you would like more time before the response.");
    expect(transcript).not.toContain("<h4>Questions to ask</h4>");
    // The course page no longer carries the video player (owner direction, December 13, 2026,
    // docs/COURSE-BRIEF-HANDOFF.md); the approved release stays the source of the spoken transcript.
    expect(html).not.toContain("<video");
    expect(manifest.parts[1].video).toBe("/media/assertive-communication/v3/video.mp4");
  });
});
