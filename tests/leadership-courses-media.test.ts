import { renderToStaticMarkup } from "react-dom/server";
import { deepCourses, absorbedBy } from "../lib/leadership/deep";
import CoursePage from "../app/learn/leadership/courses/[slug]/page";
import { readFileSync, existsSync, statSync } from "node:fs";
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

describe("Leadership course media", () => {
  it("provides each approved course with a distinct decision and a relevant photograph", () => {
    expect(courses).toHaveLength(73);
    expect(guidedLessons).toHaveLength(73);
    for (const podcast of podcasts) {
      expect(new Set(podcast.turns.map(turn => turn.speaker)).size, podcast.id).toBe(2);
      expect(podcast.courseIds.every(id => courses.some(course => course.id === id)), podcast.id).toBe(true);
    }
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
  it("pairs all current recordings with their exact scripts and timed captions", () => {
    const normalize = (text: string) => text.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    expect(deepCourses).toHaveLength(36);
    for (const course of deepCourses) {
      const directory = join("public/learning-media/leading-others/deep", course.id);
      expect(statSync(join(directory, "audio.mp3")).size, course.id).toBeGreaterThan(1000);
      const transcript = readFileSync(join(directory, "transcript.txt"), "utf8");
      const spoken = course.media.script.map(turn => course.media.kind === "conversation" ? `${turn.role}: ${turn.text}` : turn.text);
      expect(normalize(transcript), course.id).toBe(normalize([course.title, ...spoken].join(" ")));
      const captions = readFileSync(join(directory, "captions.vtt"), "utf8");
      expect(captions.startsWith("WEBVTT"), course.id).toBe(true);
      expect(captions, course.id).toMatch(/\d{2}:\d{2}:\d{2}\.\d{3} --> \d{2}:\d{2}:\d{2}\.\d{3}/);
      const words = captions.split(/\r?\n/).filter(line => line.trim() && line !== "WEBVTT" && !line.includes("-->") && !/^\d+$/.test(line)).join(" ");
      expect(normalize(words), course.id).toBe(normalize(course.media.script.map(turn => turn.text).join(" ")));
    }
  });
  it("keeps legacy bookmarks connected to the current approved course", async () => {
    const replaced = courses.filter(course => absorbedBy(course.id));
    expect(replaced).toHaveLength(68);
    for (const course of replaced) {
      try { await CoursePage({params: Promise.resolve({slug: course.id})}); throw new Error("Expected redirect"); }
      catch (error) { expect((error as {digest?:string}).digest, course.id).toContain(`/learn/leadership/courses/${absorbedBy(course.id)!.id}`); }
    }
  });
  it("retains the written practice and conversation on each remaining legacy course", async () => {
    const retained = courses.filter(course => !absorbedBy(course.id));
    expect(retained).toHaveLength(5);
    for (const course of retained) {
      const html = renderToStaticMarkup(await CoursePage({params: Promise.resolve({slug:course.id})}));
      expect(html, course.id).toContain(renderToStaticMarkup(course.scenario));
      for (const teaching of course.teaching) for (const paragraph of teaching.text.split(/\n\s*\n|\n/).filter(Boolean)) {
        expect(html, course.id).toContain(renderToStaticMarkup(paragraph));
      }
      for (const turn of podcasts.find(podcast => podcast.courseIds.includes(course.id))?.turns ?? []) {
        expect(html, course.id).toContain(renderToStaticMarkup(turn.text));
      }
      expect(guidedLessons.find(lesson => lesson.id === course.id)?.paragraphs.length, course.id).toBeGreaterThan(0);
    }
  });
});
