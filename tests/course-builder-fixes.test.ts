import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checks, placesOf, stopping, unusedFiles } from "@/lib/courses/builder/checks";
import { apply, forPackages, newCourse, openFile, toFile, type Action, type Draft } from "@/lib/courses/builder/draft";
import { historyFiles, record, startHistory, undo } from "@/lib/courses/builder/history";
import { COURSE_LIMIT, inFileAddress, roomProblem, type InFile } from "@/lib/courses/builder/in-file";
import { bringIn, readNotes } from "@/lib/courses/builder/notes";
import { packageFailure } from "@/lib/courses/builder/publish";
import {
  addCourse, AUTOMATIC_LIMIT, clearRescue, copyCourse, downloadParts, downloadText, fileText, keepCourse, keepVersion, keptFile, memoryStore, recoverRescued,
  rescue, RESCUE_KEY, restoreVersion, singleDraftStore, type CourseStore,
} from "@/lib/courses/builder/store";
import { readSource } from "@/scripts/courses/export";
import { homeFor } from "@/lib/courses/schema";

/** The confirmed findings of the builder's review, each tried as an author would meet it. */
const must = (draft: Draft, action: Action): Draft => { const result = apply(draft, action); if (result.refused) throw new Error(result.refused); return result.draft; };
const refused = (draft: Draft, action: Action) => apply(draft, action).refused;
const open = (value: unknown, options?: { kept?: boolean }) => { const result = openFile(value, options); if (!result.ok) throw new Error(result.problem); return result; };
const storage = (kept: Record<string, string> = {}) => {
  const items = new Map(Object.entries(kept));
  return { items, length: 0, key: () => null, clear: () => items.clear(), getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => { items.set(k, v); }, removeItem: (k: string) => { items.delete(k); } };
};
const day = Date.UTC(2026, 11, 22, 15);
const toolkit = () => JSON.parse(readFileSync("data/courses/equity-analysis-toolkit.json", "utf8")) as unknown;
const retitle = (draft: Draft, title: string) => must(draft, { type: "set", target: { at: "course" }, path: ["title"], value: title });

const PHOTO = "team-meeting-1a2b3c4d.webp";
const photo: InFile = { type: "image/webp", name: "Team meeting.jpg", data: new Uint8Array(readFileSync("public/equity-toolkit-player/photos/lesson-01-960.webp")) };
const withPhoto = (): Draft => {
  let draft = must(newCourse("Meeting a new colleague"), { type: "addBlock", lesson: "lesson-1", index: 0, kind: "image" });
  const key = draft.course.lessons[0].blocks[0].key;
  draft = must(draft, { type: "set", target: { at: "block", lesson: "lesson-1", block: key }, path: ["photo"], value: { src: inFileAddress(PHOTO), alt: "Two colleagues talking over coffee at a small table.", width: 960, height: 640 } });
  return draft;
};

describe("publishing the Equity Analysis Toolkit course from the builder", () => {
  it("checks it as the command line does, with its worksheets, so it is not refused", () => {
    const opened = open(toolkit(), { kept: true });
    const checked = forPackages(opened.draft);
    expect(checked.ok).toBe(true);
    if (checked.ok) expect(checked.course).toEqual(readSource("equity-analysis-toolkit").course);
    expect(stopping(checks(opened.draft)).filter(item => item.rule === "table")).toEqual([]);
  });

  it("keeps its link to the course overview inside the package, as the command line does", () => {
    // The Toolkit's first lesson links to its own page in the application; in a package that link opens the course
    // overview. Publish in the builder asks the same question as the command line, so it is not sent to the site.
    const opened = open(toolkit(), { kept: true });
    const checked = forPackages(opened.draft);
    expect(checked.ok && homeFor(checked.course)).toBe("/learn/equity-toolkit");
    expect(homeFor(newCourse("A course of our own").course)).toBe("");
    // The Publish window publishes through publishInto, which is where the question is asked (publish.ts).
    expect(readFileSync("components/course-builder/builder.tsx", "utf8")).toMatch(/publishInto\(ready, /);
    expect(readFileSync("lib/courses/builder/publish.ts", "utf8")).toMatch(/makePackages\(\{[^}]*home: homeFor\(ready\.course\)/);
    expect(readFileSync("scripts/courses/export.ts", "utf8")).toMatch(/\?\.page \?\? homeFor\(course\)/);
  });

  it("stops, saying what to do, when a course carries a part no package can hold", () => {
    const value = toolkit() as Record<string, unknown>;
    const draft = open({ ...value, course: { ...(value.course as object), extra: { kept: true } } }, { kept: true }).draft;
    const checked = forPackages(draft);
    expect(checked.ok).toBe(false);
    if (!checked.ok) expect(checked.problem).toMatch(/Make a copy of the course/);
    expect(stopping(checks(draft)).some(item => item.rule === "table")).toBe(true);
  });
});

describe("a course file downloaded where some of its own files are not kept", () => {
  it("names them as absent, so the file opens again, and the checks list where to add them", async () => {
    const draft = withPhoto();
    const made = await downloadParts("meeting", toFile(draft), []);
    expect(made.absent).toEqual([PHOTO]);
    expect(made.held).toEqual([]);
    const text = made.parts.join("");
    expect(made.size).toBe(text.length);
    const back = open(JSON.parse(text));
    expect(back.absent).toEqual([PHOTO]);
    expect(toFile(back.draft).course).toEqual(toFile(draft).course);
    expect(checks(back.draft, undefined, {}, { files: {} }).some(item => item.rule === "file" && item.stops)).toBe(true);
    // A file that names an own file without holding it, and without saying so, is still refused.
    const { absent: _absent, ...silent } = JSON.parse(text) as Record<string, unknown>;
    expect(openFile(silent).ok).toBe(false);
  });

  it("writes the file in parts that make the same course file as one string", async () => {
    const draft = withPhoto();
    const kept = [await keptFile("meeting", PHOTO, photo)];
    const made = await downloadParts("meeting", toFile(draft), kept);
    expect(made.held).toEqual([PHOTO]);
    expect(made.parts.length).toBeGreaterThan(3);
    const parsed = JSON.parse(made.parts.join(""));
    expect(parsed).toEqual(JSON.parse(fileText("meeting", toFile(draft), { [PHOTO]: { type: photo.type, name: photo.name, data: Buffer.from(photo.data).toString("base64") } })));
    expect(await downloadText("meeting", toFile(draft), kept)).toBe(made.parts.join(""));
    expect(Buffer.from(open(parsed).files[PHOTO].data).equals(Buffer.from(photo.data))).toBe(true);
  });

  it("refuses a file that would take the course's own files past what a course file can hold", () => {
    expect(roomProblem(0, 1024, "a.jpg")).toBe("");
    expect(roomProblem(COURSE_LIMIT - 10, 100, "Talk.mp3")).toMatch(/^“Talk.mp3” would bring this course’s own files to .* up to 300 MB/);
  });
});

describe("files Undo can bring back", () => {
  it("are not offered for removal while the page is open", () => {
    const draft = withPhoto();
    let history = startHistory(draft);
    const removal: Action = { type: "deleteBlock", lesson: "lesson-1", block: draft.course.lessons[0].blocks[0].key };
    history = record(history, removal, must(draft, removal));
    const kept = { files: { [PHOTO]: { type: photo.type, name: photo.name } } };
    expect(unusedFiles(history.draft, kept)).toEqual([PHOTO]);
    expect(historyFiles(history)).toEqual(new Set([PHOTO]));
    expect(unusedFiles(history.draft, { ...kept, inHistory: historyFiles(history) })).toEqual([]);
    const back = undo(history)!;
    expect(back.history.draft.course.lessons[0].blocks[0].block).toMatchObject({ kind: "image" });
  });
});

describe("a cover set to show no photograph", () => {
  it("still counts as a use of its photograph, and names it when it is missing without stopping publishing", () => {
    let draft = must(newCourse("Meeting a new colleague"), { type: "set", target: { at: "course" }, path: ["cover"], value: { src: inFileAddress(PHOTO), alt: "Two colleagues talking over coffee at a small table.", width: 960, height: 640 } });
    draft = must(draft, { type: "set", target: { at: "course" }, path: ["coverLayout"], value: "none" });
    expect(placesOf(draft).get(inFileAddress(PHOTO))?.[0].where).toMatch(/kept while the cover shows none/);
    expect(unusedFiles(draft, { files: { [PHOTO]: { type: photo.type, name: photo.name } } })).toEqual([]);
    const found = checks(draft, undefined, {}, { files: {} }).filter(item => item.rule === "file");
    expect(found).toHaveLength(1);
    expect(found[0].stops).toBeFalsy();
    expect(found[0].message).toMatch(/does not stop publishing/);
  });
});

describe("a browser that keeps one course", () => {
  it("keeps the original until its copy is kept, and the copy keeps the original's files", async () => {
    const browser = storage();
    const store = singleDraftStore(browser as unknown as Storage);
    const original = await addCourse(store, withPhoto(), "meeting", day, { [PHOTO]: photo });
    const failing: CourseStore = { ...store, put: () => Promise.reject(new DOMException("No room.", "QuotaExceededError")) };
    await expect(copyCourse(failing, original.id, "Meeting a new colleague, short")).rejects.toThrow("No room.");
    expect((await store.list()).map(item => item.id)).toEqual(["meeting"]);
    const { record: copy } = await copyCourse(store, original.id, "Meeting a new colleague, short", day);
    expect((await store.list()).map(item => item.title)).toEqual(["Meeting a new colleague, short"]);
    expect((await store.listFiles(copy.id)).map(item => item.file)).toEqual([PHOTO]);
    // The original's files, kept only for this visit, go with it.
    expect(await store.listFiles(original.id)).toEqual([]);
    // The builder no longer removes the kept course itself before the new one is kept.
    expect(readFileSync("components/course-builder/builder.tsx", "utf8")).not.toMatch(/kept\.remove\(/);
  });
});

describe("the same course open in two tabs", () => {
  it("keeps what the other tab kept as a version before this tab's course takes its place", async () => {
    const store = memoryStore();
    const first = await addCourse(store, newCourse("Meeting a new colleague"), "meeting", day);
    const other = await keepCourse(store, "meeting", retitle(newCourse("Meeting a new colleague"), "Changed in the other tab"), day + 1, first.fingerprint);
    expect(other.elsewhere).toBeUndefined();
    const mine = await keepCourse(store, "meeting", retitle(newCourse("Meeting a new colleague"), "Changed here"), day + 2, first.fingerprint);
    expect(mine.elsewhere?.title).toBe("Changed in the other tab");
    expect((await store.listVersions("meeting")).map(item => [item.reason, item.title])).toContainEqual(["elsewhere", "Changed in the other tab"]);
    expect((await store.get("meeting"))?.title).toBe("Changed here");
    // Kept again from what it kept itself, nothing is kept as from elsewhere.
    expect((await keepCourse(store, "meeting", retitle(newCourse("Meeting a new colleague"), "Changed here again"), day + 3, mine.record.fingerprint)).elsewhere).toBeUndefined();
  });
});

describe("restoring a version when twenty are kept automatically", () => {
  it("keeps the version being restored", async () => {
    const store = memoryStore();
    const first = await addCourse(store, newCourse("Version 0"), "meeting", day);
    for (let i = 1; i <= AUTOMATIC_LIMIT; i++) await keepVersion(store, { ...first, title: `Version ${i}` }, { reason: "daily" }, day + i);
    const versions = await store.listVersions("meeting");
    expect(versions).toHaveLength(AUTOMATIC_LIMIT);
    const oldest = versions.map(item => item.time).sort((a, b) => a - b)[0];
    await restoreVersion(store, "meeting", oldest, day + 100);
    const after = (await store.listVersions("meeting")).map(item => item.time);
    expect(after).toContain(oldest);
    expect(after).toHaveLength(AUTOMATIC_LIMIT);
  });
});

describe("changes made as the page closes", () => {
  it("are written at once, and kept on the next visit", async () => {
    const store = memoryStore(), browser = storage();
    const first = await addCourse(store, newCourse("Meeting a new colleague"), "meeting", day);
    expect(rescue(browser as unknown as Storage, "meeting", retitle(newCourse("Meeting a new colleague"), "Changed as the page closed"), first.fingerprint, day + 1)).toBe(true);
    expect(browser.items.has(RESCUE_KEY)).toBe(true);
    const back = await recoverRescued(store, browser as unknown as Storage, day + 2);
    expect(back.map(item => item.title)).toEqual(["Changed as the page closed"]);
    expect((await store.get("meeting"))?.title).toBe("Changed as the page closed");
    expect(browser.items.has(RESCUE_KEY)).toBe(false);
  });

  it("are cleared once kept, and never bring back a course deleted since", async () => {
    const store = memoryStore(), browser = storage();
    await addCourse(store, newCourse("Meeting a new colleague"), "meeting", day);
    rescue(browser as unknown as Storage, "meeting", retitle(newCourse("Meeting a new colleague"), "Later"), undefined, day + 5);
    // Kept by a keep that started before the page closed: the later words stay to be kept.
    clearRescue(browser as unknown as Storage, "meeting", day + 1);
    expect(browser.items.has(RESCUE_KEY)).toBe(true);
    await store.remove("meeting");
    expect(await recoverRescued(store, browser as unknown as Storage, day + 6)).toEqual([]);
    expect(await store.get("meeting")).toBeUndefined();
    expect(browser.items.has(RESCUE_KEY)).toBe(false);
  });
});

describe("long notes", () => {
  const lessons = [{ id: "lesson-1", title: "Lesson", blocks: [] }];
  it("are never left out when a course file is opened", () => {
    const text = "word ".repeat(1500).trim();
    const read = readNotes({ "lesson-1": { lesson: [{ id: "n1", text, by: "R".repeat(120), was: "W".repeat(400), time: day }] } }, lessons);
    const [note] = read.get("lesson-1")!.lesson;
    expect(note.text).toBe(text);
    expect([...note.by!].length).toBe(80);
    expect(note.by!.endsWith("…")).toBe(true);
    expect([...note.was!].length).toBe(300);
  });

  it("are refused as a new note past 5,000 characters, saying how long, and kept as written when brought in", () => {
    const draft = newCourse("Meeting a new colleague");
    const long = { lesson: "lesson-1", note: { id: "n1", text: "a".repeat(5001), time: day } };
    expect(refused(draft, { type: "addNotes", notes: [long] })).toBe("A note can be up to 5,000 characters, and this one has 5,001. Split it into two notes.");
    expect(refused(draft, { type: "addNotes", notes: [long], brought: true })).toBeUndefined();
  });

  it("say where a note was in a line short enough to keep, even under a long lesson title", () => {
    let returned = must(newCourse("Meeting a new colleague"), { type: "addLesson", index: 1, title: "T".repeat(400) });
    const lesson = returned.course.lessons[1].id;
    returned = must(returned, { type: "addNotes", notes: [{ lesson, note: { id: "n1", text: "Check this.", time: day } }] });
    const current = newCourse("Meeting a new colleague");
    const brought = bringIn(current, open(JSON.parse(fileText("meeting", toFile(returned))), { kept: true }).draft);
    const was = brought.placed[0].note.was!;
    expect([...was].length).toBeLessThanOrEqual(300);
    // Kept in the course file and read again, the note and its line stay as they are.
    const again = readNotes({ "lesson-1": { lesson: [{ ...brought.placed[0].note }] } }, lessons).get("lesson-1")?.lesson[0];
    expect(again?.was).toBe(was);
    expect(was).toMatch(/^This note was on the lesson “T+…”, which this course no longer has\.$/);
  });
});

describe("a package that could not be made", () => {
  it("says so in plain words, never in the browser's own", () => {
    for (const error of [new Error("The course names files that are not there: a.webp"), new TypeError("Failed to fetch"), new RangeError("Array buffer allocation failed"), new Error("x")]) {
      const said = packageFailure(error, "scorm");
      expect(said).toMatch(/^The TrainLink file could not be made/);
      expect(said).not.toContain(error.message);
    }
    expect(packageFailure(new Error("x"), "web")).toMatch(/^The web copy could not be made/);
  });
});


