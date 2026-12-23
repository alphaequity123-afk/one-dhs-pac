/**
 * Opening a course file from someone else never throws for what the file holds: whatever goes wrong while its course
 * is read is a refusal in a sentence (lib/slides/open-course-file.ts). Here the format check itself is made to fail
 * the way a very large course once made it fail, to see that the opener still answers.
 */
import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { COURSE_ENTRY } from "../lib/slides/course-file";
import { fileText } from "../lib/slides/draft";
import { openCourseFile, openCourseText } from "../lib/slides/open-course-file";
import { NODE_UNZIP } from "../scripts/courses/package/node-tools";
import { fromBytes } from "../scripts/courses/package/unzip";
import { cleanCourse } from "./fixtures/slides/check-courses";
import { rawZip, words } from "./zip-raw";

const failing = vi.hoisted(() => ({ check: false, upgrade: false }));
vi.mock("../lib/slides/schema", async original => {
  const real = await original<typeof import("../lib/slides/schema")>();
  return { ...real, checkSlideFile: (value: unknown) => { if (failing.check) throw new RangeError("Maximum call stack size exceeded"); return real.checkSlideFile(value); } };
});
vi.mock("../lib/slides/migrate", async original => {
  const real = await original<typeof import("../lib/slides/migrate")>();
  return { ...real, upgradeSlideFile: (value: unknown) => { if (failing.upgrade) throw new TypeError("Cannot read properties of undefined (reading 'x')"); return real.upgradeSlideFile(value); } };
});

describe("a course file whose course makes the check itself fail", () => {
  const course = cleanCourse();
  const known = course.media.flatMap(item => item.src?.startsWith("/") ? [item.src] : []);
  const text = words(fileText(course)), zip = rawZip([{ name: COURSE_ENTRY, data: text, method: 8 }]);
  const opening = () => openCourseFile(fromBytes(zip), NODE_UNZIP, { applicationFiles: known });

  it("opens when nothing fails", async () => {
    expect(createHash("sha256").update(zip).digest("hex")).toHaveLength(64);
    expect((await opening()).ok).toBe(true);
  });

  it.each(["check", "upgrade"] as const)("is refused in a sentence, not thrown, when the %s stops with an error", async step => {
    failing[step] = true;
    try {
      const opened = await opening(), alone = await openCourseText(fromBytes(text), { applicationFiles: known });
      expect(opened).toEqual({ ok: false, reason: "course-format", problem: "This course file cannot be opened. Its course could not be checked against the slide course format.", details: [] });
      expect(alone).toEqual(opened);
    } finally {
      failing[step] = false;
    }
  });
});
