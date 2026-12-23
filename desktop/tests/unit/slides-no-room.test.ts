import { createHash } from "node:crypto";
import { readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { COURSE_ENTRY } from "@/lib/slides/course-file";
import { fileText, newCourse } from "@/lib/slides/draft";
import { rawZip, words } from "@/tests/zip-raw";
import { SLIDES } from "../../slides/main/slide-store";
import { scratch } from "./help";
import { authored, programFiles, put, written } from "./slides-authored";
import { joined, saidBy } from "./slides-joined";

// A disk with little room left on it. How much there is is asked of the system, so it is answered here instead.
const free = vi.hoisted(() => ({ bytes: 0 }));
vi.mock("node:fs/promises", async original => ({ ...await original<typeof import("node:fs/promises")>(), statfs: async () => ({ bavail: free.bytes, bsize: 1 }) }));
const folder = scratch();

describe("a disk without room", () => {
  it("is found before a course file is opened into it: the person is told, and nothing is made", async () => {
    const root = folder(), at = joined(root), { page } = at, sheet = words(`%PDF-1.4\n${"a planning sheet ".repeat(200)}`), name = `${createHash("sha256").update(sheet).digest("hex")}.pdf`;
    const course = newCourse("Planning a meeting");
    course.media.push({ id: "mowndoc001", kind: "document", src: `bucket:${name}`, type: "application/pdf", bytes: sheet.length, title: "Planning sheet" });
    const text = fileText(course), path = at.answers.courseFile = join(folder(), "course.slide-course.zip");
    writeFileSync(path, rawZip([{ name: COURSE_ENTRY, data: words(text), method: 8 }, { name: `media/${name}`, data: sheet }]));
    // Room for the course's words, or for its file, but not for both.
    for (const bytes of [0, sheet.length, text.length]) {
      free.bytes = bytes;
      expect(await page.slideOpenFile(), String(bytes)).toEqual({ opened: false, why: "refused", problem: "There is not enough room on this computer's disk for this course. Make room on it, then try again." });
      expect(readdirSync(join(root, SLIDES))).toEqual([]);
    }
    free.bytes = 1024 * 1024;
    expect(await page.slideOpenFile()).toMatchObject({ opened: true, course: { id: course.id } });
  });

  it("is found before a course is published: the person is told, and no version is kept", async () => {
    free.bytes = 1024 * 1024 * 1024;
    const root = folder(), at = joined(root, { app: programFiles(folder()) }), { page } = at, course = authored();
    at.answers.courseFile = put(folder(), "course.slide-course.zip", await written(course));
    await page.slideOpenFile();
    const { print } = (await page.slideOpen(course.id))!;
    // The three files come to about 600 KB together.
    for (const bytes of [0, 400_000]) {
      free.bytes = bytes;
      expect(await page.slidePublishNow(course.id, print).then(() => "it was not refused", saidBy), String(bytes)).toBe("There is not enough room on this computer's disk for this course's files. Make room on it, then try again.");
      expect(readdirSync(root)).toEqual([SLIDES]);
      expect(await page.slidePublishedList(course.id)).toEqual([]);
    }
    free.bytes = 10 * 1024 * 1024;
    expect(await page.slidePublishNow(course.id, print)).toMatchObject({ published: true, version: { number: 1 } });
  });
});
