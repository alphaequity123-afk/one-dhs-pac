import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fileText, newCourse } from "@/lib/slides/draft";
import type { Added } from "@/lib/slides/host";
import type { SlideCourse } from "@/lib/slides/schema";
import * as courseBuilder from "../../shared/bridge";
import { SLIDES } from "../../slides/main/slide-store";
import { CALLS, CHANNEL, CHUNK, EVENTS, FOLDER_NAME, GLOBAL, SCHEME, SLIDE_FILE, SLIDE_KEPT, slideFileOf, slideKeptAddress, type SlideAdded } from "../../slides/shared/bridge";
import { heldOnce, scratch } from "./help";
import { joined, saidBy } from "./slides-joined";

// Slide Builder's own bridge (slides/shared/bridge.ts). The page names a slide course by its id and a file by its
// name in the course, and nothing else: the main process checks every value before it touches the disk.
const folder = scratch();
const SLIDE_CALLS = [
  "slideList", "slideUnread", "slideStart", "slideOpenFile", "slideRemove", "slideRestore", "slideOpen", "slidePut", "slideAsideGet", "slideAsidePut", "slideAsideClear",
  "slideKeepVersion", "slideListVersions", "slideGetVersion", "slideRemoveVersion", "slidePublishedList", "slidePublishedGet", "slidePublish",
  "slidePublishNow", "slideSavePackage", "slideSaveCourseFile",
  "slideAddChosen", "slideAddBegin", "slideAddChunk", "slideAddEnd", "slideAddCancel", "slideFiles", "slideFileRemove", "slideCaptions", "slideChooseSave", "slideChoosePublish",
] as const;
const FOLDER_CALLS = ["writeBegin", "writeChunk", "writeEnd", "writeCancel", "where", "opened", "room", "trouble", "startEmpty", "useUsual", "useLast", "openFolder", "planMove", "move", "about", "closeReady", "closeHeld"] as const;
const sha = "5a1e0c2d".repeat(8);
const NOT_UNDERSTOOD = "Slide Builder did not understand that request.";
/** Values that are not the id of a slide course: paths, names Windows keeps, other programs' ids, and things that are not words. */
const NOT_IDS = ["", "a", "abc", "../abcd1234ef", "abcd1234ef/..", "abcd1234/ef", "abcd1234\\ef", "ABCD1234EF", "1bcd1234ef", "abcd-1234-ef", "abcd1234ef ", "abcd1234ef\u0000", "a".repeat(17), "C:\\Users", "/etc/passwd", 5, null, undefined, {}, ["abcd1234ef"], true];
const png = (width = 4, height = 3) => { const bytes = Buffer.alloc(64, 7); bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]); bytes.writeUInt32BE(width, 16); bytes.writeUInt32BE(height, 20); return new Uint8Array(bytes); };
const course = (title: string, change: (course: SlideCourse) => void = () => undefined) => { const made = newCourse(title); change(made); return { id: made.id, course: made, text: fileText(made) }; };
const changed = (from: SlideCourse, change: (course: SlideCourse) => void) => { const next = structuredClone(from); change(next); return fileText(next); };
const said = (call: Promise<unknown>) => call.then(() => "it was not refused", saidBy);

// What the bridge answers for an added file is what the slide builder's host gives its screens, with nothing to change.
const fits = <Wide>() => <Narrow extends Wide>(value?: Narrow) => value;
fits<Added>()<SlideAdded>();

describe("Slide Builder's calls", () => {
  it("are the slide calls and the calls for its own courses folder, each answered by the main process", () => {
    const { main } = joined(folder());
    expect([...CALLS].sort()).toEqual([...SLIDE_CALLS, ...FOLDER_CALLS].sort());
    expect(new Set(CALLS).size).toBe(CALLS.length);
    expect(Object.keys(main.calls).sort()).toEqual([...CALLS].sort());
    for (const name of CALLS) expect(typeof main.calls[name], name).toBe("function");
  });

  it("are its own: no call for a page course, and a channel, a name on the page and an address that are not Course Builder's", () => {
    for (const name of ["list", "get", "put", "remove", "putVersion", "putFile", "listFiles", "chooseSave", "choosePublish", "publishedId", "asidePut", "asideList"]) expect(CALLS as readonly string[], name).not.toContain(name);
    expect([SCHEME, CHANNEL, EVENTS, GLOBAL, FOLDER_NAME]).toEqual(["slide-builder", "slide-builder", "slide-builder:event", "slideBuilderDesktop", "Slide Builder"]);
    expect(CHANNEL).not.toBe(courseBuilder.CHANNEL);
    expect(EVENTS).not.toBe(courseBuilder.EVENTS);
    expect(GLOBAL).not.toBe(courseBuilder.GLOBAL);
    expect(CHUNK).toBe(courseBuilder.CHUNK);
  });

  it("take a slide course's id and nothing else for one: anything else is refused in Slide Builder's own words, and nothing is made", async () => {
    const root = folder(), { page } = joined(root), first = course("Meeting a new colleague");
    await page.slideStart(first.text);
    const p = page as unknown as Record<string, (...values: unknown[]) => Promise<unknown>>;
    const withId: [string, (id: unknown) => unknown[]][] = [
      ["slideRemove", id => [id]], ["slideRestore", id => [id]], ["slideOpen", id => [id]], ["slidePut", id => [id, first.text, sha]], ["slideAsideGet", id => [id]], ["slideAsidePut", id => [id, first.text, sha]],
      ["slideAsideClear", id => [id]], ["slideKeepVersion", id => [id]], ["slideListVersions", id => [id]], ["slideGetVersion", id => [id, 5]], ["slideRemoveVersion", id => [id, 5]], ["slidePublishedList", id => [id]],
      ["slidePublishedGet", id => [id, 1]], ["slidePublish", id => [id, 1, first.text]], ["slidePublishNow", id => [id, sha]], ["slideSavePackage", id => [id, 1, "web"]], ["slideSaveCourseFile", id => [id, sha]], ["slideAddChosen", id => [id]], ["slideAddBegin", id => [id, "Photo.png", 64]], ["slideFiles", id => [id]],
      ["slideFileRemove", id => [id, `${sha}.png`]], ["slideCaptions", id => [id, `${sha}.vtt`]], ["slideStart", id => [first.text, id === undefined ? "" : id]], ["slideChoosePublish", id => [{ id, title: "T" }, false]],
    ];
    for (const [name, args] of withId) for (const id of NOT_IDS) expect(await said(p[name](...args(id))), `${name} ${JSON.stringify(id)}`).toBe(NOT_UNDERSTOOD);
    // Every other value is checked too: a print, a number, a time, a file's name, a flag, the kinds wanted, a name to save under.
    const wrong: [string, unknown[]][] = [
      ["slidePut", [first.id, first.text, "not a print"]], ["slidePut", [first.id, first.text, sha, "yes"]], ["slidePut", [first.id, 5, sha]], ["slideRemove", [first.id, "for good"]],
      ["slideGetVersion", [first.id, "5"]], ["slideGetVersion", [first.id, -1]], ["slidePublishedGet", [first.id, 0]], ["slidePublishedGet", [first.id, 1.5]], ["slidePublish", [first.id, "1", first.text]],
      ["slideKeepVersion", [first.id, { name: 5 }]], ["slideKeepVersion", [first.id, { reason: "because" }]], ["slideKeepVersion", [first.id, { name: "x", path: "/tmp" }]],
      ["slideAddBegin", [first.id, "../Photo.png", 64]], ["slideAddBegin", [first.id, "C:\\Photo.png", 64]], ["slideAddBegin", [first.id, "Photo.png", -1]], ["slideAddBegin", [first.id, "Photo.png", 64, ["video"]]], ["slideAddChosen", [first.id, "picture"]],
      ["slideAddChunk", ["not a writer", new Uint8Array(4)]], ["slideAddEnd", [5]], ["slideFileRemove", [first.id, "../course.json"]], ["slideFileRemove", [first.id, "course.json"]], ["slideCaptions", [first.id, `../${sha}.vtt`]],
      ["slidePublishNow", [first.id]], ["slidePublishNow", [first.id, "not a print"]], ["slidePublishNow", [first.id, 5]], ["slideSaveCourseFile", [first.id]], ["slideSaveCourseFile", [first.id, "C:\\mine.zip"]],
      ["slideSavePackage", [first.id, 0, "web"]], ["slideSavePackage", [first.id, "1", "web"]], ["slideSavePackage", [first.id, 1, "scorm"]], ["slideSavePackage", [first.id, 1]], ["slideSavePackage", [first.id, 1, "../web"]],
      ["slideOpenFile", ["not a token"]], ["slideOpenFile", ["C:\\meeting.slide-course.zip"]], ["slideOpenFile", ["../meeting.slide-course.zip"]], ["slideOpenFile", [5]], ["slideOpenFile", [null]],
      ["slideChooseSave", ["../meeting.slides.json"]], ["slideChooseSave", ["meeting.exe"]], ["slideChooseSave", ["C:\\meeting-web.zip"]], ["slideChooseSave", ["con.vtt"]], ["slideChoosePublish", [{ id: first.id, title: "T", path: "/tmp" }, false]],
      ["writeBegin", ["/tmp/somewhere"]], ["writeChunk", ["../x", new Uint8Array(4)]], ["openFolder", ["/tmp"]], ["move", ["/tmp", "move"]],
    ];
    for (const [name, args] of wrong) expect(await said(p[name](...args)), `${name} ${JSON.stringify(args.slice(1))}`).toBe(NOT_UNDERSTOOD);
    expect(readdirSync(root)).toEqual([SLIDES]);
    expect(readdirSync(join(root, SLIDES))).toEqual([first.id]);
    expect(readdirSync(join(root, SLIDES, first.id))).toEqual(["course.json"]);
    expect(existsSync(`${root}-own-data`)).toBe(false);
  });
});

describe("a slide course over the bridge", () => {
  it("is started, opened, kept, deleted and restored as its file's text, and listed by what the file says", async () => {
    const root = folder(), { page } = joined(root), first = course("Meeting a new colleague");
    expect(await page.slideList()).toEqual({ courses: [], deleted: [] });
    const started = await page.slideStart(first.text);
    if (!started.started) throw new Error("not started");
    expect(started.course).toMatchObject({ id: first.id, title: "Meeting a new colleague", slides: 1, published: null });
    expect(await page.slideStart(first.text)).toEqual({ started: false, why: "taken" });
    expect(await page.slideOpen(first.id)).toEqual({ file: first.text, print: started.print, changed: started.course.changed });
    const next = changed(first.course, made => { made.title = "Meeting a new colleague, rewritten"; });
    const kept = await page.slidePut(first.id, next, started.print);
    if (!kept.kept) throw new Error("not kept");
    expect((await page.slideList()).courses.map(item => item.title)).toEqual(["Meeting a new colleague, rewritten"]);
    // The copy the page holds is no longer the kept one.
    expect(await page.slidePut(first.id, first.text, started.print)).toEqual({ kept: false, why: "newer" });
    expect(await page.slidePut(first.id, first.text, started.print, true)).toMatchObject({ kept: true });
    expect(await page.slideKeepVersion(first.id, { name: "Before review" })).toMatchObject({ title: "Meeting a new colleague", name: "Before review" });
    const [version] = await page.slideListVersions(first.id);
    expect(await page.slideGetVersion(first.id, version.time)).toBe(first.text);
    expect(await page.slidePublish(first.id, 1, first.text)).toMatchObject({ published: true, version: { number: 1 } });
    expect(await page.slidePublish(first.id, 1, first.text)).toEqual({ published: false, why: "number", next: 2 });
    expect((await page.slidePublishedList(first.id)).map(item => item.number)).toEqual([1]);
    expect(await page.slidePublishedGet(first.id, 1)).toBe(first.text);
    expect(await page.slideRemove(first.id)).toBe(true);
    expect(await page.slideOpen(first.id)).toBeNull();
    expect((await page.slideList()).deleted.map(item => item.id)).toEqual([first.id]);
    expect(await page.slideRestore(first.id)).toBe(true);
    await page.slideRemoveVersion(first.id, version.time);
    expect(await page.slideRemove(first.id, true)).toBe(true);
    expect(await page.slideList()).toEqual({ courses: [], deleted: [] });
  });

  it("is not kept from text that is not its own course file: the answer says why in a sentence, and the kept course is as it was", async () => {
    const { page } = joined(folder()), first = course("Meeting a new colleague"), other = course("Another course");
    const started = await page.slideStart(first.text);
    if (!started.started) throw new Error("not started");
    const refused = (problem: string) => ({ kept: false, why: "refused", problem });
    expect(await page.slidePut(first.id, other.text, started.print)).toEqual(refused("This file is another course's, so it was not kept as this one."));
    for (const text of ["", "not a file", "[]", "{}", JSON.stringify({ format: "course-builder", version: 1, course: { id: first.id, title: "T" } }), JSON.stringify({ format: "slide-course", version: 1, course: { id: first.id, title: "T" }, more: true })]) {
      expect(await page.slidePut(first.id, text, started.print), text).toEqual(refused("This is not a slide course file, so it was not kept."));
      expect(await said(page.slideStart(text)), text).toBe("This is not a slide course file, so it was not kept.");
    }
    expect(await said(page.slidePublish(first.id, 1, other.text))).toBe("This file is another course's, so it was not kept as this one.");
    expect((await page.slideOpen(first.id))!.file).toBe(first.text);
    expect(await page.slidePublishedList(first.id)).toEqual([]);
  });

  it("that cannot be read is named with why, in words; the others are listed", async () => {
    const root = folder(), { page } = joined(root), first = course("Meeting a new colleague"), second = course("Second course");
    await page.slideStart(first.text);
    await page.slideStart(second.text);
    const at = join(root, SLIDES, first.id, "course.json");
    writeFileSync(at, readFileSync(at, "utf8").slice(0, 100));
    expect((await page.slideList()).courses.map(item => item.id)).toEqual([second.id]);
    expect(await page.slideUnread()).toEqual([{ part: "course", file: at, why: expect.stringContaining("Slide Builder has left it exactly as it is.") }]);
  });
});

describe("changes that are not kept yet", () => {
  it("are put aside in Slide Builder's own data, and given back only while the kept course is the one they were made on", async () => {
    const root = folder(), { page } = joined(root), first = course("Meeting a new colleague");
    const started = await page.slideStart(first.text);
    if (!started.started) throw new Error("not started");
    expect(await page.slideAsideGet(first.id)).toBeNull();
    const mine = changed(first.course, made => { made.title = "Not kept yet"; });
    await page.slideAsidePut(first.id, mine, started.print);
    expect(readdirSync(`${root}-own-data`)).toEqual([`${first.id}.slides.json`]);
    expect(readdirSync(join(root, SLIDES, first.id))).toEqual(["course.json"]);
    expect(await page.slideAsideGet(first.id)).toBe(mine);
    // Another course's file is never put aside as this one.
    expect(await said(page.slideAsidePut(first.id, course("Another").text, started.print))).toBe("This file is another course's, so it was not kept as this one.");
    // The kept course changes: the copy was made on an older one, and is not given back.
    const kept = await page.slidePut(first.id, changed(first.course, made => { made.title = "Kept from elsewhere"; }), started.print);
    expect(kept.kept).toBe(true);
    expect(await page.slideAsideGet(first.id)).toBeNull();
    await page.slideAsidePut(first.id, mine, kept.kept ? kept.print : "");
    expect(await page.slideAsideGet(first.id)).toBe(mine);
    // A file there that is not a copy the program put aside is given to nobody.
    writeFileSync(join(`${root}-own-data`, `${first.id}.slides.json`), JSON.stringify({ kind: "slides", id: "anothercourse1", against: kept.kept ? kept.print : "", text: mine }));
    expect(await page.slideAsideGet(first.id)).toBeNull();
    await page.slideAsideClear(first.id);
    await page.slideAsideClear(first.id);
    expect(readdirSync(`${root}-own-data`)).toEqual([]);
  });

  // The page hands over a copy at every change, takes it away once the course is kept, and waits for neither.
  it("are put aside and taken away in the order they were asked for, on a disk that keeps the first of them waiting", async () => {
    const root = folder(), slow = heldOnce(".slides.json"), { page } = joined(root, { fs: slow.fs }), first = course("Meeting a new colleague");
    const started = await page.slideStart(first.text);
    if (!started.started) throw new Error("not started");
    const [one, two, three] = ["One", "Two", "Three"].map(title => changed(first.course, made => { made.title = title; }));
    /** Puts a copy aside that has to wait for its place, and asks for more while it waits. */
    const meanwhile = async <Result>(text: string, more: () => Promise<Result>) => {
      const waits = slow.hold(), put = page.slideAsidePut(first.id, text, started.print);
      await waits;
      const [found] = await Promise.all([more(), put]);
      return found;
    };
    // The course is kept while its copy is on the way: the copy goes, and does not come back.
    await meanwhile(one, () => page.slideAsideClear(first.id));
    expect(readdirSync(`${root}-own-data`)).toEqual([]);
    // Of later copies the last one stays, and a copy that is asked for while one is on its way is that one.
    await meanwhile(one, () => Promise.all([two, three].map(text => page.slideAsidePut(first.id, text, started.print))));
    expect(await page.slideAsideGet(first.id)).toBe(three);
    expect(await meanwhile(two, () => page.slideAsideGet(first.id))).toBe(two);
  });
});

describe("a slide course's files over the bridge", () => {
  it("come from the page in parts, or from the place the person chose; are read back at the program's address; and go only when nothing names them", async () => {
    const root = folder(), from = folder(), at = joined(root), { page } = at, bytes = png(640, 480), name = `${createHash("sha256").update(bytes).digest("hex")}.png`;
    const first = course("Meeting a new colleague");
    const started = await page.slideStart(first.text);
    if (!started.started) throw new Error("not started");
    const writer = await page.slideAddBegin(first.id, "Photo.png", bytes.length, ["picture"]);
    expect(await page.slideAddChunk(writer, bytes.subarray(0, 40))).toBe(true);
    expect(await page.slideAddChunk(writer, bytes.subarray(40))).toBe(true);
    const item = { src: `bucket:${name}`, kind: "picture", type: "image/png", bytes: bytes.length, width: 640, height: 480, title: "Photo.png" };
    expect(await page.slideAddEnd(writer)).toEqual({ ok: true, item });
    // A writer is used once.
    expect(await said(page.slideAddEnd(writer))).toBe(NOT_UNDERSTOOD);
    expect(await said(page.slideAddChunk(writer, bytes))).toBe(NOT_UNDERSTOOD);
    expect(await page.slideFiles(first.id)).toEqual([item]);
    expect(slideFileOf(item.src)).toBe(name);
    const read = await at.ask(slideKeptAddress(first.id, name), { range: "bytes=1-3" });
    expect([read.status, read.headers.get("content-type"), Buffer.from(await read.arrayBuffer()).toString("latin1")]).toEqual([206, "image/png", "PNG"]);
    // The Open window: nothing chosen, then a file chosen. The page never learns where it was.
    expect(await page.slideAddChosen(first.id, ["document"])).toEqual({ ok: false, why: "canceled" });
    writeFileSync(join(from, "Visit notes.pdf"), "%PDF-1.7\nnotes\n");
    at.answers.open = join(from, "Visit notes.pdf");
    const added = await page.slideAddChosen(first.id);
    expect(added).toMatchObject({ ok: true, item: { kind: "document", type: "application/pdf", title: "Visit notes" } });
    expect(JSON.stringify(added)).not.toContain(from);
    expect(at.asked).toEqual(["open document", "open picture audio captions document"]);
    // A file that is refused: the page is told in a sentence, and may send no more of it.
    const refused = await page.slideAddBegin(first.id, "Program.png", 9000);
    expect(await page.slideAddChunk(refused, new Uint8Array(5000).fill(65))).toBe(false);
    expect(await page.slideAddEnd(refused)).toMatchObject({ ok: false, why: "refused", problems: [expect.stringContaining("do not match a type")] });
    const stopped = await page.slideAddBegin(first.id, "Photo.png", bytes.length);
    await page.slideAddChunk(stopped, bytes.subarray(0, 10));
    await page.slideAddCancel(stopped);
    expect(readdirSync(join(root, SLIDES, first.id, "files")).length).toBe(2);
    // Taking away: not while the copy put aside names it; then it goes.
    const names = changed(first.course, made => { made.media.push({ id: "pictureitem1", kind: "picture", src: item.src, type: "image/png", bytes: bytes.length, width: 640, height: 480, alt: "Two people at a table." }); });
    await page.slideAsidePut(first.id, names, started.print);
    expect(await page.slideFileRemove(first.id, name)).toBe(false);
    await page.slideAsideClear(first.id);
    expect(await page.slideFileRemove(first.id, name)).toBe(true);
    expect((await page.slideFiles(first.id)).map(file => file.kind)).toEqual(["document"]);
    expect((await at.ask(slideKeptAddress(first.id, name))).status).toBe(404);
  });

  it("are read only from inside their own course's folder: a link that leads out of it gives nothing", async () => {
    const root = folder(), outside = folder(), at = joined(root), { page } = at, first = course("Meeting a new colleague"), second = course("Second course");
    await page.slideStart(first.text);
    await page.slideStart(second.text);
    const secret = `${"c3".repeat(32)}.vtt`, files = join(root, SLIDES, first.id, "files");
    mkdirSync(files, { recursive: true });
    writeFileSync(join(outside, "secret.vtt"), "WEBVTT\n\nnot a file of this course\n");
    symlinkSync(join(outside, "secret.vtt"), join(files, secret));
    expect((await at.ask(slideKeptAddress(first.id, secret))).status).toBe(404);
    expect(await page.slideCaptions(first.id, secret)).toBeNull();
    // Another course's file is not this course's, though both are in the courses folder.
    mkdirSync(join(root, SLIDES, second.id, "files"), { recursive: true });
    writeFileSync(join(root, SLIDES, second.id, "files", secret), "WEBVTT\n\nthe second course's captions\n");
    symlinkSync(join(root, SLIDES, second.id, "files", secret), join(files, `${"d4".repeat(32)}.vtt`));
    expect((await at.ask(slideKeptAddress(first.id, `${"d4".repeat(32)}.vtt`))).status).toBe(404);
    expect((await at.ask(slideKeptAddress(second.id, secret))).status).toBe(200);
    expect(await page.slideCaptions(second.id, secret)).toBe("WEBVTT\n\nthe second course's captions\n");
    // Nothing is served for a course while the courses folder has not been opened.
    expect((await joined(root).ask(slideKeptAddress(second.id, secret))).status).toBe(404);
  });
});

describe("files that leave the courses folder", () => {
  it("are written where the person chose in the Save window, under a name a slide course gives", async () => {
    const root = folder(), out = folder(), at = joined(root), { page } = at;
    expect(await page.slideChooseSave("meeting-a-new-colleague.slide-course.zip")).toBeNull();
    at.answers.save = join(out, "Meeting.slide-course.zip");
    const granted = (await page.slideChooseSave("meeting-a-new-colleague.slide-course.zip"))!;
    expect(granted.path).toBe(join(out, "Meeting.slide-course.zip"));
    const writer = await page.writeBegin(granted.grant);
    await page.writeChunk(writer, new TextEncoder().encode("the course file"));
    expect(await page.writeEnd(writer)).toBe(join(out, "Meeting.slide-course.zip"));
    expect(readFileSync(join(out, "Meeting.slide-course.zip"), "utf8")).toBe("the course file");
    expect(at.asked).toEqual(["save meeting-a-new-colleague.slide-course.zip", "save meeting-a-new-colleague.slide-course.zip"]);
    for (const name of ["meeting.slides.json", "meeting.vtt", "meeting-web.zip", "meeting-scorm12.zip"]) expect(await page.slideChooseSave(name), name).not.toBeNull();
  });

  it("are published into the course's own folder under Published, by a name a slide course gives and no other", async () => {
    const root = folder(), at = joined(root), { page } = at, first = course("Meeting: a new colleague?");
    await page.slideStart(first.text);
    const granted = (await page.slideChoosePublish({ id: first.id, title: "Meeting: a new colleague?" }, false))!;
    expect(granted.path).toBe(join(root, "Published", "Meeting a new colleague"));
    const writer = await page.writeBegin(granted.grant, "meeting-a-new-colleague-web.zip");
    await page.writeChunk(writer, new Uint8Array([1, 2, 3]));
    expect(await page.writeEnd(writer)).toBe(join(granted.path, "meeting-a-new-colleague-web.zip"));
    for (const name of ["../escape-web.zip", "sub/meeting-web.zip", "meeting.exe", "course.json", "", undefined]) expect(await said(page.writeBegin(granted.grant, name as string)), String(name)).toBe(NOT_UNDERSTOOD);
    await page.openFolder(granted.grant);
    expect(at.shown).toEqual([granted.path]);
    expect(readdirSync(granted.path)).toEqual(["meeting-a-new-colleague-web.zip"]);
    // A folder the person chooses instead.
    expect(await page.slideChoosePublish({ id: first.id, title: "T" }, true)).toBeNull();
    at.answers.folder = folder();
    expect((await page.slideChoosePublish({ id: first.id, title: "T" }, true))!.path).toBe(at.answers.folder);
  });
});

describe("Course Builder's bridge", () => {
  it("has no call for a slide course", () => {
    expect(courseBuilder.CALLS.filter(name => /slide/i.test(name))).toEqual([]);
    expect(Object.keys(courseBuilder).filter(name => /slide/i.test(name))).toEqual([]);
  });
});

describe("the names a slide course's kept files have", () => {
  it("are a SHA-256 and an ending a slide course takes", () => {
    for (const ending of ["webp", "jpg", "png", "avif", "mp3", "m4a", "vtt", "pdf", "docx", "xlsx", "pptx"]) expect(SLIDE_FILE.test(`${sha}.${ending}`), ending).toBe(true);
    for (const name of [`${sha}.html`, `${sha}.svg`, `${sha}.js`, `${sha}.json`, `${sha}.mp4`, `${sha}.srt`, `${sha}.jpeg`, `${sha.slice(1)}.png`, `${sha.toUpperCase()}.png`, `${sha}.PNG`, `../${sha}.png`, `${sha}.png/x`, `${sha}`, "photo.png"]) expect(SLIDE_FILE.test(name), name).toBe(false);
    expect(slideFileOf(`bucket:${sha}.png`)).toBe(`${sha}.png`);
    for (const src of [`${sha}.png`, `bucket:../${sha}.png`, "/site/photo.png", `bucket:${sha}.html`, ""]) expect(slideFileOf(src), src).toBeNull();
    expect(slideKeptAddress("abcd1234ef", `${sha}.png`)).toBe(`${SLIDE_KEPT}abcd1234ef/${sha}.png`);
  });
});
