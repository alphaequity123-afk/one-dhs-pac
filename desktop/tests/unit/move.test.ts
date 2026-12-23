import { existsSync, mkdirSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { join, posix, win32 } from "node:path";
import { describe, expect, it } from "vitest";
import { addCourse, keepVersion } from "@/lib/courses/builder/store";
import { newCourse } from "@/lib/courses/builder/draft";
import { disk } from "../../main/atomic";
import { clearUnfinished, isInside, moveCourses, planMove, PROGRAM_PROBLEM, readUnfinished, targetFor, under, UNFINISHED_MOVE } from "../../main/move";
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
  it("is the chosen folder when it is empty, holds courses already, or is named Course Builder and holds nothing else; otherwise a Course Builder folder inside it", async () => {
    const empty = folder();
    expect(await targetFor(empty)).toBe(empty);
    const holds = folder();
    await filled(holds);
    expect(await targetFor(holds)).toBe(holds);
    const named = join(folder(), "course builder");
    mkdirSync(join(named, "Courses"), { recursive: true });
    expect(await targetFor(named)).toBe(named);
    const documents = folder();
    writeFileSync(join(documents, "Letter.docx"), "x");
    expect(await targetFor(documents)).toBe(join(documents, "Course Builder"));
  });

  it("is never a folder that only looks like one: something named Courses in it, or the name Course Builder on a folder of other things", async () => {
    // A person's own folder that happens to hold a folder named Courses is not a courses folder.
    const school = folder();
    mkdirSync(join(school, "Courses", "Biology 101"), { recursive: true });
    writeFileSync(join(school, "Courses", "Biology 101", "syllabus.docx"), "x");
    expect(await targetFor(school)).toBe(join(school, "Course Builder"));
    // A folder named Course Builder that holds other things (the installed program's folder is one) is not used as it is.
    const program = join(folder(), "Course Builder");
    mkdirSync(join(program, "resources"), { recursive: true });
    writeFileSync(join(program, "Course Builder.exe"), "x");
    expect(await targetFor(program)).toBe(join(program, "Course Builder"));
  });
});

describe("what a move would do", () => {
  it("is said before anything moves: from where, to where, how many courses, and whether courses are there already", async () => {
    const from = folder(), to = folder();
    await filled(from);
    const plan = await planMove(from, to);
    expect(plan).toEqual({ from, to, courses: 2, there: 0, problem: "", unfinished: false, stuck: false });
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
    const result = await moveCourses(from, to, async () => { steps.push(`use (old still whole: ${tree(from).length === before.length + 1}; new whole: ${tree(to).filter(path => path !== UNFINISHED_MOVE).length === before.length}; still marked as unfinished: ${existsSync(join(to, UNFINISHED_MOVE))})`); });
    expect(steps).toEqual(["use (old still whole: true; new whole: true; still marked as unfinished: true)"]);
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

describe("one folder inside another, as Windows writes them", () => {
  const program = "C:\\Users\\A person\\AppData\\Local\\Programs\\Slide Builder";
  it("is not told by a folder on another drive, or on a shared drive: Windows has no path from one drive to another", () => {
    // The courses on D and the program on C, the other way round, and a folder on a server.
    expect(under("D:\\Courses", program, win32)).toBe(false);
    expect(under(program, "D:\\Courses", win32)).toBe(false);
    expect(under("D:\\", program, win32)).toBe(false);
    expect(under("\\\\server\\shared\\Courses", program, win32)).toBe(false);
    expect(under(program, "\\\\server\\shared", win32)).toBe(false);
  });

  it("is told whatever capitals either is written with, since Windows takes both for the same folder", () => {
    expect(under(program, program, win32)).toBe(true);
    expect(under(`${program}\\Slide courses`, program, win32)).toBe(true);
    expect(under(`${program}\\Slide courses`.toLowerCase(), program, win32)).toBe(true);
    expect(under(program.toUpperCase(), program, win32)).toBe(true);
    expect(under(program, "C:\\", win32)).toBe(true);
  });

  it("is not told by a name that only begins the same way, and a name may begin with two dots", () => {
    expect(under(`${program} 2`, program, win32)).toBe(false);
    expect(under("C:\\Users\\A person\\AppData\\Local\\Programs", program, win32)).toBe(false);
    expect(under(`${program}\\..notes`, program, win32)).toBe(true);
    expect(under("/home/a person/..notes/one", "/home/a person", posix)).toBe(true);
    expect(under("/home/another", "/home/a person", posix)).toBe(false);
    expect(under("/home/A person", "/home/a person", posix)).toBe(false);
  });
});

describe("a folder reached by a link", () => {
  it("is the folder the link leads to: inside is told by where files really go, not by how a path is spelled", async () => {
    const real = folder(), elsewhere = folder();
    mkdirSync(join(real, "Courses"));
    // A link in another place that leads into the courses folder, as a junction on Windows or a mapped folder does.
    symlinkSync(join(real, "Courses"), join(elsewhere, "A shortcut to my courses"), "dir");
    expect(await isInside(join(elsewhere, "A shortcut to my courses"), real)).toBe(true);
    expect(await isInside(join(elsewhere, "A shortcut to my courses", "not made yet", "deeper"), real)).toBe(true);
    expect(await isInside(real, join(elsewhere, "A shortcut to my courses"))).toBe(false);
    expect(await isInside(elsewhere, real)).toBe(false);
    // A folder beside another whose name begins the same way is not inside it.
    expect(await isInside(`${real}-other`, real)).toBe(false);
  });

  it("is refused as the place to move the courses to when it leads back into the folder they are in now", async () => {
    const from = folder(), elsewhere = folder();
    await filled(from);
    const before = tree(from);
    mkdirSync(join(from, "Inside"));
    symlinkSync(join(from, "Inside"), join(elsewhere, "Looks like another place"), "dir");
    const plan = await planMove(from, join(elsewhere, "Looks like another place"));
    expect(plan.problem).toBe("That folder is inside the folder your courses are kept in now. Choose a folder somewhere else.");
    // Asked for all the same, the move copies nothing into the folder it is copying from.
    await expect(moveCourses(from, join(elsewhere, "Looks like another place"), async () => undefined)).rejects.toThrow("One of those folders is inside the other, so nothing was moved.");
    expect(tree(from)).toEqual(before);
  });
});

describe("the folder the program runs from", () => {
  it("is never offered as the place to keep courses: not itself, not a folder inside it, not by the name Course Builder, not by a link", async () => {
    const from = folder(), programs = folder(), installed = join(programs, "Course Builder");
    mkdirSync(join(installed, "resources", "app"), { recursive: true });
    writeFileSync(join(installed, "Course Builder.exe"), "the program");
    await filled(from);
    const own = [installed, join(installed, "resources", "app")];
    // The install folder is named Course Builder, the name a courses folder has: it is refused all the same.
    expect((await planMove(from, installed, disk, { own })).problem).toBe(PROGRAM_PROBLEM);
    expect((await planMove(from, join(installed, "resources"), disk, { own })).problem).toBe(PROGRAM_PROBLEM);
    // Its parent holds other things, so courses would go into "Course Builder" inside it: the install folder again.
    expect(await targetFor(programs)).toBe(installed);
    expect((await planMove(from, programs, disk, { own })).problem).toBe(PROGRAM_PROBLEM);
    const elsewhere = folder();
    symlinkSync(installed, join(elsewhere, "Somewhere else"), "dir");
    expect((await planMove(from, join(elsewhere, "Somewhere else"), disk, { own })).problem).toBe(PROGRAM_PROBLEM);
    // Nothing was written there to try it.
    expect(tree(installed)).toEqual(["Course Builder.exe"]);
    expect(PROGRAM_PROBLEM).toContain("Updating or removing Course Builder replaces everything in it");
    // A folder beside it is offered as any other.
    expect((await planMove(from, join(programs, "My courses"), disk, { own })).problem).toBe("");
  });

  it("through the application: the plan says why, offers no move, and the courses stay where they are", async () => {
    const from = folder(), programs = folder(), installed = join(programs, "Course Builder");
    mkdirSync(installed);
    writeFileSync(join(installed, "Course Builder.exe"), "the program");
    const link = joined(from, { own: [installed] });
    await addCourse(link.store, newCourse("Meeting a new colleague"), "course-a", day);
    for (const chosen of [installed, programs]) {
      link.answers.folder = chosen;
      const plan = (await link.host.planMove())!;
      expect(plan.problem).toBe(PROGRAM_PROBLEM);
      await expect(plan.move()).rejects.toThrow();
      await expect(plan.use()).rejects.toThrow();
    }
    expect(link.place().path).toBe(from);
    expect(tree(installed)).toEqual(["Course Builder.exe"]);
    expect((await link.store.list()).length).toBe(1);
  });
});

describe("a move that was stopped part-way", () => {
  /** A move cut off by a power cut after `copies` files: the copy that would be next never ends, and nothing is tidied. */
  const cutShort = async (from: string, to: string, copies: number) => {
    let copied = 0;
    const stop = filesWith({ copyFile: async (source, target, mode) => { if (copied === copies) throw failure("EIO"); copied++; await disk.copyFile(source, target, mode); }, unlink: async () => { throw failure("EIO"); } });
    await expect(moveCourses(from, to, async () => undefined, stop, [0])).rejects.toThrow("Some of the copies made in the folder you chose could not be removed just now.");
  };

  it("leaves the new folder marked, with the courses still whole where they were", async () => {
    const from = folder(), to = folder();
    await filled(from);
    const before = tree(from);
    await cutShort(from, to, 3);
    expect(tree(from)).toEqual(before);
    expect(tree(to)).toContain(UNFINISHED_MOVE);
    expect(tree(to).length).toBe(4);
    const left = (await readUnfinished(to))!;
    expect(left.from).toBe(from);
    expect(left.complete).toBe(false);
    // The list names the copies made, and the one that was being made when the move stopped.
    expect(left.copied.length).toBe(4);
    // The note is plain words a person can read in the folder.
    expect(readFileSync(join(to, UNFINISHED_MOVE), "utf8")).toContain("Course Builder was moving courses into this folder and has not finished.");
  });

  it("is said in the plan when that folder is chosen again, and moving again clears those copies and finishes the move", async () => {
    const from = folder(), to = folder();
    const link = await filled(from);
    const before = tree(from).filter(path => path !== "My own file.txt");
    await cutShort(from, to, 4);
    // Something of the person's own, put in that folder since: it is not on the move's list, so it is never cleared away.
    writeFileSync(join(to, "Mine.txt"), "mine");
    link.answers.folder = to;
    const plan = (await link.host.planMove())!;
    expect(plan).toMatchObject({ to, problem: "", unfinished: true });
    // Using the folder as it is would switch to an incomplete set of courses: that is refused.
    await expect(plan.use()).rejects.toThrow("An earlier move of courses into that folder did not finish, so what is there is not complete. Move the courses there again instead.");
    expect(link.place().path).toBe(from);
    const again = (await link.host.planMove())!;
    expect(await again.move()).toEqual({ path: to, left: false });
    expect(link.place().path).toBe(to);
    expect(tree(to)).toEqual([...before, "Mine.txt"].sort());
    expect((await link.store.list()).map(record => record.title)).toEqual(["Another course", "Meeting a new colleague"]);
    expect((await link.store.listVersions("course-a")).map(version => version.name)).toEqual(["First draft"]);
    expect(existsSync(join(from, "Courses"))).toBe(false);
  });

  it("clears only the files the move's own list names, and never a file that was there before the move", async () => {
    const from = folder(), to = folder();
    await filled(from);
    // A file already in the new place under a name the move would write: the move stops there, and the file is not on its list.
    mkdirSync(join(to, "Courses", "course-b"), { recursive: true });
    writeFileSync(join(to, "Courses", "course-b", "course.json"), "someone else's file");
    const stuck = filesWith({ unlink: async () => { throw failure("EIO"); } });
    await expect(moveCourses(from, to, async () => undefined, stuck, [0])).rejects.toThrow("The folder you chose already holds some of these files, so nothing was moved.");
    const left = (await readUnfinished(to))!;
    expect(left.copied).not.toContain("Courses/course-b/course.json");
    expect(await clearUnfinished(to)).toBe(true);
    expect(tree(to)).toEqual([join("Courses", "course-b", "course.json")]);
    expect(readFileSync(join(to, "Courses", "course-b", "course.json"), "utf8")).toBe("someone else's file");
    // A list that names a place outside the folder, or outside Courses and Published, is not followed.
    writeFileSync(join(to, "Mine.txt"), "mine");
    writeFileSync(join(to, UNFINISHED_MOVE), `Course Builder was moving courses into this folder and has not finished.\nThe courses are still whole in the folder they came from:\n${from}\nFiles copied so far:\n../outside.txt\nMine.txt\nCourses/../Mine.txt\n/etc/passwd\nCourses/course-b/course.json\n`);
    expect((await readUnfinished(to))!.copied).toEqual(["Courses/course-b/course.json"]);
  });

  it("that had copied and checked everything is finished at the next start: the new folder is whole, and is used", async () => {
    const from = folder(), to = folder();
    await filled(from);
    // The power went after every file was copied and checked and the application was told to use the new place.
    const stop = filesWith({ rm: async () => { throw failure("EIO"); } });
    let used = "";
    await moveCourses(from, to, async () => { used = to; }, stop, [0]).catch(() => undefined);
    expect(used).toBe(to);
    writeFileSync(join(to, UNFINISHED_MOVE), `Course Builder was moving courses into this folder and has not finished.\nThe courses are still whole in the folder they came from:\n${from}\nFiles copied so far:\nCourses/course-a/course.json\nEvery file was copied and checked.\n`);
    expect((await readUnfinished(to))!.complete).toBe(true);
    const link = joined(to);
    const opened = await link.host.open();
    expect(opened.trouble).toBeUndefined();
    expect(opened.message).toContain("The move of your courses to this folder had finished when Course Builder last stopped.");
    expect(existsSync(join(to, UNFINISHED_MOVE))).toBe(false);
    expect((await link.store.list()).length).toBe(2);
  });
});
