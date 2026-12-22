import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { newCourse, toFile } from "@/lib/courses/builder/draft";
import { addCourse, fileText } from "@/lib/courses/builder/store";
import { disk } from "../../main/atomic";
import { failure, filesWith, scratch } from "./help";
import { joined } from "./joined";

// Opening the place courses are kept. A folder that was there and is gone, courses left in the folder used last time,
// or a folder that cannot be opened is a question for the person, with ways on: never a new, empty Your courses.
const folder = scratch();
const day = Date.UTC(2026, 11, 22, 15);
const labels = (ways: { label: string }[]) => ways.map(way => way.label);
const way = (ways: { label: string; act(): Promise<string | void> }[], label: string | RegExp) => ways.find(one => typeof label === "string" ? one.label === label : label.test(one.label))!;

describe("a courses folder that is not where it was", () => {
  it("is not made again, empty: the person is told, nothing is written, and Look again finds it once it is back", async () => {
    const drive = folder(), root = join(drive, "Course Builder");
    const first = joined(root);
    await addCourse(first.store, newCourse("Meeting a new colleague"), "course-a", day);
    expect(first.last()).toBe(root);
    // The drive is not connected, or OneDrive has not brought the folder back yet.
    renameSync(root, join(drive, "Not connected"));
    const link = joined(root, { last: root });
    const opened = await link.host.open();
    expect(opened.trouble).toMatchObject({ title: "The courses folder is not where it was" });
    expect(opened.trouble!.words.join(" ")).toContain(`Your courses were kept in ${root}. That folder is not there now, and Course Builder has not made a new one in its place.`);
    expect(labels(opened.trouble!.ways)).toEqual(["Look again", "Choose the folder your courses are in", "Start with an empty courses folder there"]);
    // Nothing was made, and every call that would read or write courses is refused in plain words.
    expect(existsSync(root)).toBe(false);
    await expect(link.store.list()).rejects.toThrow("The courses folder is not where it was.");
    await expect(addCourse(link.store, newCourse("Written into nowhere"), "course-b", day)).rejects.toThrow("The courses folder is not where it was.");
    expect(existsSync(root)).toBe(false);
    // The folder comes back.
    renameSync(join(drive, "Not connected"), root);
    expect(await way(opened.trouble!.ways, "Look again").act()).toBeUndefined();
    const again = await link.host.open();
    expect(again.trouble).toBeUndefined();
    expect((await again.store.list()).map(record => record.title)).toEqual(["Meeting a new colleague"]);
  });

  it("is found when the person chooses where it is now, and the courses there open as they are", async () => {
    const drive = folder(), root = join(drive, "Course Builder"), moved = join(drive, "My courses");
    await addCourse(joined(root).store, newCourse("Meeting a new colleague"), "course-a", day);
    renameSync(root, moved);
    const link = joined(root, { last: root });
    const { trouble } = await link.host.open();
    // The system's folder window is closed without choosing: said, and nothing changes.
    expect(await way(trouble!.ways, "Choose the folder your courses are in").act()).toBe("No folder was chosen.");
    expect(link.place().path).toBe(root);
    link.answers.folder = moved;
    expect(await way(trouble!.ways, "Choose the folder your courses are in").act()).toBeUndefined();
    expect(link.place().path).toBe(moved);
    const opened = await link.host.open();
    expect(opened.trouble).toBeUndefined();
    expect((await opened.store.list()).map(record => record.title)).toEqual(["Meeting a new colleague"]);
    expect(link.last()).toBe(moved);
    expect(existsSync(root)).toBe(false);
  });

  it("starts empty there only when the person says so", async () => {
    const drive = folder(), root = join(drive, "Course Builder");
    await addCourse(joined(root).store, newCourse("Meeting a new colleague"), "course-a", day);
    rmSync(root, { recursive: true });
    const link = joined(root, { last: root });
    const { trouble } = await link.host.open();
    expect(existsSync(root)).toBe(false);
    await way(trouble!.ways, "Start with an empty courses folder there").act();
    const opened = await link.host.open();
    expect(opened.trouble).toBeUndefined();
    expect(await opened.store.list()).toEqual([]);
    expect(readdirSync(root)).toEqual(["Courses"]);
  });

  it("offers the usual folder again when the folder that is gone was one the person chose", async () => {
    const drive = folder(), usual = join(drive, "Documents", "Course Builder"), chosen = join(drive, "Stick", "Course Builder");
    await addCourse(joined(chosen, { usual }).store, newCourse("Kept on a stick"), "course-a", day);
    renameSync(join(drive, "Stick"), join(drive, "Stick taken out"));
    const link = joined(chosen, { usual, last: chosen });
    const { trouble } = await link.host.open();
    expect(labels(trouble!.ways)).toEqual(["Look again", "Choose the folder your courses are in", `Use ${usual} again`, "Start with an empty courses folder there"]);
    await way(trouble!.ways, `Use ${usual} again`).act();
    expect(link.place()).toEqual({ path: usual, usual: true });
    expect((await link.host.open()).trouble).toBeUndefined();
    // The stick's own folder was never made again.
    expect(existsSync(chosen)).toBe(false);
  });
});

describe("courses left in the folder used last time", () => {
  it("are offered back when the usual folder has moved and is new and empty", async () => {
    // Windows changed where Documents is: the usual folder is now a new place, and the courses are where they were.
    const drive = folder(), before = join(drive, "Documents", "Course Builder"), now = join(drive, "OneDrive", "Documents", "Course Builder");
    await addCourse(joined(before).store, newCourse("Meeting a new colleague"), "course-a", day);
    const link = joined(now, { last: before });
    const opened = await link.host.open();
    expect(opened.trouble).toMatchObject({ title: "Your courses are in another folder" });
    expect(opened.trouble!.words[0]).toBe(`The usual courses folder, ${now}, is new and holds no courses. The folder Course Builder used last time still holds your courses: ${before}.`);
    expect(labels(opened.trouble!.ways)).toEqual([`Keep using ${before}`, "Choose the folder your courses are in", "Start with an empty courses folder there"]);
    expect(existsSync(now)).toBe(false);
    await way(opened.trouble!.ways, /^Keep using /).act();
    expect(link.place().path).toBe(before);
    const again = await link.host.open();
    expect(again.trouble).toBeUndefined();
    expect((await again.store.list()).map(record => record.title)).toEqual(["Meeting a new colleague"]);
  });

  it("are not asked about on a first start, or when the folder used last time holds no course", async () => {
    const fresh = join(folder(), "Course Builder");
    expect((await joined(fresh).host.open()).trouble).toBeUndefined();
    expect(readdirSync(fresh)).toEqual(["Courses"]);
    const empty = join(folder(), "Course Builder"), next = join(folder(), "Course Builder");
    mkdirSync(join(empty, "Courses"), { recursive: true });
    expect((await joined(next, { last: empty }).host.open()).trouble).toBeUndefined();
  });
});

describe("a courses folder that cannot be opened", () => {
  it("is said as that, with nothing changed; Try again opens it once it can be read, and another folder can be chosen meanwhile", async () => {
    const root = folder(), other = folder();
    await addCourse(joined(root).store, newCourse("Meeting a new colleague"), "course-a", day);
    await addCourse(joined(other).store, newCourse("Kept elsewhere"), "course-b", day);
    let held = true;
    // Another program holds the folder, or its drive does not answer.
    const fs = filesWith({ readdir: (async (path: string, ...rest: unknown[]) => { if (held && String(path).startsWith(root)) throw failure("EBUSY"); return (disk.readdir as (...args: unknown[]) => unknown)(path, ...rest); }) as typeof disk.readdir });
    const link = joined(root, { fs, last: root });
    const opened = await link.host.open();
    expect(opened.trouble).toMatchObject({ title: "The courses folder could not be opened" });
    expect(opened.trouble!.words.join(" ")).toContain("Nothing in it was changed.");
    expect(labels(opened.trouble!.ways)).toEqual(["Try again", "Choose the folder your courses are in"]);
    await expect(link.store.list()).rejects.toThrow("The courses folder cannot be opened.");
    // With the folder shut, the courses in it cannot be moved: a chosen folder that holds courses can only be used as it is.
    link.answers.folder = other;
    const plan = (await link.host.planMove())!;
    expect(plan).toMatchObject({ to: other, there: 1, stuck: true, problem: "" });
    await expect(plan.move()).rejects.toThrow();
    expect(link.place().path).toBe(root);
    held = false;
    await way(opened.trouble!.ways, "Try again").act();
    const again = await link.host.open();
    expect(again.trouble).toBeUndefined();
    expect((await again.store.list()).map(record => record.title)).toEqual(["Meeting a new colleague"]);
  });
});

describe("a courses folder set inside the folder the program runs from", () => {
  it("is not opened: the person is told why, and what to do with the courses that are there", async () => {
    const programs = folder(), installed = join(programs, "Course Builder"), usual = join(folder(), "Documents", "Course Builder");
    mkdirSync(join(installed, "Courses", "course-a"), { recursive: true });
    writeFileSync(join(installed, "Courses", "course-a", "course.json"), "a course kept there by an earlier version");
    const link = joined(installed, { own: [installed], usual, last: installed });
    const opened = await link.host.open();
    expect(opened.trouble).toMatchObject({ title: "Courses cannot be kept inside the folder Course Builder is installed in" });
    expect(opened.trouble!.words.join(" ")).toContain("Any courses there are untouched.");
    expect(labels(opened.trouble!.ways)).toEqual(["Choose the folder your courses are in", `Use ${usual} again`]);
    await expect(link.store.list()).rejects.toThrow();
    expect(readdirSync(join(installed, "Courses", "course-a"))).toEqual(["course.json"]);
  });
});

describe("the course file already in a folder that is published into", () => {
  it("says whose it is, so another course's files are never replaced without a question", async () => {
    const root = folder(), out = folder(), link = joined(root);
    const mine = await addCourse(link.store, newCourse("Meeting a new colleague"), "course-a", day);
    link.answers.folder = out;
    const into = (await link.host.publishFolder({ id: "course-a", title: mine.title }, true))!;
    // Nothing is there yet.
    expect(await into.courseIn!("meeting-a-new-colleague.course.json")).toBeUndefined();
    // The same course, published before: its own id.
    writeFileSync(join(out, "meeting-a-new-colleague.course.json"), fileText("course-a", toFile(newCourse("Meeting a new colleague"))));
    expect(await into.courseIn!("meeting-a-new-colleague.course.json")).toBe("course-a");
    // Another course whose title gives the same file name.
    writeFileSync(join(out, "meeting-a-new-colleague.course.json"), fileText("course-zz", toFile(newCourse("Meeting a new colleague!"))));
    expect(await into.courseIn!("meeting-a-new-colleague.course.json")).toBe("course-zz");
    // A file of that name that is not a course file from Course Builder: not this course's either.
    writeFileSync(join(out, "meeting-a-new-colleague.course.json"), '{"something":"else"}');
    expect(await into.courseIn!("meeting-a-new-colleague.course.json")).toBe("");
    // Only a course file's name, in the folder that was granted, is ever looked at.
    await expect(link.page.publishedId("not a grant", "meeting-a-new-colleague.course.json")).rejects.toThrow();
    const granted = (await link.page.choosePublish({ id: "course-a", title: mine.title }, true))!;
    await expect(link.page.publishedId(granted.grant, "../secret.course.json")).rejects.toThrow();
    await expect(link.page.publishedId(granted.grant, "meeting-a-new-colleague-web.zip")).rejects.toThrow();
  });
});

describe("the application's main process while a call is still at work", () => {
  it("knows a course is being written, and says when it is done: the application does not quit before that", async () => {
    const root = folder();
    let release: () => void = () => undefined;
    const slow = new Promise<void>(done => { release = done; });
    // The disk is slow: the rename that puts the course's file in place waits.
    const path = join(root, "Courses", "course-a", "course.json");
    const fs = filesWith({ rename: async (from, to) => { if (String(to) === path) await slow; await disk.rename(from, to); } });
    const link = joined(root, { fs });
    expect(link.main.busy()).toBe(false);
    await link.main.idle();
    const keeping = addCourse(link.store, newCourse("Kept while closing"), "course-a", day);
    await expect.poll(() => link.main.busy()).toBe(true);
    let idle = false;
    void link.main.idle().then(() => { idle = true; });
    await new Promise(done => setTimeout(done, 150));
    expect(idle).toBe(false);
    expect(existsSync(path)).toBe(false);
    release();
    await keeping;
    await expect.poll(() => idle).toBe(true);
    expect(link.main.busy()).toBe(false);
    expect(existsSync(path)).toBe(true);
  });
});
