import { existsSync, mkdirSync, readdirSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { apply, newCourse, type Action, type Draft } from "@/lib/courses/builder/draft";
import {
  addCourse, AUTOMATIC_LIMIT, bytesPrint, changedSinceDownload, copyCourse, deleteCourse, draftOf, keepCourse, keepVersion, keptFile, markDownloaded, memoryStore,
  restoreVersion, undoRestore, type CourseStore,
} from "@/lib/courses/builder/store";
import { disk } from "../../main/atomic";
import { courseFolder } from "../../main/store";
import { failure, filesWith, NO_WAITS, scratch } from "./help";
import { joined } from "./joined";

// The courses folder is a store like the one a browser keeps (lib/courses/builder/store.ts): the same interface, and
// the same behaviour. The first half of this file runs one set of behaviours against the store kept in memory, which
// the builder's own tests use, and against the courses folder reached exactly as the application reaches it (through
// the bridge and its checks). The second half is what only files can get wrong.
const folder = scratch();
const must = (draft: Draft, action: Action): Draft => { const result = apply(draft, action); if (result.refused) throw new Error(result.refused); return result.draft; };
const retitle = (draft: Draft, title: string) => must(draft, { type: "set", target: { at: "course" }, path: ["title"], value: title });
const day = Date.UTC(2026, 11, 22, 15);
const hour = 3_600_000;
const bytes = (words: string) => new TextEncoder().encode(words);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 1, 2, 3, 250, 251, 252, 253, 254, 255]);

const KINDS: [string, () => CourseStore][] = [
  ["kept in memory", () => memoryStore()],
  ["kept as files in the courses folder", () => joined(folder()).store],
];

describe.each(KINDS)("a store %s", (_kind, make) => {
  it("keeps two courses and opens each as it was left, the one changed last first", async () => {
    const store = make();
    const first = await addCourse(store, newCourse("First course"), "course-first", day);
    const second = await addCourse(store, newCourse("Second course"), "course-second", day + 1);
    await keepCourse(store, first.id, must(draftOf(first)!, { type: "addLesson", title: "A second lesson" }), day + 2);
    await keepCourse(store, second.id, retitle(draftOf(second)!, "Second course, rewritten"), day + 3);
    expect((await store.list()).map(record => [record.title, record.lessons])).toEqual([["Second course, rewritten", 1], ["First course", 2]]);
    expect(draftOf((await store.get("course-first"))!)!.course.lessons.map(lesson => lesson.title)).toEqual(["Lesson 1", "A second lesson"]);
    expect(draftOf((await store.get("course-second"))!)!.course.title).toBe("Second course, rewritten");
    expect(await store.get("course-none")).toBeUndefined();
    expect(await store.listVersions("course-none")).toEqual([]);
    expect(await store.listFiles("course-none")).toEqual([]);
  });

  it("gives back a course exactly as it was put, every field of it", async () => {
    const store = make();
    const record = await addCourse(store, must(newCourse("Ünïcödé “quotes” & <tags>\n"), { type: "addLesson", title: "Emoji stay whole: 😀" }), "course-a", day);
    expect(await store.get("course-a")).toEqual(record);
    expect((await store.list())[0]).toEqual(record);
  });

  it("keeps up to 20 automatic versions, removing the oldest first, and keeps every named version", async () => {
    const store = make();
    const record = await addCourse(store, newCourse("Meeting a new colleague"), "course-a", day);
    await keepVersion(store, record, { name: "Before review" }, day);
    await keepVersion(store, record, {}, day + 1);
    for (let n = 0; n < AUTOMATIC_LIMIT + 5; n++) await keepVersion(store, record, { reason: "daily" }, day + 10 + n);
    const versions = await store.listVersions(record.id);
    const automatic = versions.filter(version => version.reason);
    expect(automatic).toHaveLength(AUTOMATIC_LIMIT);
    expect(Math.min(...automatic.map(version => version.time))).toBe(day + 15);
    expect(versions.filter(version => !version.reason).map(version => version.name ?? "")).toEqual(["", "Before review"]);
    expect(versions[0].time).toBe(day + 10 + AUTOMATIC_LIMIT + 4);
  });

  it("never removes the version just kept to make room, even when the computer's clock is earlier than every other version", async () => {
    const store = make();
    const record = await addCourse(store, newCourse("Meeting a new colleague"), "course-a", day);
    for (let n = 0; n < AUTOMATIC_LIMIT; n++) await keepVersion(store, record, { reason: "daily" }, day + 10 + n);
    const named = await keepVersion(store, record, { name: "Before the rewrite" }, day + 5);
    // A flat clock battery: the computer says it is years ago, so the course as it was before the restore reads as the oldest version.
    const long = Date.UTC(2019, 0, 1);
    const { before } = await restoreVersion(store, record.id, named.time, long);
    expect(before.time).toBe(long);
    const versions = await store.listVersions(record.id);
    expect(versions.filter(version => version.reason === "restore").map(version => version.time)).toEqual([long]);
    expect(versions.filter(version => version.reason && !version.name)).toHaveLength(AUTOMATIC_LIMIT);
    // After the Versions window is closed and opened again, Undo the restore still has the copy to bring back.
    expect((await undoRestore(store, versions.find(version => version.time === long)!, long + 1)).title).toBe("Meeting a new colleague");
  });

  it("keeps the course as it is before a restore, so Undo brings it back", async () => {
    const store = make();
    const start = await addCourse(store, newCourse("Meeting a new colleague"), "course-a", day);
    const named = await keepVersion(store, start, { name: "One lesson" }, day + 1);
    const { record: grown } = await keepCourse(store, start.id, must(draftOf(start)!, { type: "addLesson", title: "Second" }), day + 2);
    expect(grown.lessons).toBe(2);
    const { record: restored, before } = await restoreVersion(store, start.id, named.time, day + 3);
    expect(restored.lessons).toBe(1);
    expect(before).toMatchObject({ reason: "restore", lessons: 2 });
    expect((await store.listVersions(start.id)).map(version => version.reason ?? version.name)).toEqual(["restore", "daily", "One lesson"]);
    expect((await undoRestore(store, before, day + 4)).lessons).toBe(2);
    expect(draftOf((await store.get(start.id))!)!.course.lessons.map(lesson => lesson.title)).toEqual(["Lesson 1", "Second"]);
  });

  it("keeps the state before the day's first change, once a day", async () => {
    const store = make();
    let draft = newCourse("Meeting a new colleague");
    await addCourse(store, draft, "course-a", day);
    for (const [n, at] of [day + hour, day + 2 * hour, day + 3 * hour, day + 30 * hour].entries()) {
      draft = retitle(draft, `Title ${n}`);
      await keepCourse(store, "course-a", draft, at);
    }
    expect((await store.listVersions("course-a")).filter(version => version.reason === "daily").map(version => version.title)).toEqual(["Title 2", "Meeting a new colleague"]);
    const before = await store.get("course-a");
    expect((await keepCourse(store, "course-a", draft, day + 50 * hour)).record).toEqual(before);
  });

  it("keeps what was kept from somewhere else as a version, so neither one's work is lost", async () => {
    const store = make();
    const opened = await addCourse(store, newCourse("Meeting a new colleague"), "course-a", day);
    // The course is changed somewhere else after this page opened it.
    await keepCourse(store, "course-a", retitle(draftOf(opened)!, "Changed somewhere else"), day + 1);
    const { record, elsewhere } = await keepCourse(store, "course-a", retitle(draftOf(opened)!, "Changed here"), day + 2, opened.fingerprint);
    expect(record.title).toBe("Changed here");
    expect(elsewhere).toMatchObject({ reason: "elsewhere", title: "Changed somewhere else" });
    expect((await store.listVersions("course-a")).map(version => [version.reason, version.title])).toContainEqual(["elsewhere", "Changed somewhere else"]);
  });

  it("keeps the files an author added with the course: the same bytes, kind, name and fingerprint", async () => {
    const store = make();
    await addCourse(store, newCourse("Meeting a new colleague"), "course-a", day);
    await addCourse(store, newCourse("Another course"), "course-b", day);
    const photo = await keptFile("course-a", "team-photo-5a1e0c2d.png", { type: "image/png", name: "Team photo.PNG", data: PNG });
    const notes = await keptFile("course-a", "meeting-notes-7b3f9a10.txt", { type: "text/plain", name: "Meeting notes (final).txt", data: bytes("Who came, what we heard.\n") });
    const other = await keptFile("course-b", "team-photo-5a1e0c2d.png", { type: "image/png", name: "Same name, other course.png", data: PNG.slice(0, 12) });
    for (const file of [photo, notes, other]) await store.putFile(file);
    const kept = await store.listFiles("course-a");
    expect(kept.map(file => [file.course, file.file, file.type, file.name, file.print])).toEqual([
      ["course-a", "meeting-notes-7b3f9a10.txt", "text/plain", "Meeting notes (final).txt", notes.print],
      ["course-a", "team-photo-5a1e0c2d.png", "image/png", "Team photo.PNG", photo.print],
    ]);
    expect(new Uint8Array(await kept[1].data.arrayBuffer())).toEqual(PNG);
    expect(kept[1].data.type).toBe("image/png");
    expect(await bytesPrint(new Uint8Array(await kept[1].data.arrayBuffer()))).toBe(photo.print);
    expect((await store.listFiles()).map(file => `${file.course}/${file.file}`)).toEqual(["course-a/meeting-notes-7b3f9a10.txt", "course-a/team-photo-5a1e0c2d.png", "course-b/team-photo-5a1e0c2d.png"]);
    await store.removeFile("course-a", "team-photo-5a1e0c2d.png");
    expect((await store.listFiles("course-a")).map(file => file.file)).toEqual(["meeting-notes-7b3f9a10.txt"]);
    // The other course's file of the same name is its own.
    expect(new Uint8Array(await (await store.listFiles("course-b"))[0].data.arrayBuffer())).toEqual(PNG.slice(0, 12));
    // Removing a file that is not there is no failure.
    await store.removeFile("course-a", "team-photo-5a1e0c2d.png");
  });

  it("gives a file it keeps to another course as a file of that course's own", async () => {
    const store = make();
    const first = await addCourse(store, newCourse("Meeting a new colleague"), "course-a", day, { "team-photo-5a1e0c2d.png": { type: "image/png", name: "Team photo.png", data: PNG } });
    await addCourse(store, newCourse("A copy"), "course-copy", day + 1);
    // As a copy of a course is made: each file is read from the store and kept again under the copy.
    for (const file of await store.listFiles(first.id)) await store.putFile({ ...file, course: "course-copy" });
    await store.remove(first.id);
    const [copied] = await store.listFiles("course-copy");
    expect([copied.file, copied.name, copied.type]).toEqual(["team-photo-5a1e0c2d.png", "Team photo.png", "image/png"]);
    expect(new Uint8Array(await copied.data.arrayBuffer())).toEqual(PNG);
    expect(copied.print).toBe(await bytesPrint(PNG));
  });

  it("copies a course under a new id and leaves the first as it was", async () => {
    const store = make();
    const first = await addCourse(store, newCourse("Meeting a new colleague"), "course-a", day);
    const { record } = await copyCourse(store, first.id, "Meeting a new colleague (copy)", day + 1);
    expect(record.id).not.toBe(first.id);
    expect((await store.list()).map(item => item.title)).toEqual(["Meeting a new colleague (copy)", "Meeting a new colleague"]);
    expect(await store.get(first.id)).toEqual(first);
  });

  it("removes a course with every version and file of it, and nothing of another course", async () => {
    const store = make();
    const gone = await addCourse(store, newCourse("Going"), "course-going", day, { "notes-7b3f9a10.txt": { type: "text/plain", name: "Notes.txt", data: bytes("Notes") } });
    const stays = await addCourse(store, newCourse("Staying"), "course-staying", day, { "notes-7b3f9a10.txt": { type: "text/plain", name: "Notes.txt", data: bytes("Kept") } });
    await keepVersion(store, gone, { name: "First draft" }, day);
    await keepVersion(store, gone, { reason: "daily" }, day + 1);
    await keepVersion(store, stays, { name: "Kept" }, day);
    expect(await deleteCourse(store, gone.id)).toBe(2);
    expect(await store.get(gone.id)).toBeUndefined();
    expect(await store.listVersions(gone.id)).toEqual([]);
    expect(await store.listFiles(gone.id)).toEqual([]);
    expect((await store.list()).map(record => record.id)).toEqual(["course-staying"]);
    expect((await store.listVersions(stays.id)).map(version => version.name)).toEqual(["Kept"]);
    expect((await store.listFiles()).map(file => file.course)).toEqual(["course-staying"]);
    // A course of the same id can be kept again afterward.
    await addCourse(store, newCourse("Back again"), "course-going", day + 5);
    expect((await store.get("course-going"))?.title).toBe("Back again");
    expect(await store.listVersions("course-going")).toEqual([]);
  });

  it("marks a course as changed since its course file was last saved", async () => {
    const store = make();
    const record = await addCourse(store, newCourse("Meeting a new colleague"), "course-a", day);
    expect(changedSinceDownload(record)).toBe(false);
    const saved = await markDownloaded(store, "course-a", record.fingerprint);
    expect(changedSinceDownload(saved!)).toBe(false);
    const { record: changed } = await keepCourse(store, "course-a", retitle(draftOf(record)!, "A new title"), day + 1);
    expect(changedSinceDownload(changed)).toBe(true);
    expect(changedSinceDownload((await store.get("course-a"))!)).toBe(true);
  });

  it("keeps as many courses as there is room for, and their files between visits", () => {
    const store = make();
    expect(store.capacity).toBe(Infinity);
    expect(store.keepsFiles).toBe(true);
  });
});

describe("the courses folder on the disk", () => {
  it("holds each course as ordinary files a person can read, copy and back up", async () => {
    const root = folder(), { store } = joined(root);
    const record = await addCourse(store, newCourse("Meeting a new colleague"), "course-a", day, { "notes-7b3f9a10.txt": { type: "text/plain", name: "Notes.txt", data: bytes("Notes") } });
    await keepVersion(store, record, { name: "First draft" }, day + 1);
    expect(readdirSync(root)).toEqual(["Courses"]);
    expect(readdirSync(join(root, "Courses", "course-a")).sort()).toEqual(["about", "course.json", "files", "versions"]);
    const text = readFileSync(join(root, "Courses", "course-a", "course.json"), "utf8");
    expect(JSON.parse(text)).toEqual(record);
    expect(text.startsWith('{\n  "id": "course-a",')).toBe(true);
    expect(text.endsWith("}\n")).toBe(true);
    expect(readdirSync(join(root, "Courses", "course-a", "versions"))).toEqual([`${day + 1}.json`]);
    expect(readFileSync(join(root, "Courses", "course-a", "files", "notes-7b3f9a10.txt"), "utf8")).toBe("Notes");
    expect(JSON.parse(readFileSync(join(root, "Courses", "course-a", "about", "notes-7b3f9a10.txt.json"), "utf8"))).toEqual({ type: "text/plain", name: "Notes.txt", print: await bytesPrint(bytes("Notes")) });
  });

  it("keeps a course whose id is a name Windows keeps for a device, in a folder Windows accepts", async () => {
    const root = folder(), { store } = joined(root);
    await addCourse(store, newCourse("An id from another builder"), "con", day);
    await addCourse(store, newCourse("Another"), "aux", day + 1);
    expect(readdirSync(join(root, "Courses")).sort()).toEqual(["_aux", "_con"]);
    expect((await store.list()).map(record => record.id)).toEqual(["aux", "con"]);
    await store.remove("con");
    expect(readdirSync(join(root, "Courses"))).toEqual(["_aux"]);
  });

  it("leaves alone whatever else is in the folder: it lists and removes only its own courses", async () => {
    const root = folder(), { store, main } = joined(root);
    await addCourse(store, newCourse("Meeting a new colleague"), "course-a", day);
    mkdirSync(join(root, "Courses", "My own notes"));
    writeFileSync(join(root, "Courses", "My own notes", "plan.docx"), "mine");
    writeFileSync(join(root, "Courses", "desktop.ini"), "[.ShellClassInfo]");
    mkdirSync(join(root, "Courses", "course-b"));
    writeFileSync(join(root, "Courses", "course-b", "course.json"), '{"id": "course-b", "cut off');
    writeFileSync(join(root, "Courses", "course-a", "A note I left here.txt"), "mine too");
    expect((await store.list()).map(record => record.id)).toEqual(["course-a"]);
    await courseFolder(root).recover(day + 365 * 24 * hour);
    await main.calls.opened();
    // A course file that cannot be read is not listed, and is not thrown away either: a person may yet mend it.
    expect(readFileSync(join(root, "Courses", "course-b", "course.json"), "utf8")).toBe('{"id": "course-b", "cut off');
    expect(readFileSync(join(root, "Courses", "My own notes", "plan.docx"), "utf8")).toBe("mine");
    expect(existsSync(join(root, "Courses", "desktop.ini"))).toBe(true);
    expect(readFileSync(join(root, "Courses", "course-a", "A note I left here.txt"), "utf8")).toBe("mine too");
  });
});

describe("a stop in the middle of keeping", () => {
  it("leaves the course as it was last kept, and the next start clears away the unfinished write", async () => {
    const root = folder();
    const first = joined(root);
    const record = await addCourse(first.store, newCourse("As it was kept"), "course-a", day);
    // The power goes while the next keep is being written: the new copy is on the disk, and never put in place.
    const path = join(root, "Courses", "course-a", "course.json");
    const stopping = joined(root, { fs: filesWith({ rename: async (from, to) => { if (String(to) === path) throw failure("EIO"); await disk.rename(from, to); }, unlink: async at => { if (String(at).endsWith(".tmp")) return; await disk.unlink(at); } }) });
    await expect(keepCourse(stopping.store, "course-a", retitle(draftOf(record)!, "Never kept"), day + 1)).rejects.toThrow(/^The disk could not give or take one of the course's files\./);
    const left = readdirSync(join(root, "Courses", "course-a")).filter(name => name.endsWith(".tmp"));
    expect(left).toHaveLength(1);
    // The application starts again.
    const again = joined(root);
    expect(await again.store.get("course-a")).toEqual(record);
    expect(await again.host.open()).toMatchObject({ mode: "kept", message: "" });
    // An unfinished write is cleared once it is old enough that nothing can still be writing it.
    const old = (Date.now() - 60 * 60 * 1000) / 1000;
    utimesSync(join(root, "Courses", "course-a", left[0]), old, old);
    const later = joined(root);
    expect((await later.host.open()).message).toBe("One unfinished save from an earlier run was cleared away; every course is as it was last kept.");
    expect(readdirSync(join(root, "Courses", "course-a")).filter(name => name.endsWith(".tmp"))).toEqual([]);
    expect(await later.store.get("course-a")).toEqual(record);
  });

  it("never lists a file whose bytes arrived without what they are, and keeps it when it is added again", async () => {
    const root = folder();
    const first = joined(root);
    await addCourse(first.store, newCourse("Meeting a new colleague"), "course-a", day);
    const photo = await keptFile("course-a", "team-photo-5a1e0c2d.png", { type: "image/png", name: "Team photo.png", data: PNG });
    // The stop comes after the photograph's bytes are in place and before the note of what they are.
    const stopping = joined(root, { fs: filesWith({ rename: async (from, to) => { if (String(to).endsWith("team-photo-5a1e0c2d.png.json")) throw failure("EIO"); await disk.rename(from, to); } }) });
    await expect(stopping.store.putFile(photo)).rejects.toThrow();
    const again = joined(root);
    expect(await again.store.listFiles("course-a")).toEqual([]);
    await again.store.putFile(photo);
    expect((await again.store.listFiles("course-a")).map(file => file.print)).toEqual([photo.print]);
  });

  it("finishes deleting a course it had begun to delete, and never brings half of one back", async () => {
    const root = folder();
    const first = joined(root);
    const record = await addCourse(first.store, newCourse("Going"), "course-going", day, { "notes-7b3f9a10.txt": { type: "text/plain", name: "Notes.txt", data: bytes("Notes") } });
    await keepVersion(first.store, record, { name: "First draft" }, day);
    await addCourse(first.store, newCourse("Staying"), "course-staying", day);
    // The stop comes after the course itself is taken away and before the rest of its folder is gone.
    const stopping = joined(root, { fs: filesWith({ rm: async () => { throw failure("EIO"); } }) });
    await expect(stopping.store.remove("course-going")).rejects.toThrow();
    expect(existsSync(join(root, "Courses", "course-going", "removing"))).toBe(true);
    const again = joined(root);
    expect((await again.host.open()).message).toBe("A course you deleted has now been removed completely.");
    expect((await again.store.list()).map(item => item.id)).toEqual(["course-staying"]);
    expect(existsSync(join(root, "Courses", "course-going"))).toBe(false);
    expect(await again.store.listVersions("course-going")).toEqual([]);
  });

  it("keeps the course whole when the stop comes before the delete began", async () => {
    const root = folder();
    const first = joined(root);
    const record = await addCourse(first.store, newCourse("Staying after all"), "course-a", day);
    const stopping = joined(root, { fs: filesWith({ open: async () => { throw failure("EIO"); } }) });
    await expect(stopping.store.remove("course-a")).rejects.toThrow();
    const again = joined(root);
    expect((await again.host.open()).message).toBe("");
    expect(await again.store.get("course-a")).toEqual(record);
  });

  it("waits politely for a file another program holds for a moment, and keeps the course", async () => {
    const root = folder();
    let held = 4;
    const { store } = joined(root, { fs: filesWith({ rename: async (from, to) => { if (String(to).endsWith("course.json") && held-- > 0) throw failure("EBUSY"); await disk.rename(from, to); } }) });
    const record = await addCourse(store, newCourse("Kept while a sync program looked at it"), "course-a", day);
    expect(await store.get("course-a")).toEqual(record);
    expect(held).toBeLessThan(0);
  });

  it("says so in plain words, with no path in them, when the file stays held", async () => {
    const root = folder();
    const fs = filesWith({ rename: async () => { throw failure("EBUSY"); } });
    const folderOnDisk = courseFolder(root, fs, NO_WAITS);
    await expect(folderOnDisk.put({ id: "course-a", changed: day, file: {} })).rejects.toThrow(/EBUSY/);
    const { main } = joined(root, { fs });
    const told = await main.calls.put({ id: "course-a", changed: day, file: { course: {} }, title: "T", lessons: 1, blocks: 0, fingerprint: "f" }).catch((error: Error) => error);
    expect(told).toMatchObject({ name: "Refused", message: "Another program is holding one of the course's files, or the folder cannot be written in. Wait a moment, then try again." });
    expect(String((told as Error).message)).not.toContain(root);
  }, 60_000);

  it("says the disk is full in the words the builder already knows", async () => {
    const root = folder();
    const { store } = joined(root, { fs: filesWith({ open: async () => { throw failure("ENOSPC"); } }) });
    const told = await addCourse(store, newCourse("No room"), "course-a", day).catch((error: Error) => error) as Error;
    expect(told.name).toBe("QuotaExceededError");
    expect(told.message).toBe("This computer's disk is full. Make room on it, then try again.");
  });
});

describe("two writers at once", () => {
  it("in one window: changes to a course follow one another, and the last one asked for is the one kept", async () => {
    const { store } = joined(folder());
    const start = await addCourse(store, newCourse("Title 0"), "course-a", day);
    const records = await Promise.all(Array.from({ length: 25 }, async (_, n) => ({ ...start, title: `Title ${n + 1}`, changed: day + n + 1 })));
    await Promise.all(records.map(record => store.put(record)));
    expect((await store.get("course-a"))?.title).toBe("Title 25");
  });

  it("from two programs: the course file is always one whole course, never a mix of two", async () => {
    const root = folder();
    // Two copies of the application, or the application and a sync program bringing a copy from another computer.
    const one = courseFolder(root), two = courseFolder(root);
    const big = (who: string, n: number) => ({ id: "course-a", changed: day + n, who, file: { words: `${who} `.repeat(30_000) } });
    const writes: Promise<void>[] = [], seen: string[] = [];
    for (let n = 0; n < 30; n++) {
      writes.push(one.put(big("one", n)), two.put(big("two", n)));
      writes.push((async () => { const now = await one.get("course-a"); if (now) seen.push(String(now.who)); })());
    }
    await Promise.all(writes);
    const kept = await one.get("course-a");
    expect(kept).toBeDefined();
    const words = (kept!.file as { words: string }).words;
    expect(words).toBe(`${kept!.who} `.repeat(30_000));
    for (const who of seen) expect(["one", "two"]).toContain(who);
    expect(readdirSync(join(root, "Courses", "course-a"))).toEqual(["course.json"]);
  });

  it("from two programs: what the other kept becomes a version before this one's course takes its place", async () => {
    const root = folder();
    const here = joined(root).store, there = joined(root).store;
    const opened = await addCourse(here, newCourse("Meeting a new colleague"), "course-a", day);
    await keepCourse(there, "course-a", retitle(draftOf(opened)!, "Changed in the other program"), day + 1, opened.fingerprint);
    const { record, elsewhere } = await keepCourse(here, "course-a", retitle(draftOf(opened)!, "Changed in this one"), day + 2, opened.fingerprint);
    expect(record.title).toBe("Changed in this one");
    expect(elsewhere?.title).toBe("Changed in the other program");
    expect((await there.listVersions("course-a")).map(version => version.title)).toContain("Changed in the other program");
  });
});

describe("the folder a course is published into", () => {
  it("is Published, then the course's name as a name Windows accepts", async () => {
    const root = folder(), disk = courseFolder(root);
    await disk.put({ id: "course-a", changed: day, file: {} });
    expect(await disk.publishFolder("course-a", 'Meeting a new colleague: "who" & why?')).toBe(join(root, "Published", "Meeting a new colleague who & why"));
    expect(existsSync(join(root, "Published", "Meeting a new colleague who & why"))).toBe(true);
  });

  it("is the same folder each time the course is published, and a new one when the title changes", async () => {
    const root = folder(), disk = courseFolder(root);
    await disk.put({ id: "course-a", changed: day, file: {} });
    const first = await disk.publishFolder("course-a", "Meeting a new colleague");
    expect(await disk.publishFolder("course-a", "Meeting a new colleague")).toBe(first);
    expect(await courseFolder(root).publishFolder("course-a", "Meeting a new colleague")).toBe(first);
    expect(await disk.publishFolder("course-a", "Welcoming a new colleague")).toBe(join(root, "Published", "Welcoming a new colleague"));
  });

  it("is never shared by two courses with the same title, whatever their capitals", async () => {
    const root = folder(), disk = courseFolder(root);
    for (const id of ["course-a", "course-b", "course-c"]) await disk.put({ id, changed: day, file: {} });
    expect(await disk.publishFolder("course-a", "Meeting a new colleague")).toBe(join(root, "Published", "Meeting a new colleague"));
    expect(await disk.publishFolder("course-b", "MEETING A NEW COLLEAGUE")).toBe(join(root, "Published", "MEETING A NEW COLLEAGUE (2)"));
    expect(await disk.publishFolder("course-c", "meeting a new colleague")).toBe(join(root, "Published", "meeting a new colleague (3)"));
    // Each keeps its own on the next publish.
    expect(await disk.publishFolder("course-b", "MEETING A NEW COLLEAGUE")).toBe(join(root, "Published", "MEETING A NEW COLLEAGUE (2)"));
    expect(await disk.publishFolder("course-a", "Meeting a new colleague")).toBe(join(root, "Published", "Meeting a new colleague"));
  });

  it("is safe when the title is a name Windows keeps, ends in dots, or is very long", async () => {
    const root = folder(), disk = courseFolder(root);
    for (const id of ["course-a", "course-b", "course-c"]) await disk.put({ id, changed: day, file: {} });
    expect(await disk.publishFolder("course-a", "NUL")).toBe(join(root, "Published", "_NUL"));
    expect(await disk.publishFolder("course-b", "Listening first...")).toBe(join(root, "Published", "Listening first"));
    const long = await disk.publishFolder("course-c", "A title ".repeat(40));
    expect(long.slice(join(root, "Published").length + 1).length).toBeLessThanOrEqual(60);
  });
});

describe("room on the disk", () => {
  it("is measured for the disk the courses folder is on", async () => {
    const root = folder(), disk = courseFolder(root);
    await disk.recover();
    const room = await disk.room();
    expect(room.free).toBeGreaterThan(0);
    expect(typeof room.short).toBe("boolean");
    expect(await joined(root).host.shortOfRoom()).toBe(room.short);
  });
});
