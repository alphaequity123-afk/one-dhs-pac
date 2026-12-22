import { existsSync, mkdirSync, readdirSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { addCourse, keepCourse, keepVersion } from "@/lib/courses/builder/store";
import { newCourse } from "@/lib/courses/builder/draft";
import { disk, sweep, writeAtomic } from "../../main/atomic";
import { settingsFile } from "../../main/settings";
import { courseFolder } from "../../main/store";
import { failure, filesWith, NO_WAITS, scratch } from "./help";
import { joined } from "./joined";

// What the review of the application found could lose or hide a person's work, each as a test: a write the disk cut
// short, a file of the person's own swept away, a course deleted at the next start though it was still whole, and a
// file that could not be read shown as nothing at all.
const folder = scratch();
const day = Date.UTC(2026, 11, 22, 15);
const old = new Date(day - 60 * 60 * 1000);
const course = (id: string, changed = day) => ({ id, changed, title: id, lessons: 1, blocks: 0, fingerprint: "f", file: { format: "course-builder", version: 2, course: { title: id }, look: { backgrounds: {} } } });

describe("a write the disk takes only part of", () => {
  it("goes on until every byte is written, so a file is never put in place cut short", async () => {
    const at = join(folder(), "course.json"), words = JSON.stringify({ title: "A course with enough words to be cut short" });
    let calls = 0;
    const fs = filesWith({
      open: async (path, flags) => {
        const handle = await disk.open(path, flags);
        const write = handle.write.bind(handle) as (buffer: Uint8Array, offset: number, length: number, position: number | null) => Promise<{ bytesWritten: number; buffer: Uint8Array }>;
        // The disk takes at most seven bytes at a time, and says so.
        (handle as unknown as { write: typeof write }).write = (buffer, offset, length, position) => { calls++; return write(buffer, offset, Math.min(length, 7), position); };
        return handle;
      },
    });
    await writeAtomic(at, words, fs);
    expect(readFileSync(at, "utf8")).toBe(words);
    expect(calls).toBeGreaterThan(1);
  });

  it("is refused, with the last good copy left in place, when the disk takes half of each part it is handed and then none", async () => {
    const root = folder(), at = join(root, "course.json"), good = JSON.stringify({ title: "As it was kept" });
    writeFileSync(at, good);
    // The stand-in handle a review used: it looks only at the bytes it is handed, and puts half of them on the disk.
    const fs = filesWith({
      open: (async (path: string, flags: string) => {
        const handle = await disk.open(path, flags);
        if (!String(path).includes("course.json.")) return handle;
        return { write: async (bytes: Uint8Array) => handle.write(bytes, 0, Math.floor(bytes.length / 2), null), sync: () => handle.sync(), close: () => handle.close() };
      }) as unknown as typeof disk.open,
    });
    await expect(writeAtomic(at, JSON.stringify({ title: "A later title, which the disk does not take whole" }), fs)).rejects.toMatchObject({ code: "EIO" });
    expect(readFileSync(at, "utf8")).toBe(good);
    expect(readdirSync(root)).toEqual(["course.json"]);
  });

  it("is refused, with the last good copy left in place, when the file on the disk is shorter than the disk said it wrote", async () => {
    const root = folder(), at = join(root, "course.json"), good = JSON.stringify({ title: "As it was kept" });
    writeFileSync(at, good);
    const fs = filesWith({
      open: async (path, flags) => {
        const handle = await disk.open(path, flags);
        if (!String(path).includes("course.json.")) return handle;
        const write = handle.write.bind(handle) as (buffer: Uint8Array, offset: number, length: number, position: number | null) => Promise<{ bytesWritten: number; buffer: Uint8Array }>;
        // The disk keeps half of what it is given and says it kept all of it.
        (handle as unknown as { write: typeof write }).write = async (buffer, offset, length, position) => { await write(buffer, offset, Math.floor(length / 2), position); return { bytesWritten: length, buffer }; };
        return handle;
      },
    });
    await expect(writeAtomic(at, JSON.stringify({ title: "A later title, which the disk does not take whole" }), fs)).rejects.toThrow(/holds \d+ bytes of the \d+ that were written/);
    expect(readFileSync(at, "utf8")).toBe(good);
    expect(readdirSync(root)).toEqual(["course.json"]);
  });
});

describe("clearing away unfinished writes", () => {
  it("removes only the files this application's own writer left, never another file whose name ends in .tmp", async () => {
    const root = folder();
    const mine = join(root, "course.json.0123456789ab.tmp"), theirs = join(root, "notes.tmp"), alike = join(root, "course.json.backup.tmp");
    for (const path of [mine, theirs, alike]) { writeFileSync(path, "x"); utimesSync(path, old, old); }
    expect(await sweep(root, disk, day)).toBe(1);
    expect(readdirSync(root).sort()).toEqual(["course.json.backup.tmp", "notes.tmp"]);
  });
});

describe("a course whose deleting did not finish", () => {
  const made = async () => {
    const root = folder(), store = courseFolder(root, disk, NO_WAITS);
    await store.recover();
    await store.put(course("course-a"));
    await store.putVersion({ course: "course-a", time: day - 5, title: "course-a", lessons: 1, blocks: 0, file: course("course-a").file });
    return { root, at: join(root, "Courses", "course-a") };
  };

  it("is still whole, and is not marked for deleting, when the delete fails before the course is gone", async () => {
    const { root, at } = await made();
    // Another program holds course.json, so it cannot be taken away.
    const held = courseFolder(root, filesWith({ unlink: async path => { if (String(path).endsWith("course.json")) throw failure("EPERM"); await disk.unlink(path); } }), NO_WAITS);
    await expect(held.remove("course-a")).rejects.toMatchObject({ code: "EPERM" });
    expect(readdirSync(at).sort()).toEqual(["course.json", "versions"]);
    // The next start changes nothing: the course is listed as before.
    const next = courseFolder(root, disk, NO_WAITS);
    expect(await next.recover()).toMatchObject({ removed: 0 });
    expect((await next.list()).map(item => item.id)).toEqual(["course-a"]);
  });

  it("is kept, and its mark taken off, when a mark is found beside a whole course at the next start", async () => {
    const { root, at } = await made();
    writeFileSync(join(at, "removing"), "This course is being deleted.\n");
    const next = courseFolder(root, disk, NO_WAITS);
    expect(await next.recover()).toMatchObject({ removed: 0 });
    expect(readdirSync(at).sort()).toEqual(["course.json", "versions"]);
    expect((await next.listVersions("course-a")).length).toBe(1);
  });

  it("is finished at the next start only when the course itself is already gone", async () => {
    const { root, at } = await made();
    // The course was taken away, and the rest of its folder could not be: the mark stays for the next start.
    const held = courseFolder(root, filesWith({ rm: async () => { throw failure("EBUSY"); } }), NO_WAITS);
    await expect(held.remove("course-a")).rejects.toMatchObject({ code: "EBUSY" });
    expect(readdirSync(at).sort()).toEqual(["removing", "versions"]);
    expect(await courseFolder(root, disk, NO_WAITS).recover()).toMatchObject({ removed: 1 });
    expect(existsSync(at)).toBe(false);
  });

  it("is not deleted at the next start once the course has been kept again", async () => {
    const { root, at } = await made();
    const held = courseFolder(root, filesWith({ rm: async () => { throw failure("EBUSY"); } }), NO_WAITS);
    await expect(held.remove("course-a")).rejects.toMatchObject({ code: "EBUSY" });
    await held.put(course("course-a", day + 10));
    expect(readdirSync(at).sort()).toEqual(["course.json", "versions"]);
    const next = courseFolder(root, disk, NO_WAITS);
    expect(await next.recover()).toMatchObject({ removed: 0 });
    expect((await next.list()).map(item => item.changed)).toEqual([day + 10]);
  });

  it("never takes away a folder that is not one of this application's courses, whatever file it holds", async () => {
    const root = folder(), store = courseFolder(root, disk, NO_WAITS);
    await store.recover();
    const thesis = join(root, "Courses", "thesis");
    mkdirSync(thesis);
    writeFileSync(join(thesis, "removing"), "notes about removing the old kitchen");
    writeFileSync(join(thesis, "chapter-1.docx"), "x");
    const marked = join(root, "Courses", "course-b");
    mkdirSync(marked);
    writeFileSync(join(marked, "removing"), "This course is being deleted.\n");
    writeFileSync(join(marked, "My own notes.txt"), "x");
    expect(await courseFolder(root, disk, NO_WAITS).recover()).toMatchObject({ removed: 0 });
    expect(readdirSync(thesis).sort()).toEqual(["chapter-1.docx", "removing"]);
    expect(readdirSync(marked).sort()).toEqual(["My own notes.txt", "removing"]);
  });
});

describe("a file that cannot be read", () => {
  const two = async () => {
    const root = folder(), link = joined(root);
    await addCourse(link.store, newCourse("Kept on this computer"), "course-a", day);
    await addCourse(link.store, newCourse("Kept online only"), "course-b", day + 1);
    return root;
  };
  // What a OneDrive file that is online only gives when the computer cannot reach it.
  const offline = (part: string) => filesWith({ readFile: (async (path: string) => { if (String(path).includes(part)) throw failure("UNKNOWN"); return disk.readFile(path); }) as typeof disk.readFile });

  it("does not hide the courses that can be read, and is named with a plain reason", async () => {
    const root = await two(), link = joined(root, { fs: offline(join("course-b", "course.json")) });
    expect((await link.store.list()).map(item => item.id)).toEqual(["course-a"]);
    const notes = await link.page.unread();
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({ part: "course", file: join(root, "Courses", "course-b", "course.json") });
    expect(notes[0].why).toMatch(/online only/);
    expect(notes[0].why).toMatch(/Always keep on this device/);
  });

  it("is named, with where it is, when a course's file was cut short", async () => {
    const root = await two();
    writeFileSync(join(root, "Courses", "course-b", "course.json"), '{"id":"course-b","changed":17');
    const link = joined(root);
    expect((await link.store.list()).map(item => item.id)).toEqual(["course-a"]);
    const [note] = await link.page.unread();
    expect(note).toMatchObject({ part: "course", file: join(root, "Courses", "course-b", "course.json") });
    expect(note.why).toMatch(/not whole/);
    // What it holds is left exactly as it is.
    expect(readFileSync(join(root, "Courses", "course-b", "course.json"), "utf8")).toBe('{"id":"course-b","changed":17');
  });

  it("is an error, never an empty list, when the courses folder itself cannot be read", async () => {
    const root = await two();
    const link = joined(root, { fs: filesWith({ readdir: (async (path: string) => { if (String(path).endsWith("Courses")) throw failure("EIO"); return disk.readdir(path); }) as typeof disk.readdir }) });
    await expect(link.store.list()).rejects.toThrow();
  });

  it("does not stop a course being kept when it is one of the course's older versions", async () => {
    const root = await two(), first = joined(root);
    const kept = (await first.store.get("course-a"))!;
    const version = await keepVersion(first.store, kept, { reason: "daily" }, day - 24 * 60 * 60 * 1000);
    const link = joined(root, { fs: offline(join("versions", `${version.time}.json`)) });
    const base = newCourse("Kept on this computer");
    const draft = { course: { ...base.course, summary: "Changed today." } };
    const { record } = await keepCourse(link.store, "course-a", draft, day + 60 * 1000);
    expect((await link.store.get("course-a"))!.fingerprint).toBe(record.fingerprint);
    const notes = await link.page.unread("course-a");
    expect(notes.some(note => note.part === "version" && note.file.endsWith(`${version.time}.json`))).toBe(true);
  });
});

describe("another copy of a course that a sync program left beside it", () => {
  it("is found, and can be kept as a version of the course", async () => {
    const root = folder(), link = joined(root);
    const record = await addCourse(link.store, newCourse("Written on two computers"), "course-a", day);
    const at = join(root, "Courses", "course-a");
    writeFileSync(join(at, "course-DESKTOP-7QK.json"), JSON.stringify({ ...record, title: "Written on the other computer", changed: day + 5 }));
    mkdirSync(join(at, "versions"), { recursive: true });
    writeFileSync(join(at, "versions", `${day - 9}-DESKTOP-7QK.json`), JSON.stringify({ course: "course-a", time: day - 9, title: "An older state", lessons: 1, blocks: 0, file: record.file }));
    writeFileSync(join(at, "someone else.json"), JSON.stringify({ id: "course-z", changed: 1, file: {} }));
    const copies = await link.page.copies("course-a");
    expect(copies.map(copy => [copy.where, copy.name, copy.title]).sort()).toEqual([["course", "course-DESKTOP-7QK.json", "Written on the other computer"], ["versions", `${day - 9}-DESKTOP-7QK.json`, "An older state"]]);
    // Listing the courses notices it too, so the person is told before they open the course.
    await link.store.list();
    expect((await link.page.unread()).some(note => note.part === "copy" && note.file.endsWith("course-DESKTOP-7QK.json"))).toBe(true);
    for (const copy of copies) await link.page.keepCopy("course-a", copy.where, copy.name);
    const versions = await link.store.listVersions("course-a");
    expect(versions.map(item => item.title).sort()).toEqual(["An older state", "Written on the other computer"]);
    expect(versions.every(item => Boolean(item.name))).toBe(true);
    expect(readdirSync(at).sort()).toEqual(["course.json", "someone else.json", "versions"]);
    expect(await link.page.copies("course-a")).toEqual([]);
    // The course itself is as it was.
    expect((await link.store.get("course-a"))!.title).toBe("Written on two computers");
  });

  it("is refused by any name that is not a copy beside that course", async () => {
    const root = folder(), link = joined(root);
    await addCourse(link.store, newCourse("A course"), "course-a", day);
    for (const name of ["course.json", "../course-b/course.json", "published.json", "nothing-there.json"]) await expect(link.page.keepCopy("course-a", "course", name)).rejects.toThrow(/Refused/);
  });
});

describe("a setting that could not be written", () => {
  it("is not taken as kept: what the application goes by stays what the file holds", async () => {
    const root = folder();
    let fail = true;
    const settings = settingsFile(root, filesWith({ rename: async (from, to) => { if (fail) throw failure("EIO"); await disk.rename(from, to); } }));
    await settings.load();
    await expect(settings.set({ coursesFolder: "/the/new/place" })).rejects.toMatchObject({ code: "EIO" });
    expect(settings.get().coursesFolder).toBeUndefined();
    fail = false;
    await settings.set({ zoom: 1.25 });
    expect(settings.get()).toEqual({ zoom: 1.25 });
    expect(JSON.parse(readFileSync(join(root, "settings.json"), "utf8"))).toEqual({ zoom: 1.25 });
  });
});
