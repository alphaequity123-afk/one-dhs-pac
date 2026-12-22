import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { compileSource } from "../scripts/browser/build.mjs";
import { openPlayer, smallCourse } from "./course-player-page";

/** The SCORM 1.2 adapter (browser/course-copy/scorm.ts), run as the script a package holds, against a small learning system. */
type Session = { location: string; data: string; finished: boolean; save(r: { location: string; data: string }, complete: boolean): boolean; finish(): boolean };
type Adapter = { findScormApi(start: unknown): unknown; scormTime(ms: number): string; startScorm(api: unknown, now?: () => number): Session | null };

const path = "browser/course-copy/scorm.ts";
const adapter = vm.runInNewContext(`${compileSource(readFileSync(path, "utf8"), path)}\n({findScormApi,scormTime,startScorm})`) as Adapter;

function system(kept: Record<string, string> = {}, answers: { initialize?: unknown; refuse?: string; commit?: () => unknown; finish?: () => unknown } = {}) {
  const calls: string[] = [], values: Record<string, string> = { "cmi.core.lesson_status": "not attempted", ...kept };
  return {
    calls, values,
    api: {
      LMSInitialize: (x: string) => { calls.push(`Initialize(${x})`); return answers.initialize ?? "true"; },
      LMSGetValue: (k: string) => { calls.push(`Get ${k}`); return values[k] ?? ""; },
      LMSSetValue: (k: string, v: string) => { calls.push(`Set ${k}=${v}`); if (answers.refuse === k) return "false"; values[k] = v; return "true"; },
      LMSCommit: () => { calls.push("Commit"); return answers.commit?.() ?? "true"; },
      LMSFinish: () => { calls.push("Finish"); return answers.finish?.() ?? "true"; },
    },
  };
}
const writes = (calls: string[]) => calls.filter(call => !call.startsWith("Get"));

describe("SCORM 1.2 adapter", () => {
  it("keeps to the calls a first visit needs, in order", () => {
    const { api, calls } = system();
    let time = 0;
    const session = adapter.startScorm(api, () => time)!;
    expect(session.save({ location: "one", data: "a" }, false)).toBe(true);
    expect(session.save({ location: "two", data: "ab" }, true)).toBe(true);
    time = 3_725_500;
    expect(session.finish()).toBe(true);
    expect(calls[0]).toBe("Initialize()");
    expect(writes(calls)).toEqual([
      "Initialize()", "Set cmi.core.lesson_status=incomplete", "Set cmi.core.exit=suspend", "Commit",
      "Set cmi.core.lesson_location=one", "Set cmi.suspend_data=a", "Commit",
      "Set cmi.core.lesson_location=two", "Set cmi.suspend_data=ab", "Set cmi.core.lesson_status=completed", "Commit",
      "Set cmi.core.session_time=0001:02:05.50", "Commit", "Finish",
    ]);
    expect(calls.join()).not.toContain("score");
  });

  it("ends a visit once and sends nothing afterwards", () => {
    const { api, calls } = system();
    const session = adapter.startScorm(api)!;
    session.finish();
    const count = calls.length;
    expect(session.finish()).toBe(true);
    expect(session.save({ location: "x", data: "x" }, true)).toBe(false);
    expect(calls).toHaveLength(count);
  });

  it("sends only what changed", () => {
    const { api, calls } = system();
    const session = adapter.startScorm(api)!;
    session.save({ location: "one", data: "a" }, false);
    const count = calls.length;
    session.save({ location: "one", data: "a" }, false);
    expect(calls).toHaveLength(count);
  });

  it.each(["completed", "passed"])("leaves a course that is already %s as it is", status => {
    const { api, calls, values } = system({ "cmi.core.lesson_status": status, "cmi.core.lesson_location": "two", "cmi.suspend_data": "kept" });
    const session = adapter.startScorm(api)!;
    expect(session).toMatchObject({ finished: true, location: "two", data: "kept" });
    session.save({ location: "one", data: "a" }, false);
    session.save({ location: "one", data: "b" }, true);
    session.finish();
    expect(values["cmi.core.lesson_status"]).toBe(status);
    expect(calls.join()).not.toContain("Set cmi.core.lesson_status");
  });

  it("never sends more than SCORM 1.2 can hold", () => {
    const { api, values } = system();
    const session = adapter.startScorm(api)!;
    expect(session.save({ location: "one", data: "x".repeat(4096) }, false)).toBe(true);
    expect(session.save({ location: "two", data: "x".repeat(4097) }, false)).toBe(false);
    expect(values["cmi.suspend_data"]).toHaveLength(4096);
    expect(values["cmi.core.lesson_location"]).toBe("two");
  });

  it("says so when the learning system refuses to start, save or finish", () => {
    expect(adapter.startScorm(system({}, { initialize: "false" }).api)).toBeNull();
    expect(adapter.startScorm({ LMSInitialize() { throw new Error("gone"); } })).toBeNull();
    expect(adapter.startScorm(system({}, { refuse: "cmi.suspend_data" }).api)!.save({ location: "a", data: "a" }, false)).toBe(false);
    const down = adapter.startScorm(system({}, { commit: () => "false", finish: () => "false" }).api)!;
    expect(down.save({ location: "a", data: "a" }, false)).toBe(false);
    expect(down.finish()).toBe(false);
  });

  it("tries again after a refused save", () => {
    let working = false;
    const { api } = system({}, { commit: () => String(working) });
    const session = adapter.startScorm(api)!;
    expect(session.save({ location: "a", data: "a" }, false)).toBe(false);
    working = true;
    expect(session.save({ location: "a", data: "a" }, false)).toBe(true);
  });

  it("accepts a learning system that answers with true instead of the text", () => {
    expect(adapter.startScorm(system({}, { initialize: true, commit: () => true, finish: () => true }).api)!.finish()).toBe(true);
  });

  it("finds the API above the course, in the window that opened it, and past windows it may not read", () => {
    const { api } = system();
    const window = (fields: object) => { const w: Record<string, unknown> = { ...fields }; w.parent ??= w; return w; };
    const top = window({ API: api });
    expect(adapter.findScormApi(window({ parent: window({ parent: top }) }))).toBe(api);
    expect(adapter.findScormApi(window({ parent: window({ opener: window({ parent: top }) }) }))).toBe(api);
    const sealed = Object.defineProperty(window({ parent: top }), "API", { get() { throw new Error("SecurityError"); } });
    expect(adapter.findScormApi(window({ parent: sealed }))).toBe(api);
    const loop = window({}); loop.opener = window({ opener: loop });
    expect(adapter.findScormApi(loop)).toBeNull();
  });

  it("writes time as HHHH:MM:SS.SS", () => {
    expect([0, 59_999, 60_000, 3_599_996, 90_061_230, -5].map(adapter.scormTime)).toEqual(["0000:00:00.00", "0000:01:00.00", "0000:01:00.00", "0001:00:00.00", "0025:01:01.23", "0000:00:00.00"]);
    expect(adapter.scormTime(1e15)).toBe("9999:59:59.99");
  });
});

describe("a course a learning system opened, finished by viewing", () => {
  it("is completed once every lesson has been viewed to its foot, and sends no score", () => {
    const { api, calls, values } = system();
    const page = openPlayer({ course: smallCourse(), hash: "#lesson-1", copy: true, api });
    expect(values["cmi.core.lesson_status"]).toBe("incomplete");
    page.reachFoot();
    expect(JSON.parse(values["cmi.suspend_data"]).done).toEqual(["first"]);
    page.go("#lesson-2");
    page.reachFoot();
    expect(values["cmi.core.lesson_status"]).toBe("incomplete");
    page.go("#lesson-3");
    page.reachFoot();
    expect(JSON.parse(values["cmi.suspend_data"]).done).toEqual(["first", "second", "third"]);
    expect(values["cmi.core.lesson_status"]).toBe("completed");
    expect(calls.join()).not.toMatch(/score/i);
  });

  it("is not completed while a lesson the person marked as not finished stays that way", () => {
    const { api, values } = system();
    const page = openPlayer({ course: smallCourse(), hash: "#lesson-1", copy: true, api });
    page.reachFoot();
    page.press("#mark-done");
    for (const lesson of ["#lesson-2", "#lesson-3", "#lesson-1"]) { page.go(lesson); page.reachFoot(); }
    expect(JSON.parse(values["cmi.suspend_data"]).done).toEqual(["second", "third"]);
    expect(values["cmi.core.lesson_status"]).toBe("incomplete");
    // Moving on with the button at the lesson's foot finishes it.
    page.press("#complete-next");
    expect(values["cmi.core.lesson_status"]).toBe("completed");
  });
});
