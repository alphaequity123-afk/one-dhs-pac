import { describe, expect, test, vi } from "vitest";
import { publishedCopy } from "@/lib/downloads/published-copy";
import { publicationText } from "@/lib/downloads/publication-text";
import { SLIDE_COURSES } from "@/lib/courses/slides";

vi.mock("server-only", () => ({}));

const origin = "https://example.org";
const read = (path: string) => publicationText(publishedCopy(path, origin, "Training")!);
const cases = [
  [SLIDE_COURSES.humility, 6, "Welcome and why it matters", "Welcome to Cultural Humility.", "A correct address, a missing door"],
  [SLIDE_COURSES.toolkit, 14, "What the Toolkit is For", "This first lesson is about timing.", "Why equity analysis matters at DHS"],
  [SLIDE_COURSES.clas, 9, "Start with the person", "This course is about the National CLAS Standards.", "Replying looks simple from our side."],
  [SLIDE_COURSES.empathy, 5, "What it is", "This course is about ethnocultural empathy.", "Yu-Wei Wang"],
] as const;

describe("download the published slide lessons", () => {
  for (const [course, count, first, opening, detail] of cases) {
    test(course.title, () => {
      const doc = read(course.path);
      expect(doc.title).toBe(course.title);
      expect(doc.sections).toHaveLength(count);
      expect(doc.sections[0].heading).toBe(first);
      expect(JSON.stringify(doc.sections[0])).toContain(opening);
      const text = JSON.stringify(doc.sections);
      expect(text).toContain(detail);
      expect(text).not.toMatch(/window\.COURSE|document\.getElementById|\.mp3\b|\/media\/|\.jpg\b/);
      for (const [i, section] of doc.sections.entries()) {
        expect(section.heading).toBeTruthy();
        expect(section.blocks.some(b => b.kind === "paragraph" && b.runs[0].text.startsWith("Narration"))).toBe(true);
        const path = course.path + "#lesson-" + (i + 1);
        const lesson = read(path);
        expect(lesson.title).toBe(section.heading);
        expect(lesson.meta[0].value).toBe(origin + path);
        expect(lesson.sections).toEqual([section]);
      }
      expect(publishedCopy(course.path + "#lesson-0", origin, "Training")).toBeNull();
      expect(publishedCopy(course.path + "#lesson-" + (count + 1), origin, "Training")).toBeNull();
    });
  }
});
