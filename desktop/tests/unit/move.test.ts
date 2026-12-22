import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { addCourse, keepVersion } from "@/lib/courses/builder/store";
import { newCourse } from "@/lib/courses/builder/draft";
import { disk } from "../../main/atomic";
import { moveCourses, planMove, targetFor } from "../../main/move";
import { failure, filesWith, scratch } from "./help";
import { joined } from "./joined";

// Moving the courses folder: the person chooses the place, is told what will happen, and agrees. Files are copied and
// checked before the application starts using the new place, and the old copies go only after that.
const folder = scratch();
const day = Date.UTC(2026, 11, 22, 15);
const filled = async (root: string) => {
  const link = joined(root);
  const record = await addCourse(link.store, newCourse("Meeting a new colleague"), "course-a", day, { "notes-7b3f9a10.txt": { type: "text/plain", name: "Notes.txt", data: new TextEncoder().encode("Notes") } });
  await keepVersion(link.store, record, { name: "First draft" }, day + 1);
  await addCourse(link.store, newCourse("Another course"), "course-b", day + 2);
  const into = (await link.host.publishFolder({ id: "course-a", title: "Meeting a new colleague" }, false))!;
  await into.write("meeting-a-new-colleague-web.zip", new Uint8Array([80, 75, 3, 4]));
  writeFileSync(join(root, "My own file.txt"), "not the application's");
  return link;
};
const tree = (root: string, at = ""): string[] => existsSync(join(root, at)) ? readdirSync(join(root, at), { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? tree(root, join(at, entry.name)) : [join(at, entry.name)]).sort() : [];

describe("the folder courses would be kept in", () => {
  it("is the chosen folder when it is empty, is named Course Builder, or holds courses already; otherwise a Course Builder folder inside it", async () => {
    const empty = folder();
    expect(await targetFor(empty)).toBe(empty);
    const named = join(folder(), "course builder");
    mkdirSync(named);
    writeFileSync(join(named, "something.txt"), "x");
    expect(await targetFor(named)).toBe(named);
    const holds = folder();
    mkdirSync(join(holds, "Courses"));
    expect(await targetFor(holds)).toBe(holds);
    const documents = folder();
    writeFileSync(join(documents, "Letter.docx"), "x");
    expect(await targetFor(documents)).toBe(join(documents, "Course Builder"));
  });
});

describe("what a move would do", () => {
  it("is said before anything moves: from where, to where, how many courses, and whether courses are there already", async () => {
    const from = folder(), to = folder();
    await filled(from);
    const plan = await planMove(from, to);
    expect(plan).toEqual({ from, to, courses: 2, there: 0, problem: "" });
    expect(tree(to)).toEqual([]);
    const other = folder();
    await filled(other);
    expect(await planMove(from, other)).toMatchObject({ to: other, there: 2, problem: "" });
  });

  it("is refused, in plain words, for the folder courses are in now, a folder inside it, a path too long, or a folder that cannot be written in", async () => {
    const from = folder();
    await filled(from);
    expect((await planMove(from, from)).problem).toBe("That is the folder your courses are kept in now.");
    mkdirSync(join(from, "Inside"));
    expect((await planMove(from, join(from, "Inside"))).problem).toBe("That folder is inside the folder your courses are kept in now. Choose a folder somewhere else.");
    const deep = join(folder(), ...Array.from({ length: 6 }, () => "A folder with a long name"));
    mkdirSync(deep, { recursive: true });
    expect((await planMove(from, deep)).problem).toMatch(/^The path of that folder is \d+ letters long/);
    const locked = folder();
    expect((await planMove(from, locked, filesWith({ open: async () => { throw failure("EACCES"); } }))).problem).toBe("Course Builder cannot write in that folder. Choose a folder you can save files in.");
    // Trying a folder leaves nothing in it.
    const tried = folder();
    await planMove(from, tried);
    expect(tree(tried)).toEqual([]);
    const withFiles = folder();
    writeFileSync(join(withFiles, "Letter.docx"), "x");
    await planMove(from, withFiles);
    expect(tree(withFiles)).toEqual(["Letter.docx"]);
  });
});

describe("moving the courses", () => {
  it("copies every course, version, file and published package, checks each, then uses the new place and clears the old", async () => {
    const from = folder(), to = join(folder(), "Course Builder");
    await filled(from);
    const before = tree(from).filter(path => path !== "My own file.txt");
    const contents = Object.fromEntries(before.map(path => [path, readFileSync(join(from, path))]));
    const steps: string[] = [];
    const result = await moveCourses(from, to, async () => { steps.push(`use (old still whole: ${tree(from).length === before.length + 1}; new whole: ${tree(to).length === before.length})`); });
    expect(steps).toEqual(["use (old still whole: true; new whole: true)"]);
    expect(result).toEqual({ files: before.length, cleared: true });
    expect(tree(to)).toEqual(before);
    for (const path of before) expect(readFileSync(join(to, path)).equals(contents[path]), path).toBe(true);
    // What was not the application's stays where it was, so the old folder stays too.
    expect(tree(from)).toEqual(["My own file.txt"]);
  });

  it("through the application: the person agrees to a plan, and the courses open from the new place", async () => {
    const from = folder(), chosen = folder();
    writeFileSync(join(chosen, "Letter.docx"), "x");
    const link = await filled(from);
    link.answers.folder = chosen;
    const plan = (await link.host.planMove())!;
    expect(plan).toMatchObject({ from, to: join(chosen, "Course Builder"), courses: 2, there: 0, problem: "" });
    expect(link.place().path).toBe(from);
    expect(await plan.move()).toEqual({ path: join(chosen, "Course Builder"), left: false });
    expect(link.place()).toEqual({ path: join(chosen, "Course Builder"), usual: false });
    expect((await link.store.list()).map(record => record.title)).toEqual(["Another course", "Meeting a new colleague"]);
    expect((await link.store.listVersions("course-a")).map(version => version.name)).toEqual(["First draft"]);
    expect(await (await link.store.listFiles("course-a"))[0].data.text()).toBe("Notes");
    expect(existsSync(join(from, "Courses"))).toBe(false);
    expect(readFileSync(join(chosen, "Letter.docx"), "utf8")).toBe("x");
    // A plan is agreed to once.
    await expect(plan.move()).rejects.toThrow("That place is no longer open for writing. Choose it again.");
  });

  it("moves nothing unless the person agrees: closing the window, or leaving the plan, changes nothing", async () => {
    const from = folder(), link = await filled(from);
    const before = tree(from);
    expect(await link.host.planMove()).toBeNull();
    link.answers.folder = folder();
    await link.host.planMove();
    expect(tree(from)).toEqual(before);
    expect(link.place().path).toBe(from);
  });

  it("offers no move into a folder with a problem, and refuses one into a folder that came to hold courses", async () => {
    const from = folder(), link = await filled(from);
    link.answers.folder = from;
    const same = (await link.host.planMove())!;
    expect(same.problem).toBe("That is the folder your courses are kept in now.");
    await expect(same.move()).rejects.toThrow();
    const to = folder();
    link.answers.folder = to;
    const plan = (await link.host.planMove())!;
    await filled(to);
    await expect(plan.move()).rejects.toThrow("That folder now holds courses, so nothing was moved.");
    expect(link.place().path).toBe(from);
    expect((await link.store.list()).length).toBe(2);
  });

  it("can use a folder that already holds courses, leaving the courses here where they are", async () => {
    const from = folder(), other = folder();
    const link = await filled(from);
    const there = joined(other);
    await addCourse(there.store, newCourse("A course kept on the other disk"), "course-z", day);
    link.answers.folder = other;
    const plan = (await link.host.planMove())!;
    expect(plan).toMatchObject({ there: 1, courses: 2 });
    const before = tree(from);
    expect(await plan.use()).toBe(other);
    expect((await link.store.list()).map(record => record.title)).toEqual(["A course kept on the other disk"]);
    expect(tree(from)).toEqual(before);
  });

  it("leaves the courses where they were, whole, when a copy fails part-way", async () => {
    const from = folder(), to = folder();
    await filled(from);
    const before = tree(from);
    let copies = 0;
    const failing = filesWith({ copyFile: async (source, target, mode) => { if (++copies === 4) throw failure("ENOSPC"); await disk.copyFile(source, target, mode); } });
    let used = false;
    await expect(moveCourses(from, to, async () => { used = true; }, failing)).rejects.toThrow("There is not enough room in the folder you chose, so nothing was moved.");
    expect(used).toBe(false);
    expect(tree(from)).toEqual(before);
    expect(tree(to)).toEqual([]);
  });

  it("leaves the courses where they were when a copy does not match what was copied", async () => {
    const from = folder(), to = folder();
    await filled(from);
    const before = tree(from);
    const corrupting = filesWith({ copyFile: async (source, target, mode) => { await disk.copyFile(source, target, mode); if (String(target).endsWith("course.json")) writeFileSync(String(target), "damaged on the way"); } });
    await expect(moveCourses(from, to, async () => undefined, corrupting)).rejects.toThrow("The courses could not be copied to the folder you chose, so nothing was moved.");
    expect(tree(from)).toEqual(before);
    expect(tree(to)).toEqual([]);
  });

  it("never replaces a file already in the new place", async () => {
    const from = folder(), to = folder();
    await filled(from);
    mkdirSync(join(to, "Courses", "course-a"), { recursive: true });
    writeFileSync(join(to, "Courses", "course-a", "course.json"), "someone else's file");
    const before = tree(from);
    await expect(moveCourses(from, to, async () => undefined)).rejects.toThrow("The folder you chose already holds some of these files, so nothing was moved.");
    expect(readFileSync(join(to, "Courses", "course-a", "course.json"), "utf8")).toBe("someone else's file");
    expect(tree(to)).toEqual([join("Courses", "course-a", "course.json")]);
    expect(tree(from)).toEqual(before);
  });

  it("keeps the old copies when the application could not be told to use the new place", async () => {
    const from = folder(), to = folder();
    await filled(from);
    const before = tree(from);
    await expect(moveCourses(from, to, async () => { throw failure("EACCES"); })).rejects.toThrow("so nothing was moved");
    expect(tree(from)).toEqual(before);
    expect(tree(to)).toEqual([]);
  });

  it("says the old folder could not be emptied when another program holds a file there: the spare copies stay", async () => {
    const from = folder(), to = folder();
    await filled(from);
    const held = filesWith({ rm: async () => { throw failure("ENOTDIR"); } });
    const result = await moveCourses(from, to, async () => undefined, held);
    expect(result.cleared).toBe(false);
    expect(tree(to).length).toBe(result.files);
    expect(existsSync(join(from, "Courses", "course-a", "course.json"))).toBe(true);
  });
});
