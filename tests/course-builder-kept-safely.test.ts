import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { unusedFiles } from "@/lib/courses/builder/checks";
import { forPreview, newCourse, openFile, toFile } from "@/lib/courses/builder/draft";
import { FILE_VERSION, readCourseFile } from "@/lib/courses/builder/look";
import { readyToPublish } from "@/lib/courses/builder/publish";
import { addCourse, AUTOMATIC_LIMIT, fileName, fileText, keepVersion, memoryStore, restoreVersion } from "@/lib/courses/builder/store";

/**
 * What the review of the desktop application found in the parts every Course Builder shares (lib/courses/builder):
 * a version lost to a clock set back, file names for titles with no plain letter, a course file written by a newer
 * Course Builder, what the preview is handed, and what the Publish window says the course file is for.
 */
const day = Date.UTC(2026, 11, 22, 15);

describe("the course as it was before a restore", () => {
  it("is still kept when the computer's clock is earlier than every kept version", async () => {
    const store = memoryStore();
    const record = await addCourse(store, newCourse("Meeting a new colleague"), "course-a", day);
    for (let n = 0; n < AUTOMATIC_LIMIT; n++) await keepVersion(store, record, { reason: "daily" }, day + 10 + n);
    const kept = await keepVersion(store, record, { name: "Before the rewrite" }, day + 5);
    // The clock battery is flat: the computer says it is years ago, so the version kept now reads as the oldest.
    const long = Date.UTC(2019, 0, 1);
    const restored = await restoreVersion(store, record.id, kept.time, long);
    expect(restored).toBeDefined();
    const versions = await store.listVersions(record.id);
    const before = versions.filter(version => version.reason === "restore");
    expect(before).toHaveLength(1);
    expect(before[0].time).toBe(long);
    // The automatic versions are still held to their limit: an older one made room.
    expect(versions.filter(version => version.reason && !version.name)).toHaveLength(AUTOMATIC_LIMIT);
  });

  it("is never the version removed to make room, whatever its time", async () => {
    const store = memoryStore();
    const record = await addCourse(store, newCourse("Meeting a new colleague"), "course-a", day);
    for (let n = 0; n < AUTOMATIC_LIMIT + 3; n++) await keepVersion(store, record, { reason: "daily" }, day + 100 + n);
    const early = await keepVersion(store, record, { reason: "daily" }, day - 1000);
    expect((await store.listVersions(record.id)).map(version => version.time)).toContain(early.time);
  });
});

describe("the name a course's files are given", () => {
  it("keeps the plain letter of an accented one", () => {
    expect(fileName("Équité: première leçon")).toBe("equite-premiere-lecon.course.json");
    expect(fileName("Añadir un colega: ÅNGSTRÖM")).toBe("anadir-un-colega-angstrom.course.json");
    expect(fileName("Ｆｕｌｌ ｗｉｄｔｈ")).toBe("full-width.course.json");
  });

  it("is the course's own id when its title has no plain letter, so two such courses never share a name", () => {
    const titles = ["新しい同僚に会う", "Знакомство с новым коллегой", "لقاء زميل جديد", "አዲስ ባልደረባን መገናኘት", "!!!"];
    for (const title of titles) expect(fileName(title), title).toBe("course.course.json");
    const names = titles.map((title, n) => fileName(title, `course-${"abcde"[n]}1f3`));
    expect(names).toEqual(["course-a1f3.course.json", "course-b1f3.course.json", "course-c1f3.course.json", "course-d1f3.course.json", "course-e1f3.course.json"]);
    expect(new Set(names).size).toBe(titles.length);
    // A title that has plain letters is named by them, whatever the id.
    expect(fileName("Meeting a new colleague", "course-a1f3")).toBe("meeting-a-new-colleague.course.json");
  });

  it("names all three published files by the id for such a title", () => {
    const first = readyToPublish(newCourse("新しい同僚に会う"), "course-a1f3"), second = readyToPublish(newCourse("Знакомство"), "course-b2e4");
    expect(first.ok && first.names).toEqual({ web: "course-a1f3-web.zip", scorm: "course-a1f3-scorm12.zip", course: "course-a1f3.course.json" });
    expect(second.ok && second.names).toEqual({ web: "course-b2e4-web.zip", scorm: "course-b2e4-scorm12.zip", course: "course-b2e4.course.json" });
  });
});

describe("a course file written by a newer Course Builder", () => {
  const file = (version: number, more: Record<string, unknown> = {}) => ({ ...JSON.parse(fileText("course-a", toFile(newCourse("Meeting a new colleague")))), version, ...more });

  it("is not opened: the person is told it is newer, and that the file itself is not changed", () => {
    expect(FILE_VERSION).toBe(2);
    const opened = openFile(file(3, { helper: { questions: ["a part this Course Builder does not know"] } }));
    expect(opened.ok).toBe(false);
    expect(!opened.ok && opened.problem).toBe("This course file was written by a newer Course Builder than this one (the file is of form 3; this Course Builder reads up to form 2). Opening it here could leave parts of the course out, so it is not opened. Install the current Course Builder, then open the file again. The file itself is not changed.");
    expect(readCourseFile(file(3))?.newer).toBe(3);
  });

  it("does not stop a file of this form, or an earlier one, from opening", () => {
    for (const version of [1, 2]) {
      const opened = openFile(file(version));
      expect(opened.ok, String(version)).toBe(true);
      expect(readCourseFile(file(version))?.newer).toBeUndefined();
    }
  });
});

describe("the course the preview is handed", () => {
  it("holds only the parts of a course that have been checked: anything else a course file carried is left out", () => {
    const course = toFile(newCourse("Meeting a new colleague")).course;
    const brought = { ...course, analysis: { html: "<img src=x onerror=alert(1)>" }, pages: [{ title: "<script>alert(1)</script>" }], __proto__: { polluted: true }, onload: "alert(1)" };
    const handed = forPreview(brought) as Record<string, unknown>;
    expect(Object.keys(handed).sort()).toEqual(Object.keys(course).sort());
    expect(handed).toEqual(course);
    for (const name of ["analysis", "pages", "onload", "polluted"]) expect(name in handed, name).toBe(false);
  });

  it("keeps the Toolkit course's worksheets only when all three parts are whole", () => {
    const toolkit = JSON.parse(readFileSync("data/courses/equity-analysis-toolkit.json", "utf8")) as Record<string, unknown>;
    expect(Object.keys(toolkit)).toEqual(expect.arrayContaining(["full", "scan", "mapping"]));
    const handed = forPreview(toolkit) as Record<string, unknown>;
    expect(handed.full).toEqual(toolkit.full);
    expect(handed.scan).toEqual(toolkit.scan);
    expect(handed.mapping).toEqual(toolkit.mapping);
    // A part that is not what a worksheet is, is not handed on, and neither are the other two.
    const broken = forPreview({ ...toolkit, full: { html: "<img src=x onerror=alert(1)>" } }) as Record<string, unknown>;
    for (const name of ["full", "scan", "mapping"]) expect(name in broken, name).toBe(false);
    expect(broken.title).toBe(toolkit.title);
  });
});

describe("files kept with a course while its versions are not known", () => {
  it("are none of them taken to be unused", () => {
    const draft = newCourse("Meeting a new colleague");
    const files = { "team-photo-5a1e0c2d.png": { type: "image/png", name: "Team photo.png" } };
    // Listed, and no version uses the file: it is unused.
    expect(unusedFiles(draft, { files, inVersions: new Set(), inHistory: new Set() })).toEqual(["team-photo-5a1e0c2d.png"]);
    // A kept version uses it.
    expect(unusedFiles(draft, { files, inVersions: new Set(["team-photo-5a1e0c2d.png"]), inHistory: new Set() })).toEqual([]);
    // The versions could not be listed, or have not been yet: every file may be in use.
    expect(unusedFiles(draft, { files, inVersions: null, inHistory: new Set() })).toEqual([]);
  });
});

describe("what the Publish window says the course file is for", () => {
  it("does not say either website takes the file in: neither can show a course from it yet", () => {
    const source = readFileSync("lib/courses/builder/publish.ts", "utf8");
    expect(source).toContain("The course file. Keep it: it opens in Course Builder again at any time, with everything in the course. ${application} cannot show a course from this file as a page yet.");
    expect(source).not.toMatch(/It is what \$\{[^}]+\} takes in|is what One D[HS][SD] takes in/);
    for (const guide of ["docs/COURSE-BUILDER.md", "docs/COURSE-BUILDER-DESKTOP.md"]) expect(readFileSync(guide, "utf8"), guide).not.toMatch(/what One D[SH][DS] (or One D[SH][DS] )?takes in/);
  });
});
