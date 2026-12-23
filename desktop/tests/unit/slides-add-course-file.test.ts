import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fileText } from "@/lib/slides/draft";
import { FULL } from "../../shared/bridge";
import { disk } from "../../main/atomic";
import { addAsked, addWithNoWindow, RESULT } from "../../slides/main/add-course-file";
import { SLIDES } from "../../slides/main/slide-store";
import { failure, filesWith, scratch } from "./help";
import { authored, byHand, NAMES, put, written } from "./slides-authored";
import { joined } from "./slides-joined";

// "Slide Builder.exe" --add-course-file <file> <result folder>: a course is put in a person's list without anything
// being shown. What the main process does is run here without Electron; the command in the real program is run by
// tests/e2e/slides-main.ts.
const folder = scratch();
let printed: string[];
beforeEach(() => { printed = []; for (const to of ["log", "error"] as const) vi.spyOn(console, to).mockImplementation((...words: unknown[]) => { printed.push(words.join(" ")); }); });
afterEach(() => { vi.restoreAllMocks(); });

const NEEDS = "--add-course-file needs a course file, and then a folder for the result: --add-course-file <file> <result folder>";
const read = (into: string) => JSON.parse(readFileSync(join(into, RESULT), "utf8")) as Record<string, unknown>;
const inFolder = (root: string) => existsSync(join(root, SLIDES)) ? readdirSync(join(root, SLIDES)).sort() : [];

describe("asking for it on the command line", () => {
  it("takes the course file and then the folder after the switch, wherever the switch comes", () => {
    expect(addAsked(["Slide Builder.exe", "--add-course-file", "/courses/A course.slide-course.zip", "/tmp/a result"])).toEqual({ file: resolve("/courses/A course.slide-course.zip"), folder: resolve("/tmp/a result") });
    expect(addAsked(["electron", "--no-sandbox", "slides", "--add-course-file", "course.zip", "result", "--no-pings"])).toEqual({ file: resolve("course.zip"), folder: resolve("result") });
  });

  it("is not asked for by anything else", () => {
    for (const argv of [["Slide Builder.exe"], ["Slide Builder.exe", "--add-course-files", "a.zip", "b"], ["Slide Builder.exe", "a.slide-course.zip", "b"], ["Slide Builder.exe", "--self-check", "b"]])
      expect(addAsked(argv)).toBeUndefined();
  });

  it("says what it needs when either one is left out, and never opens the program in its place", () => {
    for (const rest of [[], ["a.zip"], ["a.zip", "--no-sandbox"], ["--no-sandbox", "a.zip"], ["", "b"], ["a.zip", ""]])
      expect(addAsked(["Slide Builder.exe", "--add-course-file", ...rest]), rest.join(" ")).toEqual({ problem: NEEDS });
    expect(addAsked(["Slide Builder.exe", "--add-course-file=a.zip", "b"])).toEqual({ problem: NEEDS });
  });
});

describe("adding a course with no window", () => {
  it("puts it in the person's list as opening the file there would, and says which course it is", async () => {
    const root = folder(), at = joined(root), course = authored(), file = put(folder(), "planning-a-meeting.slide-course.zip", await written(course)), into = join(folder(), "not made yet", "result");
    expect(await addWithNoWindow({ file, folder: into }, async () => at.main)).toBe(0);
    expect(read(into)).toEqual({ added: true, title: "Planning a team meeting", id: course.id, notes: [] });
    expect(readdirSync(into)).toEqual([RESULT]);
    // It is there, with its files, when the program is opened.
    const later = joined(root).page;
    expect(await later.slideList()).toEqual({ courses: [{ id: course.id, title: "Planning a team meeting", slides: 2, changed: expect.any(Number), published: null }], deleted: [] });
    expect((await later.slideOpen(course.id))!.file).toBe(fileText(course));
    expect((await later.slideFiles(course.id)).map(item => item.src.replace("bucket:", "")).sort()).toEqual([...NAMES].sort());
    // Nobody was asked for anything, and nothing was shown.
    expect([at.asked, at.shown]).toEqual([[], []]);
    expect(printed).toEqual([`“Planning a team meeting” was added, as ${course.id}. The result is ${join(into, RESULT)}.`]);
  });

  it("passes on what there is to know of a course that came without its files", async () => {
    const root = folder(), at = joined(root), into = folder();
    expect(await addWithNoWindow({ file: put(folder(), "planning.slides.json", fileText(authored())), folder: into }, async () => at.main)).toBe(0);
    expect(read(into)).toMatchObject({ added: true, title: "Planning a team meeting", notes: [expect.stringContaining("4 files this course uses did not come with it")] });
  });

  it("adds the course again when it is asked again, beside the one that is there", async () => {
    const root = folder(), at = joined(root), course = authored(), file = put(folder(), "course.zip", await written(course)), into = folder();
    const first = (await addWithNoWindow({ file, folder: into }, async () => at.main), read(into)), second = (await addWithNoWindow({ file, folder: into }, async () => at.main), read(into));
    expect([first.added, second.added, first.id]).toEqual([true, true, course.id]);
    expect(second.id).not.toBe(first.id);
    expect(inFolder(root)).toEqual([first.id, second.id].sort());
  });
});

describe("a course that is not added", () => {
  it("is refused in the words the program has for the file, with nothing left in the courses folder", async () => {
    const root = folder(), at = joined(root), into = folder(), from = folder();
    const wrong: [string, string][] = [
      [join(from, "not there.slide-course.zip"), "It could not be read from where it is kept."],
      [put(from, "letter.docx", "PK not a course"), "This course file cannot be opened."],
      [put(from, "markup.slide-course.zip", byHand('{"format":"<img src=x onerror=alert(1)>"}', [])), "This course file cannot be opened."],
    ];
    for (const [file, words] of wrong) {
      expect(await addWithNoWindow({ file, folder: into }, async () => at.main), file).toBe(1);
      expect(read(into), file).toEqual({ added: false, problem: expect.stringContaining(words) });
      expect(printed.at(-1)).toBe(`The course was not added. ${read(into).problem} The result is ${join(into, RESULT)}.`);
    }
    expect(inFolder(root)).toEqual([]);
  });

  it("is refused while Slide Builder is open, or is adding another", async () => {
    const root = folder(), into = folder();
    expect(await addWithNoWindow({ file: put(folder(), "course.zip", await written(authored())), folder: into }, async () => undefined)).toBe(1);
    expect(read(into)).toEqual({ added: false, problem: "Slide Builder is open, or is adding another course, so this course was not added. Close Slide Builder, or wait for it to finish, then add the course again." });
    expect(inFolder(root)).toEqual([]);
  });

  it("is refused when the courses folder is one the person has a question to answer about, which Slide Builder asks when it opens", async () => {
    const root = join(folder(), "Slide Builder"), at = joined(root, { last: root }), into = folder(), file = put(folder(), "course.zip", await written(authored()));
    expect(await addWithNoWindow({ file, folder: into }, async () => at.main)).toBe(1);
    expect(read(into)).toEqual({ added: false, problem: "The courses folder is not where it was. Open Slide Builder to put this right, then add the course again." });
    // Nothing was made in its place.
    expect(existsSync(root)).toBe(false);
  });

  it("is refused in plain words, with nothing left behind, when the disk fills up on the way", async () => {
    const root = folder(), into = folder(), file = put(folder(), "course.zip", await written(authored()));
    const full = filesWith({ open: async (path, flags) => { if (String(path).startsWith(root) && flags !== "r") throw failure("ENOSPC"); return disk.open(path, flags); } });
    expect(await addWithNoWindow({ file, folder: into }, async () => joined(root, { fs: full }).main)).toBe(1);
    expect(read(into)).toEqual({ added: false, problem: FULL });
    expect(inFolder(root)).toEqual([]);
  });

  it("is refused in plain words when the program cannot start", async () => {
    const into = folder();
    expect(await addWithNoWindow({ file: "course.zip", folder: into }, async () => { throw new Error("Failed to get 'documents' path at C:\\Users\\someone"); })).toBe(1);
    expect(read(into)).toEqual({ added: false, problem: "Slide Builder could not finish that. Try again." });
  });
});

describe("the folder for the result", () => {
  it("says that the program did not finish until it has, so an earlier result is never taken for this one", async () => {
    const root = folder(), into = folder(), file = put(folder(), "course.zip", await written(authored()));
    writeFileSync(join(into, RESULT), JSON.stringify({ added: true, id: "from-an-earlier-run" }));
    writeFileSync(join(into, "notes.txt"), "mine");
    let during: unknown;
    expect(await addWithNoWindow({ file, folder: into }, async () => { during = read(into); return joined(root).main; })).toBe(0);
    expect(during).toEqual({ added: false, problem: "Slide Builder stopped before it could say whether the course was added. Open Slide Builder and look for it in the list of courses." });
    expect(read(into)).toMatchObject({ added: true, title: "Planning a team meeting" });
    // Nothing else in the folder is touched.
    expect(readdirSync(into).sort()).toEqual([RESULT, "notes.txt"].sort());
    expect(readFileSync(join(into, "notes.txt"), "utf8")).toBe("mine");
  });

  it("must be one that can be written in: otherwise nothing is added, and the code is the one for a command that cannot be followed", async () => {
    const root = folder(), file = put(folder(), "course.zip", await written(authored())), taken = put(folder(), "a file", "in the way"), held = folder();
    mkdirSync(join(held, RESULT));
    let opened = 0;
    for (const into of [taken, join(taken, "inside"), held]) {
      expect(await addWithNoWindow({ file, folder: into }, async () => { opened++; return joined(root).main; }, []), into).toBe(2);
      expect(printed.at(-1)).toBe(`The result cannot be written in ${into}, so no course was added.`);
    }
    expect([opened, inFolder(root), readFileSync(taken, "utf8")]).toEqual([0, [], "in the way"]);
  });
});
