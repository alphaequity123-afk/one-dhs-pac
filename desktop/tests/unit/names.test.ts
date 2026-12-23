import { join, sep } from "node:path";
import { FILE_TYPES } from "../../../lib/courses/builder/in-file";
import { describe, expect, it } from "vitest";
import { courseFolderName, courseIdOf, freeName, isSafeName, LONGEST_INSIDE, LONGEST_PUBLISHED, PATH_LIMIT, PUBLISH_LIMIT, ROOT_LIMIT, safeName, sameName, tooLong } from "../../main/names";
import { fileName } from "../../../lib/courses/builder/store";

// Names on the disk must be ones Windows accepts: it keeps some names for devices, forbids some characters, drops
// dots and spaces from the end of a name, treats capitals and small letters as the same, and limits how long a path is.
describe("a folder named after a course's title", () => {
  it("drops what Windows forbids and keeps the words", () => {
    expect(safeName('Meeting a new colleague: who, what & "why"?')).toBe("Meeting a new colleague who, what & why");
    expect(safeName("Plans <draft> | 2026/27 * final")).toBe("Plans draft 2026 27 final");
    expect(safeName("  Spaces   and\ttabs\n")).toBe("Spaces and tabs");
    expect(safeName("Ünïcödé títles stay")).toBe("Ünïcödé títles stay");
  });

  it("never ends in a dot or a space, which Windows would drop", () => {
    expect(safeName("Listening first...")).toBe("Listening first");
    expect(safeName("Listening first. ")).toBe("Listening first");
    expect(safeName("...")).toBe("Course");
    expect(safeName("")).toBe("Course");
  });

  it("is never a name Windows keeps for a device, in any capitals or with an ending", () => {
    for (const reserved of ["CON", "con", "PRN", "AUX", "NUL", "COM1", "com9", "LPT1", "nul.txt", "Con.course"]) {
      expect(isSafeName(reserved), reserved).toBe(false);
      expect(isSafeName(safeName(reserved)), reserved).toBe(true);
    }
    expect(safeName("CON")).not.toBe("CON");
    expect(isSafeName("Console")).toBe(true);
    expect(isSafeName("Common ground")).toBe(true);
  });

  it("is cut to a length that leaves room for the files inside it, between whole characters", () => {
    const long = safeName("A very long course title that goes on and on, well past what a folder name should be on any computer at all");
    expect(long.length).toBeLessThanOrEqual(60);
    expect(long).toBe(long.trim());
    expect(/[. ]$/.test(long)).toBe(false);
    // A pair of code units that make one character is never cut in two.
    expect(safeName("😀".repeat(40), 9)).toBe("😀".repeat(9));
  });

  it("refuses names with a path in them", () => {
    for (const name of ["..", ".", "a/b", "a\\b", "C:", "a\0b", "", " lead", "trail ", "trail."]) expect(isSafeName(name), JSON.stringify(name)).toBe(false);
  });
});

describe("two courses with the same title", () => {
  it("are the same name whatever their capitals, as they are to Windows", () => {
    expect(sameName("Meeting a New Colleague", "meeting a new colleague")).toBe(true);
    expect(sameName("Café", "Cafe\u0301")).toBe(true);
    expect(sameName("Meeting", "Meetings")).toBe(false);
  });

  it("get folders of their own: the second is numbered", () => {
    expect(freeName("Meeting", [])).toBe("Meeting");
    expect(freeName("Meeting", ["meeting"])).toBe("Meeting (2)");
    expect(freeName("Meeting", ["MEETING", "Meeting (2)"])).toBe("Meeting (3)");
    expect(freeName("Meeting", ["Other"])).toBe("Meeting");
  });
});

describe("a course's own folder", () => {
  it("is named by the course's id, which is small letters, digits and hyphens", () => {
    expect(courseFolderName("course-3f9a2c")).toBe("course-3f9a2c");
    expect(courseIdOf("course-3f9a2c")).toBe("course-3f9a2c");
  });

  it("is never a device's name, even when an id is one", () => {
    for (const id of ["con", "nul", "aux", "prn", "com1", "lpt9"]) {
      expect(isSafeName(courseFolderName(id)), id).toBe(true);
      expect(courseIdOf(courseFolderName(id)), id).toBe(id);
    }
  });

  it("is not read from a folder some other program left there", () => {
    for (const name of ["Desktop.ini", ".tmp.drivedownload", "Course A", "course_a", "COURSE-A", "..", "-lead"]) expect(courseIdOf(name), name).toBeUndefined();
  });
});

describe("a course file's name", () => {
  it("is never a device's name, and never longer than a name should be", () => {
    expect(fileName("Meeting a new colleague")).toBe("meeting-a-new-colleague.course.json");
    expect(fileName("CON")).toBe("course-con.course.json");
    expect(fileName("nul")).toBe("course-nul.course.json");
    expect(fileName("Com1")).toBe("course-com1.course.json");
    expect(fileName("Console")).toBe("console.course.json");
    expect(fileName("!!!")).toBe("course.course.json");
    expect(fileName("word ".repeat(60)).length).toBeLessThanOrEqual(80 + ".course.json".length);
    expect(fileName("word ".repeat(60))).not.toMatch(/-\.course\.json$/);
  });
});

describe("a path that would be too long for Windows", () => {
  it("is refused in plain words before anything is written", () => {
    const short = join(sep, "Users", "someone", "Documents", "Course Builder");
    expect(tooLong(short, ROOT_LIMIT)).toBe("");
    const deep = join(sep, ...Array.from({ length: 14 }, () => "A folder with a long name"));
    expect(deep.length).toBeGreaterThan(PUBLISH_LIMIT);
    expect(tooLong(deep, ROOT_LIMIT)).toMatch(/letters long/);
    expect(tooLong(deep, PUBLISH_LIMIT)).toMatch(/Choose a folder nearer the top, or one with a shorter name\.$/);
  });

  it("is never reached by a file inside a courses folder or a published folder that passed the check", () => {
    const root = "R".repeat(ROOT_LIMIT), id = "c".repeat(64);
    const longestEnding = Math.max(...Object.values(FILE_TYPES).map(type => type.ending.length));
    const ownFile = `${"n".repeat(80)}.${"e".repeat(longestEnding)}`;
    const inside = [`Courses/${id}/course.json`, `Courses/${id}/published.json`, `Courses/${id}/versions/${Date.UTC(2099, 0)}.json`, `Courses/${id}/files/${ownFile}`, `Courses/${id}/about/${ownFile}.json`];
    for (const path of inside) {
      expect(`/${path}`.length, path).toBeLessThanOrEqual(LONGEST_INSIDE);
      expect(`${root}/${path}`.length, path).toBeLessThanOrEqual(PATH_LIMIT);
    }
    // Published in the usual place: Published, then the course's name (60 at most, with room for " (99)").
    const name = fileName("t".repeat(200));
    expect(name.length).toBeLessThanOrEqual(LONGEST_PUBLISHED);
    expect(`${name.slice(0, -".course.json".length)}-scorm12.zip`.length).toBeLessThanOrEqual(LONGEST_PUBLISHED);
    expect(`${root}/Published/${safeName("T".repeat(200))} (99)`.length).toBeLessThanOrEqual(PUBLISH_LIMIT);
    expect(`${"P".repeat(PUBLISH_LIMIT)}/${name}`.length).toBeLessThanOrEqual(PATH_LIMIT);
  });
});
