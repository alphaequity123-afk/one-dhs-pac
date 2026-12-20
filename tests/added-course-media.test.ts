import { describe, expect, it, vi } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ADDED_COURSES, findAddedCourse, partTranscript } from "../lib/kb/added-courses";
import { MediaManifestSchema, MEDIA_MANIFESTS, mediaFor, readyParts, type MediaManifest } from "../lib/media/manifest";
import { chapterAt, formatTime, seekTo, spokenTime } from "../lib/media/player";
import { addedCourseResources } from "../scripts/kb/build-import";
import { CoursePlayer } from "../components/course-player";
import { AddedCourseView } from "../components/added-course";
import { ManifestSchema } from "../lib/kb/manifest";

const course = findAddedCourse("assertive-communication")!.course;
const published = mediaFor("assertive-communication")!;
const notReady: MediaManifest = { ...published, parts: published.parts.map(p => ({ ...p, ready: false, chapters: [] })) };
const chapters = (n: number) => Array.from({ length: n }, (_, i) => ({ title: `Chapter ${i + 1}`, start: i * 60 }));
const readyManifest = (): MediaManifest => MediaManifestSchema.parse({
  ...notReady, parts: notReady.parts.map(p => ({ ...p, ready: true, chapters: chapters(p.part === 1 ? 12 : 8) })),
});
const html = (element: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(element);
const visibleText = (markup: string) => markup.replace(/<[^>]+>/g, " ");

describe("added courses", () => {
  it("every file in data/kb/source/added-courses is registered", () => {
    const dir = fileURLToPath(new URL("../data/kb/source/added-courses/", import.meta.url));
    expect(readdirSync(dir).filter(f => f.endsWith(".json")).map(f => f.replace(/\.json$/, "")).sort()).toEqual(ADDED_COURSES.map(c => c.slug).sort());
  });
  it("Assertive Communication has two parts with 12 and 8 chapters, and key points taken from its own transcript", () => {
    expect(course.parts.map(p => p.sections.length)).toEqual([12, 8]);
    for (const part of course.parts) {
      const transcript = partTranscript(part).replace(/\n+/g, " ");
      for (const point of part.key_points) expect(transcript).toContain(point);
    }
    expect(course.sources.length).toBeGreaterThan(5);
  });
  it("enters the import as a course with one lesson per part", () => {
    const rows = addedCourseResources(course);
    expect(rows.map(r => [r.slug, r.kind, r.parent_slug])).toEqual([
      ["assertive-communication", "course", null],
      ["assertive-communication--part-1", "lesson", "assertive-communication"],
      ["assertive-communication--part-2", "lesson", "assertive-communication"],
    ]);
    expect(rows.every(r => r.tier === "foundational" && r.status === "published" && r.audience.includes("All staff"))).toBe(true);
    expect(rows[1].body).toContain("The I-message");
  });
  it("is connected in the knowledge graph to the related communication courses", () => {
    const block = ManifestSchema.parse(JSON.parse(readFileSync(new URL("../data/blocks/added-courses.json", import.meta.url), "utf8")));
    const item = block.items.find(i => i.id === "assertive-communication")!;
    expect(item.links.map(l => l.to)).toEqual(expect.arrayContaining([
      "dc-i33-direct-and-indirect-communication", "dc-i32-high-context-and-low-context-communication", "dc-i72-intercultural-conflict-styles",
      "dc-i47-honor-face-and-dignity", "dc-t64-feedback-across-power-differences", "dc-i36-saying-no-and-disagreeing-across-cultures", "gc-coaching-conversations",
    ]));
  });
});

describe("media manifest", () => {
  it("every manifest is valid, and an unpublished media fixture stays hidden", () => {
    expect(MEDIA_MANIFESTS.length).toBeGreaterThan(0);
    expect(readyParts(notReady)).toEqual([]);
  });
  it("shows a part only when it is ready, in part order, and can pick one lesson's part", () => {
    const m = readyManifest();
    m.parts[1].ready = false;
    expect(readyParts(m).map(p => p.part)).toEqual([1]);
    expect(readyParts(readyManifest()).map(p => p.part)).toEqual([1, 2]);
    expect(readyParts(readyManifest(), "assertive-communication--part-2").map(p => p.part)).toEqual([2]);
  });
  it("rejects a ready part without chapters, chapters out of order, and a URL that is neither a site path nor https", () => {
    const base = notReady.parts[0];
    expect(MediaManifestSchema.safeParse({ course: "x", parts: [{ ...base, ready: true, chapters: [] }] }).success).toBe(false);
    expect(MediaManifestSchema.safeParse({ course: "x", parts: [{ ...base, ready: true, chapters: [{ title: "a", start: 10 }, { title: "b", start: 5 }] }] }).success).toBe(false);
    expect(MediaManifestSchema.safeParse({ course: "x", parts: [{ ...base, video: "http://example.org/v.mp4" }] }).success).toBe(false);
    expect(MediaManifestSchema.safeParse({ course: "x", parts: [{ ...base, video: "https://media.example.org/v1/video.mp4" }] }).success).toBe(true);
  });
});

describe("player helpers", () => {
  const list = [{ title: "Intro", start: 0 }, { title: "Why", start: 65 }, { title: "Styles", start: 190 }];
  it("finds the chapter playing at a time", () => {
    expect([0, 64, 65, 120, 190, 5000].map(t => chapterAt(list, t))).toEqual([0, 0, 1, 1, 2, 2]);
  });
  it("formats times for the eye and the ear", () => {
    expect([formatTime(0), formatTime(65), formatTime(3725)]).toEqual(["0:00", "1:05", "1:02:05"]);
    expect([spokenTime(1), spokenTime(60), spokenTime(125)]).toEqual(["1 second", "1 minute", "2 minutes 5 seconds"]);
  });
  it("seeks the recording to a chapter and plays, even if playback is refused", async () => {
    const media = { currentTime: 0, play: vi.fn(() => Promise.reject(new Error("blocked"))) };
    seekTo(media, 190);
    expect(media.currentTime).toBe(190);
    expect(media.play).toHaveBeenCalledOnce();
    await Promise.resolve();
    expect(() => seekTo(null, 5)).not.toThrow();
  });
});

describe("course player and page", () => {
  const parts = readyParts(readyManifest()).map(p => ({ ...p, title: course.parts[p.part - 1].title }));
  it("renders an HTML5 video with poster, metadata preload, inline play and captions under the video", () => {
    const markup = html(createElement(CoursePlayer, { parts }));
    expect(markup).toMatch(/<video[^>]*controls/);
    expect(markup).toContain('controlsList="nodownload"');
    expect(markup).toMatch(/<video[^>]*preload="metadata"/);
    expect(markup).toMatch(/<video[^>]*playsInline|<video[^>]*playsinline/);
    expect(markup).toMatch(/<video[^>]*poster="\/media\/assertive-communication\/v1\/poster.png"/);
    expect(markup).toMatch(/<track kind="captions"/);
    // Captions are on by default and shown in a panel under the picture, never over it; a button hides them.
    expect(markup).toMatch(/<track[^>]*default/);
    expect(markup).toMatch(/Hide captions for /);
    expect(markup).toContain(">Listen</button>");
  });
  it("gives each chapter a real button and marks the current one", () => {
    const markup = html(createElement(CoursePlayer, { parts }));
    expect(markup.match(/<button type="button" class="chapter[^"]*"/g)).toHaveLength(12);
    expect(markup.match(/aria-current="true"/g)).toHaveLength(1);
    expect(markup).toContain("Part 2: Assertiveness across cultures");
  });
  // Owner direction, December 13, 2026 (docs/COURSE-BRIEF-HANDOFF.md): e-learning courses leave the video format.
  // The course page teaches from its sections and keeps the spoken transcript readable; the media files stay in place.
  it("teaches the course without a video player and keeps each part readable, with or without ready media", () => {
    const ready = html(createElement(AddedCourseView, { course, part: null, manifest: readyManifest() }));
    const pending = html(createElement(AddedCourseView, { course, part: null, manifest: notReady }));
    for (const markup of [ready, pending]) {
      expect(markup).not.toContain("<video");
      expect(markup).not.toContain("<audio");
      const h1 = markup.indexOf("</h1>"), keyPoints = markup.indexOf("Key points");
      expect(h1).toBeGreaterThan(0);
      expect(keyPoints).toBeGreaterThan(h1);
      for (const p of course.parts) expect(markup).toContain(`Read part ${p.number}`);
      expect(markup).toContain("Sources");
    }
    // Ready media still supplies the transcript as spoken; without it the written sections are shown.
    expect(ready).toContain("Here are two questions to use in practice.");
    expect(pending).not.toContain("Here are two questions to use in practice.");
    expect(pending).toContain("<h4>Questions to ask</h4>");
  });
  it("uses plain text labels without icons or production terminology", () => {
    for (const markup of [html(createElement(CoursePlayer, { parts })), html(createElement(AddedCourseView, { course, part: course.parts[1], manifest: readyManifest() }))]) {
      expect(markup).not.toMatch(/<svg|<i class/);
      expect(visibleText(markup)).not.toMatch(/\bAI\b|\btutor\b|Project recommendation|Existing DHS resource|\p{Extended_Pictographic}/u);
    }
  });
  it("shows all eight guides with source-grounded questions and keeps those actions searchable", () => {
    const part = course.parts[1];
    const markup = html(createElement(AddedCourseView, { course, part, manifest: notReady }));
    expect(markup.match(/<img /g)).toHaveLength(8);
    expect(new Set(part.sections.map(s => s.teaching?.portrait)).size).toBe(8);
    const imported = addedCourseResources(course).find(r => r.slug === part.slug)!;
    for (const section of part.sections) {
      expect(section.teaching?.sources.length).toBeGreaterThan(0);
      for (const text of [...section.teaching!.ask, ...section.teaching!.actions]) expect(imported.body).toContain(text);
      if (section.teaching?.practice) expect(imported.body).toContain(section.teaching.practice.feedback);
    }
    expect(markup).not.toContain("<video");
    expect(imported.body).not.toContain("isn't how most of us talk either");
  });
});
