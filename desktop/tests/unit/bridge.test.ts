import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, sep } from "node:path";
import { describe, expect, it } from "vitest";
import { addCourse, keepVersion } from "@/lib/courses/builder/store";
import { newCourse } from "@/lib/courses/builder/draft";
import { refusal } from "../../main/bridge";
import * as check from "../../main/validate";
import { Refused } from "../../main/validate";
import { CALLS, CHUNK, FULL } from "../../shared/bridge";
import { failure, scratch } from "./help";
import { joined } from "./joined";

// The page can ask the main process for the calls in shared/bridge.ts and nothing else, and every one of them is
// checked in the main process before it touches the disk. A page that has been led astray can name a course by its id,
// a file by its own name, and a place only by a grant the main process gave it after the person chose that place.
const folder = scratch();
const day = Date.UTC(2026, 11, 22, 15);
const refused = async (call: Promise<unknown>) => { const told = await call.then(() => undefined, (error: Error) => error); expect(told, "the call went through").toBeInstanceOf(Refused); return (told as Error).message; };
const NOT_IDS = ["", "..", ".", "../course-a", "course-a/..", "course-a/../../etc", "C:\\Users", "/etc/passwd", "\\\\server\\share", "Course-A", "course_a", "course a", "-course", "a".repeat(65), "course-a\0", "course-a\n", 5, null, undefined, {}, ["course-a"], true];
const NOT_NAMES = ["../photo-5a1e0c2d.png", "a/photo-5a1e0c2d.png", "a\\photo-5a1e0c2d.png", "photo-5a1e0c2d.png/..", "Photo-5a1e0c2d.png", "photo-5a1e0c2d", "photo-5a1e0c2d.exe", "photo-5a1e0c2d.png.exe", ".png", "photo 5a1e.png", `${"a".repeat(81)}.png`, "photo-5a1e0c2d.png\0", 7, null, {}];

describe("the calls the page can make", () => {
  it("are exactly the ones listed, each answered by the main process", () => {
    const { main } = joined(folder());
    expect(Object.keys(main.calls).sort()).toEqual([...CALLS].sort());
    expect(new Set(CALLS).size).toBe(CALLS.length);
  });

  it("name a course only by an id, never by a path", async () => {
    const root = folder(), { main, store } = joined(root);
    await addCourse(store, newCourse("Meeting a new colleague"), "course-a", day);
    for (const id of NOT_IDS) {
      for (const call of [main.calls.get(id), main.calls.remove(id), main.calls.listVersions(id), main.calls.removeVersion(id, day), main.calls.removeFile(id, "photo-5a1e0c2d.png"),
        main.calls.put({ id, file: { course: {} }, title: "T", lessons: 1, blocks: 0, changed: day, fingerprint: "f" }),
        main.calls.putVersion({ course: id, time: day, file: { course: {} }, title: "T", lessons: 1, blocks: 0 }),
        main.calls.putFile({ course: id, file: "photo-5a1e0c2d.png", type: "image/png", name: "Photo.png", print: "5a1e0c2d5a1e0c2d" }, new Uint8Array(4)),
        main.calls.choosePublish({ id, title: "T" }, false)]) await refused(call);
      // No id at all means every course; any other value that is not an id is refused.
      if (id !== undefined) await refused(main.calls.listFiles(id));
    }
    expect(readdirSync(join(root, "Courses"))).toEqual(["course-a"]);
    expect(readdirSync(root)).toEqual(["Courses"]);
  });

  it("name a file an author added only by its own name, with a kind a course can hold", async () => {
    const root = folder(), { main, store } = joined(root);
    await addCourse(store, newCourse("Meeting a new colleague"), "course-a", day);
    for (const file of NOT_NAMES) {
      await refused(main.calls.removeFile("course-a", file));
      await refused(main.calls.putFile({ course: "course-a", file, type: "image/png", name: "Photo.png", print: "5a1e0c2d5a1e0c2d" }, new Uint8Array(4)));
    }
    const about = { course: "course-a", file: "photo-5a1e0c2d.png", type: "image/png", name: "Photo.png", print: "5a1e0c2d5a1e0c2d" };
    await refused(main.calls.putFile({ ...about, type: "application/x-msdownload" }, new Uint8Array(4)));
    await refused(main.calls.putFile({ ...about, type: "audio/mpeg" }, new Uint8Array(4)));
    await refused(main.calls.putFile({ ...about, print: "../../x" }, new Uint8Array(4)));
    await refused(main.calls.putFile({ ...about, path: "/etc/passwd" }, new Uint8Array(4)));
    await refused(main.calls.putFile({ ...about, name: "n".repeat(401) }, new Uint8Array(4)));
    for (const data of ["bytes", [1, 2, 3], new ArrayBuffer(4), { length: 4 }, null, undefined, 4]) await refused(main.calls.putFile(about, data));
    expect(() => check.bytes(new Uint8Array(11), 10)).toThrow(Refused);
    expect(readdirSync(join(root, "Courses", "course-a"))).toEqual(["course.json"]);
    await main.calls.putFile(about, new Uint8Array([1, 2, 3, 4]));
    expect(readdirSync(join(root, "Courses", "course-a", "files"))).toEqual(["photo-5a1e0c2d.png"]);
  });

  it("take a course or a version only in the shape the builder keeps, with nothing added", async () => {
    const { main } = joined(folder());
    const record = { id: "course-a", file: { course: {} }, title: "T", lessons: 1, blocks: 0, changed: day, fingerprint: "f" };
    await main.calls.put(record);
    await main.calls.put({ ...record, openedOrder: ["a", "b"], downloaded: "f" });
    for (const bad of [{ ...record, path: "/tmp/x" }, { ...record, file: "course.json" }, { ...record, file: {} }, { ...record, file: { course: [] } }, { ...record, title: 5 }, { ...record, lessons: -1 }, { ...record, lessons: 1.5 }, { ...record, changed: "now" },
      { ...record, changed: Number.MAX_VALUE }, { ...record, fingerprint: undefined }, { ...record, openedOrder: "a" }, { ...record, openedOrder: [1] }, { ...record, title: "t".repeat(2001) }, null, "record", [record], new Map(), Object.create({ id: "course-a" })]) await refused(main.calls.put(bad));
    const version = { course: "course-a", time: day, file: { course: {} }, title: "T", lessons: 1, blocks: 0 };
    await main.calls.putVersion({ ...version, name: "First draft" });
    await main.calls.putVersion({ ...version, time: day + 1, reason: "daily" });
    for (const bad of [{ ...version, reason: "because" }, { ...version, time: -1 }, { ...version, time: 1.5 }, { ...version, time: "1" }, { ...version, time: Infinity }, { ...version, name: 5 }, { ...version, extra: true }, { ...version, file: null }]) await refused(main.calls.putVersion(bad));
    for (const time of [-1, 1.5, "1", null, NaN, Infinity, 2 ** 60]) await refused(main.calls.removeVersion("course-a", time));
    expect((await main.calls.listVersions("course-a")).length).toBe(2);
  });

  it("say why in plain words, with no path and nothing from the system in them", async () => {
    const root = folder(), { main } = joined(root);
    const words = await refused(main.calls.get(join(root, "Courses", "course-a")));
    expect(words).toBe("Course Builder did not understand that request.");
    expect(refusal(failure("ENOSPC")).message).toBe(FULL);
    expect(refusal(failure("ENOENT")).message).toBe("The courses folder, or a file in it, is no longer where it was.");
    expect(refusal(new Error(`EIO: i/o error, open '${root}${sep}Courses'`)).message).toBe("Course Builder could not finish that. Try again.");
    expect(refusal(new Refused("Its own words.")).message).toBe("Its own words.");
    for (const error of [failure("ENOSPC"), failure("EBUSY"), failure("EACCES"), failure("ENOENT"), new Error(root), "words"]) expect(refusal(error).message).not.toContain(root);
  });
});

describe("saving a course file where the person chooses", () => {
  it("shows the system's Save window, and writes only the file chosen there", async () => {
    const root = folder(), out = folder(), link = joined(root);
    link.answers.save = join(out, "meeting.course.json");
    const where = await link.host.save("meeting-a-new-colleague.course.json", "application/json", () => ['{"course":', '{"title":"Meeting 😀"}', "}"]);
    expect(where).toBe(join(out, "meeting.course.json"));
    expect(link.asked).toEqual(["save meeting-a-new-colleague.course.json"]);
    expect(readFileSync(join(out, "meeting.course.json"), "utf8")).toBe('{"course":{"title":"Meeting 😀"}}');
    expect(readdirSync(out)).toEqual(["meeting.course.json"]);
  });

  it("writes nothing when the person closes the window without choosing", async () => {
    const link = joined(folder());
    let made = false;
    expect(await link.host.save("meeting.course.json", "application/json", () => { made = true; return "x"; })).toBeNull();
    expect(made).toBe(false);
  });

  it("offers only a course file's name, never a folder or another kind of file", async () => {
    const link = joined(folder());
    link.answers.save = join(folder(), "x.course.json");
    for (const name of ["../meeting.course.json", "a/meeting.course.json", "C:\\meeting.course.json", "meeting.exe", "meeting.course.json.exe", "Meeting.course.json", ".course.json", "", 5, null]) await refused(link.main.calls.chooseSave(name));
    expect(link.asked).toEqual([]);
  });

  it("replaces a file already there only when the new one is whole", async () => {
    const root = folder(), out = folder(), { main } = joined(root, { windows: { save: async () => join(out, "meeting.course.json") } });
    writeFileSync(join(out, "meeting.course.json"), "the copy saved last week");
    const { grant } = (await main.calls.chooseSave("meeting.course.json"))!;
    const writer = await main.calls.writeBegin(grant);
    await main.calls.writeChunk(writer, new TextEncoder().encode("the first half of a new copy, "));
    expect(readFileSync(join(out, "meeting.course.json"), "utf8")).toBe("the copy saved last week");
    await main.calls.writeCancel(writer);
    expect(readFileSync(join(out, "meeting.course.json"), "utf8")).toBe("the copy saved last week");
    expect(readdirSync(out)).toEqual(["meeting.course.json"]);
    const again = await main.calls.writeBegin(grant);
    await main.calls.writeChunk(again, new TextEncoder().encode("the new copy, "));
    await main.calls.writeChunk(again, new TextEncoder().encode("whole"));
    expect(await main.calls.writeEnd(again)).toBe(join(out, "meeting.course.json"));
    expect(readFileSync(join(out, "meeting.course.json"), "utf8")).toBe("the new copy, whole");
    // A writer is finished once it has ended or been called off.
    await refused(main.calls.writeChunk(again, new Uint8Array(1)));
    await refused(main.calls.writeEnd(again));
    await refused(main.calls.writeChunk(writer, new Uint8Array(1)));
  });

  it("writes only through a grant the main process gave: a path, or a made-up word, opens nothing", async () => {
    const root = folder(), out = folder(), { main } = joined(root, { windows: { save: async () => join(out, "meeting.course.json") } });
    for (const grant of [join(out, "x.course.json"), "/etc/passwd", "..", "0".repeat(32), "f".repeat(31), "G".repeat(32), "", null, undefined, 5, {}]) {
      await refused(main.calls.writeBegin(grant));
      await refused(main.calls.writeBegin(grant, "meeting-web.zip"));
      await refused(main.calls.openFolder(grant === undefined ? "x" : grant));
      await refused(main.calls.move(grant, "move"));
    }
    const { grant } = (await main.calls.chooseSave("meeting.course.json"))!;
    // A grant for one file is for that file: no name can be added to it, and it is not a folder to show or move to.
    await refused(main.calls.writeBegin(grant, "meeting-web.zip"));
    await refused(main.calls.writeBegin(grant, "../other.course.json"));
    await refused(main.calls.openFolder(grant));
    await refused(main.calls.move(grant, "move"));
    for (const writer of ["0".repeat(32), grant, join(out, "x"), null, 5]) { await refused(main.calls.writeChunk(writer, new Uint8Array(1))); await refused(main.calls.writeEnd(writer)); }
    const writer = await main.calls.writeBegin(grant);
    for (const data of ["words", [1, 2], new ArrayBuffer(2), null, new Uint8Array(CHUNK + 1)]) await refused(main.calls.writeChunk(writer, data));
    await main.calls.writeCancel(writer);
    await main.calls.writeCancel("0".repeat(32));
    expect(readdirSync(out)).toEqual([]);
  });
});

describe("publishing into a folder", () => {
  it("is Published, then the course's name, inside the courses folder, unless the person chooses another", async () => {
    const root = folder(), link = joined(root);
    await addCourse(link.store, newCourse("Meeting a new colleague"), "course-a", day);
    const into = (await link.host.publishFolder({ id: "course-a", title: "Meeting a new colleague" }, false))!;
    expect(into.path).toBe(join(root, "Published", "Meeting a new colleague"));
    expect(link.asked).toEqual([]);
    expect(await into.write("meeting-a-new-colleague-web.zip", new Uint8Array([80, 75, 3, 4]))).toBe(join(into.path, "meeting-a-new-colleague-web.zip"));
    await into.write("meeting-a-new-colleague-scorm12.zip", new Uint8Array([80, 75, 5, 6]));
    await into.write("meeting-a-new-colleague.course.json", ["{", "}"]);
    expect(readdirSync(into.path).sort()).toEqual(["meeting-a-new-colleague-scorm12.zip", "meeting-a-new-colleague-web.zip", "meeting-a-new-colleague.course.json"]);
    expect([...readFileSync(join(into.path, "meeting-a-new-colleague-web.zip"))]).toEqual([80, 75, 3, 4]);
    await into.open();
    expect(link.shown).toEqual([into.path]);
    const other = folder();
    link.answers.folder = other;
    const chosen = (await link.host.publishFolder({ id: "course-a", title: "Meeting a new colleague" }, true))!;
    expect(chosen.path).toBe(other);
    expect(link.asked).toEqual(["folder Choose a folder to publish into"]);
    link.answers.folder = undefined;
    expect(await link.host.publishFolder({ id: "course-a", title: "Meeting a new colleague" }, true)).toBeNull();
  });

  it("writes only the three kinds of file Publish makes, and only inside the folder", async () => {
    const root = folder(), { main, store } = joined(root);
    await addCourse(store, newCourse("Meeting a new colleague"), "course-a", day);
    const { grant, path } = (await main.calls.choosePublish({ id: "course-a", title: "Meeting a new colleague" }, false))!;
    for (const name of ["../meeting-web.zip", "..\\meeting-web.zip", "a/meeting-web.zip", "/tmp/meeting-web.zip", "meeting.exe", "meeting-web.zip.exe", "meeting.zip", "index.html", "Meeting-web.zip", "-web.zip", "meeting-web.zip\0", `${"m".repeat(152)}-web.zip`, "", undefined, null, 5]) {
      await refused(main.calls.writeBegin(grant, name));
    }
    expect(readdirSync(path)).toEqual([]);
    expect(readdirSync(root).sort()).toEqual(["Courses", "Published"]);
    for (const extra of [{ id: "course-a", title: "T", folder: "/tmp" }, { id: "course-a" }, { id: "course-a", title: 5 }, "course-a", null]) await refused(main.calls.choosePublish(extra, false));
    for (const choose of ["yes", 1, null, undefined]) await refused(main.calls.choosePublish({ id: "course-a", title: "T" }, choose));
  });

  it("refuses a chosen folder whose path is too long for the published files, in plain words", async () => {
    const deep = join(folder(), ...Array.from({ length: 8 }, () => "A folder with a long name"));
    mkdirSync(deep, { recursive: true });
    const link = joined(folder());
    link.answers.folder = deep;
    const told = await link.host.publishFolder({ id: "course-a", title: "T" }, true).catch((error: Error) => error.message);
    expect(told).toMatch(/^The path of that folder is \d+ letters long, and some programs on Windows cannot open files in a path that long\. Choose a folder nearer the top, or one with a shorter name\.$/);
  });

  it("says in plain words when a published file cannot be written", async () => {
    const root = folder(), link = joined(root);
    const into = (await link.host.publishFolder({ id: "course-a", title: "Meeting" }, false))!;
    // The folder is taken away under it (a sync program, or the person, moved it).
    const { rmSync } = await import("node:fs");
    const writer = await link.page.writeBegin((await link.page.choosePublish({ id: "course-a", title: "Meeting" }, false))!.grant, "meeting-web.zip");
    rmSync(into.path, { recursive: true });
    await link.page.writeChunk(writer, new Uint8Array(10));
    const told = await link.page.writeEnd(writer).catch((error: Error) => error.message);
    expect(told).toContain("Refused: meeting-web.zip could not be put in place.");
    expect(existsSync(join(into.path, "meeting-web.zip"))).toBe(false);
  });
});

describe("the courses folder itself", () => {
  it("is shown in the system's file window, and only it or a folder just published into", async () => {
    const root = folder(), link = joined(root);
    expect(await link.host.coursesFolder()).toEqual({ path: root, usual: true });
    await link.host.openCoursesFolder();
    expect(link.shown).toEqual([root]);
    for (const other of ["/", "/etc", root, join(root, ".."), "C:\\Windows", 5, null, {}]) await refused(link.main.calls.openFolder(other));
    expect(link.shown).toEqual([root]);
  });

  it("tells the page its name and version for About, and closes when the page says the course is kept", async () => {
    const link = joined(folder());
    expect(await link.host.about()).toEqual({ name: "Course Builder", version: "0.1.0", parts: ["Electron 0", "Chromium 0"] });
    expect(link.closed()).toBe(0);
    await link.page.closeReady();
    expect(link.closed()).toBe(1);
  });

  it("keeps versions and files where they belong after many calls in any order", async () => {
    const root = folder(), { store } = joined(root);
    const record = await addCourse(store, newCourse("Meeting a new colleague"), "course-a", day);
    await Promise.all([keepVersion(store, record, { name: "One" }, day + 1), keepVersion(store, record, { name: "Two" }, day + 2), store.put({ ...record, changed: day + 3 }), store.listVersions("course-a"), store.list()]);
    expect((await store.listVersions("course-a")).map(version => version.name)).toEqual(["Two", "One"]);
    expect((await store.get("course-a"))?.changed).toBe(day + 3);
  });
});
