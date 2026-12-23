import { existsSync, mkdirSync, readdirSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fileText, newCourse } from "@/lib/slides/draft";
import { disk } from "../../main/atomic";
import { COURSE_BUILDER, planMove as courseBuilderPlan, readUnfinished, UNFINISHED_MOVE as COURSE_BUILDER_MARK } from "../../main/move";
import { courseFolder } from "../../main/store";
import { courseBuilderPlaces, SLIDE_BUILDER, UNFINISHED_MOVE } from "../../slides/main/program";
import { SLIDES } from "../../slides/main/slide-store";
import { failure, filesWith, scratch } from "./help";
import { joined, saidBy } from "./slides-joined";

// Slide Builder's courses folder is its own. It is chosen, moved, put right and reported on by the code Course
// Builder's folder is (main/folder.ts, main/move.ts), told which program it serves; and it is never Course Builder's
// folder, a folder inside it, a folder that holds it, or the folder Slide Builder itself is installed in.
const folder = scratch();
const REST = "Slide Builder keeps its courses in a folder of its own, so that neither program ever changes the other's files. Choose a folder somewhere else.";
const OTHER = "The courses folder is one Course Builder keeps its courses in, or is inside it, or holds it. Slide Builder has not opened it, and has changed nothing in it.";
const said = (call: Promise<unknown>) => call.then(() => "it was not refused", saidBy);
const tree = (at: string): string[] => existsSync(at) ? readdirSync(at, { recursive: true }).map(String).sort() : [];

/** One person's computer: Documents with Course Builder's folder in it, both programs' own data, and where both are installed. */
async function computer() {
  const base = folder(), documents = join(base, "Documents"), appData = join(base, "AppData", "Roaming"), programs = join(base, "AppData", "Local", "Programs");
  const theirs = join(documents, "Course Builder"), ours = join(documents, "Slide Builder"), installed = join(programs, "Slide Builder");
  for (const made of [join(theirs, "Courses", "a-page-course"), join(theirs, "Published"), join(appData, "Course Builder"), installed, join(programs, "Course Builder")]) mkdirSync(made, { recursive: true });
  writeFileSync(join(theirs, "Courses", "a-page-course", "course.json"), JSON.stringify({ id: "a-page-course", changed: 1, file: { course: { title: "A page course" } } }));
  const places = { documents, appData, programs, theirs, ours, installed };
  return { ...places, ...await slideBuilder(places), before: tree(theirs) };
}
/** Slide Builder started on that computer, reading Course Builder's settings as they are now. `offer` says what choosing a folder would do. */
async function slideBuilder(on: { documents: string; appData: string; programs: string; ours: string; installed: string }) {
  const apart = await courseBuilderPlaces(on), at = joined(on.ours, { usual: on.ours, apart, own: [on.installed] });
  const offer = async (chosen: string) => { at.answers.folder = chosen; const plan = (await at.page.planMove())!; return [plan.problem, plan.grant]; };
  return { apart, at, page: at.page, offer };
}
/** A folder that holds a slide course, as a courses folder of Slide Builder's does. */
const withSlideCourse = (root: string) => {
  mkdirSync(join(root, SLIDES, "abcd1234ef"), { recursive: true });
  writeFileSync(join(root, SLIDES, "abcd1234ef", "course.json"), JSON.stringify({ kind: "slides", id: "abcd1234ef", changed: 1, file: { format: "slide-course", version: 1, course: { id: "abcd1234ef", title: "T" } } }));
};
const text = (title: string) => fileText(newCourse(title));

describe("where Course Builder's files are", () => {
  it("is its folder in Documents, its own data, where it is installed, and the folders its settings name; its settings are only read", async () => {
    const { documents, appData, programs } = await computer(), data = join(appData, "Course Builder"), elsewhere = join(documents, "Team courses"), last = join(documents, "Last year");
    const settings = JSON.stringify({ coursesFolder: elsewhere, lastFolder: last, window: { width: 900, height: 700 } });
    writeFileSync(join(data, "settings.json"), settings);
    writeFileSync(join(data, "settings.json.0123456789ab.tmp"), "an unfinished write of Course Builder's own");
    const found = await courseBuilderPlaces({ documents, appData, programs });
    expect(found).toEqual({ name: "Course Builder", folders: [join(documents, "Course Builder"), data, join(programs, "Course Builder"), join(programs, "Course Builder runtime"), elsewhere, last], marks: ["Courses", "Move not finished.txt"] });
    expect(readFileSync(join(data, "settings.json"), "utf8")).toBe(settings);
    expect(readdirSync(data).sort()).toEqual(["settings.json", "settings.json.0123456789ab.tmp"]);
    // Settings that cannot be read, or are not there, add nothing; nothing is made.
    writeFileSync(join(data, "settings.json"), "{ cut short");
    expect((await courseBuilderPlaces({ documents, appData })).folders).toEqual([join(documents, "Course Builder"), data]);
    expect((await courseBuilderPlaces({ documents, appData: join(appData, "nowhere") })).folders.length).toBe(2);
    expect(existsSync(join(appData, "nowhere"))).toBe(false);
  });
});

describe("choosing where Slide Builder keeps its courses", () => {
  it("refuses Course Builder's folder, a folder inside it and a folder that holds it, in a sentence, and touches nothing there", async () => {
    const on = await computer(), { documents, theirs, appData, before, offer } = on;
    expect(await offer(theirs)).toEqual([`That folder is the one Course Builder keeps its courses in. ${REST}`, ""]);
    for (const inside of [join(theirs, "Courses"), join(theirs, "Courses", "a-page-course"), join(theirs, "Published"), join(theirs, "A new folder")]) expect(await offer(inside), inside).toEqual([`That folder is inside the folder Course Builder keeps its courses in. ${REST}`, ""]);
    expect(await offer(join(appData, "Course Builder"))).toEqual([`That folder is the one Course Builder keeps its courses in. ${REST}`, ""]);
    // Nothing was written, tried or cleared in Course Builder's folder.
    expect(tree(theirs)).toEqual(before);
    // Documents itself holds Course Builder's folder, and is still a place to choose: Slide Builder makes its own folder in it.
    on.at.answers.folder = documents;
    const plan = (await on.page.planMove())!;
    expect([plan.problem, plan.to]).toEqual(["That is the folder your courses are kept in now.", join(documents, "Slide Builder")]);
    // A folder that would itself be the courses folder (it holds slide courses), and holds the folder Course Builder's settings name.
    const holder = join(documents, "Everything");
    withSlideCourse(holder);
    mkdirSync(join(holder, "Old", "Courses"), { recursive: true });
    writeFileSync(join(appData, "Course Builder", "settings.json"), JSON.stringify({ coursesFolder: join(holder, "Old") }));
    const now = await slideBuilder(on);
    expect(await now.offer(holder)).toEqual([`That folder holds the folder Course Builder keeps its courses in. ${REST}`, ""]);
    expect(await now.offer(join(holder, "Old"))).toEqual([`That folder is the one Course Builder keeps its courses in. ${REST}`, ""]);
    // A folder that holds Course Builder's courses, wherever that program's settings say its courses are.
    const copy = join(documents, "Brought from another computer");
    withSlideCourse(copy);
    mkdirSync(join(copy, "Courses"));
    expect(await now.offer(copy)).toEqual([`That folder holds Course Builder's courses. ${REST}`, ""]);
    // Course Builder's unfinished move is its own: Slide Builder neither finishes it nor clears it away.
    const moving = join(documents, "Half moved");
    withSlideCourse(moving);
    writeFileSync(join(moving, COURSE_BUILDER_MARK), "Course Builder's own unfinished move");
    expect(await now.offer(moving)).toEqual([`That folder holds Course Builder's courses. ${REST}`, ""]);
    expect(readFileSync(join(moving, COURSE_BUILDER_MARK), "utf8")).toBe("Course Builder's own unfinished move");
    expect(tree(theirs)).toEqual(before);
  });

  it("refuses the folder Slide Builder itself is installed in", async () => {
    const { installed, at, page } = await computer();
    for (const chosen of [installed, join(installed, "resources")]) {
      at.answers.folder = chosen;
      const plan = (await page.planMove())!;
      expect([plan.problem, plan.grant], chosen).toEqual(["That folder is where Slide Builder itself is installed. Updating or removing Slide Builder replaces everything in it, so courses cannot be kept there. Choose a folder somewhere else.", ""]);
    }
    expect(readdirSync(installed)).toEqual([]);
  });

  it("refuses a folder that became Course Builder's between the choice and the move, and moves nothing", async () => {
    const { documents, apart, at, page, ours } = await computer(), started = await page.slideStart(text("Meeting a new colleague"));
    if (!started.started) throw new Error("not started");
    at.answers.folder = join(documents, "Shared");
    mkdirSync(at.answers.folder);
    const plan = (await page.planMove())!;
    expect([plan.problem, plan.courses, plan.to]).toEqual(["", 1, join(documents, "Shared")]);
    apart.folders.push(join(documents, "Shared"));
    for (const how of ["move", "use"] as const) expect(await said(page.move(plan.grant, how))).toMatch(how === "move" ? /^That folder is the one Course Builder keeps its courses in\./ : /That place is no longer open|Course Builder keeps its courses in/);
    expect(readdirSync(join(documents, "Shared"))).toEqual([]);
    expect(at.place().path).toBe(ours);
    expect((await page.slideList()).courses.length).toBe(1);
  });
});

describe("opening Slide Builder's courses folder", () => {
  it("never opens Course Builder's folder, a folder inside it or a folder that holds it: it says why, and makes nothing there", async () => {
    const { documents, appData, programs, theirs, before } = await computer();
    const apart = await courseBuilderPlaces({ documents, appData, programs });
    for (const place of [theirs, join(theirs, "Courses"), documents]) {
      const at = joined(place, { usual: join(documents, "Slide Builder"), apart });
      expect(await at.page.trouble(), place).toEqual({ kind: "other", path: place, usual: false, usualPath: join(documents, "Slide Builder"), last: "", words: OTHER });
      expect(await said(at.page.slideList()), place).toBe(OTHER);
      expect(await said(at.page.slideStart(text("Meeting a new colleague"))), place).toBe(OTHER);
      expect(await said(at.page.opened()), place).toBe(OTHER);
    }
    expect(tree(theirs)).toEqual(before);
    expect(readdirSync(documents)).toEqual(["Course Builder"]);
    // The person can go back to the usual folder, which is Slide Builder's own.
    const at = joined(theirs, { usual: join(documents, "Slide Builder"), apart });
    await at.page.useUsual();
    expect(await at.page.trouble()).toBeNull();
    expect(at.place()).toEqual({ path: join(documents, "Slide Builder"), usual: true });
    expect(readdirSync(join(documents, "Slide Builder"))).toEqual([SLIDES]);
  });

  it("never opens the folder Slide Builder is installed in", async () => {
    const { installed, documents } = await computer(), at = joined(join(installed, "Courses"), { usual: join(documents, "Slide Builder"), own: [installed] });
    expect(await at.page.trouble()).toMatchObject({ kind: "program", words: "The courses folder is inside the folder Slide Builder itself is installed in." });
    expect(readdirSync(installed)).toEqual([]);
  });

  it("makes its own folders in a new place, puts right what a stopped run left, and says so in Slide Builder's words", async () => {
    const { ours, page, apart } = await computer();
    expect(await page.trouble()).toBeNull();
    expect(await page.opened()).toBe(`Your courses are kept in a new folder: ${ours}`);
    expect(readdirSync(ours)).toEqual([SLIDES]);
    expect(await page.where()).toEqual({ path: ours, usual: true });
    const started = await page.slideStart(text("Meeting a new colleague"));
    if (!started.started) throw new Error("not started");
    const left = join(ours, SLIDES, started.course.id, "course.json.0123456789ab.tmp"), old = new Date(Date.now() - 3_600_000);
    writeFileSync(left, "x");
    utimesSync(left, old, old);
    const again = joined(ours, { usual: ours, apart });
    expect(await again.page.opened()).toBe("One unfinished save from an earlier run was cleared away; every course is as it was last kept.");
    expect(existsSync(left)).toBe(false);
    expect((await again.page.slideList()).courses.length).toBe(1);
    expect(await again.page.about()).toEqual({ name: "Slide Builder", version: "0.1.0", parts: ["Electron 0", "Chromium 0"] });
  });

  it("asks before it starts empty where its folder was last time and is gone", async () => {
    const { ours, documents } = await computer(), at = joined(ours, { usual: ours, last: ours });
    expect(await at.page.trouble()).toMatchObject({ kind: "missing", path: ours, last: ours, words: "The courses folder is not where it was." });
    expect(existsSync(ours)).toBe(false);
    await at.page.startEmpty();
    expect(await at.page.trouble()).toBeNull();
    expect(readdirSync(documents).sort()).toEqual(["Course Builder", "Slide Builder"]);
  });
});

describe("moving Slide Builder's courses", () => {
  it("moves its own two folders and nothing else, under its own mark, and leaves the old place clear", async () => {
    const { documents, ours, at, page } = await computer(), started = await page.slideStart(text("Meeting a new colleague"));
    if (!started.started) throw new Error("not started");
    const id = started.course.id;
    await page.slideKeepVersion(id, { name: "One" });
    const published = (await page.slideChoosePublish({ id, title: "Meeting a new colleague" }, false))!;
    writeFileSync(join(published.path, "meeting-web.zip"), "a package");
    writeFileSync(join(ours, "My own notes.txt"), "not Slide Builder's");
    at.answers.folder = join(documents, "On the other disk");
    mkdirSync(at.answers.folder);
    const plan = (await page.planMove())!;
    expect(plan).toMatchObject({ from: ours, to: at.answers.folder, courses: 1, there: 0, problem: "", unfinished: false });
    expect(await page.move(plan.grant, "move")).toEqual({ path: at.answers.folder, left: false });
    expect(at.place().path).toBe(at.answers.folder);
    expect(tree(at.answers.folder).filter(name => !name.includes("versions"))).toEqual(["Published", join("Published", "Meeting a new colleague"), join("Published", "Meeting a new colleague", "meeting-web.zip"), SLIDES, join(SLIDES, id), join(SLIDES, id, "course.json"), join(SLIDES, id, "published.json")]);
    expect(readdirSync(ours)).toEqual(["My own notes.txt"]);
    expect((await page.slideList()).courses.map(item => item.id)).toEqual([id]);
    expect((await page.slideListVersions(id)).map(version => version.name)).toEqual(["One"]);
  });

  it("that stops part-way is not taken for whole: the folder says so until the move is done again, and Course Builder sees none of it", async () => {
    const { documents, ours, apart } = await computer(), target = join(documents, "On the other disk");
    const first = joined(ours, { usual: ours, apart });
    for (const title of ["First course", "Second course", "Third course"]) await first.page.slideStart(text(title));
    mkdirSync(target);
    let copied = 0;
    // The disk stops taking files after the first, and will not give back the one it took: as when the program is stopped in the middle.
    const failing = joined(ours, { usual: ours, apart, fs: filesWith({
      copyFile: async (...args: Parameters<typeof disk.copyFile>) => { if (copied++ >= 1) throw failure("EIO"); return disk.copyFile(...args); },
      unlink: async path => { if (String(path).startsWith(target) && copied > 1) throw failure("EIO"); return disk.unlink(path); },
    }) });
    failing.answers.folder = target;
    const plan = (await failing.page.planMove())!;
    expect(await said(failing.page.move(plan.grant, "move"))).toMatch(/so nothing was moved\..* They are marked there as unfinished, and Slide Builder clears them away if you choose that folder again\.$/);
    expect(failing.place().path).toBe(ours);
    expect(readdirSync(target)).toContain(UNFINISHED_MOVE);
    expect(readdirSync(target)).not.toContain(COURSE_BUILDER_MARK);
    expect((await first.page.slideList()).courses.length).toBe(3);
    // Slide Builder, pointed at that folder: it is not whole, and it is not opened.
    const there = joined(target, { usual: ours, apart });
    expect(await there.page.trouble()).toMatchObject({ kind: "unfinished", path: target, last: ours, words: "A move of the courses into this folder did not finish." });
    // Course Builder's own code sees no unfinished move of its own there, and none of its courses; it would make a folder of its own inside.
    expect(await readUnfinished(target)).toBeUndefined();
    expect(await COURSE_BUILDER.count(target, disk)).toBe(0);
    expect((await courseBuilderPlan(join(documents, "Course Builder"), target)).to).toBe(join(target, "Course Builder"));
    expect(await readUnfinished(target, disk, SLIDE_BUILDER)).toMatchObject({ from: ours, complete: false });
    // Moving again clears what the first try left, by its own list, and finishes.
    const again = joined(ours, { usual: ours, apart });
    again.answers.folder = target;
    const second = (await again.page.planMove())!;
    expect(second).toMatchObject({ unfinished: true, problem: "", courses: 3 });
    expect(await again.page.move(second.grant, "move")).toEqual({ path: target, left: false });
    expect(readdirSync(target)).toEqual([SLIDES]);
    expect((await again.page.slideList()).courses.length).toBe(3);
  });
});

describe("Course Builder, beside Slide Builder", () => {
  it("finds no course of its own in Slide Builder's folder, and Slide Builder finds none of its own in Course Builder's", async () => {
    const { ours, theirs, page } = await computer();
    await page.slideStart(text("Meeting a new colleague"));
    expect(await courseFolder(ours).list()).toEqual([]);
    expect(await SLIDE_BUILDER.count(theirs, disk)).toBe(0);
    expect(SLIDE_BUILDER.parts.filter(part => part === COURSE_BUILDER.parts[0])).toEqual([]);
    expect(SLIDE_BUILDER.mark).not.toBe(COURSE_BUILDER.mark);
    expect(SLIDE_BUILDER.name).toBe("Slide Builder");
  });
});
