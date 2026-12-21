import { describe, it, expect } from "vitest";
import { courseSummary, lessonParts, lessonState, openParts, parseProgress, riseProgressKey, withLessonDone, withPartOpen, withVisit, EMPTY_PROGRESS, LESSON_STATE_WORDS } from "../lib/rise/progress";
import type { RiseBlock } from "../lib/rise/types";

const text = (html: string): RiseBlock => ({ kind: "html", html });
const blocks: RiseBlock[] = [text("a"), text("b"), { kind: "continue" }, text("c"), { kind: "continue" }, text("d")];

describe("Rise progress: gates, completion and resume", () => {
  it("uses its own storage name, apart from the original application's", () => {
    expect(riseProgressKey("the-cultural-iceberg")).toBe("pac-rise:the-cultural-iceberg");
    expect(riseProgressKey("x")).not.toMatch(/^(?:rise-progress|pac-course)/);
  });

  it("splits a lesson at its continue gates", () => {
    expect(lessonParts(blocks).map(part => part.length)).toEqual([2, 1, 1]);
    expect(lessonParts([text("only")])).toHaveLength(1);
    expect(lessonParts([])).toEqual([[]]);
  });

  it("opens one part at first, one more per gate, and never moves backwards", () => {
    expect(openParts(EMPTY_PROGRESS, "l1", 3)).toBe(1);
    const one = withPartOpen(EMPTY_PROGRESS, "l1", 1);
    expect(openParts(one, "l1", 3)).toBe(2);
    const two = withPartOpen(one, "l1", 2);
    expect(openParts(two, "l1", 3)).toBe(3);
    expect(openParts(withPartOpen(two, "l1", 1), "l1", 3)).toBe(3);
    expect(openParts(two, "l1", 2)).toBe(2);
    expect(openParts(two, "other", 3)).toBe(1);
  });

  it("marks a lesson done only when told its end was reached, and keeps it fully open afterwards", () => {
    const opened = withPartOpen(withPartOpen(EMPTY_PROGRESS, "l1", 1), "l1", 2);
    expect(lessonState(opened, "l1")).toBe("started");
    const done = withLessonDone(opened, "l1", 3);
    expect(lessonState(done, "l1")).toBe("done");
    expect(openParts(done, "l1", 3)).toBe(3);
    expect(withLessonDone(done, "l1", 3)).toBe(done);
    expect(lessonState(done, "l2")).toBe("new");
    expect(LESSON_STATE_WORDS).toEqual({ done: "Done", started: "Started", new: "Not started" });
  });

  it("resumes at the lesson last opened, then at the first lesson not done", () => {
    const ids = ["l1", "l2", "l3"];
    expect(courseSummary(EMPTY_PROGRESS, ids)).toEqual({ done: 0, total: 3, percent: 0, state: "new", resume: "l1" });
    let progress = withLessonDone(withVisit(EMPTY_PROGRESS, "l1"), "l1", 1);
    expect(courseSummary(progress, ids)).toMatchObject({ done: 1, percent: 33, state: "started", resume: "l2" });
    progress = withPartOpen(withVisit(progress, "l3"), "l3", 1);
    expect(courseSummary(progress, ids)).toMatchObject({ done: 1, state: "started", resume: "l3" });
    progress = withLessonDone(withLessonDone(progress, "l3", 2), "l2", 1);
    expect(courseSummary(progress, ids)).toEqual({ done: 3, total: 3, percent: 100, state: "finished", resume: "l1" });
    expect(courseSummary(progress, [])).toMatchObject({ total: 0, percent: 0, state: "new" });
  });

  it("survives a round trip through storage and ignores anything it does not recognise", () => {
    const progress = withLessonDone(withPartOpen(withVisit(EMPTY_PROGRESS, "l1"), "l1", 2), "l2", 4);
    expect(parseProgress(JSON.stringify(progress))).toEqual(progress);
    for (const raw of [null, "", "not json", "[]", "{\"v\":2,\"lessons\":{}}", "{\"v\":1,\"lessons\":[]}", "{\"v\":1}"]) expect(parseProgress(raw)).toEqual(EMPTY_PROGRESS);
    expect(parseProgress("{\"v\":1,\"lessons\":{\"l1\":{\"part\":-3,\"done\":\"yes\"},\"l2\":null}}")).toEqual({ v: 1, lessons: { l1: { part: 0, done: false } } });
    expect(Object.keys(progress.lessons.l1).sort()).toEqual(["done", "part"]);
  });
});
