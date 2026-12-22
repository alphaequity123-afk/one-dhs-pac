import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { compileSource } from "../scripts/browser/build.mjs";
import { openPlayer, smallCourse } from "./course-player-page";

/** What a copied course keeps between visits (browser/course-copy/copy.ts), with a learning system and without one. */
const script = ["scorm", "copy"].map(name => { const path = `browser/course-copy/${name}.ts`; return compileSource(readFileSync(path, "utf8"), path); }).join("\n");
type State = { lesson: number; started?: boolean; completed: Record<string, boolean>; positions: Record<string, number>; speed: number; answers: Record<string, string>; mode: string };
const blank: State = { lesson: 1, completed: {}, positions: {}, speed: 1, answers: {}, mode: "full" };

function openCopy({ kept, stored = {} }: { kept?: Record<string, string>; stored?: Record<string, string> }) {
  const values: Record<string, string> = { ...kept }, store = new Map(Object.entries(stored)), address: string[] = [], timers: (() => void)[] = [];
  const api = { LMSInitialize: () => "true", LMSGetValue: (k: string) => values[k] ?? "", LMSSetValue: (k: string, v: string) => { values[k] = v; return "true"; }, LMSCommit: () => "true", LMSFinish: () => "true" };
  const window: Record<string, unknown> = {
    COURSE: { title: "Course", lessons: ["a", "b", "c"].map(id => ({ id })) }, ...(kept ? { API: api } : {}),
    setTimeout: (f: () => void) => timers.push(f),
  };
  window.parent = window;
  vm.runInNewContext(script, {
    window, location: { hash: "" }, history: { replaceState: (_: unknown, __: string, to: string) => address.push(to) }, clearTimeout: () => {}, addEventListener: () => {},
    localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) },
    document: { documentElement: { dataset: { course: "x" } }, getElementById: () => null },
  });
  return { copy: window.COURSE_COPY as { recorded: boolean; load(): Partial<State>; save(s: State): void; file(a: string): string }, values, store, address, timers };
}

describe("a copied course", () => {
  it("returns to the saved lesson, finished lessons, speed and places in recordings", () => {
    const first = openCopy({ kept: {} });
    first.copy.save({ ...blank, lesson: 2, completed: { a: true }, positions: { "a:introduction": 12.7 }, speed: 1.5 });
    const next = openCopy({ kept: first.values });
    expect(next.copy.load()).toMatchObject({ lesson: 2, started: true, completed: { a: true }, positions: { "a:introduction": 12 }, speed: 1.5 });
    expect(next.address).toEqual(["#lesson-2"]);
    expect([...next.store.keys()]).toEqual([]);
  });

  it("drops places in recordings before it goes past the limit, never finished lessons", () => {
    const { copy, values } = openCopy({ kept: {} });
    copy.save({ ...blank, completed: { a: true, b: true }, positions: Object.fromEntries(Array.from({ length: 400 }, (_, i) => [`lesson-recording-${i}`, 100])) });
    expect(values["cmi.suspend_data"].length).toBeLessThanOrEqual(4096);
    expect(values["cmi.suspend_data"].length).toBeGreaterThan(4000);
    expect(JSON.parse(values["cmi.suspend_data"]).done).toEqual(["a", "b"]);
  });

  it("waits before it sends a place in a recording, and sends a finished lesson at once", () => {
    const { copy, values, timers } = openCopy({ kept: {} });
    copy.save(blank);
    copy.save({ ...blank, positions: { r: 5 } });
    expect(values["cmi.suspend_data"]).not.toContain('"r"');
    timers[0]();
    expect(values["cmi.suspend_data"]).toContain('"r":5');
    copy.save({ ...blank, completed: { a: true, b: true, c: true } });
    expect(values["cmi.core.lesson_status"]).toBe("completed");
  });

  it("shows a finished course as finished when the learning system cleared its data", () => {
    const { copy, address } = openCopy({ kept: { "cmi.core.lesson_status": "completed", "cmi.core.lesson_location": "b", "cmi.suspend_data": "" } });
    expect(copy.load().completed).toEqual({ a: true, b: true, c: true });
    expect(address).toEqual([]);
  });

  it("starts afresh when what was kept cannot be read", () => {
    for (const data of ["not json", "null", "[]", '{"done":5}']) expect(openCopy({ kept: { "cmi.suspend_data": data } }).copy.load(), data).toMatchObject({ lesson: 1, completed: {}, speed: 1 });
    expect(openCopy({ stored: { "course:x": "not json" } }).copy.load()).toEqual({});
  });

  it("keeps progress in the browser when there is no learning system", () => {
    const first = openCopy({});
    expect(first.copy.recorded).toBe(false);
    first.copy.save({ ...blank, lesson: 3, started: true });
    expect(openCopy({ stored: Object.fromEntries(first.store) }).address).toEqual(["#lesson-3"]);
    expect(first.copy.file("/a/b.mp3")).toBe("a/b.mp3");
  });
});

/**
 * Finished by viewing (owner decision): a lesson counts as finished once the person reaches its foot or moves on with
 * the button there. "Mark lesson complete" stays as a mark the person sets or undoes.
 */
describe("a lesson finished by viewing it", () => {
  const course = smallCourse();

  it("is finished when the person reaches its foot, also when the whole lesson fits on the screen", () => {
    const page = openPlayer({ course, hash: "#lesson-1", copy: true });
    expect(page.kept().completed?.first).toBeUndefined();
    expect(page.element("#mark-done").innerHTML).toBe("Mark lesson complete");
    page.reachFoot();
    expect(page.kept().completed).toEqual({ first: true });
    expect(page.element("#mark-done").innerHTML).toBe("Completed · Undo");
    expect(page.element("#prog").innerHTML).toContain("1 of 3 lessons complete");
  });

  it("is not finished again during the visit once the person marked it as not finished", () => {
    const page = openPlayer({ course, hash: "#lesson-1", copy: true });
    page.reachFoot();
    page.press("#mark-done");
    expect(page.kept().completed).toEqual({ first: false });
    page.reachFoot();
    expect(page.kept().completed).toEqual({ first: false });
    // Away and back again in the same visit.
    page.go("#lesson-2");
    page.go("#lesson-1");
    page.reachFoot();
    expect(page.kept().completed?.first).toBe(false);
    expect(page.element("#mark-done").innerHTML).toBe("Mark lesson complete");
    // The person's own mark still works both ways.
    page.press("#mark-done");
    expect(page.kept().completed?.first).toBe(true);
    page.press("#mark-done");
    page.reachFoot();
    expect(page.kept().completed?.first).toBe(false);
    // On a later visit, reaching the foot finishes it again.
    const later = openPlayer({ course, hash: "#lesson-1", copy: true, stored: { "course:copy": JSON.stringify(page.kept()) } });
    later.reachFoot();
    expect(later.kept().completed?.first).toBe(true);
  });

  it("is finished when the person moves on with the button at its foot, which never says complete", () => {
    const page = openPlayer({ course, hash: "#lesson-1", copy: true });
    expect(page.element("#complete-next").textContent).toBe("Next lesson");
    page.press("#complete-next");
    expect(page.hash()).toBe("#lesson-2");
    expect(page.kept().completed).toEqual({ first: true });
    expect(page.element("#complete-next").textContent).toBe("Next lesson");
    page.go("#lesson-3");
    expect(page.element("#complete-next").textContent).toBe("Back to the course overview");
    page.press("#complete-next");
    expect(page.hash()).toBe("#overview");
    expect(page.kept().completed).toEqual({ first: true, third: true });
    for (const label of ["Complete and continue", "Complete and finish course"]) expect(readFileSync("browser/equity-toolkit-player/app.ts", "utf8")).not.toContain(label);
  });

  it("is not finished by a lesson the person has left", () => {
    const page = openPlayer({ course, hash: "#lesson-1", copy: true });
    page.go("#overview");
    expect(() => page.reachFoot()).toThrow("No lesson is watching its foot.");
    expect(page.kept().completed ?? {}).toEqual({});
  });
});
