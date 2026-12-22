import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { apply, newCourse, openFile, toFile, type Action, type Draft } from "@/lib/courses/builder/draft";
import {
  addCourse, AUTOMATIC_LIMIT, changedSinceDownload, copyCourse, deleteCourse, draftOf, DRAFT_KEY, fileId, fileName, fileText, fingerprint, isQuotaError,
  keepCourse, keepVersion, markDownloaded, memoryStore, moveDraft, replaceCourse, restoreVersion, shortOfRoom, singleDraftStore, undoRestore, type CourseStore,
} from "@/lib/courses/builder/store";

/** Where the course builder keeps courses (lib/courses/builder/store.ts), tried on the store kept in memory. */
const toolkitText = readFileSync("data/courses/equity-analysis-toolkit.json", "utf8");
const open = (value: unknown): Draft => { const opened = openFile(value); if (!opened.ok) throw new Error(opened.problem); return opened.draft; };
const must = (draft: Draft, action: Action): Draft => { const result = apply(draft, action); if (result.refused) throw new Error(result.refused); return result.draft; };
const retitle = (draft: Draft, title: string) => must(draft, { type: "set", target: { at: "course" }, path: ["title"], value: title });
const storage = (kept: Record<string, string> = {}) => {
  const items = new Map(Object.entries(kept));
  return { items, getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => { items.set(k, v); }, removeItem: (k: string) => { items.delete(k); } };
};
const day = Date.UTC(2026, 11, 22, 15);
const hour = 3_600_000;

describe("moving the single draft into the list", () => {
  const envelope = () => JSON.stringify({ file: toFile(newCourse("Meeting a new colleague")), openedOrder: undefined });

  it("keeps the draft as a course, then removes the old draft", async () => {
    const store = memoryStore(), browser = storage({ [DRAFT_KEY]: envelope() });
    const moved = await moveDraft(store, browser, day);
    expect(moved?.title).toBe("Meeting a new colleague");
    expect((await store.list()).map(record => record.title)).toEqual(["Meeting a new colleague"]);
    expect(browser.items.has(DRAFT_KEY)).toBe(false);
    // Once moved, there is nothing more to move.
    expect(await moveDraft(store, browser, day)).toBeNull();
  });

  it("leaves the old draft in place when the course could not be kept", async () => {
    const browser = storage({ [DRAFT_KEY]: envelope() });
    const refusing: CourseStore = { ...memoryStore(), put: () => Promise.reject(new DOMException("No room.", "QuotaExceededError")) };
    await expect(moveDraft(refusing, browser, day)).rejects.toThrow("No room.");
    expect(browser.items.get(DRAFT_KEY)).toBe(envelope());
    // A draft that cannot be read is left as it is too.
    const broken = storage({ [DRAFT_KEY]: JSON.stringify({ file: { format: "course-builder", version: 1, course: { title: "" }, look: {} } }) });
    await expect(moveDraft(memoryStore(), broken, day)).rejects.toThrow(/does not fit the course format/);
    expect(broken.items.has(DRAFT_KEY)).toBe(true);
  });

  it("keeps the Toolkit's step-to-lesson order with it", async () => {
    const draft = open(JSON.parse(toolkitText));
    const store = memoryStore(), browser = storage({ [DRAFT_KEY]: JSON.stringify({ file: toFile(draft), openedOrder: draft.openedOrder }) });
    const moved = (await moveDraft(store, browser, day))!;
    expect(moved.openedOrder).toEqual(draft.openedOrder);
    expect(draftOf(moved)?.openedOrder).toEqual(draft.openedOrder);
  });
});

describe("courses kept side by side", () => {
  it("keeps two courses and opens each as it was left", async () => {
    const store = memoryStore();
    const first = await addCourse(store, newCourse("First course"), "course-first", day);
    const second = await addCourse(store, newCourse("Second course"), "course-second", day + 1);
    await keepCourse(store, first.id, must(draftOf(first)!, { type: "addLesson", title: "A second lesson" }), day + 2);
    await keepCourse(store, second.id, retitle(draftOf(second)!, "Second course, rewritten"), day + 3);
    const list = await store.list();
    expect(list.map(record => [record.title, record.lessons])).toEqual([["Second course, rewritten", 1], ["First course", 2]]);
    expect(draftOf((await store.get("course-first"))!)!.course.lessons.map(lesson => lesson.title)).toEqual(["Lesson 1", "A second lesson"]);
    expect(draftOf((await store.get("course-second"))!)!.course.title).toBe("Second course, rewritten");
  });

  it("names its course file after the title, and keeps the course's id in it", async () => {
    const record = await addCourse(memoryStore(), newCourse("Meeting a new colleague"), "course-abc", day);
    const text = fileText(record.id, record.file);
    expect(fileId(JSON.parse(text))).toBe("course-abc");
    expect(fileName(record.title)).toBe("meeting-a-new-colleague.course.json");
    // The id does not change the course a file holds.
    expect(toFile(open(JSON.parse(text)))).toEqual(record.file);
  });

  it("keeps the course as it was when a course file with its id replaces it", async () => {
    const store = memoryStore();
    const kept = await addCourse(store, newCourse("Meeting a new colleague"), "course-abc", day);
    const replaced = await replaceCourse(store, kept.id, retitle(newCourse("x"), "From the file"), day + 1);
    expect(replaced.title).toBe("From the file");
    const [version] = await store.listVersions(kept.id);
    expect(version).toMatchObject({ reason: "replace", title: "Meeting a new colleague", lessons: 1, blocks: 1 });
  });
});

describe("a copy of a course", () => {
  it("has a new title and id, the same lessons and backgrounds, and leaves out the Toolkit's own parts, named", async () => {
    const store = memoryStore();
    let draft = open(JSON.parse(toolkitText));
    const first = draft.course.lessons[0];
    draft = must(draft, { type: "background", lesson: first.id, block: first.blocks[0].key, value: "navy" });
    const original = await addCourse(store, draft, "course-toolkit", day);
    const { record, left } = await copyCourse(store, original.id, `${original.title} (copy)`, day + 1);
    expect(record.id).not.toBe(original.id);
    expect(record.title).toBe(`${original.title} (copy)`);
    expect(fileName(record.title)).not.toBe(fileName(original.title));
    expect(record.file.course.lessons.map(lesson => lesson.id)).toEqual(original.file.course.lessons.map(lesson => lesson.id));
    expect(record.file.look).toEqual(original.file.look);
    expect(record.file.look.backgrounds[first.id][0]).toBe("navy");
    expect(Object.keys(record.file.course)).not.toEqual(expect.arrayContaining(["full"]));
    for (const part of ["full", "scan", "mapping"]) expect(part in record.file.course, part).toBe(false);
    expect(record.openedOrder).toBeUndefined();
    expect(left).toEqual(["the full analysis worksheet", "the adapted scan worksheet", "the table that ties each step of the analysis tool to a lesson"]);
    // The original is as it was.
    expect((await store.get(original.id))!.file).toEqual(original.file);
    expect((await store.list())).toHaveLength(2);
  });

  it("leaves nothing out of a course written here", async () => {
    const store = memoryStore();
    const original = await addCourse(store, newCourse("Meeting a new colleague"), "course-a", day);
    expect((await copyCourse(store, original.id, "Meeting a new colleague (copy)", day)).left).toEqual([]);
  });
});

describe("deleting a course", () => {
  it("removes the course and every version of it, and nothing of another course", async () => {
    const store = memoryStore();
    const gone = await addCourse(store, newCourse("Going"), "course-going", day);
    const stays = await addCourse(store, newCourse("Staying"), "course-staying", day);
    await keepVersion(store, gone, { name: "First draft" }, day);
    await keepVersion(store, gone, { reason: "daily" }, day + 1);
    await keepVersion(store, stays, { name: "Kept" }, day);
    expect(await deleteCourse(store, gone.id)).toBe(2);
    expect(await store.get(gone.id)).toBeUndefined();
    expect(await store.listVersions(gone.id)).toEqual([]);
    expect((await store.listVersions(stays.id)).map(version => version.name)).toEqual(["Kept"]);
  });
});

describe("versions", () => {
  it("keeps up to 20 automatic versions, removing the oldest first, and keeps every named version", async () => {
    const store = memoryStore();
    const record = await addCourse(store, newCourse("Meeting a new colleague"), "course-a", day);
    await keepVersion(store, record, { name: "Before review" }, day);
    await keepVersion(store, record, {}, day + 1);
    for (let n = 0; n < AUTOMATIC_LIMIT + 5; n++) await keepVersion(store, record, { reason: "daily" }, day + 10 + n);
    const versions = await store.listVersions(record.id);
    const automatic = versions.filter(version => version.reason);
    expect(automatic).toHaveLength(AUTOMATIC_LIMIT);
    expect(Math.min(...automatic.map(version => version.time))).toBe(day + 15);
    expect(versions.filter(version => !version.reason).map(version => version.name ?? "")).toEqual(["", "Before review"]);
    // The newest comes first.
    expect(versions[0].time).toBe(day + 10 + AUTOMATIC_LIMIT + 4);
  });

  it("keeps the course as it is before a restore, so Undo brings it back", async () => {
    const store = memoryStore();
    const start = await addCourse(store, newCourse("Meeting a new colleague"), "course-a", day);
    const named = await keepVersion(store, start, { name: "One lesson" }, day + 1);
    const { record: grown } = await keepCourse(store, start.id, must(draftOf(start)!, { type: "addLesson", title: "Second" }), day + 2);
    expect(grown.lessons).toBe(2);
    const { record: restored, before } = await restoreVersion(store, start.id, named.time, day + 3);
    expect(restored.lessons).toBe(1);
    expect(before).toMatchObject({ reason: "restore", lessons: 2 });
    expect((await store.listVersions(start.id)).map(version => version.reason ?? version.name)).toEqual(["restore", "daily", "One lesson"]);
    const undone = await undoRestore(store, before, day + 4);
    expect(undone.lessons).toBe(2);
    expect(draftOf((await store.get(start.id))!)!.course.lessons.map(lesson => lesson.title)).toEqual(["Lesson 1", "Second"]);
  });

  it("keeps the state before the day's first change, once a day while the course is written", async () => {
    const store = memoryStore();
    let draft = newCourse("Meeting a new colleague");
    await addCourse(store, draft, "course-a", day);
    for (const [n, at] of [day + hour, day + 2 * hour, day + 3 * hour, day + 30 * hour].entries()) {
      draft = retitle(draft, `Title ${n}`);
      await keepCourse(store, "course-a", draft, at);
    }
    const daily = (await store.listVersions("course-a")).filter(version => version.reason === "daily");
    expect(daily.map(version => version.title)).toEqual(["Title 2", "Meeting a new colleague"]);
    // Nothing changed: nothing is kept.
    const before = await store.get("course-a");
    expect((await keepCourse(store, "course-a", draft, day + 50 * hour)).record).toEqual(before);
  });
});

describe("the change marker", () => {
  it("turns on after a change and clears when the course file is downloaded", async () => {
    const store = memoryStore();
    let record = await addCourse(store, newCourse("Meeting a new colleague"), "course-a", day);
    expect(changedSinceDownload(record)).toBe(false);
    // Downloaded: the fingerprint of the very words saved.
    record = (await markDownloaded(store, record.id, await fingerprint(fileText(record.id, record.file))))!;
    expect(changedSinceDownload(record)).toBe(false);
    record = (await keepCourse(store, record.id, retitle(draftOf(record)!, "Meeting a new colleague well"), day + 1)).record;
    expect(changedSinceDownload(record)).toBe(true);
    expect(changedSinceDownload((await store.list())[0])).toBe(true);
    record = (await markDownloaded(store, record.id, await fingerprint(fileText(record.id, record.file))))!;
    expect(changedSinceDownload(record)).toBe(false);
    // Changing the course back to the words downloaded clears it as well.
    record = (await keepCourse(store, record.id, retitle(draftOf(record)!, "Something else"), day + 2)).record;
    record = (await keepCourse(store, record.id, retitle(draftOf(record)!, "Meeting a new colleague well"), day + 3)).record;
    expect(changedSinceDownload(record)).toBe(false);
  });

  it("is a SHA-256 fingerprint", async () => {
    expect(await fingerprint("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});

describe("a browser that can keep one course", () => {
  it("keeps it in the single draft, as before there was a list", async () => {
    const browser = storage();
    const store = singleDraftStore(browser);
    expect(store.capacity).toBe(1);
    const record = await addCourse(store, newCourse("Meeting a new colleague"), "course-a", day);
    expect(JSON.parse(browser.items.get(DRAFT_KEY)!).file).toEqual(record.file);
    expect(await store.list()).toEqual([record]);
    // Moving the draft into a list does not apply here.
    expect(await moveDraft(store, browser, day)).toBeNull();
    await addCourse(store, newCourse("Another course"), "course-b", day);
    expect((await store.list()).map(item => item.title)).toEqual(["Another course"]);
    await store.remove("course-b");
    expect(browser.items.has(DRAFT_KEY)).toBe(false);
  });

  it("opens the draft an earlier visit kept", async () => {
    const browser = storage({ [DRAFT_KEY]: JSON.stringify({ file: toFile(newCourse("Kept before")) }) });
    expect((await singleDraftStore(browser).list()).map(item => item.title)).toEqual(["Kept before"]);
  });
});

describe("room left in the browser", () => {
  it("notices a refusal for want of room, and less than a tenth left", async () => {
    expect(isQuotaError(new DOMException("The quota has been exceeded.", "QuotaExceededError"))).toBe(true);
    expect(isQuotaError(new Error("Something else"))).toBe(false);
    expect(await shortOfRoom(async () => ({ quota: 1000, usage: 950 }))).toBe(true);
    expect(await shortOfRoom(async () => ({ quota: 1000, usage: 500 }))).toBe(false);
    expect(await shortOfRoom(undefined)).toBe(false);
    expect(await shortOfRoom(() => Promise.reject(new Error("No estimate.")))).toBe(false);
  });
});
