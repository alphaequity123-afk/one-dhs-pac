import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { crc32, deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { createSaver, saveWords, type SaveView } from "@/components/slide-builder/saver";
import { WORDS } from "@/lib/slides/builder-words";
import { runChecks } from "@/lib/slides/checks";
import { fileText, newCourse, openCourse, toFile } from "@/lib/slides/draft";
import type { OpenWork, SlideStore } from "@/lib/slides/host";
import { courseFile } from "@/lib/slides/publish";
import type { SlideCourse } from "@/lib/slides/schema";
import { problemCourse } from "@/tests/fixtures/slides/check-courses";
import { isSlideFrame } from "../../slides/main/slide-pages";
import { pieces, said, slideDesktopHost, type DesktopOptions, type NotKept } from "../../slides/renderer/slide-host";
import { CHUNK, SLIDE_FILE, type PageBridge, type SlideListed, type SlidePublishedVersion } from "../../slides/shared/bridge";
import { scratch } from "./help";
import { authored, programFiles, put, written } from "./slides-authored";
import { joined } from "./slides-joined";

// The slide builder's host in Slide Builder (slides/renderer/slide-host.ts). Most of these tests join it straight to
// the main process's own side of the bridge, on a courses folder of their own, as the program joins them. Where a
// test needs the bridge to fail, or to give an answer the main process does not give, a stand-in answers.
const folder = scratch();

/** A courses folder, Slide Builder's own data folder beside it, and the page's bridge joined to the main process. */
const program = (options: Parameters<typeof joined>[1] = {}) => {
  const place = folder(), root = join(place, "Slide Builder");
  mkdirSync(root);
  return { ...joined(root, { aside: join(place, "own data"), ...options }), place, root };
};
const made = (title: string, change: (course: SlideCourse) => void = () => undefined) => { const course = newCourse(title); change(course); return { id: course.id, course, text: fileText(course) }; };
const renamed = (course: SlideCourse, title: string): SlideCourse => ({ ...course, title });
const png = (width = 4, height = 3) => { const bytes = Buffer.alloc(64, 7); bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]); bytes.writeUInt32BE(width, 16); bytes.writeUInt32BE(height, 20); return new Uint8Array(bytes); };
const CAPTIONS = "WEBVTT\n\n00:00.000 --> 00:02.000\nA line of captions.\n";
const refusedBy = (words: string) => new Error(`Error invoking remote method 'slide-builder:call': Refused: ${words}`);

/**
 * A stand-in for the bridge: it answers the calls it is given answers for and fails any other, and it keeps every
 * call made, in order, so a test can say exactly what the page asked of the main process.
 */
function standIn(answers: { [Name in keyof PageBridge]?: (...args: never[]) => unknown } = {}) {
  const calls: { name: string; args: unknown[] }[] = [];
  let hear: ((event: { type: string }) => void) | undefined;
  const bridge = new Proxy({}, {
    get: (_, name: string) => name === "listen" ? (heard: typeof hear) => { hear = heard; return () => { hear = undefined; }; }
      : name in answers ? async (...args: unknown[]) => { calls.push({ name, args }); return (answers as Record<string, (...values: unknown[]) => unknown>)[name](...args); }
      : name === "then" ? undefined
      : async (...args: unknown[]) => { calls.push({ name, args }); throw new Error(`Error invoking remote method 'slide-builder:${name}': Error: the stand-in has no answer for ${name}`); },
  }) as PageBridge;
  return { bridge, calls, names: () => calls.map(call => call.name), say: (type: string) => hear?.({ type }) };
}
const listedAs = (id: string, title: string, changed = 1_800_000_000_000, published: number | null = null): SlideListed => ({ id, title, slides: 1, changed, published });
/** A store on a stand-in bridge: the course opens, and everything after that is the test's to answer. */
async function openOn(answers: Parameters<typeof standIn>[0], options: DesktopOptions = {}) {
  const course = made("A course kept here");
  const stand = standIn({ slideOpen: async () => ({ file: course.text, print: "print-1", changed: 5 }), ...answers });
  const host = slideDesktopHost(stand.bridge, options);
  const opened = await host.open(course.id);
  if (!opened.ok) throw new Error(opened.problems.join(" "));
  stand.calls.length = 0;
  return { ...stand, host, store: opened.store, course };
}

describe("The list of courses", () => {
  it("is asked of the courses folder every time, and shows what is there now: it is never taken to be empty", async () => {
    const { page } = program(), host = slideDesktopHost(page);
    const first = made("Meeting a new colleague"), second = made("Writing a plain letter");
    await page.slideStart(first.text);
    await page.slideStart(second.text);
    const seen = await host.courses.list();
    if (!seen.ok) throw new Error(seen.problem);
    expect(seen.courses.map(course => course.title).sort()).toEqual(["Meeting a new colleague", "Writing a plain letter"]);
    expect(seen.deleted).toEqual([]);
    for (const course of seen.courses) {
      expect(course.shownVersion).toBeNull();
      expect(new Date(course.updatedAt).toISOString()).toBe(course.updatedAt);
      expect(Math.abs(Date.parse(course.updatedAt) - Date.now())).toBeLessThan(60_000);
    }
    // A course that arrives while the window is open (a course file added from outside it) is there the next time.
    await page.slideStart(made("Added from outside the window").text);
    const again = await host.courses.list();
    expect(again.ok && again.courses.map(course => course.title)).toContain("Added from outside the window");
  });

  it("asks once for each list, and not before a list is wanted", async () => {
    const stand = standIn({ slideList: async () => ({ courses: [listedAs("abcd1234ef", "One course", 1_800_000_000_000, 3)], deleted: [listedAs("bcde2345fg", "A deleted one")] }) });
    const host = slideDesktopHost(stand.bridge);
    expect(stand.names()).toEqual([]);
    expect(await host.courses.list()).toEqual({
      ok: true,
      courses: [{ id: "abcd1234ef", title: "One course", updatedAt: "2027-01-15T08:00:00.000Z", shownVersion: 3 }],
      deleted: [{ id: "bcde2345fg", title: "A deleted one", updatedAt: "2027-01-15T08:00:00.000Z", shownVersion: null }],
    });
    await host.courses.list();
    expect(stand.names()).toEqual(["slideList", "slideList"]);
  });

  it("tells the page each time the list was asked for, and whether it could be read: what the folder holds may have changed", async () => {
    const told: boolean[] = [];
    let fails = false;
    const host = slideDesktopHost(standIn({ slideList: async () => { if (fails) throw refusedBy("The courses folder cannot be opened."); return { courses: [], deleted: [] }; } }).bridge, { listed: read => { told.push(read); } });
    await host.courses.list();
    fails = true;
    await host.courses.list();
    expect(told).toEqual([true, false]);
  });

  it("a list that cannot be read is said so in plain words, and is never shown as an empty list", async () => {
    const closed = slideDesktopHost(standIn({ slideList: async () => { throw refusedBy("The courses folder, or a file in it, is no longer where it was."); } }).bridge);
    expect(await closed.courses.list()).toEqual({ ok: false, problem: "The courses folder, or a file in it, is no longer where it was." });
    // Anything that is not a list is no list: not an answer with no courses in it.
    for (const answer of [undefined, null, {}, { courses: "none" }, { courses: [], deleted: 5 }, [], { courses: [{ id: "abcd1234ef" }], deleted: [] }]) {
      const odd = slideDesktopHost(standIn({ slideList: async () => answer }).bridge);
      expect(await odd.courses.list(), JSON.stringify(answer)).toEqual({ ok: false, problem: "Slide Builder could not finish that. Try again." });
    }
  });
});

describe("Starting, copying, deleting and restoring a course", () => {
  it("starts a new course in the courses folder, with the title asked for", async () => {
    const { page } = program(), host = slideDesktopHost(page);
    const started = await host.courses.start({ start: "new", title: "  Welcoming a visitor  " });
    if (!started.ok) throw new Error(started.problems.join(" "));
    expect(started.course.title).toBe("Welcoming a visitor");
    expect(started.slides).toBe(1);
    const kept = await page.slideOpen(started.course.id);
    const opened = openCourse(kept?.file);
    expect(opened.ok && opened.course.title).toBe("Welcoming a visitor");
    const blank = await host.courses.start({ start: "new", title: "   " });
    expect(blank.ok && blank.course.title).toBe(WORDS.starter.courseTitle);
  });

  it("starts from a course file's contents as a course of its own: when the id is taken it is given another, and nothing is replaced", async () => {
    const { page } = program(), host = slideDesktopHost(page), given = made("Brought in from a file");
    const first = await host.courses.start({ start: "file", file: JSON.parse(given.text) });
    const second = await host.courses.start({ start: "file", file: JSON.parse(given.text) });
    if (!first.ok || !second.ok) throw new Error("a course file was not started from");
    expect(first.course.id).toBe(given.id);
    expect(second.course.id).not.toBe(given.id);
    expect((await page.slideList()).courses.map(course => course.title)).toEqual(["Brought in from a file", "Brought in from a file"]);
    // The copy kept under the new id says it is that course, so it can be kept again.
    const again = openCourse((await page.slideOpen(second.course.id))?.file);
    expect(again.ok && again.course.id).toBe(second.course.id);
    // Contents that are not a slide course are refused with the format's own sentences, and nothing is kept.
    const not = await host.courses.start({ start: "file", file: { format: "something else" } });
    expect(not.ok).toBe(false);
    expect(!not.ok && not.problems.length).toBeGreaterThan(0);
    expect((await page.slideList()).courses).toHaveLength(2);
  });

  it("makes a copy that is a course of its own, with the files the course it was made from keeps", async () => {
    const { page, answers, place } = program(), host = slideDesktopHost(page), source = made("A course with a picture");
    await page.slideStart(source.text);
    writeFileSync(join(place, "photo.png"), png());
    answers.open = join(place, "photo.png");
    const added = await page.slideAddChosen(source.id);
    if (!added.ok) throw new Error("the picture was not added");
    const withPicture = structuredClone(source.course);
    withPicture.media.push({ id: "pict1234ab", ...added.item } as SlideCourse["media"][number]);
    const kept = await page.slidePut(source.id, fileText(withPicture), (await page.slideOpen(source.id))!.print);
    expect(kept.kept).toBe(true);

    const copied = await host.courses.start({ start: "copy", id: source.id });
    if (!copied.ok) throw new Error(copied.problems.join(" "));
    expect(copied.course.title).toBe(WORDS.starter.copy("A course with a picture"));
    expect(copied.course.id).not.toBe(source.id);
    expect((await page.slideFiles(copied.course.id)).map(file => file.src)).toEqual([added.item.src]);
    // A course that is not there cannot be copied.
    expect(await host.courses.start({ start: "copy", id: "nothere123" })).toEqual({ ok: false, problems: [WORDS.shell.courseGone] });
  });

  it("starts from a slide script, and says what could not be read as one", async () => {
    const { page } = program(), host = slideDesktopHost(page);
    const lesson = { lesson: 1, title: "A first lesson", slides: [{ id: "L1S01", kind: "title", title: "A first lesson", narration: "Welcome to the first lesson." }, { id: "L1S02", kind: "content", title: "What comes next", narration: "This is what comes next." }] };
    const started = await host.courses.start({ start: "script", lessons: [lesson], title: "From a script" });
    if (!started.ok) throw new Error(started.problems.join(" "));
    expect(started.course.title).toBe("From a script");
    expect(started.slides).toBe(2);
    expect(started.sections).toBe(1);
    expect(typeof started.notes).toBe("number");
    expect(await host.courses.start({ start: "script", lessons: [{ not: "a lesson" }] })).toEqual({ ok: false, problems: [WORDS.list.scriptUnreadable] });
    expect(await host.courses.start({ start: "script", lessons: [] })).toEqual({ ok: false, problems: [WORDS.list.scriptUnreadable] });
    expect((await page.slideList()).courses).toHaveLength(1);
  });

  it("says why, in the main process's own words, when a course cannot be started", async () => {
    const full = slideDesktopHost(standIn({ slideStart: async () => { throw refusedBy("This computer's disk is full. Make room on it, then try again."); } }).bridge);
    expect(await full.courses.start({ start: "new", title: "A course" })).toEqual({ ok: false, problems: ["This computer's disk is full. Make room on it, then try again."] });
    // What the system itself said is never shown: a plain sentence stands in for it.
    const broken = slideDesktopHost(standIn({ slideStart: async () => { throw new Error("Error invoking remote method 'slide-builder:slideStart': Error: EIO: i/o error, open 'C:\\Users\\someone\\Documents'"); } }).bridge);
    expect(await broken.courses.start({ start: "new", title: "A course" })).toEqual({ ok: false, problems: ["Slide Builder could not finish that. Try again."] });
    // An id that stays taken is given up on, in words, after a few tries.
    const taken = standIn({ slideStart: async () => ({ started: false, why: "taken" }) });
    const answer = await slideDesktopHost(taken.bridge).courses.start({ start: "new", title: "A course" });
    expect(answer.ok).toBe(false);
    expect(taken.calls.length).toBeGreaterThan(1);
    expect(new Set(taken.calls.map(call => (JSON.parse(call.args[0] as string) as { course: { id: string } }).course.id)).size).toBe(taken.calls.length);
  });

  it("deletes a course so that it can be restored, and restores it", async () => {
    const { page } = program(), host = slideDesktopHost(page), course = made("A course to delete");
    await page.slideStart(course.text);
    expect(typeof host.courses.restore).toBe("function");
    expect(await host.courses.remove(course.id)).toEqual({ ok: true });
    const after = await host.courses.list();
    expect(after.ok && [after.courses.length, after.deleted.map(one => one.title)]).toEqual([0, ["A course to delete"]]);
    expect(await host.courses.restore!(course.id)).toEqual({ ok: true });
    const back = await host.courses.list();
    expect(back.ok && [back.courses.map(one => one.title), back.deleted.length]).toEqual([["A course to delete"], 0]);
    // A course that is not there to delete or to restore is said so.
    expect(await host.courses.remove("nothere123")).toEqual({ ok: false, problem: WORDS.shell.courseGone });
    expect(await host.courses.restore!("nothere123")).toEqual({ ok: false, problem: WORDS.shell.courseGone });
  });
});

describe("Keeping the open course", () => {
  it("keeps it in the courses folder, and says it is kept only then", async () => {
    const { page } = program(), host = slideDesktopHost(page), course = made("A course to change");
    await page.slideStart(course.text);
    const opened = await host.open(course.id);
    if (!opened.ok) throw new Error(opened.problems.join(" "));
    expect(openCourse(opened.store.file).ok).toBe(true);
    const next = renamed(course.course, "A course, changed");
    expect(await opened.store.put(toFile(next))).toEqual({ kept: true });
    expect(openCourse((await page.slideOpen(course.id))?.file)).toMatchObject({ ok: true, course: { title: "A course, changed" } });
    // And again: each keeping is made against the course as this page last kept it.
    expect(await opened.store.put(toFile(renamed(next, "Changed once more")))).toEqual({ kept: true });
    expect(openCourse((await page.slideOpen(course.id))?.file)).toMatchObject({ ok: true, course: { title: "Changed once more" } });
    expect(await host.open("nothere123")).toEqual({ ok: false, problems: [WORDS.shell.courseGone] });
  });

  it("a save that fails is never said to be kept, whatever the bridge answers or throws", async () => {
    const failures: [string, () => unknown, object][] = [
      ["the call fails with words", () => { throw refusedBy("Another program is holding one of the course's files, or the folder cannot be written in. Wait a moment, then try again."); }, { kept: false, why: "failed", problem: "Another program is holding one of the course's files, or the folder cannot be written in. Wait a moment." }],
      ["the call fails without words", () => { throw new Error("the window is gone"); }, { kept: false, why: "failed", problem: "Slide Builder could not finish that." }],
      ["no answer", () => undefined, { kept: false, why: "failed" }],
      ["null", () => null, { kept: false, why: "failed" }],
      ["an empty answer", () => ({}), { kept: false, why: "failed" }],
      ["kept as a word", () => ({ kept: "true", print: "p", changed: 1 }), { kept: false, why: "failed" }],
      ["kept as a number", () => ({ kept: 1, print: "p", changed: 1 }), { kept: false, why: "failed" }],
      ["kept with no print to keep against next time", () => ({ kept: true }), { kept: false, why: "failed" }],
      ["not kept, with no reason", () => ({ kept: false }), { kept: false, why: "failed" }],
      ["the course is gone", () => ({ kept: false, why: "gone" }), { kept: false, why: "refused", problem: WORDS.editor.refusedSave("This course is not kept here any more.") }],
      ["refused", () => ({ kept: false, why: "refused", problem: "This course is too large to keep." }), { kept: false, why: "refused", problem: WORDS.editor.refusedSave("This course is too large to keep.") }],
      ["newer work is kept", () => ({ kept: false, why: "newer" }), { kept: false, why: "newer" }],
    ];
    for (const [name, answer, expected] of failures) {
      const { store, course } = await openOn({ slidePut: async () => answer() });
      expect(await store.put(toFile(renamed(course.course, "Changed"))), name).toEqual(expected);
    }
  });

  it("a save that fails says why, and leaves out the asking to try again: the program does that by itself, and says so", async () => {
    for (const [refusal, line] of [
      ["This computer's disk is full. Make room on it, then try again.", "This computer's disk is full. Make room on it."],
      ["Another program is holding one of the course's files, or the folder cannot be written in. Wait a moment, then try again.", "Another program is holding one of the course's files, or the folder cannot be written in. Wait a moment."],
      ["Right-click the folder and choose “Always keep on this device”. Then try again.", "Right-click the folder and choose “Always keep on this device”."],
      ["Slide Builder could not finish that. Try again.", "Slide Builder could not finish that."],
      ["The courses folder, or a file in it, is no longer where it was.", "The courses folder, or a file in it, is no longer where it was."],
    ]) {
      const { store, course } = await openOn({ slidePut: async () => { throw refusedBy(refusal); } });
      const answer = await store.put(toFile(renamed(course.course, "Changed")));
      expect(answer).toEqual({ kept: false, why: "failed", problem: line });
      expect(saveWords({ state: "error", said: line })).toBe(`Not saved yet. ${line} Trying again.`);
    }
  });

  it("the editor never reads Saved for a change that was not kept", async () => {
    for (const answer of [() => { throw refusedBy("This computer's disk is full. Make room on it, then try again."); }, () => undefined, () => ({ kept: false, why: "refused", problem: "It is too large." }), () => ({ kept: false, why: "newer" })]) {
      const { store, course } = await openOn({ slidePut: async () => answer(), slideAsidePut: async () => undefined });
      let now = course.course;
      const shown: SaveView[] = [], announced: string[] = [];
      const saver = createSaver({ store, course: () => now, show: view => shown.push(view), announce: text => announced.push(text) });
      saver.start(now);
      now = renamed(now, "Changed in the editor");
      await saver.save();
      saver.stop();
      expect(shown.map(view => view.state)).not.toContain("saved");
      expect(["error", "refused", "conflict"]).toContain(shown.at(-1)?.state);
      expect(saver.unkept()).toBe(true);
    }
    // And when it is kept, it does.
    const { store, course } = await openOn({ slidePut: async () => ({ kept: true, print: "print-2", changed: 6 }), slideAsideClear: async () => undefined });
    let now = course.course;
    const shown: SaveView[] = [];
    const saver = createSaver({ store, course: () => now, show: view => shown.push(view), announce: () => undefined });
    saver.start(now);
    now = renamed(now, "Changed in the editor");
    await saver.save();
    expect(shown.at(-1)).toEqual({ state: "saved", said: null });
  });

  it("newer work kept from somewhere else is never written over without the person's say: the answer is newer, and nothing is kept", async () => {
    const { page } = program(), host = slideDesktopHost(page), course = made("A course open in this window");
    await page.slideStart(course.text);
    const opened = await host.open(course.id);
    if (!opened.ok) throw new Error(opened.problems.join(" "));
    const store: SlideStore = opened.store;
    // Newer work arrives from somewhere else: a sync program brings it from another computer.
    const theirs = fileText(renamed(course.course, "Changed on another computer"));
    expect((await page.slidePut(course.id, theirs, (await page.slideOpen(course.id))!.print)).kept).toBe(true);

    const mine = renamed(course.course, "Changed in this window");
    expect(await store.put(toFile(mine))).toEqual({ kept: false, why: "newer" });
    expect((await page.slideOpen(course.id))?.file).toBe((await page.slideOpen(course.id))?.file);
    expect(openCourse((await page.slideOpen(course.id))?.file)).toMatchObject({ ok: true, course: { title: "Changed on another computer" } });

    // The person opens the newer copy: it is what the folder holds, and work goes on from it.
    const newer = await store.newer!();
    expect(newer.ok && openCourse(newer.file)).toMatchObject({ ok: true, course: { title: "Changed on another computer" } });
    expect(await store.put(toFile(renamed(course.course, "Changed after opening the newer copy")))).toEqual({ kept: true });
  });

  it("or the person keeps this copy over the newer one, and then it is kept", async () => {
    const { page } = program(), host = slideDesktopHost(page), course = made("A course open in this window");
    await page.slideStart(course.text);
    const opened = await host.open(course.id);
    if (!opened.ok) throw new Error(opened.problems.join(" "));
    expect((await page.slidePut(course.id, fileText(renamed(course.course, "Changed on another computer")), (await page.slideOpen(course.id))!.print)).kept).toBe(true);
    const mine = toFile(renamed(course.course, "Changed in this window"));
    expect(await opened.store.put(mine)).toEqual({ kept: false, why: "newer" });
    expect(await opened.store.put(mine, { over: true })).toEqual({ kept: true });
    expect(openCourse((await page.slideOpen(course.id))?.file)).toMatchObject({ ok: true, course: { title: "Changed in this window" } });
    // Keeping goes on from there without another question.
    expect(await opened.store.put(toFile(renamed(course.course, "And changed again")))).toEqual({ kept: true });
  });

  it("only an answer of over: true keeps over newer work", async () => {
    const { store, course, calls } = await openOn({ slidePut: async () => ({ kept: true, print: "print-2", changed: 6 }) });
    await store.put(toFile(course.course));
    await store.put(toFile(course.course), { over: true });
    await store.put(toFile(course.course), { over: "yes" } as unknown as { over: true });
    expect(calls.map(call => [call.args[2], call.args[3]])).toEqual([["print-1", undefined], ["print-2", true], ["print-2", undefined]]);
    expect(calls[0].args[1]).toBe(fileText(course.course));
  });
});

describe("Changes that are not kept yet", () => {
  it("are put aside against the course as it is kept, offered back while that is still the kept course, and cleared", async () => {
    const { page } = program(), host = slideDesktopHost(page), course = made("A course with changes not kept");
    await page.slideStart(course.text);
    const opened = await host.open(course.id);
    if (!opened.ok) throw new Error(opened.problems.join(" "));
    const aside = opened.store.aside, waiting = fileText(renamed(course.course, "Typed, and not kept yet"));
    expect(await aside.get()).toBeNull();
    await aside.put(waiting);
    expect(await aside.get()).toBe(waiting);
    // The window goes away and the course is opened again: the copy is offered back.
    const reopened = await slideDesktopHost(page).open(course.id);
    expect(reopened.ok && await reopened.store.aside.get()).toBe(waiting);
    await aside.clear();
    expect(await aside.get()).toBeNull();
  });

  it("are not offered back once the kept course is another: a copy belongs to the course it was made on", async () => {
    const { page } = program(), host = slideDesktopHost(page), course = made("A course with changes not kept");
    await page.slideStart(course.text);
    const opened = await host.open(course.id);
    if (!opened.ok) throw new Error(opened.problems.join(" "));
    const waiting = fileText(renamed(course.course, "Typed, and not kept yet"));
    await opened.store.aside.put(waiting);
    expect((await page.slidePut(course.id, fileText(renamed(course.course, "Kept from somewhere else")), (await page.slideOpen(course.id))!.print)).kept).toBe(true);
    expect(await opened.store.aside.get()).toBeNull();
  });

  it("after the course is kept, the next copy is put aside against the course as it was just kept", async () => {
    const { store, course, calls } = await openOn({ slidePut: async () => ({ kept: true, print: "print-2", changed: 6 }), slideAsidePut: async () => undefined, slideAsideGet: async () => null, slideAsideClear: async () => undefined });
    await store.aside.put("first copy");
    await store.put(toFile(course.course));
    await store.aside.put("second copy");
    await store.aside.get();
    await store.aside.clear();
    expect(calls.filter(call => call.name.startsWith("slideAside")).map(call => [call.name, ...call.args])).toEqual([
      ["slideAsidePut", course.id, "first copy", "print-1"], ["slideAsidePut", course.id, "second copy", "print-2"], ["slideAsideGet", course.id], ["slideAsideClear", course.id],
    ]);
  });

  it("a copy that cannot be read is no copy, and the course still opens", async () => {
    const { store } = await openOn({ slideAsideGet: async () => { throw refusedBy("The disk could not give this file."); } });
    expect(await store.aside.get()).toBeNull();
  });
});

describe("Adding a file of the person's own", () => {
  it("in the system's own window: the main process shows it and copies the file, and the page never holds the file", async () => {
    const { page, answers, asked, place } = program(), host = slideDesktopHost(page), course = made("A course to add to");
    await page.slideStart(course.text);
    const opened = await host.open(course.id);
    if (!opened.ok) throw new Error(opened.problems.join(" "));
    const media = opened.store.media;
    expect(media.adding).toBe("window");
    writeFileSync(join(place, "A photograph.png"), png(40, 30));
    answers.open = join(place, "A photograph.png");
    const added = await media.add(null);
    if (!added.ok) throw new Error("the picture was not added");
    expect(added.item).toMatchObject({ kind: "picture", type: "image/png", bytes: 64, width: 40, height: 30, title: "A photograph.png" });
    expect(added.item.src).toMatch(/^bucket:[a-f0-9]{64}\.png$/);
    expect(asked).toEqual(["open picture audio captions document"]);
    // Only the kinds wanted are offered, and a file of another kind is refused in words.
    const wrong = await media.add(null, ["audio"]);
    expect(asked.at(-1)).toBe("open audio");
    expect(wrong).toMatchObject({ ok: false, why: "refused" });
    // The person closes the window without choosing.
    answers.open = undefined;
    expect(await media.add(null)).toEqual({ ok: false, why: "canceled" });
  });

  it("in the window, asks the bridge to choose and nothing else", async () => {
    const { store, course, names, calls } = await openOn({ slideAddChosen: async () => ({ ok: false, why: "canceled" }) });
    await store.media.add(null, ["captions"]);
    expect(names()).toEqual(["slideAddChosen"]);
    expect(calls[0].args).toEqual([course.id, ["captions"]]);
    const failing = await openOn({ slideAddChosen: async () => { throw refusedBy("This course is not kept here any more."); } });
    expect(await failing.store.media.add(null)).toEqual({ ok: false, why: "refused", problems: ["This course is not kept here any more."] });
  });

  it("from a field in the page: the file is handed over in pieces, checked by the main process and kept with the course", async () => {
    const { page } = program(), host = slideDesktopHost(page, { adding: "field" }), course = made("A course to add to");
    await page.slideStart(course.text);
    const opened = await host.open(course.id);
    if (!opened.ok) throw new Error(opened.problems.join(" "));
    const media = opened.store.media;
    expect(media.adding).toBe("field");
    const added = await media.add(new File([png(8, 6)], "From the page.png", { type: "image/png" }));
    if (!added.ok) throw new Error("the picture was not added");
    expect(added.item).toMatchObject({ kind: "picture", bytes: 64, width: 8, height: 6, title: "From the page.png" });
    expect((await page.slideFiles(course.id)).map(file => file.src)).toEqual([added.item.src]);
    // A file that is not what a slide course takes is refused with the main process's sentences.
    const refused = await media.add(new File(["just some words"], "notes.png", { type: "image/png" }));
    expect(refused).toMatchObject({ ok: false, why: "refused" });
    expect(!refused.ok && refused.why === "refused" && refused.problems.join(" ")).toMatch(/\w/);
    expect((await page.slideFiles(course.id))).toHaveLength(1);
    // In this mode there is no window to choose in: no file is no file.
    expect(await media.add(null)).toEqual({ ok: false, why: "refused", problems: [WORDS.uploads.noFile] });
  });

  it("a file the page holds is added the same way where the usual way is the window (a recording made in the page)", async () => {
    const { page } = program(), host = slideDesktopHost(page), course = made("A course to add to");
    await page.slideStart(course.text);
    const opened = await host.open(course.id);
    if (!opened.ok) throw new Error(opened.problems.join(" "));
    const added = await opened.store.media.add(new File([CAPTIONS], "captions.vtt", { type: "text/vtt" }), ["captions"]);
    expect(added).toMatchObject({ ok: true, item: { kind: "captions" } });
  });

  it("pieces are sent in order and none is larger than one call carries; a file already refused is sent no further; a failure takes back what was sent", async () => {
    const sent: number[] = [];
    const big = new Uint8Array(CHUNK * 2 + 5).fill(9);
    const whole = await openOn({ slideAddBegin: async () => "writer-1", slideAddChunk: async (_writer: string, bytes: Uint8Array) => { sent.push(bytes.length); return true; }, slideAddEnd: async () => ({ ok: true, item: { src: `bucket:${"ab".repeat(32)}.mp3`, kind: "audio", type: "audio/mpeg", bytes: big.length } }) }, { adding: "field" });
    expect(await whole.store.media.add(new File([big], "a recording.mp3"), ["audio"])).toMatchObject({ ok: true, item: { kind: "audio", bytes: big.length } });
    expect(sent).toEqual([CHUNK, CHUNK, 5]);
    expect(whole.names()).toEqual(["slideAddBegin", "slideAddChunk", "slideAddChunk", "slideAddChunk", "slideAddEnd"]);
    expect(whole.calls[0].args).toEqual([whole.course.id, "a recording.mp3", big.length, ["audio"]]);
    expect(whole.calls.slice(1).map(call => call.args[0])).toEqual(["writer-1", "writer-1", "writer-1", "writer-1"]);

    const stopped = await openOn({ slideAddBegin: async () => "writer-2", slideAddChunk: async () => false, slideAddEnd: async () => ({ ok: false, why: "refused", problems: ["This picture is larger than 15 MB."] }) }, { adding: "field" });
    expect(await stopped.store.media.add(new File([big], "too large.png"))).toEqual({ ok: false, why: "refused", problems: ["This picture is larger than 15 MB."] });
    expect(stopped.names()).toEqual(["slideAddBegin", "slideAddChunk", "slideAddEnd"]);

    const failed = await openOn({ slideAddBegin: async () => "writer-3", slideAddChunk: async () => { throw refusedBy("This computer's disk is full. Make room on it, then try again."); }, slideAddCancel: async () => undefined }, { adding: "field" });
    expect(await failed.store.media.add(new File([big], "a recording.mp3"))).toEqual({ ok: false, why: "refused", problems: ["This computer's disk is full. Make room on it, then try again."] });
    expect(failed.names()).toEqual(["slideAddBegin", "slideAddChunk", "slideAddCancel"]);
    expect(failed.calls.at(-1)?.args).toEqual(["writer-3"]);

    const notBegun = await openOn({ slideAddBegin: async () => { throw refusedBy("This course is not kept here any more, so the file was not added."); } }, { adding: "field" });
    expect(await notBegun.store.media.add(new File([big], "a recording.mp3"))).toEqual({ ok: false, why: "refused", problems: ["This course is not kept here any more, so the file was not added."] });
    expect(notBegun.names()).toEqual(["slideAddBegin"]);
  });

  it("gives each kept file the address the program serves it at, and no address at all for anything that is not the program's own", async () => {
    const { store, course, names } = await openOn({});
    const name = `${"5a1e0c2d".repeat(8)}.webp`;
    expect(SLIDE_FILE.test(name)).toBe(true);
    expect(store.media.address(`bucket:${name}`)).toBe(`/slide-kept/${course.id}/${name}`);
    // A file of the program itself, by its own address.
    expect(store.media.address("/slide-player/poster.png")).toBe("/slide-player/poster.png");
    // Nothing else is ever loaded: not another computer, not a script, not a place on the disk, not another course's folder.
    for (const src of ["https://example.com/a.png", "http://example.com/a.png", "//example.com/a.png", "/\\example.com/a.png", "\\\\server\\share\\a.png", "javascript:alert(1)", "data:text/html,<p>", "file:///C:/Users/a.png", "C:\\Users\\a.png", "bucket:../../a.png", `bucket:${name}/../x`, "bucket:", "", "a.png", "/a/../../b.png", "/a\\b.png", "/slide-kept/../x", `/slide-kept/bcde2345fg/${name}`]) {
      expect(store.media.address(src), src).toBe("data:,");
    }
    expect(names()).toEqual([]);
  });

  it("reads a captions file the course keeps, and asks for nothing that is not one", async () => {
    const { page, answers, place } = program(), host = slideDesktopHost(page), course = made("A course with captions");
    await page.slideStart(course.text);
    const opened = await host.open(course.id);
    if (!opened.ok) throw new Error(opened.problems.join(" "));
    writeFileSync(join(place, "captions.vtt"), CAPTIONS);
    answers.open = join(place, "captions.vtt");
    const added = await opened.store.media.add(null, ["captions"]);
    if (!added.ok) throw new Error("the captions were not added");
    expect(await opened.store.media.captions(added.item.src!)).toBe(CAPTIONS);
    expect(await opened.store.media.captions(`bucket:${"0".repeat(64)}.vtt`)).toBeNull();
    const stand = await openOn({});
    for (const src of ["/captions.vtt", "bucket:../x.vtt", "", "https://example.com/x.vtt"]) expect(await stand.store.media.captions(src)).toBeNull();
    expect(stand.names()).toEqual([]);
    // The program has no files of its own to offer beside the person's.
    expect(await stand.store.media.library()).toEqual([]);
    expect(await stand.store.media.fromLibrary("/anything.png")).toEqual({ ok: false, why: "refused", problems: [WORDS.uploads.notSiteFile] });
  });
});

describe("Publishing", () => {
  const version = (number: number, title = "A course to publish"): SlidePublishedVersion => ({ number, time: 1_800_000_000_000 + number, title, slug: "a-course-to-publish", slides: 3 });

  it("lists the versions the courses folder holds, newest first", async () => {
    const { page } = program(), host = slideDesktopHost(page), course = made("A course to publish");
    await page.slideStart(course.text);
    const opened = await host.open(course.id);
    if (!opened.ok) throw new Error(opened.problems.join(" "));
    expect(await opened.store.publishing.versions()).toEqual({ versions: [], shown: null });
    expect((await page.slidePublish(course.id, 1, course.text)).published).toBe(true);
    expect((await page.slidePublish(course.id, 2, course.text)).published).toBe(true);
    const listed = await opened.store.publishing.versions();
    expect(listed.shown).toBeNull();
    expect(listed.versions.map(one => [one.number, one.title, one.slides])).toEqual([[2, "A course to publish", 1], [1, "A course to publish", 1]]);
    for (const one of listed.versions) expect(new Date(one.createdAt).toISOString()).toBe(one.createdAt);
    expect(opened.store.publishing.showing).toBeUndefined();
  });

  it("only asks the main process to publish, and shows what comes back: the page checks nothing, numbers nothing and writes no file", async () => {
    const { store, course, names, calls } = await openOn({ slidePublishNow: async () => ({ published: true, version: version(3), versions: [version(3), version(2), version(1)], renumbered: 2 }) });
    const published = await store.publishing.publish();
    expect(published).toEqual({
      ok: true, renumbered: 2,
      version: { number: 3, createdAt: "2027-01-15T08:00:00.003Z", title: "A course to publish", slug: "a-course-to-publish", slides: 3 },
      versions: [3, 2, 1].map(number => ({ number, createdAt: new Date(1_800_000_000_000 + number).toISOString(), title: "A course to publish", slug: "a-course-to-publish", slides: 3 })),
    });
    expect(names()).toEqual(["slidePublishNow"]);
    // It names the course as this page last kept it, so what is published is what the person sees.
    expect(calls[0].args).toEqual([course.id, "print-1"]);
  });

  it("when publishing stops, shows the main process's own sentences as they are", async () => {
    const stops: [string, string[], "not-kept" | "failed"][] = [
      ["changed", ["The course has changes that are not kept yet."], "not-kept"],
      ["check", ["Slide 2: The picture needs a description.", "Slide 4: <b>Bold</b> & \"quoted\" words an author typed."], "failed"],
      ["format", ["This course is not one this version of Slide Builder can publish."], "failed"],
      ["files", ["A file this course names is missing: photo.webp.", "A file is not what its name says: notes.png.", "A path the course may not name: ../outside.png."], "failed"],
      ["earlier", ["Version 2 cannot be read, so the slides' numbers could not be kept."], "failed"],
      ["gone", ["This course is not kept here any more."], "failed"],
    ];
    for (const [stage, problems, why] of stops) {
      const { store, names } = await openOn({ slidePublishNow: async () => ({ published: false, stage, problems }) });
      expect(await store.publishing.publish(), stage).toEqual({ ok: false, why, problems });
      expect(names()).toEqual(["slidePublishNow"]);
    }
    const failing = await openOn({ slidePublishNow: async () => { throw refusedBy("This computer's disk is full. Make room on it, then try again."); } });
    expect(await failing.store.publishing.publish()).toEqual({ ok: false, why: "failed", problems: ["This computer's disk is full. Make room on it, then try again."] });
    // An answer that is not understood is never a published version.
    for (const answer of [undefined, null, {}, { published: "yes" }, { published: true }, { published: true, version: version(1) }, { published: false }]) {
      const odd = await openOn({ slidePublishNow: async () => answer });
      const said = await odd.store.publishing.publish();
      expect(said.ok, JSON.stringify(answer)).toBe(false);
    }
  });

  it("says where the version's files were written, what each is for and what to know about them, and shows the folder when asked", async () => {
    const sentences = ["The picture <b>harbor.png</b> & one more are used twice.", "No course file was made."];
    const shown: unknown[] = [];
    let gone = false;
    const { store } = await openOn({
      slidePublishNow: async () => ({
        published: true, version: version(1), versions: [version(1)], renumbered: 0, notes: sentences,
        folder: { grant: "0123456789abcdef0123456789abcdef", path: "C:\\Users\\Someone\\Documents\\Slide Builder\\Published\\A <course>" },
        files: [{ kind: "web", name: "a-course-to-publish-web.zip", use: "The web copy.", bytes: 5 }, { kind: "scorm", name: "a-course-to-publish-scorm12.zip", use: "For TrainLink.", bytes: 6 }],
      }),
      openFolder: async (grant: string) => { shown.push(grant); if (gone) throw refusedBy("The folder could not be opened."); },
    });
    const published = await store.publishing.publish();
    if (!published.ok || !published.folder) throw new Error("the version was not published into a folder");
    expect(published.notes).toEqual(sentences);
    expect(published.folder.where).toBe("C:\\Users\\Someone\\Documents\\Slide Builder\\Published\\A <course>");
    expect(published.folder.files).toEqual([{ name: "a-course-to-publish-web.zip", use: "The web copy." }, { name: "a-course-to-publish-scorm12.zip", use: "For TrainLink." }]);
    // Where the folder is, is words to read. The main process is asked to show it by the word it gave for it.
    expect(await published.folder.open()).toEqual({ ok: true });
    gone = true;
    expect(await published.folder.open()).toEqual({ ok: false, problem: "The folder could not be opened." });
    expect(shown).toEqual(["0123456789abcdef0123456789abcdef", "0123456789abcdef0123456789abcdef"]);
  });

  it("a version that is kept, whose files could not all be written, is neither called published nor called not published", async () => {
    const problems = ["This computer's disk is full. Make room on it, then try again."];
    const { store } = await openOn({ slidePublishNow: async () => ({ published: false, stage: "not-written", problems, version: version(2), versions: [version(2), version(1)] }) });
    expect(await store.publishing.publish()).toMatchObject({ ok: false, why: "not-written", problems, version: { number: 2 }, versions: [{ number: 2 }, { number: 1 }] });
    // Without the version it speaks of, it is a failure like any other.
    const odd = await openOn({ slidePublishNow: async () => ({ published: false, stage: "not-written", problems }) });
    expect(await odd.store.publishing.publish()).toEqual({ ok: false, why: "failed", problems });
  });

  it("publishes against the course as it was last kept from this window", async () => {
    const { store, course, calls } = await openOn({ slidePut: async () => ({ kept: true, print: "print-2", changed: 6 }), slidePublishNow: async () => ({ published: false, stage: "changed", problems: [] }) });
    await store.put(toFile(course.course));
    await store.publishing.publish();
    expect(calls.at(-1)?.args).toEqual([course.id, "print-2"]);
  });

  it("saves a version's package by asking the main process, which makes it and writes it where the person chooses", async () => {
    const answers: unknown[] = [{ saved: true }, { saved: false, why: "canceled" }, { saved: false, why: "failed", problem: "A file this version names is not there: photo.webp." }];
    const { store, course, names, calls } = await openOn({ slideSavePackage: async () => answers.shift() });
    const packages = store.publishing.packages;
    if (!packages || !("save" in packages)) throw new Error("the host offers no packages to save");
    expect(await packages.save(3, "scorm12")).toEqual({ saved: true });
    expect(await packages.save(3, "web")).toEqual({ saved: false, why: "canceled" });
    expect(await packages.save(2, "web")).toEqual({ saved: false, why: "failed", problem: "A file this version names is not there: photo.webp." });
    expect(names()).toEqual(["slideSavePackage", "slideSavePackage", "slideSavePackage"]);
    expect(calls.map(call => call.args)).toEqual([[course.id, 3, "scorm12"], [course.id, 3, "web"], [course.id, 2, "web"]]);
    const failing = await openOn({ slideSavePackage: async () => { throw refusedBy("The courses folder, or a file in it, is no longer where it was."); } });
    const theirs = failing.store.publishing.packages;
    expect(theirs && "save" in theirs && await theirs.save(1, "web")).toEqual({ saved: false, why: "failed", problem: "The courses folder, or a file in it, is no longer where it was." });
    // Anything that is not an answer is not a saved file.
    const odd = await openOn({ slideSavePackage: async () => ({ saved: "yes" }) });
    const oddPackages = odd.store.publishing.packages;
    expect(oddPackages && "save" in oddPackages && await oddPackages.save(1, "web")).toEqual({ saved: false, why: "failed", problem: "Slide Builder could not finish that. Try again." });
  });

  it("joined to the main process, publishes the course with its files, and saves a version's package again where the person chooses", async () => {
    const { page, place, root, answers, asked, shown } = program({ app: programFiles(folder()) }), host = slideDesktopHost(page), course = authored();
    answers.courseFile = put(place, "course.slide-course.zip", await written(course));
    expect((await host.courses.openFile!()).ok).toBe(true);
    const opened = await host.open(course.id);
    if (!opened.ok) throw new Error(opened.problems.join(" "));
    const { publishing } = opened.store, done = await publishing.publish();
    if (!done.ok || !done.folder) throw new Error("the course was not published into a folder");
    expect(done).toMatchObject({ version: { number: 1, title: course.title, slug: course.slug, slides: 2 }, versions: [{ number: 1 }], renumbered: 0 });
    expect(done.notes).toBeUndefined();
    // Where the page is told the files are is where they are: those three, each with what it is for.
    const { where, files } = done.folder;
    expect(where).toBe(join(root, "Published", course.title));
    expect(readdirSync(where).sort()).toEqual(files.map(file => file.name).sort());
    for (const file of files) expect(file.use, file.name).toMatch(/^The (web copy|TrainLink file \(SCORM 1\.2\)|course file)\. /);
    expect(await done.folder.open()).toEqual({ ok: true });
    expect(shown).toEqual([where]);
    expect(await publishing.versions()).toMatchObject({ versions: [{ number: 1 }], shown: null });
    const list = await host.courses.list();
    expect(list.ok && list.courses).toMatchObject([{ id: course.id, shownVersion: 1 }]);
    // Each package of that version can be had again: the bytes Publish wrote.
    if (!publishing.packages || !("save" in publishing.packages)) throw new Error("the host offers no packages to save");
    for (const [kind, name] of [["web", `${course.slug}-web.zip`], ["scorm12", `${course.slug}-scorm12.zip`]] as const) {
      answers.save = join(place, `saved again ${name}`);
      expect(await publishing.packages.save(1, kind)).toEqual({ saved: true });
      expect(readFileSync(answers.save).equals(readFileSync(join(where, name))), name).toBe(true);
    }
    answers.save = undefined;
    expect(await publishing.packages.save(1, "web")).toEqual({ saved: false, why: "canceled" });
    expect(await publishing.packages.save(7, "web")).toEqual({ saved: false, why: "failed", problem: "Version 7 of this course is not here, or cannot be read." });
    expect(asked).toEqual(["open a course file", `save ${course.slug}-web.zip`, `save ${course.slug}-scorm12.zip`, `save ${course.slug}-web.zip`]);
  });

  it("joined to the main process, says what stops a course, and publishes no course kept again from somewhere else", async () => {
    const { page, root } = program({ app: programFiles(folder()) }), host = slideDesktopHost(page), course = problemCourse();
    await page.slideStart(fileText(course));
    const opened = await host.open(course.id);
    if (!opened.ok) throw new Error(opened.problems.join(" "));
    // The screen's own check finds the same before the button is pressed: here it is the main process that says it.
    const stops = runChecks(course).filter(item => item.stops).map(item => `${item.where}: ${item.words}`);
    expect(stops.length).toBeGreaterThan(1);
    expect(await opened.store.publishing.publish()).toEqual({ ok: false, why: "failed", problems: stops });
    const kept = await page.slideOpen(course.id);
    expect(await page.slidePut(course.id, fileText(renamed(course, "Kept from another window")), kept!.print)).toMatchObject({ kept: true });
    expect(await opened.store.publishing.publish()).toMatchObject({ ok: false, why: "not-kept", problems: [expect.stringContaining("has changed since it was opened here, so nothing was published")] });
    expect(await opened.store.publishing.versions()).toEqual({ versions: [], shown: null });
    expect(readdirSync(root)).toEqual(["Slide courses"]);
  });
});

describe("Opening a course file", () => {
  it("only asks the main process, which shows the window, reads the file, checks it and keeps the course: the page reads no file", async () => {
    const answers: unknown[] = [{ opened: true, course: listedAs("abcd1234ef", "Opened from a file") }, { opened: false, why: "canceled" }];
    const stand = standIn({ slideOpenFile: async () => answers.shift() });
    const host = slideDesktopHost(stand.bridge);
    expect(await host.courses.openFile!()).toEqual({ ok: true, course: { id: "abcd1234ef", title: "Opened from a file", updatedAt: "2027-01-15T08:00:00.000Z", shownVersion: null } });
    expect(await host.courses.openFile!()).toEqual({ ok: false, canceled: true });
    expect(stand.names()).toEqual(["slideOpenFile", "slideOpenFile"]);
    expect(stand.calls.map(call => call.args)).toEqual([[], []]);
  });

  it("a file chosen from the menu is opened the same way, by the word the main process gave for it", async () => {
    const stand = standIn({ slideOpenFile: async () => ({ opened: true, course: listedAs("abcd1234ef", "Opened from the menu") }) });
    const host = slideDesktopHost(stand.bridge);
    expect(await host.openCourseFile("0123456789abcdef0123456789abcdef")).toMatchObject({ ok: true, course: { title: "Opened from the menu" } });
    expect(stand.calls.map(call => call.args)).toEqual([["0123456789abcdef0123456789abcdef"]]);
  });

  it("hands on what there is to know about the files that came with it", async () => {
    const notes = ["The picture <b>harbor.png</b> did not come with this file."];
    for (const [given, handed] of [[notes, notes], [[], undefined], [undefined, undefined], ["none", undefined]] as const) {
      const host = slideDesktopHost(standIn({ slideOpenFile: async () => ({ opened: true, course: listedAs("abcd1234ef", "Opened from a file"), notes: given }) }).bridge);
      const opened = await host.courses.openFile!();
      expect(opened.ok && opened.notes, JSON.stringify(given)).toEqual(handed);
    }
  });

  it("the open course is saved as a course file, with its files, by the main process: the page makes no zip", async () => {
    const answers: unknown[] = [{ saved: true }, { saved: false, why: "canceled" }, { saved: false, why: "failed", problem: "A file this course names is not there: photo.webp." }, { saved: "yes" }];
    const { store, course, calls } = await openOn({ slideSaveCourseFile: async () => answers.shift() });
    expect(await store.saveFile!()).toEqual({ saved: true });
    expect(await store.saveFile!()).toEqual({ saved: false, why: "canceled" });
    expect(await store.saveFile!()).toEqual({ saved: false, why: "failed", problem: "A file this course names is not there: photo.webp." });
    expect(await store.saveFile!()).toEqual({ saved: false, why: "failed", problem: "Slide Builder could not finish that. Try again." });
    expect(calls.map(call => [call.name, ...call.args])).toEqual(Array(4).fill(["slideSaveCourseFile", course.id, "print-1"]));
    const failing = await openOn({ slideSaveCourseFile: async () => { throw refusedBy("The courses folder, or a file in it, is no longer where it was."); } });
    expect(await failing.store.saveFile!()).toEqual({ saved: false, why: "failed", problem: "The courses folder, or a file in it, is no longer where it was." });
  });

  it("joined to the main process, a course saved as a course file opens again as the same course with its files", async () => {
    const { page, place, answers, asked } = program({ app: programFiles(folder()) }), host = slideDesktopHost(page), course = authored();
    answers.courseFile = put(place, "course.slide-course.zip", await written(course));
    await host.courses.openFile!();
    const opened = await host.open(course.id);
    if (!opened.ok) throw new Error(opened.problems.join(" "));
    const path = answers.save = join(place, "saved by the person.slide-course.zip");
    expect(await opened.store.saveFile!()).toEqual({ saved: true });
    expect(asked).toEqual(["open a course file", `save ${course.slug}.slide-course.zip`]);
    answers.courseFile = path;
    const again = await host.courses.openFile!();
    expect(again).toMatchObject({ ok: true, course: { title: course.title } });
    expect(again.ok && again.notes).toBeUndefined();
    // It is a second course, with a copy of every file of the first.
    if (!again.ok) return;
    expect(again.course.id).not.toBe(course.id);
    expect((await page.slideFiles(again.course.id)).map(file => file.src).sort()).toEqual((await page.slideFiles(course.id)).map(file => file.src).sort());
  });

  it("a file that is refused is said so with the main process's sentence, as it is", async () => {
    const sentence = "This course file cannot be opened. It names a file outside the course: <img src=x onerror=alert(1)> & more.";
    const host = slideDesktopHost(standIn({ slideOpenFile: async () => ({ opened: false, why: "refused", problem: sentence }) }).bridge);
    expect(await host.courses.openFile!()).toEqual({ ok: false, problems: [sentence] });
    const failing = slideDesktopHost(standIn({ slideOpenFile: async () => { throw refusedBy("This course file cannot be opened. It is larger than a course file can be."); } }).bridge);
    expect(await failing.courses.openFile!()).toEqual({ ok: false, problems: ["This course file cannot be opened. It is larger than a course file can be."] });
    for (const answer of [undefined, null, {}, { opened: "yes" }, { opened: true }, { opened: true, course: { id: 5 } }, { opened: false }]) {
      const odd = slideDesktopHost(standIn({ slideOpenFile: async () => answer }).bridge);
      expect(await odd.courses.openFile!(), JSON.stringify(answer)).toEqual({ ok: false, problems: ["Slide Builder could not finish that. Try again."] });
    }
  });

  it("joined to the main process, a course file is a new course with its pictures, from the button and from the menu", async () => {
    const { page, place, answers, asked, chosen, ask } = program(), host = slideDesktopHost(page);
    const picture = png(640, 480), src = `bucket:${createHash("sha256").update(picture).digest("hex")}.png`;
    const sent = made("Sent by a colleague", course => { course.media.push({ id: "mpicture01", kind: "picture", src, type: "image/png", bytes: picture.length, width: 640, height: 480, alt: "A plain picture." }); });
    const zipped = await courseFile({ file: toFile(sent.course), read: async () => picture, applicationFiles: [], zip: { deflate: async data => deflateRawSync(data), crc32: data => crc32(data) } });
    if (!zipped.ok) throw new Error(zipped.problems.join(" "));
    const parts: Uint8Array[] = [];
    for await (const part of zipped.file.data()) parts.push(part.slice());
    const path = answers.courseFile = join(place, "sent.slide-course.zip");
    writeFileSync(path, Buffer.concat(parts));
    const byButton = await host.courses.openFile!();
    expect(byButton).toMatchObject({ ok: true, course: { id: sent.id, title: "Sent by a colleague" } });
    expect(byButton.ok && byButton.notes).toBeUndefined();
    expect(asked).toEqual(["open a course file"]);
    const opened = await host.open(sent.id);
    if (!opened.ok) throw new Error(opened.problems.join(" "));
    const shown = await ask(opened.store.media.address(src));
    expect([shown.status, new Uint8Array(await shown.arrayBuffer())]).toEqual([200, picture]);
    // The same file again, from the menu: a second course, and no window. Its word is good once.
    const token = "0123456789abcdef0123456789abcdef";
    chosen.set(token, { path, name: "sent.slide-course.zip" });
    const byMenu = await host.openCourseFile(token);
    expect(byMenu).toMatchObject({ ok: true, course: { title: "Sent by a colleague" } });
    expect(byMenu.ok && byMenu.course.id).not.toBe(sent.id);
    expect(await host.openCourseFile(token)).toMatchObject({ ok: false, problems: [expect.stringContaining("Choose it again")] });
    expect(asked).toEqual(["open a course file"]);
    const list = await host.courses.list();
    expect(list.ok && list.courses).toHaveLength(2);
    // A course's words alone open too, and what did not come with them is said. A file that is no course is refused.
    answers.courseFile = join(place, "words.slides.json");
    writeFileSync(answers.courseFile, sent.text);
    const bare = await host.courses.openFile!();
    expect(bare.ok && bare.notes).toEqual([expect.stringMatching(/^One file this course uses did not come with it/)]);
    writeFileSync(answers.courseFile, "{ not a course");
    expect(await host.courses.openFile!()).toMatchObject({ ok: false, problems: [expect.stringMatching(/^This course file cannot be opened\./)] });
    answers.courseFile = undefined;
    expect(await host.courses.openFile!()).toEqual({ ok: false, canceled: true });
  });
});

describe("Saving a file on the person's computer", () => {
  it("asks where it goes in the system's own window, then writes it there whole", async () => {
    const { page, answers, asked, place } = program(), host = slideDesktopHost(page);
    const text = made("A course to save").text;
    answers.save = join(place, "saved by the person.slides.json");
    let askedFor = 0;
    expect(await host.save("a-course-to-save.slides.json", "application/json", () => { askedFor++; return text; })).toEqual({ saved: true });
    expect(asked).toEqual(["save a-course-to-save.slides.json"]);
    expect(readFileSync(answers.save, "utf8")).toBe(text);
    expect(askedFor).toBe(1);
    // A file made of pieces is written piece by piece, in order.
    answers.save = join(place, "captions.vtt");
    expect(await host.save("captions.vtt", "text/vtt", () => ["WEBVTT\n\n", new TextEncoder().encode("00:00.000 --> 00:02.000\n"), "A line.\n"])).toEqual({ saved: true });
    expect(readFileSync(answers.save, "utf8")).toBe("WEBVTT\n\n00:00.000 --> 00:02.000\nA line.\n");
  });

  it("makes nothing when the person chooses nowhere: the file's contents are not even asked for", async () => {
    const { page } = program(), host = slideDesktopHost(page);
    let askedFor = 0;
    expect(await host.save("a-course.slides.json", "application/json", () => { askedFor++; return "words"; })).toEqual({ saved: false, why: "canceled" });
    expect(askedFor).toBe(0);
  });

  it("says why when the file cannot be written, and leaves no part of it", async () => {
    const stand = standIn({ slideChooseSave: async () => ({ grant: "grant-1", path: "somewhere" }), writeBegin: async () => "writer-1", writeChunk: async () => { throw refusedBy("This computer's disk is full. Make room on it, then try again."); }, writeCancel: async () => undefined });
    expect(await slideDesktopHost(stand.bridge).save("a-course.slides.json", "application/json", () => "words")).toEqual({ saved: false, why: "failed", problem: "This computer's disk is full. Make room on it, then try again." });
    expect(stand.names()).toEqual(["slideChooseSave", "writeBegin", "writeChunk", "writeCancel"]);
    const refused = standIn({ slideChooseSave: async () => { throw refusedBy("Slide Builder did not understand that request."); } });
    expect(await slideDesktopHost(refused.bridge).save("a report.txt", "text/plain", () => "words")).toEqual({ saved: false, why: "failed", problem: "Slide Builder did not understand that request." });
    // Contents that cannot be made are a failure too, not a file with nothing in it.
    const making = standIn({ slideChooseSave: async () => ({ grant: "grant-1", path: "somewhere" }) });
    expect(await slideDesktopHost(making.bridge).save("a-course.slides.json", "application/json", () => { throw new Error("could not be made"); })).toEqual({ saved: false, why: "failed", problem: "Slide Builder could not finish that. Try again." });
    expect(making.names()).toEqual(["slideChooseSave"]);
  });

  it("cuts a file into pieces no larger than one call carries, and never inside a letter", () => {
    const words = `${"a".repeat(10)}\u{1F600}${"é".repeat(7)}`;
    const cut = [...pieces(words, 9)];
    expect(cut.every(piece => piece.length <= 9)).toBe(true);
    expect(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(cut))).toBe(words);
    for (const piece of cut) expect(() => new TextDecoder("utf-8", { fatal: true }).decode(piece)).not.toThrow();
    const bytes = new Uint8Array(25).map((_, at) => at);
    expect([...pieces([bytes, "ab"], 10)].map(piece => piece.length)).toEqual([10, 10, 5, 2]);
    expect(Buffer.concat([...pieces(bytes, 10)])).toEqual(Buffer.from(bytes));
    expect([...pieces("", 10)]).toEqual([]);
  });
});

describe("Closing the window with a course open", () => {
  const work = (unkept: boolean, keep: () => Promise<boolean>): OpenWork & { asked: number } => { const self = { asked: 0, unkept: () => unkept, keep: () => { self.asked++; return keep(); } }; return self; };
  const settled = () => new Promise(resolve => setTimeout(resolve, 20));

  it("with no course open, or nothing left to keep, the window closes at once", async () => {
    const { page, say, closed, held } = program(), host = slideDesktopHost(page);
    say({ type: "closing" });
    await settled();
    expect([closed(), held()]).toEqual([1, 0]);
    const open = work(false, async () => true);
    host.leaving(open);
    say({ type: "closing" });
    await settled();
    expect([closed(), held(), open.asked]).toEqual([2, 0, 0]);
  });

  it("with changes not kept, they are kept first, and then the window closes", async () => {
    const { page, say, closed, held } = program(), host = slideDesktopHost(page);
    const open = work(true, async () => true);
    host.leaving(open);
    say({ type: "closing" });
    await settled();
    expect([closed(), held(), open.asked]).toEqual([1, 0, 1]);
  });

  it("with changes that cannot be kept, the window stays open and the person is asked; it closes only if they say so", async () => {
    for (const [keep, choice, closes] of [[async () => false, "stay", 0], [async () => false, "go", 1], [async () => { throw new Error("keeping failed"); }, "stay", 0], [async () => "yes" as unknown as boolean, "stay", 0]] as const) {
      const { page, say, closed, held } = program();
      let asked = 0;
      const host = slideDesktopHost(page, { ask: async () => { asked++; expect(held()).toBe(1); return choice; } });
      const open = work(true, keep);
      host.leaving(open);
      say({ type: "closing" });
      await settled();
      expect([closed(), held(), asked, open.asked]).toEqual([closes, 1, 1, 1]);
    }
  });

  it("with nobody to ask, the window stays open: work is never dropped without a word", async () => {
    const { page, say, closed, held } = program(), host = slideDesktopHost(page);
    host.leaving(work(true, async () => false));
    say({ type: "closing" });
    await settled();
    expect([closed(), held()]).toEqual([0, 1]);
  });

  it("closed a second time while the person is being asked, the window stays open until they have chosen", async () => {
    // The main process waits eight seconds for an answer to each closing, and then closes the window whatever is unkept.
    for (const [choice, closes] of [["stay", 0], ["go", 1]] as const) {
      const { page, say, closed, held } = program();
      let asked = 0, choose: (choice: "stay" | "go") => void = () => undefined;
      const host = slideDesktopHost(page, { ask: () => { asked++; return new Promise(resolve => { choose = resolve; }); } });
      const open = work(true, async () => false);
      host.leaving(open);
      say({ type: "closing" });
      await settled();
      expect([closed(), held(), asked]).toEqual([0, 1, 1]);
      say({ type: "closing" });
      say({ type: "closing" });
      await settled();
      expect([closed(), held(), asked, open.asked]).toEqual([0, 3, 1, 1]);
      choose(choice);
      await settled();
      expect([closed(), held(), asked]).toEqual([closes, 3, 1]);
      // The next time the window is closed, everything is asked again from the start.
      if (choice === "go") continue;
      say({ type: "closing" });
      await settled();
      expect([closed(), held(), asked, open.asked]).toEqual([0, 4, 2, 2]);
    }
  });

  it("the person can have it tried again: kept this time, the window closes as was asked; if not, they are asked again", async () => {
    const { page, say, closed, held } = program();
    const about: NotKept[] = [], choices: ("again" | "stay")[] = ["again", "again", "stay"];
    let keeps = false, told = 0;
    const host = slideDesktopHost(page, { ask: async one => { about.push(one); if (about.length === 2) keeps = true; return choices.shift()!; }, kept: () => { told++; expect(about.length).toBe(2); } });
    const open = work(true, async () => keeps);
    host.leaving(open);
    say({ type: "closing" });
    await settled();
    expect([about.length, open.asked, closed(), told]).toEqual([2, 3, 1, 1]);
    // The window was held open each time the person was asked.
    expect(held()).toBe(2);
    expect(about.map(one => one.going)).toEqual(["close", "close"]);
  });

  it("the person is told why it could not be kept, and whether a copy of the course as it is now is put aside", async () => {
    // `holds`: what the main process gives back as the copy put aside. Only the very text handed over counts as the copy.
    for (const [holds, aside] of [["the latest", true], ["an older one", false], ["nothing", false], ["a failure", false]] as const) {
      let text = "";
      const about: NotKept[] = [];
      const { store, host, course, say, names } = await openOn({
        slidePut: async () => { throw refusedBy("This computer's disk is full. Make room on it, then try again."); },
        slideAsidePut: async (_id: string, file: string) => { text = file; },
        slideAsideGet: async () => { if (holds === "a failure") throw refusedBy("The copy could not be read."); return holds === "the latest" ? text : holds === "an older one" ? "{}" : null; },
        closeHeld: async () => undefined, closeReady: async () => undefined,
      }, { ask: async one => { about.push(one); return "stay"; } });
      const changed = renamed(course.course, "Changed");
      await store.aside.put(fileText(changed));
      host.leaving({ unkept: () => true, keep: async () => (await store.put(toFile(changed))).kept });
      say("closing");
      await settled();
      expect(about, holds).toEqual([{ going: "close", why: "This computer's disk is full. Make room on it, then try again.", aside }]);
      expect(names()).toContain("closeHeld");
      expect(names()).not.toContain("closeReady");
    }
  });

  it("answers one closing at a time, and stops asking about a course once it is closed", async () => {
    const { page, say, closed, held } = program(), host = slideDesktopHost(page);
    let finish: (kept: boolean) => void = () => undefined;
    const open = work(true, () => new Promise<boolean>(resolve => { finish = resolve; }));
    const stop = host.leaving(open);
    say({ type: "closing" });
    say({ type: "closing" });
    await settled();
    expect(open.asked).toBe(1);
    finish(true);
    await settled();
    expect([closed(), held()]).toEqual([1, 0]);
    // The editor is left: the next closing has no course to ask about.
    stop();
    say({ type: "closing" });
    await settled();
    expect([closed(), held(), open.asked]).toEqual([2, 0, 1]);
  });

  it("a course opened after another is the one asked about", async () => {
    const { page, say, closed } = program(), host = slideDesktopHost(page);
    const first = work(true, async () => true), second = work(true, async () => true);
    const stopFirst = host.leaving(first);
    host.leaving(second);
    // Leaving the first editor late does not forget the second.
    stopFirst();
    say({ type: "closing" });
    await settled();
    expect([first.asked, second.asked, closed()]).toEqual([0, 1, 1]);
  });
});

describe("Leaving a course for another screen", () => {
  const settled = () => new Promise(resolve => setTimeout(resolve, 20));

  it("is let go at once when everything is kept, and is kept first when it is not", async () => {
    const asked: NotKept[] = [];
    const host = slideDesktopHost(standIn().bridge, { ask: async one => { asked.push(one); return "stay"; } });
    expect(await host.leaveCourse()).toBe(true);
    let kept = 0, unkept = false;
    host.leaving({ unkept: () => unkept, keep: async () => { kept++; unkept = false; return true; } });
    expect([await host.leaveCourse(), kept]).toEqual([true, 0]);
    unkept = true;
    expect([await host.leaveCourse(), kept]).toEqual([true, 1]);
    expect(asked).toEqual([]);
  });

  it("with changes that could not be kept, the person is asked before they are left behind", async () => {
    for (const [choice, leaves] of [["stay", false], ["go", true]] as const) {
      const asked: NotKept[] = [];
      const host = slideDesktopHost(standIn().bridge, { ask: async one => { asked.push(one); return choice; } });
      let tried = 0;
      host.leaving({ unkept: () => true, keep: async () => { tried++; return false; } });
      expect(await host.leaveCourse()).toBe(leaves);
      expect([tried, asked]).toEqual([1, [{ going: "leave", why: "", aside: false }]]);
      // The editor's own way out has just tried to keep the course: the person is asked at once.
      expect(await host.mayLeave()).toBe(leaves);
      expect([tried, asked.length]).toEqual([1, 2]);
    }
    // With nobody to ask, the course stays open.
    const alone = slideDesktopHost(standIn().bridge);
    alone.leaving({ unkept: () => true, keep: async () => false });
    expect([await alone.leaveCourse(), await alone.mayLeave()]).toEqual([false, false]);
  });

  it("closing the window while the person is being asked keeps it open, and asks nothing more", async () => {
    let choose: (choice: "stay") => void = () => undefined, asked = 0;
    const stand = standIn({ closeHeld: async () => undefined, closeReady: async () => undefined });
    const host = slideDesktopHost(stand.bridge, { ask: () => { asked++; return new Promise(resolve => { choose = resolve; }); } });
    host.leaving({ unkept: () => true, keep: async () => false });
    const leaving = host.mayLeave();
    stand.say("closing");
    await settled();
    expect([asked, stand.names()]).toEqual([1, ["closeHeld"]]);
    choose("stay");
    expect(await leaving).toBe(false);
    await settled();
    expect(stand.names()).toEqual(["closeHeld"]);
  });
});

describe("The host as the screens meet it", () => {
  it("shows every screen in one page, and frames the two pages the program serves for a frame", () => {
    const host = slideDesktopHost(standIn().bridge);
    expect(host.nav.place()).toEqual({ screen: "list" });
    expect(host.nav.address({ screen: "editor", course: "abcd1234ef" })).toBeNull();
    expect(host.frames.canvas).toBe("/slide-canvas.html");
    expect(host.frames.preview({ course: "abcd1234ef", start: "slide 1&2", view: "reading" })).toBe("/slide-preview.html?start=slide%201%262&view=reading");
    for (const address of [host.frames.canvas, host.frames.preview({ course: "abcd1234ef", start: "s", view: "slide" })]) expect(isSlideFrame(new URL(address, "slide-builder://app").pathname), address).toBe(true);
  });

  it("says where work is kept as a program on this computer says it, and goes by the program's name", () => {
    const host = slideDesktopHost(standIn().bridge);
    expect(host.words).toEqual({ keptAgain: WORDS.shell.keptAgain, asideBody: WORDS.shell.asideBody, newer: WORDS.shell.newer, product: "Slide Builder" });
    expect(JSON.stringify(host.words)).not.toMatch(/server|browser|website|another window/i);
  });

  it("names no application a course is for: that is the course's own to say", () => {
    const source = readFileSync(join(import.meta.dirname, "../../slides/renderer/slide-host.ts"), "utf8");
    expect(source).not.toMatch(/\bdsd\b|\bdhs\b|One DSD|One DHS|APPLICATIONS/i);
  });

  it("reads the words of a refusal, and never passes on what the system itself said", () => {
    expect(said(refusedBy("The courses folder cannot be opened."))).toBe("The courses folder cannot be opened.");
    expect(said(refusedBy("Two lines.\nThe second."))).toBe("Two lines.\nThe second.");
    // The main process answers a call it does not take from this page this way.
    expect(said(new Error("Error invoking remote method 'slide-builder:slideList': Error: Refused: Slide Builder did not understand that request."))).toBe("Slide Builder did not understand that request.");
    for (const other of [new Error("ENOENT: no such file or directory, open 'C:\\Users\\someone'"), new Error("Error invoking remote method 'slide-builder:slidePut': Error: EPERM"), "a string", undefined, null, 5, {}]) expect(said(other)).toBe("Slide Builder could not finish that. Try again.");
  });
});
