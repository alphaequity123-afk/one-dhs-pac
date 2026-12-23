import { describe, expect, it } from "vitest";
import { learnerCourse, type LearnerCourse } from "../lib/slides/learner";
import type { SlideCourse } from "../lib/slides/schema";
import { exampleCourse, exampleLearner, loadPlayer } from "./slides-player-scripts";

type Progress = { at: string; viewed: Set<string>; marks: Set<string>; places: Map<string, number> };
type Index = { numbers: Map<string, number>; markable: string[] };
type Store = { kind: string; read(): { at: string; data: string; finished: boolean } | null; write(at: string, data: string, complete: boolean): boolean; finish(): boolean };
type Saving = {
  PACKED_LIMIT: number;
  emptyProgress(): Progress;
  packBits(positions: number[]): string;
  unpackBits(text: string): number[];
  courseIndex(course: LearnerCourse): Index;
  packProgress(progress: Progress, index: Index, limit?: number): string;
  unpackProgress(text: string, at: string, index: Index): Progress;
  browserStore(key: string, storage: unknown): Store;
  openStore(win: unknown, courseId: string): { store: Store; notRecording: boolean };
  readProgress(store: Store, course: LearnerCourse, index: Index): Progress;
  courseOrder(course: LearnerCourse): { slides: string[]; main: string[] };
  allViewed(main: string[], viewed: Set<string>): boolean;
};
const names = ["PACKED_LIMIT", "emptyProgress", "packBits", "unpackBits", "courseIndex", "packProgress", "unpackProgress", "browserStore", "openStore", "readProgress", "courseOrder", "allViewed"];
const saving = loadPlayer<Saving>(names);
const withScorm = loadPlayer<Saving>(names, undefined, true);

const course = exampleLearner();
const index = saving.courseIndex(course);
const order = saving.courseOrder(course);

/** A made-up course of `count` slides, each with a button that opens a panel and three reveal cards. */
function bigCourse(count: number): LearnerCourse {
  const base = exampleCourse();
  const id = (prefix: string, n: number) => `${prefix}${String(n).padStart(6, "0")}`;
  const slides = Array.from({ length: count }, (_, n) => ({
    id: id("slide", n), number: n + 1, title: `Slide ${n + 1}`, design: "blank" as const, background: "white" as const,
    objects: [
      { id: id("opener", n), name: "Open", kind: "button" as const, label: "Open", style: "primary" as const, box: { x: 80, y: 80, w: 300, h: 80 }, when: [{ then: [{ do: "show-panel" as const, panel: id("panel", n) }] }] },
      { id: id("cards", n), name: "Cards", kind: "cards" as const, box: { x: 80, y: 200, w: 900, h: 400 }, cards: [1, 2, 3].map(c => ({ id: id(`card${c}x`, n), front: "Front", back: "Back" })) },
    ],
    panels: [{ id: id("panel", n), name: "Panel", kind: "panel" as const, heading: "More", area: { x: 600, y: 80, w: 600, h: 500 }, objects: [] }],
    narration: { media: "mnarrate01", script: "A sentence. Another one." },
  }));
  const big: SlideCourse = { ...base, nextNumber: count + 1, values: [], sections: [{ id: "sectionbig1", title: "All", slides }] };
  return learnerCourse(big, { src: item => item.src ?? "", cues: () => [] });
}

function fakeStorage() {
  const kept = new Map<string, string>();
  return { kept, getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) };
}

function learningSystem(kept: Record<string, string> = {}) {
  const calls: string[] = [], values: Record<string, string> = { "cmi.core.lesson_status": "not attempted", ...kept };
  const api = {
    LMSInitialize: () => "true", LMSGetValue: (k: string) => { calls.push(`Get ${k}`); return values[k] ?? ""; },
    LMSSetValue: (k: string, v: string) => { calls.push(`Set ${k}`); values[k] = v; return "true"; },
    LMSCommit: () => "true", LMSFinish: () => { calls.push("Finish"); return "true"; },
  };
  const win = { API: api, parent: null as unknown, opener: null };
  win.parent = win;
  return { calls, values, win };
}

describe("packed progress", () => {
  it("keeps positions as bits, six to a character", () => {
    expect(saving.packBits([0, 5, 6, 13])).toBe("hBC");
    expect(saving.unpackBits("hBC")).toEqual([0, 5, 6, 13]);
    expect(saving.packBits([])).toBe("");
    expect(saving.unpackBits("**")).toEqual([]);
  });

  it("gives back the viewed slides, Viewed marks and recording places it was given", () => {
    const progress = saving.emptyProgress();
    progress.at = "slidecard1";
    for (const id of ["slidewelc1", "slidehow01", "slidedeep1"]) progress.viewed.add(id);
    progress.marks.add("c4cardtwo1").add("l3openpnl1");
    progress.places.set("slidehow01", 4.27);
    const text = saving.packProgress(progress, index);
    expect(JSON.parse(text)).toEqual({ v: 1, seen: expect.any(String), marks: expect.stringMatching(/^[a-z0-9]+\.[A-Za-z0-9_-]+$/), places: "2:4.3" });
    const back = saving.unpackProgress(text, "slidecard1", index);
    expect(back.at).toBe("slidecard1");
    expect([...back.viewed].sort()).toEqual(["slidedeep1", "slidehow01", "slidewelc1"]);
    expect([...back.marks].sort()).toEqual(["c4cardtwo1", "l3openpnl1"]);
    expect([...back.places]).toEqual([["slidehow01", 4.3]]);
  });

  it("says nothing about answers or values", () => {
    const progress = saving.emptyProgress();
    for (const id of order.slides) progress.viewed.add(id);
    const text = saving.packProgress(progress, index);
    expect(Object.keys(JSON.parse(text)).sort()).toEqual(["seen", "v"]);
    for (const id of ["vreadyyes1", "vopened001", "vchoice001", "q6choiceb1", "q8groupst1", "true", "hidden note"]) expect(text).not.toContain(id);
  });

  it("drops marks and places it cannot read against the course as it is now", () => {
    const progress = saving.emptyProgress();
    progress.viewed.add("slidewelc1");
    progress.marks.add("c4cardone1");
    const text = saving.packProgress(progress, index);
    const changed = { ...index, markable: [...index.markable, "newbutton1"] };
    expect(saving.unpackProgress(text, "gone", changed).marks.size).toBe(0);
    expect(saving.unpackProgress(text, "gone", changed).at).toBe("");
    expect(saving.unpackProgress("not json", "slidewelc1", index).viewed.size).toBe(0);
    expect(saving.unpackProgress('{"v":2,"seen":"B"}', "", index).viewed.size).toBe(0);
    // A slide number no longer in the course is ignored.
    expect([...saving.unpackProgress('{"v":1,"seen":"____"}', "", index).viewed]).toHaveLength(order.slides.length);
  });

  it("fits a 600-slide course within 4,096 characters, and keeps the viewed slides first when space runs out", () => {
    const big = bigCourse(600);
    const bigIndex = saving.courseIndex(big);
    expect(bigIndex.markable).toHaveLength(2400);
    const progress = saving.emptyProgress();
    for (const id of saving.courseOrder(big).slides) progress.viewed.add(id);
    for (const id of bigIndex.markable) progress.marks.add(id);
    for (const id of saving.courseOrder(big).slides.slice(0, 40)) progress.places.set(id, 12.5);
    const text = saving.packProgress(progress, bigIndex);
    expect(text.length).toBeLessThan(saving.PACKED_LIMIT);
    expect(saving.PACKED_LIMIT).toBe(4096);
    const back = saving.unpackProgress(text, "", bigIndex);
    expect(back.viewed.size).toBe(600);
    expect(back.marks.size).toBe(2400);
    expect(back.places.size).toBe(12);
    const tight = saving.packProgress(progress, bigIndex, 200);
    expect(Object.keys(JSON.parse(tight))).toEqual(["v", "seen"]);
    expect(saving.unpackProgress(tight, "", bigIndex).viewed.size).toBe(600);
  });
});

describe("where progress is kept", () => {
  it("is this browser for a web copy, under the course's id", () => {
    const storage = fakeStorage();
    const { store, notRecording } = saving.openStore({ localStorage: storage }, "exampleco1");
    expect([store.kind, notRecording]).toEqual(["browser", false]);
    expect(store.read()).toBeNull();
    expect(store.write("slidehow01", '{"v":1,"seen":"D"}', false)).toBe(true);
    expect(JSON.parse(storage.kept.get("slides:exampleco1")!)).toEqual({ at: "slidehow01", data: '{"v":1,"seen":"D"}' });
    const progress = saving.readProgress(store, course, index);
    expect([progress.at, [...progress.viewed].sort()]).toEqual(["slidehow01", ["slidehow01", "slidewelc1"]]);
  });

  it("keeps nothing, and says nothing is wrong, when the browser keeps nothing", () => {
    const { store, notRecording } = saving.openStore({ get localStorage() { throw new Error("blocked"); } }, "exampleco1");
    expect([store.kind, notRecording, store.write("a", "b", false), store.read()]).toEqual(["none", false, false, null]);
  });

  it("is the learning system in a SCORM package: the slide id as the place, completed only when every main slide is viewed", () => {
    const { calls, values, win } = learningSystem();
    const { store, notRecording } = withScorm.openStore(win, "exampleco1");
    expect([store.kind, notRecording]).toEqual(["learning-system", false]);
    expect(values["cmi.core.lesson_status"]).toBe("incomplete");
    const progress = withScorm.emptyProgress();
    for (const id of order.main.slice(0, -1)) {
      progress.viewed.add(id);
      store.write(id, withScorm.packProgress(progress, index), withScorm.allViewed(order.main, progress.viewed));
      expect(values["cmi.core.lesson_status"]).toBe("incomplete");
      expect(values["cmi.core.lesson_location"]).toBe(id);
    }
    progress.viewed.add(order.main.at(-1)!);
    store.write(order.main.at(-1)!, withScorm.packProgress(progress, index), withScorm.allViewed(order.main, progress.viewed));
    expect(values["cmi.core.lesson_status"]).toBe("completed");
    expect(progress.viewed.has("slidedeep1")).toBe(false);
    expect(store.finish()).toBe(true);
    expect(calls.filter(call => /score|interactions|objectives/.test(call))).toEqual([]);
    expect(Object.keys(JSON.parse(values["cmi.suspend_data"]))).toEqual(["v", "seen"]);
  });

  it("counts a course the learning system already has as completed as viewed, when nothing else was kept", () => {
    const { win } = learningSystem({ "cmi.core.lesson_status": "completed" });
    const { store } = withScorm.openStore(win, "exampleco1");
    const progress = withScorm.readProgress(store, course, withScorm.courseIndex(course));
    expect([...progress.viewed].sort()).toEqual([...order.main].sort());
  });

  it("tells the learner when the learning system cannot be reached", () => {
    const win = { parent: null as unknown, opener: null };
    win.parent = win;
    const { store, notRecording } = withScorm.openStore(win, "exampleco1");
    expect([store.kind, notRecording]).toEqual(["none", true]);
  });
});
