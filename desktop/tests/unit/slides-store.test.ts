import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fileText, newCourse, openCourse } from "@/lib/slides/draft";
import type { SlideCourse } from "@/lib/slides/schema";
import { disk } from "../../main/atomic";
import { Refused } from "../../main/validate";
import { slideFolder, SLIDES } from "../../slides/main/slide-store";
import * as check from "../../slides/main/validate";
import { failure, filesWith, NO_WAITS, scratch } from "./help";

// Slide courses are kept as ordinary files in "Slide courses" in Slide Builder's own folder, by the same means as
// Course Builder keeps page courses: every file written whole and put in place in one step, each course changed in
// its own turn, a delete that can stop part-way and still lose nothing, and a file that cannot be read never taken
// for one that is not there.
const folder = scratch();
const day = Date.UTC(2026, 11, 22, 15);
const old = new Date(day - 3_600_000);

/** A slide course as the page hands it over: the course, its file's text, and that text as the main process checks it. */
const course = (title: string, change: (course: SlideCourse) => void = () => undefined) => {
  const made = newCourse(title);
  change(made);
  const text = fileText(made);
  return { id: made.id, course: made, text, checked: check.slideFile(text) };
};
/** The same course with something changed, as its text and as checked. */
const changed = (from: SlideCourse, change: (course: SlideCourse) => void) => {
  const next = structuredClone(from);
  change(next);
  const text = fileText(next);
  return { course: next, text, checked: check.slideFile(text) };
};
const open = (root: string, clock: () => number = () => day) => slideFolder(root, disk, NO_WAITS, clock);
const png = (words: string) => new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new TextEncoder().encode(words)]);
const nameOf = (bytes: Uint8Array, ending: string) => `${createHash("sha256").update(bytes).digest("hex")}.${ending}`;
/** Puts a file in a course's folder as the application keeps one: its bytes under their own SHA-256, then what it is. */
const keepFile = (root: string, id: string, bytes: Uint8Array, ending = "png") => {
  const name = nameOf(bytes, ending);
  mkdirSync(join(root, SLIDES, id, "files"), { recursive: true });
  mkdirSync(join(root, SLIDES, id, "about"), { recursive: true });
  writeFileSync(join(root, SLIDES, id, "files", name), bytes);
  writeFileSync(join(root, SLIDES, id, "about", `${name}.json`), JSON.stringify({ name: "Photo.png", kind: "picture", type: "image/png" }));
  return name;
};
const picture = (name: string, bytes: number) => (made: SlideCourse) => { made.media.push({ id: "pictureitem1", kind: "picture", src: `bucket:${name}`, type: "image/png", bytes, width: 4, height: 3, alt: "Two people at a table." }); };
const PRINT = expect.stringMatching(/^[a-f0-9]{64}$/);

describe("a slide course kept in Slide Builder's folder", () => {
  it("is one folder under Slide courses, named by its id; looking makes nothing, and opening the folder makes only Slide courses", async () => {
    const root = folder(), store = open(root);
    expect(await store.list()).toEqual({ courses: [], deleted: [] });
    expect(await store.open("abcd1234ef")).toBeNull();
    expect(readdirSync(root)).toEqual([]);
    expect(await store.recover()).toEqual({ swept: 0, removed: 0 });
    expect(readdirSync(root)).toEqual([SLIDES]);
    const first = course("Meeting a new colleague");
    expect(await store.start(first.checked)).toEqual({ started: true, course: { id: first.id, title: "Meeting a new colleague", slides: 1, changed: day, published: null }, print: PRINT });
    expect(readdirSync(join(root, SLIDES))).toEqual([first.id]);
    expect(readdirSync(join(root, SLIDES, first.id))).toEqual(["course.json"]);
    const record = JSON.parse(readFileSync(join(root, SLIDES, first.id, "course.json"), "utf8"));
    expect(Object.keys(record)).toEqual(["kind", "id", "title", "slides", "changed", "file"]);
    expect(record).toMatchObject({ kind: "slides", id: first.id, title: "Meeting a new colleague", slides: 1, changed: day, file: { format: "slide-course", version: 1, course: { id: first.id } } });
  });

  it("opens as the text it was kept as, byte for byte, with every letter of it", async () => {
    const store = open(folder());
    const first = course("Ünïcödé “quotes” & <tags> 😀");
    await store.start(first.checked);
    const opened = (await store.open(first.id))!;
    expect(opened.file).toBe(first.text);
    expect(opened.changed).toBe(day);
    const again = openCourse(opened.file);
    expect(again.ok && again.course).toEqual(first.course);
    // The print stands for the kept text: the same text gives the same one, another text another.
    expect(await open(folder()).start(first.checked)).toMatchObject({ print: opened.print });
    expect(await open(folder()).start(changed(first.course, made => { made.title = "Another title"; }).checked)).not.toMatchObject({ print: opened.print });
  });

  it("is listed with its title, its slides and when it last changed, the one changed last first", async () => {
    let now = day;
    const store = open(folder(), () => now);
    const first = course("First course"), second = course("Second course");
    const one = await store.start(first.checked);
    now = day + 1000;
    await store.start(second.checked);
    expect((await store.list()).courses.map(item => item.title)).toEqual(["Second course", "First course"]);
    now = day + 2000;
    const next = changed(first.course, made => { made.title = "First course, rewritten"; made.sections[0].slides.push({ ...structuredClone(made.sections[0].slides[0]), id: "secondslide1", number: made.nextNumber++, objects: [], readingOrder: [] }); });
    expect(await store.put(next.checked, one.started ? one.print : "", false)).toEqual({ kept: true, print: PRINT, changed: day + 2000 });
    expect((await store.list()).courses).toEqual([
      { id: first.id, title: "First course, rewritten", slides: 2, changed: day + 2000, published: null },
      { id: second.id, title: "Second course", slides: 1, changed: day + 1000, published: null },
    ]);
  });

  it("is never started over another course that has its id, kept or deleted or half there", async () => {
    const root = folder(), store = open(root);
    const first = course("Meeting a new colleague");
    await store.start(first.checked);
    const other = changed(first.course, made => { made.title = "Another course with the same id"; });
    expect(await store.start(other.checked)).toEqual({ started: false, why: "taken" });
    expect((await store.open(first.id))!.file).toBe(first.text);
    await store.remove(first.id, false);
    expect(await store.start(other.checked)).toEqual({ started: false, why: "taken" });
    // A folder that holds anything at all is somebody's: a course that cannot be read, or files left by a person.
    const second = course("Second course");
    mkdirSync(join(root, SLIDES, second.id));
    writeFileSync(join(root, SLIDES, second.id, "notes.txt"), "x");
    expect(await store.start(second.checked)).toEqual({ started: false, why: "taken" });
    expect(readdirSync(join(root, SLIDES, second.id))).toEqual(["notes.txt"]);
  });
});

describe("keeping a slide course", () => {
  it("replaces the kept course only when the page holds the copy that is kept now", async () => {
    let now = day;
    const root = folder(), store = open(root, () => now);
    const first = course("Meeting a new colleague");
    const started = await store.start(first.checked);
    if (!started.started) throw new Error("not started");
    now = day + 60_000;
    const mine = changed(first.course, made => { made.title = "Mine"; });
    const kept = await store.put(mine.checked, started.print, false);
    if (!kept.kept) throw new Error("not kept");
    expect(await store.open(first.id)).toEqual({ file: mine.text, print: kept.print, changed: day + 60_000 });
    // Keeping the same text again changes nothing but the time.
    now = day + 120_000;
    expect(await store.put(mine.checked, kept.print, false)).toEqual({ kept: true, print: kept.print, changed: day + 120_000 });
    // Work kept from somewhere else since: the page's copy is not the kept one any more.
    const theirs = changed(first.course, made => { made.title = "Theirs, from another computer"; });
    expect(await open(root, () => day + 180_000).put(theirs.checked, kept.print, false)).toMatchObject({ kept: true });
    const late = changed(mine.course, made => { made.title = "Mine, a little later"; });
    expect(await store.put(late.checked, kept.print, false)).toEqual({ kept: false, why: "newer" });
    expect((await store.open(first.id))!.file).toBe(theirs.text);
    // The person chooses: open that copy, or keep this one over it.
    now = day + 240_000;
    expect(await store.put(late.checked, kept.print, true)).toMatchObject({ kept: true, changed: day + 240_000 });
    expect((await store.open(first.id))!.file).toBe(late.text);
  });

  it("gives every keep a later time than the one before, whatever the clock says", async () => {
    let now = day;
    const store = open(folder(), () => now);
    const first = course("Meeting a new colleague");
    const started = await store.start(first.checked);
    now = day - 5000;
    const next = changed(first.course, made => { made.title = "Kept after the clock went back"; });
    expect(await store.put(next.checked, started.started ? started.print : "", false)).toMatchObject({ kept: true, changed: day + 1 });
  });

  it("answers that the course is gone, and makes nothing, once it is deleted or its folder is taken away", async () => {
    const root = folder(), store = open(root);
    const first = course("Meeting a new colleague"), second = course("Second course"), never = course("Never started");
    const one = await store.start(first.checked), two = await store.start(second.checked);
    if (!one.started || !two.started) throw new Error("not started");
    await store.remove(first.id, false);
    const late = changed(first.course, made => { made.title = "Late"; });
    expect(await store.put(late.checked, one.print, false)).toEqual({ kept: false, why: "gone" });
    expect(await store.put(late.checked, one.print, true)).toEqual({ kept: false, why: "gone" });
    rmSync(join(root, SLIDES, second.id), { recursive: true });
    expect(await store.put(second.checked, two.print, true)).toEqual({ kept: false, why: "gone" });
    expect(await store.put(never.checked, "0".repeat(64), true)).toEqual({ kept: false, why: "gone" });
    expect(readdirSync(join(root, SLIDES))).toEqual([first.id]);
    expect(await store.open(first.id)).toBeNull();
    expect(await store.open(second.id)).toBeNull();
  });

  it("leaves the last good copy in place when a keep fails, and says so by failing", async () => {
    const root = folder(), first = course("Meeting a new colleague");
    const started = await open(root).start(first.checked);
    if (!started.started) throw new Error("not started");
    const next = changed(first.course, made => { made.title = "A later title"; });
    for (const code of ["ENOSPC", "EIO", "EPERM"]) {
      const failing = slideFolder(root, filesWith({ rename: async () => { throw failure(code); } }), NO_WAITS, () => day + 1);
      await expect(failing.put(next.checked, started.print, false)).rejects.toMatchObject({ code });
      expect(readdirSync(join(root, SLIDES, first.id))).toEqual(["course.json"]);
      expect((await open(root).open(first.id))!.file).toBe(first.text);
    }
    // A course that cannot be read now is not taken for one that is gone, and is not replaced.
    const held = slideFolder(root, filesWith({ readFile: (async (path: string) => { if (String(path).endsWith("course.json")) throw failure("EBUSY"); return disk.readFile(path); }) as typeof disk.readFile }), NO_WAITS);
    await expect(held.put(next.checked, started.print, true)).rejects.toMatchObject({ code: "EBUSY" });
    await expect(held.open(first.id)).rejects.toMatchObject({ code: "EBUSY" });
    expect((await open(root).open(first.id))!.file).toBe(first.text);
  });

  it("does not replace a course file that is not whole unless the person chooses to keep theirs over it", async () => {
    const root = folder(), store = open(root), first = course("Meeting a new colleague");
    const started = await store.start(first.checked);
    if (!started.started) throw new Error("not started");
    const at = join(root, SLIDES, first.id, "course.json"), whole = readFileSync(at, "utf8");
    writeFileSync(at, whole.slice(0, whole.length / 2));
    expect(await store.open(first.id)).toBeNull();
    expect(await store.put(first.checked, started.print, false)).toEqual({ kept: false, why: "newer" });
    expect(readFileSync(at, "utf8")).toBe(whole.slice(0, whole.length / 2));
    expect(await store.put(first.checked, started.print, true)).toMatchObject({ kept: true });
    expect((await store.open(first.id))!.file).toBe(first.text);
  });
});

describe("deleting a slide course", () => {
  it("keeps everything it holds until it is restored: it leaves the list, and comes back as it was", async () => {
    let now = day;
    const root = folder(), store = open(root, () => now), first = course("Meeting a new colleague"), second = course("Second course");
    await store.start(first.checked);
    await store.start(second.checked);
    await store.keepVersion(first.id, { name: "Before review" });
    now = day + 5000;
    expect(await store.remove(first.id, false)).toBe(true);
    expect(await store.remove(first.id, false)).toBe(false);
    expect(await store.remove("abcd1234ef", false)).toBe(false);
    expect(await store.list()).toEqual({ courses: [{ id: second.id, title: "Second course", slides: 1, changed: day, published: null }], deleted: [{ id: first.id, title: "Meeting a new colleague", slides: 1, changed: day, published: null }] });
    expect(await store.open(first.id)).toBeNull();
    expect(readdirSync(join(root, SLIDES, first.id)).sort()).toEqual(["course.json", "versions"]);
    expect(await store.restore(second.id)).toBe(false);
    expect(await store.restore("abcd1234ef")).toBe(false);
    expect(await store.restore(first.id)).toBe(true);
    expect(await store.restore(first.id)).toBe(false);
    expect((await store.open(first.id))!.file).toBe(first.text);
    expect((await store.list()).deleted).toEqual([]);
    expect((await store.listVersions(first.id)).map(version => version.name)).toEqual(["Before review"]);
  });

  it("for good takes the whole folder away, and only that course's", async () => {
    const root = folder(), store = open(root), first = course("Meeting a new colleague"), second = course("Second course");
    await store.start(first.checked);
    await store.start(second.checked);
    await store.keepVersion(first.id, {});
    await store.remove(second.id, false);
    expect(await store.remove(first.id, true)).toBe(true);
    expect(await store.remove(first.id, true)).toBe(false);
    expect(readdirSync(join(root, SLIDES))).toEqual([second.id]);
    // A deleted course can be taken away for good too.
    expect(await store.remove(second.id, true)).toBe(true);
    expect(readdirSync(join(root, SLIDES))).toEqual([]);
    expect(await store.list()).toEqual({ courses: [], deleted: [] });
  });

  it("is still whole, and not marked, when it cannot be taken away; and is finished at the next start only once the course is gone", async () => {
    const root = folder(), first = course("Meeting a new colleague"), at = join(root, SLIDES, first.id);
    const store = open(root);
    await store.start(first.checked);
    await store.keepVersion(first.id, {});
    const held = slideFolder(root, filesWith({ unlink: async path => { if (String(path).endsWith("course.json")) throw failure("EPERM"); await disk.unlink(path); } }), NO_WAITS);
    await expect(held.remove(first.id, true)).rejects.toMatchObject({ code: "EPERM" });
    expect(readdirSync(at).sort()).toEqual(["course.json", "versions"]);
    expect(await open(root).recover()).toEqual({ swept: 0, removed: 0 });
    expect((await open(root).list()).courses.map(item => item.id)).toEqual([first.id]);
    // The course goes, and the rest of its folder cannot: the mark stays, and the next start finishes.
    const stuck = slideFolder(root, filesWith({ rm: async () => { throw failure("EBUSY"); } }), NO_WAITS);
    await expect(stuck.remove(first.id, true)).rejects.toMatchObject({ code: "EBUSY" });
    expect(readdirSync(at).sort()).toEqual(["removing", "versions"]);
    expect((await open(root).list()).courses).toEqual([]);
    expect(await open(root).recover()).toEqual({ swept: 0, removed: 1 });
    expect(existsSync(at)).toBe(false);
  });

  it("at the next start never takes away a whole course that carries a mark, or a folder holding anything that is not the application's", async () => {
    const root = folder(), store = open(root), first = course("Meeting a new colleague"), second = course("Second course");
    await store.start(first.checked);
    writeFileSync(join(root, SLIDES, first.id, "removing"), "This course is being deleted.\n");
    mkdirSync(join(root, SLIDES, second.id));
    writeFileSync(join(root, SLIDES, second.id, "removing"), "This course is being deleted.\n");
    writeFileSync(join(root, SLIDES, second.id, "chapter-1.docx"), "x");
    const thesis = join(root, SLIDES, "thesis notes");
    mkdirSync(thesis);
    writeFileSync(join(thesis, "removing"), "This course is being deleted.\n");
    expect(await open(root).recover()).toEqual({ swept: 0, removed: 0 });
    expect(readdirSync(join(root, SLIDES, first.id))).toEqual(["course.json"]);
    expect(readdirSync(join(root, SLIDES, second.id)).sort()).toEqual(["chapter-1.docx", "removing"]);
    expect(readdirSync(thesis)).toEqual(["removing"]);
  });

  it("clears away the writes a stopped run left unfinished, in every part of the folder, and nothing else", async () => {
    const root = folder(), store = open(root), first = course("Meeting a new colleague");
    await store.start(first.checked);
    await store.keepVersion(first.id, {});
    const at = join(root, SLIDES, first.id), out = join(root, "Published", "Meeting a new colleague");
    for (const part of [join(at, "published"), join(at, "files"), join(at, "about"), out]) mkdirSync(part, { recursive: true });
    const left = [join(root, "x.0123456789ab.tmp"), join(root, SLIDES, "x.0123456789ab.tmp"), join(at, "course.json.0123456789ab.tmp"), join(at, "versions", "1.json.0123456789ab.tmp"), join(at, "published", "1.json.0123456789ab.tmp"), join(at, "files", "adding.0123456789ab.tmp"), join(at, "about", "a.json.0123456789ab.tmp"), join(out, "meeting-web.zip.0123456789ab.tmp")];
    const theirs = [join(at, "notes.tmp"), join(at, "files", "recording.backup.tmp"), join(root, "Published", "x.0123456789ab.tmp")];
    for (const path of [...left, ...theirs]) { writeFileSync(path, "x"); utimesSync(path, old, old); }
    const young = join(at, "files", "adding.ba9876543210.tmp");
    writeFileSync(young, "x");
    expect(await open(root).recover(day)).toEqual({ swept: left.length, removed: 0 });
    for (const path of left) expect(existsSync(path), path).toBe(false);
    for (const path of [...theirs, young]) expect(existsSync(path), path).toBe(true);
    expect((await open(root).open(first.id))!.file).toBe(first.text);
  });
});

describe("a kept version of a slide course", () => {
  it("is the course as it was kept at that moment, under a name or for a reason, and stays as it is while the course changes", async () => {
    let now = day;
    const root = folder(), store = open(root, () => now), first = course("Meeting a new colleague");
    const started = await store.start(first.checked);
    if (!started.started) throw new Error("not started");
    expect(await store.keepVersion(first.id, { name: "Before review" })).toEqual({ time: day, title: "Meeting a new colleague", slides: 1, name: "Before review" });
    // Two versions kept in the same moment are two versions.
    expect(await store.keepVersion(first.id, { reason: "daily" })).toEqual({ time: day + 1, title: "Meeting a new colleague", slides: 1, reason: "daily" });
    now = day + 60_000;
    const next = changed(first.course, made => { made.title = "Rewritten"; });
    await store.put(next.checked, started.print, false);
    expect(await store.keepVersion(first.id, {})).toEqual({ time: day + 60_000, title: "Rewritten", slides: 1 });
    expect(await store.listVersions(first.id)).toEqual([
      { time: day + 60_000, title: "Rewritten", slides: 1 },
      { time: day + 1, title: "Meeting a new colleague", slides: 1, reason: "daily" },
      { time: day, title: "Meeting a new colleague", slides: 1, name: "Before review" },
    ]);
    expect(readdirSync(join(root, SLIDES, first.id, "versions")).sort()).toEqual([`${day}.json`, `${day + 1}.json`, `${day + 60_000}.json`]);
    expect(await store.getVersion(first.id, day)).toBe(first.text);
    expect(await store.getVersion(first.id, day + 60_000)).toBe(next.text);
    expect(await store.getVersion(first.id, day + 5)).toBeNull();
    await store.removeVersion(first.id, day + 1);
    await store.removeVersion(first.id, day + 1);
    expect((await store.listVersions(first.id)).map(version => version.time)).toEqual([day + 60_000, day]);
    expect((await store.open(first.id))!.file).toBe(next.text);
  });

  it("is kept only of a course that is kept here; one that cannot be read is left out, and left as it is", async () => {
    const root = folder(), store = open(root), first = course("Meeting a new colleague");
    expect(await store.keepVersion(first.id, {})).toBeNull();
    expect(await store.listVersions(first.id)).toEqual([]);
    expect(readdirSync(root)).toEqual([]);
    await store.start(first.checked);
    await store.keepVersion(first.id, { name: "One" });
    const versions = join(root, SLIDES, first.id, "versions");
    writeFileSync(join(versions, `${day + 7}.json`), "{ \"kind\": \"slides-version\", \"course\"");
    writeFileSync(join(versions, `${day + 8}.json`), JSON.stringify({ kind: "slides-version", course: "anothercourse1", time: day + 8, file: { format: "slide-course", version: 1, course: { id: "anothercourse1" } } }));
    writeFileSync(join(versions, "notes.json"), "{}");
    expect((await store.listVersions(first.id)).map(version => version.name)).toEqual(["One"]);
    expect(await store.getVersion(first.id, day + 7)).toBeNull();
    expect(await store.getVersion(first.id, day + 8)).toBeNull();
    expect(readdirSync(versions).length).toBe(4);
    await store.remove(first.id, false);
    expect(await store.keepVersion(first.id, {})).toBeNull();
  });
});

describe("a published version of a slide course", () => {
  it("is kept under the next number, which only goes up, with the course exactly as it was published", async () => {
    let now = day;
    const root = folder(), store = open(root, () => now), first = course("Meeting a new colleague");
    await store.start(first.checked);
    expect(await store.publishedList(first.id)).toEqual([]);
    expect(await store.publishedGet(first.id, 1)).toBeNull();
    expect(await store.publish(first.checked, 1)).toEqual({ published: true, version: { number: 1, time: day, title: "Meeting a new colleague", slug: "meeting-a-new-colleague", slides: 1 } });
    now = day + 60_000;
    const second = changed(first.course, made => { made.title = "Meeting a new colleague, second edition"; made.slug = "meeting-second"; });
    // A number that is not the next one is refused, and the next one is said.
    for (const number of [1, 3, 7]) expect(await store.publish(second.checked, number)).toEqual({ published: false, why: "number", next: 2 });
    expect(await store.publish(second.checked, 2)).toEqual({ published: true, version: { number: 2, time: day + 60_000, title: "Meeting a new colleague, second edition", slug: "meeting-second", slides: 1 } });
    expect(await store.publishedList(first.id)).toEqual([
      { number: 2, time: day + 60_000, title: "Meeting a new colleague, second edition", slug: "meeting-second", slides: 1 },
      { number: 1, time: day, title: "Meeting a new colleague", slug: "meeting-a-new-colleague", slides: 1 },
    ]);
    expect(await store.publishedGet(first.id, 1)).toBe(first.text);
    expect(await store.publishedGet(first.id, 2)).toBe(second.text);
    expect(await store.publishedGet(first.id, 3)).toBeNull();
    expect(readdirSync(join(root, SLIDES, first.id, "published")).sort()).toEqual(["1.json", "2.json"]);
    expect((await store.list()).courses[0].published).toBe(2);
    // A version never changes: publishing its number again is refused, and it is as it was.
    const before = readFileSync(join(root, SLIDES, first.id, "published", "1.json"), "utf8");
    expect(await store.publish(second.checked, 1)).toEqual({ published: false, why: "number", next: 3 });
    expect(readFileSync(join(root, SLIDES, first.id, "published", "1.json"), "utf8")).toBe(before);
    // The course itself is not changed by publishing.
    expect((await store.open(first.id))!.file).toBe(first.text);
  });

  it("takes each number once when publishes come at the same moment", async () => {
    const store = open(folder()), first = course("Meeting a new colleague");
    await store.start(first.checked);
    const answers = await Promise.all([store.publish(first.checked, 1), store.publish(first.checked, 1), store.publish(first.checked, 1)]);
    expect(answers.filter(answer => answer.published).length).toBe(1);
    expect(answers.filter(answer => !answer.published)).toEqual([{ published: false, why: "number", next: 2 }, { published: false, why: "number", next: 2 }]);
    expect((await store.publishedList(first.id)).map(version => version.number)).toEqual([1]);
  });

  it("never takes a number below one that was used, even when an earlier version's file has gone or cannot be read", async () => {
    const root = folder(), store = open(root), first = course("Meeting a new colleague");
    await store.start(first.checked);
    for (const number of [1, 2, 3]) await store.publish(first.checked, number);
    const published = join(root, SLIDES, first.id, "published");
    rmSync(join(published, "2.json"));
    writeFileSync(join(published, "3.json"), "{ cut short");
    expect((await store.publishedList(first.id)).map(version => version.number)).toEqual([1]);
    expect(await store.publish(first.checked, 2)).toEqual({ published: false, why: "number", next: 4 });
    expect(await store.publish(first.checked, 4)).toMatchObject({ published: true });
    expect(readFileSync(join(published, "3.json"), "utf8")).toBe("{ cut short");
  });

  it("is kept only of a course that is kept here, and stays with a course that is deleted and restored", async () => {
    const root = folder(), store = open(root), first = course("Meeting a new colleague");
    expect(await store.publish(first.checked, 1)).toEqual({ published: false, why: "gone" });
    expect(readdirSync(root)).toEqual([]);
    await store.start(first.checked);
    await store.publish(first.checked, 1);
    await store.remove(first.id, false);
    expect(await store.publish(first.checked, 2)).toEqual({ published: false, why: "gone" });
    expect((await store.list()).deleted[0].published).toBe(1);
    await store.restore(first.id);
    expect(await store.publish(first.checked, 2)).toMatchObject({ published: true });
  });
});

describe("the folder a slide course is published into", () => {
  it("is named from its title under Published, is the same one next time, and is never another course's", async () => {
    const root = folder(), store = open(root), first = course("Meeting: a new colleague?"), second = course("meeting  a new colleague");
    await store.start(first.checked);
    await store.start(second.checked);
    const one = await store.publishFolder(first.id, "Meeting: a new colleague?");
    expect(one).toBe(join(root, "Published", "Meeting a new colleague"));
    expect(await store.publishFolder(first.id, "Meeting: a new colleague?")).toBe(one);
    expect(await store.publishFolder(second.id, "meeting  a new colleague")).toBe(join(root, "Published", "meeting a new colleague (2)"));
    expect(readdirSync(join(root, "Published")).sort()).toEqual(["Meeting a new colleague", "meeting a new colleague (2)"]);
    expect(JSON.parse(readFileSync(join(root, SLIDES, first.id, "published.json"), "utf8"))).toEqual({ folder: "Meeting a new colleague" });
  });
});

describe("a copy of a slide course", () => {
  it("starts with the files of the course it was made from that it names, each checked against its name", async () => {
    const root = folder(), store = open(root);
    const used = png("the photograph the course shows"), unused = png("a photograph nothing names");
    const source = course("Meeting a new colleague", picture(nameOf(used, "png"), used.length));
    await store.start(source.checked);
    const name = keepFile(root, source.id, used);
    keepFile(root, source.id, unused);
    const copy = changed(source.course, made => { made.id = "copyofcourse1"; made.title = "Copy of Meeting a new colleague"; });
    expect(await store.start(copy.checked, source.id)).toMatchObject({ started: true, course: { id: "copyofcourse1", title: "Copy of Meeting a new colleague" } });
    const at = join(root, SLIDES, "copyofcourse1");
    expect(readdirSync(at).sort()).toEqual(["about", "course.json", "files"]);
    expect(readdirSync(join(at, "files"))).toEqual([name]);
    expect(readdirSync(join(at, "about"))).toEqual([`${name}.json`]);
    expect([...readFileSync(join(at, "files", name))]).toEqual([...used]);
    expect(readFileSync(join(at, "about", `${name}.json`), "utf8")).toBe(readFileSync(join(root, SLIDES, source.id, "about", `${name}.json`), "utf8"));
    // The course it was made from is as it was.
    expect(readdirSync(join(root, SLIDES, source.id, "files")).length).toBe(2);
    expect((await store.open(source.id))!.file).toBe(source.text);
  });

  it("is not started from a course that is not kept here", async () => {
    const root = folder(), store = open(root), source = course("Meeting a new colleague"), copy = course("Copy");
    await expect(store.start(copy.checked, source.id)).rejects.toBeInstanceOf(Refused);
    await store.start(source.checked);
    await store.remove(source.id, false);
    await expect(store.start(copy.checked, source.id)).rejects.toBeInstanceOf(Refused);
    expect(readdirSync(join(root, SLIDES))).toEqual([source.id]);
  });

  it("leaves nothing listed, and nothing behind, when a file cannot be copied or is not the file its name says", async () => {
    const root = folder(), store = open(root);
    const used = png("the photograph the course shows");
    const source = course("Meeting a new colleague", picture(nameOf(used, "png"), used.length));
    await store.start(source.checked);
    const name = keepFile(root, source.id, used);
    const copy = changed(source.course, made => { made.id = "copyofcourse1"; });
    const failing = slideFolder(root, filesWith({ copyFile: async () => { throw failure("ENOSPC"); } }), NO_WAITS);
    await expect(failing.start(copy.checked, source.id)).rejects.toMatchObject({ code: "ENOSPC" });
    expect(readdirSync(join(root, SLIDES))).toEqual([source.id]);
    // The file in the course it is made from was changed on the disk: it is no longer the file its name says.
    writeFileSync(join(root, SLIDES, source.id, "files", name), png("something else"));
    await expect(store.start(copy.checked, source.id)).rejects.toBeInstanceOf(Refused);
    expect(readdirSync(join(root, SLIDES))).toEqual([source.id]);
    expect((await store.list()).courses.map(item => item.id)).toEqual([source.id]);
  });

  it("that stopped part-way is not listed, and is cleared away at the next start", async () => {
    const root = folder(), store = open(root);
    const used = png("the photograph the course shows");
    const source = course("Meeting a new colleague", picture(nameOf(used, "png"), used.length));
    await store.start(source.checked);
    const name = keepFile(root, source.id, used);
    // What a copy leaves when the application stops in the middle of it: the mark, and some of the files.
    const at = join(root, SLIDES, "copyofcourse1");
    mkdirSync(join(at, "files"), { recursive: true });
    writeFileSync(join(at, "removing"), "This course is being deleted.\n");
    writeFileSync(join(at, "files", name), used.subarray(0, 9));
    expect((await open(root).list()).courses.map(item => item.id)).toEqual([source.id]);
    expect(await open(root).recover()).toEqual({ swept: 0, removed: 1 });
    expect(readdirSync(join(root, SLIDES))).toEqual([source.id]);
  });
});

describe("a slide course that cannot be read", () => {
  it("does not hide the ones that can, is named with the reason, and is left exactly as it is", async () => {
    const root = folder(), store = open(root), good = course("A course that can be read"), cut = course("Cut short"), held = course("Held by another program");
    for (const made of [good, cut, held]) await store.start(made.checked);
    const at = (id: string) => join(root, SLIDES, id, "course.json");
    const whole = readFileSync(at(cut.id), "utf8");
    writeFileSync(at(cut.id), whole.slice(0, 200));
    const busy = slideFolder(root, filesWith({ readFile: (async (path: string) => { if (String(path) === at(held.id)) throw failure("EBUSY"); return disk.readFile(path); }) as typeof disk.readFile }), NO_WAITS);
    expect((await busy.list()).courses.map(item => item.title)).toEqual(["A course that can be read"]);
    expect((await busy.unread()).sort((a, b) => a.why.localeCompare(b.why))).toEqual([
      { course: cut.id, part: "course", file: at(cut.id), why: "broken" },
      { course: held.id, part: "course", file: at(held.id), why: "held" },
    ]);
    expect(readFileSync(at(cut.id), "utf8")).toBe(whole.slice(0, 200));
    // Once it can be read again it is listed again, and nothing is reported.
    writeFileSync(at(cut.id), whole);
    expect((await store.list()).courses.length).toBe(3);
    expect(await store.unread()).toEqual([]);
  });

  it("is never a page course, or another course's record, put in its folder by hand", async () => {
    const root = folder(), store = open(root), first = course("Meeting a new colleague");
    await store.start(first.checked);
    const stray = (id: string, record: unknown) => { mkdirSync(join(root, SLIDES, id), { recursive: true }); writeFileSync(join(root, SLIDES, id, "course.json"), JSON.stringify(record)); };
    stray("pagecourse01", { id: "pagecourse01", title: "A page course", lessons: 1, blocks: 0, changed: day, fingerprint: "f", file: { course: { title: "A page course" } } });
    stray("othersrecord", JSON.parse(readFileSync(join(root, SLIDES, first.id, "course.json"), "utf8")));
    stray("nokindrecord", { id: "nokindrecord", changed: day, file: { format: "slide-course", version: 1, course: { id: "nokindrecord", title: "T" } } });
    mkdirSync(join(root, SLIDES, "Not A Course"));
    writeFileSync(join(root, SLIDES, "Not A Course", "course.json"), "{}");
    mkdirSync(join(root, SLIDES, "emptyfolder1"));
    expect((await store.list()).courses.map(item => item.id)).toEqual([first.id]);
    expect((await store.unread()).map(item => [item.course, item.why]).sort()).toEqual([["nokindrecord", "broken"], ["othersrecord", "broken"], ["pagecourse01", "broken"]]);
    for (const id of ["pagecourse01", "othersrecord", "nokindrecord"]) expect(await store.open(id)).toBeNull();
  });

  it("is an error, never an empty list, when the folder of slide courses itself cannot be read", async () => {
    const root = folder();
    await open(root).start(course("Meeting a new colleague").checked);
    const closed = slideFolder(root, filesWith({ readdir: (async () => { throw failure("EACCES"); }) as unknown as typeof disk.readdir }), NO_WAITS);
    await expect(closed.list()).rejects.toMatchObject({ code: "EACCES" });
  });
});

describe("many calls on slide courses at once", () => {
  it("leave every course, version and published version where it belongs", async () => {
    let now = day;
    const store = open(folder(), () => now++), first = course("First course"), second = course("Second course");
    const [one, two] = await Promise.all([store.start(first.checked), store.start(second.checked)]);
    if (!one.started || !two.started) throw new Error("not started");
    const next = changed(first.course, made => { made.title = "First course, rewritten"; });
    const answers = await Promise.all([
      store.keepVersion(first.id, { name: "One" }), store.put(next.checked, one.print, false), store.keepVersion(first.id, { name: "Two" }), store.publish(next.checked, 1),
      store.list(), store.keepVersion(second.id, { name: "Three" }), store.publish(second.checked, 1), store.listVersions(first.id),
    ]);
    expect(answers[1]).toMatchObject({ kept: true });
    expect((await store.listVersions(first.id)).map(version => [version.name, version.title])).toEqual([["Two", "First course, rewritten"], ["One", "First course"]]);
    expect((await store.listVersions(second.id)).map(version => version.name)).toEqual(["Three"]);
    expect((await store.open(first.id))!.file).toBe(next.text);
    expect((await store.list()).courses.map(item => [item.title, item.published])).toEqual([["First course, rewritten", 1], ["Second course", 1]]);
  });
});
