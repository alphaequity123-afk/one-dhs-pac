import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSaver, saveWords, type SaveView } from "@/components/slide-builder/saver";
import { WORDS } from "@/lib/slides/builder-words";
import { fileText } from "@/lib/slides/draft";
import type { Kept, SlideStore } from "@/lib/slides/host";
import type { SlideCourse, SlideCourseFile } from "@/lib/slides/schema";
import { exampleCourse } from "./slides-player-scripts";

/**
 * Keeping the open course (components/slide-builder/saver.ts). The rule under test: the editor reads "Saved" only
 * after the host's store has answered that the course, as it is now, is kept. A store that fails, refuses, throws or
 * answers anything else is shown as not saved.
 */

type Answer = Kept | Error | undefined | Record<string, unknown>;

/** A store whose `put` gives the next answer of a list (the last one for ever), and records what it was asked. */
function fakeStore(course: SlideCourse, answers: Answer[], options: { aside?: "fails"; newer?: SlideCourse } = {}) {
  const puts: { file: SlideCourseFile; how?: { over: true } }[] = [];
  const aside: string[] = [];
  const counts = { cleared: 0 };
  const store: SlideStore = {
    id: course.id,
    file: fileText(course),
    async put(file, how) {
      puts.push({ file, how });
      const next = answers.length > 1 ? answers.shift() : answers[0];
      if (next instanceof Error) throw next;
      return next as Kept;
    },
    async newer() { return options.newer ? { ok: true, file: fileText(options.newer) } : { ok: false, problem: "Gone." }; },
    aside: {
      async get() { return aside.at(-1) ?? null; },
      async put(file) { if (options.aside === "fails") throw new Error("no room"); aside.push(file); },
      async clear() { counts.cleared++; },
    },
    media: { address: src => src, adding: null, add: async () => ({ ok: false, why: "canceled" }), library: async () => [], fromLibrary: async () => ({ ok: false, why: "canceled" }), captions: async () => null },
    publishing: { versions: async () => ({ versions: [], shown: null }), publish: async () => ({ ok: false, why: "failed", problems: [] }) },
  };
  return { store, puts, aside, counts };
}

/** A saver over a fake store, with the course it reads, every view it showed and everything it announced. */
function saverFor(answers: Answer[], options: { aside?: "fails"; newer?: SlideCourse; newerBody?: string } = {}) {
  const opened = exampleCourse();
  const fake = fakeStore(opened, answers, options);
  const now = { course: opened };
  const views: SaveView[] = [];
  const said: string[] = [];
  const saver = createSaver({ store: fake.store, course: () => now.course, show: view => views.push(view), announce: text => said.push(text), newerBody: options.newerBody });
  saver.start(opened);
  /** Changes the course as a person does: a new course, which the saver is told about. */
  const change = (title: string) => { now.course = { ...now.course, title }; saver.changed(now.course); return now.course; };
  const shown = () => views.at(-1)!;
  return { ...fake, saver, opened, now, views, said, change, shown };
}

const KEPT: Kept = { kept: true };
const states = (views: SaveView[]) => views.map(view => view.state);

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe("Keeping a change", () => {
  it("is shown as waiting once, however many changes follow each other: the page is not drawn again to say the same", async () => {
    const t = saverFor([KEPT]);
    for (let n = 0; n < 60; n++) t.change(`A new title ${n}`);
    expect(states(t.views)).toEqual(["waiting"]);
    expect(t.aside).toHaveLength(60);
    await vi.advanceTimersByTimeAsync(700);
    expect(states(t.views)).toEqual(["waiting", "saving", "saved"]);
    expect(t.puts).toHaveLength(1);
    expect(t.puts[0].file.course.title).toBe("A new title 59");
  });

  it("is asked of the store 0.7 seconds after the change, and reads Saved only once the store has it", async () => {
    const t = saverFor([KEPT]);
    t.change("A new title");
    expect(t.shown()).toEqual({ state: "waiting", said: null });
    expect(saveWords(t.shown())).toBe(WORDS.editor.unsaved);
    expect(t.saver.unkept()).toBe(true);

    await vi.advanceTimersByTimeAsync(699);
    expect(t.puts).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(t.puts).toHaveLength(1);
    expect(t.puts[0].file).toMatchObject({ format: "slide-course", version: 1, course: { title: "A new title" } });
    expect(t.puts[0].how).toBeUndefined();
    expect(states(t.views)).toEqual(["waiting", "saving", "saved"]);
    expect(saveWords(t.shown())).toBe("Saved");
    expect(t.saver.unkept()).toBe(false);
    expect(t.said).toEqual([]);
  });

  it("waits for typing to stop: several changes close together are one save, of the last", async () => {
    const t = saverFor([KEPT]);
    t.change("One");
    await vi.advanceTimersByTimeAsync(500);
    t.change("Two");
    await vi.advanceTimersByTimeAsync(500);
    expect(t.puts).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(200);
    expect(t.puts.map(put => put.file.course.title)).toEqual(["Two"]);
  });

  it("keeps a change made while a save was on its way, and reads Saved only after that one", async () => {
    let release: (kept: Kept) => void = () => undefined;
    const t = saverFor([KEPT]);
    t.store.put = file => { t.puts.push({ file }); return new Promise<Kept>(resolve => { release = resolve; }); };
    t.change("First");
    await vi.advanceTimersByTimeAsync(700);
    expect(t.shown().state).toBe("saving");
    t.change("Second");
    release(KEPT);
    await vi.advanceTimersByTimeAsync(0);
    // The first is kept, but the course has moved on: it must not read "Saved" yet.
    expect(t.shown().state).not.toBe("saved");
    expect(t.puts.map(put => put.file.course.title)).toEqual(["First", "Second"]);
    release(KEPT);
    await vi.advanceTimersByTimeAsync(0);
    expect(t.shown().state).toBe("saved");
    expect(t.saver.unkept()).toBe(false);
  });

  it("does not send a course that is already kept", async () => {
    const t = saverFor([KEPT]);
    t.saver.changed(t.opened);
    await vi.advanceTimersByTimeAsync(5000);
    expect(t.puts).toHaveLength(0);
    expect(t.views).toEqual([]);
  });
});

describe("A save that fails", () => {
  const failures: [string, Answer][] = [
    ["the store answers that it failed", { kept: false, why: "failed" }],
    ["the store throws", new Error("the bridge closed")],
    ["the store answers nothing", undefined],
    ["the store answers something else", { ok: true }],
    ["the store answers kept with a word, not true", { kept: "yes" }],
  ];
  for (const [name, answer] of failures) {
    it(`is never shown as saved when ${name}`, async () => {
      const t = saverFor([answer]);
      t.change("A title that is not kept");
      await vi.advanceTimersByTimeAsync(700);
      expect(t.puts).toHaveLength(1);
      expect(states(t.views)).not.toContain("saved");
      expect(t.shown()).toEqual({ state: "error", said: null });
      expect(saveWords(t.shown())).toBe("Not saved yet. Trying again.");
      expect(saveWords(t.shown())).not.toMatch(/^Saved/);
      expect(t.saver.unkept()).toBe(true);
      expect(t.said).toEqual(["Not saved yet. Trying again."]);

      // It keeps trying, every 5 seconds, and still never reads "Saved".
      await vi.advanceTimersByTimeAsync(15000);
      expect(t.puts).toHaveLength(4);
      expect(states(t.views)).not.toContain("saved");
      // The failure is announced once, not at every try.
      expect(t.said).toEqual(["Not saved yet. Trying again."]);
      // Asked to keep it before a preview or publishing, it answers a problem and never that it is kept.
      const asked = t.saver.saveFirst();
      await vi.advanceTimersByTimeAsync(6000);
      expect(await asked).toEqual({ problem: WORDS.publish.notSaved });
      expect(states(t.views)).not.toContain("saved");
    });
  }

  it("shows the reason the host gives", async () => {
    const t = saverFor([{ kept: false, why: "failed", problem: "The course folder could not be written." }]);
    t.change("Changed");
    await vi.advanceTimersByTimeAsync(700);
    expect(t.shown()).toEqual({ state: "error", said: "The course folder could not be written." });
    expect(saveWords(t.shown())).toBe("Not saved yet. The course folder could not be written. Trying again.");
    expect(t.said).toEqual(["Not saved yet. The course folder could not be written. Trying again."]);
  });

  it("reads Saved, and says so, once a later try is kept", async () => {
    const t = saverFor([{ kept: false, why: "failed" }, new Error("still down"), KEPT]);
    t.change("Changed");
    await vi.advanceTimersByTimeAsync(700);
    expect(t.shown().state).toBe("error");
    await vi.advanceTimersByTimeAsync(5000);
    expect(t.shown().state).toBe("error");
    await vi.advanceTimersByTimeAsync(5000);
    expect(t.puts).toHaveLength(3);
    expect(t.shown()).toEqual({ state: "saved", said: null });
    expect(t.said).toEqual(["Not saved yet. Trying again.", WORDS.editor.savedAgain]);
    expect(t.saver.unkept()).toBe(false);
  });

  it("announces the host's own words for keeping again, when it has them", async () => {
    const opened = exampleCourse();
    const fake = fakeStore(opened, [{ kept: false, why: "failed" }, KEPT]);
    const now = { course: opened };
    const said: string[] = [];
    const saver = createSaver({ store: fake.store, course: () => now.course, show: () => undefined, announce: text => said.push(text), keptAgain: "Saved. Your changes are on this computer again." });
    saver.start(opened);
    now.course = { ...opened, title: "Changed" };
    saver.changed(now.course);
    await vi.advanceTimersByTimeAsync(5700);
    expect(said.at(-1)).toBe("Saved. Your changes are on this computer again.");
  });

  it("stops trying when it is told to stop", async () => {
    const t = saverFor([{ kept: false, why: "failed" }]);
    t.change("Changed");
    await vi.advanceTimersByTimeAsync(700);
    t.saver.stop();
    await vi.advanceTimersByTimeAsync(30000);
    expect(t.puts).toHaveLength(1);
  });
});

describe("A save the store refuses", () => {
  const refusal = "Not saved: Another course already uses this short name.";

  it("shows the store's sentence, is not shown as saved, and is not sent again until the course changes", async () => {
    const t = saverFor([{ kept: false, why: "refused", problem: refusal }, KEPT]);
    const refused = t.change("Refused");
    await vi.advanceTimersByTimeAsync(700);
    expect(t.shown()).toEqual({ state: "refused", said: refusal });
    expect(saveWords(t.shown())).toBe(refusal);
    expect(states(t.views)).not.toContain("saved");
    expect(t.said).toEqual([refusal]);

    await vi.advanceTimersByTimeAsync(30000);
    expect(t.puts).toHaveLength(1);
    expect(t.now.course).toBe(refused);
    expect(t.saver.unkept()).toBe(true);
    expect(await t.saver.saveFirst()).toEqual({ problem: refusal });
    expect(t.puts).toHaveLength(1);

    // The next change is tried, and kept.
    t.change("Fixed");
    await vi.advanceTimersByTimeAsync(700);
    expect(t.puts).toHaveLength(2);
    expect(t.shown().state).toBe("saved");
    expect(t.said.at(-1)).toBe(WORDS.editor.savedAgain);
  });
});

describe("Newer work kept from somewhere else", () => {
  it("is not shown as saved, and nothing more is sent until the person chooses", async () => {
    const t = saverFor([{ kept: false, why: "newer" }, KEPT]);
    t.change("Mine");
    await vi.advanceTimersByTimeAsync(700);
    expect(t.shown()).toEqual({ state: "conflict", said: null });
    expect(states(t.views)).not.toContain("saved");

    t.change("Mine, changed again");
    await vi.advanceTimersByTimeAsync(30000);
    expect(t.puts).toHaveLength(1);
    expect(await t.saver.saveFirst()).toEqual({ problem: WORDS.editor.conflict.body });
    // The changes are still put aside while the person decides.
    expect(t.aside.at(-1)).toBe(fileText(t.now.course));
  });

  it("keeps this copy over the other one when the person chooses that", async () => {
    const t = saverFor([{ kept: false, why: "newer" }, KEPT]);
    t.change("Mine");
    await vi.advanceTimersByTimeAsync(700);
    await t.saver.keepThis();
    expect(t.puts).toHaveLength(2);
    expect(t.puts[1].how).toEqual({ over: true });
    expect(t.shown().state).toBe("saved");
    expect(t.said.at(-1)).toBe(WORDS.editor.conflict.kept);
  });

  it("opens the newer copy when the person chooses that, and starts from it", async () => {
    const theirs = { ...exampleCourse(), title: "Theirs" };
    const t = saverFor([{ kept: false, why: "newer" }, KEPT], { newer: theirs });
    t.change("Mine");
    await vi.advanceTimersByTimeAsync(700);
    const newer = await t.saver.openNewer();
    expect(newer?.title).toBe("Theirs");
    expect(t.shown().state).toBe("saved");
    // The editor shows the newer copy: nothing is unkept, and the next change saves as usual.
    t.now.course = newer!;
    expect(t.saver.unkept()).toBe(false);
    t.change("Theirs, then mine");
    await vi.advanceTimersByTimeAsync(700);
    expect(t.puts.at(-1)?.how).toBeUndefined();
    expect(t.puts.at(-1)?.file.course.title).toBe("Theirs, then mine");
  });

  it("stays as it is when the newer copy cannot be read, and says why in the store's own words", async () => {
    const t = saverFor([{ kept: false, why: "newer" }]);
    t.change("Mine");
    await vi.advanceTimersByTimeAsync(700);
    expect(await t.saver.openNewer()).toBeNull();
    expect(t.shown().state).toBe("conflict");
    expect(t.said.at(-1)).toBe("Gone.");
    // A store with no words for it: the builder's own.
    t.store.newer = async () => { throw new Error("nothing answered"); };
    expect(await t.saver.openNewer()).toBeNull();
    expect(t.said.at(-1)).toBe(WORDS.list.failed);
  });

  it("is told in the host's own words, where the other copy did not come from another window", async () => {
    const t = saverFor([{ kept: false, why: "newer" }], { newerBody: "Newer work came from another computer." });
    t.change("Mine");
    await vi.advanceTimersByTimeAsync(700);
    expect(await t.saver.saveFirst()).toEqual({ problem: "Newer work came from another computer." });
  });
});

describe("Keeping before a preview or publishing", () => {
  it("answers kept at once when nothing has changed", async () => {
    const t = saverFor([KEPT]);
    expect(await t.saver.saveFirst()).toEqual({ kept: true });
    expect(t.puts).toHaveLength(0);
  });

  it("keeps a change now, without waiting for the 0.7 seconds", async () => {
    const t = saverFor([KEPT]);
    t.change("Changed");
    const first = t.saver.saveFirst();
    await vi.advanceTimersByTimeAsync(100);
    expect(await first).toEqual({ kept: true });
    expect(t.puts).toHaveLength(1);
  });

  it("answers a problem, never kept, when the course cannot be kept", async () => {
    const t = saverFor([{ kept: false, why: "failed" }]);
    t.change("Changed");
    const first = t.saver.saveFirst();
    await vi.advanceTimersByTimeAsync(6000);
    expect(await first).toEqual({ problem: WORDS.publish.notSaved });
    expect(states(t.views)).not.toContain("saved");
  });
});

describe("Leaving the editor", () => {
  it("makes one last try at keeping what is not kept", async () => {
    const t = saverFor([KEPT]);
    t.change("Changed just before leaving");
    await t.saver.flush();
    expect(t.puts.map(put => put.file.course.title)).toEqual(["Changed just before leaving"]);
    expect(t.saver.unkept()).toBe(false);
  });

  it("sends nothing when everything is kept", async () => {
    const t = saverFor([KEPT]);
    await t.saver.flush();
    expect(t.puts).toHaveLength(0);
  });
});

describe("The copy put aside", () => {
  it("is put aside at every change that is not kept, and cleared once the course is kept", async () => {
    const t = saverFor([KEPT]);
    const one = t.change("One");
    await vi.advanceTimersByTimeAsync(0);
    expect(t.aside).toEqual([fileText(one)]);
    expect(t.counts.cleared).toBe(0);
    const two = t.change("Two");
    await vi.advanceTimersByTimeAsync(700);
    expect(t.aside).toEqual([fileText(one), fileText(two)]);
    expect(t.counts.cleared).toBe(1);
  });

  it("stays while a save fails", async () => {
    const t = saverFor([{ kept: false, why: "failed" }]);
    t.change("Changed");
    await vi.advanceTimersByTimeAsync(6000);
    expect(t.aside).toHaveLength(1);
    expect(t.counts.cleared).toBe(0);
  });

  it("does not stop a save when it cannot be put aside", async () => {
    const t = saverFor([KEPT], { aside: "fails" });
    t.change("Changed");
    await vi.advanceTimersByTimeAsync(700);
    expect(t.shown().state).toBe("saved");
  });
});

describe("The words beside the course title", () => {
  it("read Saved for the saved state alone", () => {
    const all: SaveView["state"][] = ["saved", "waiting", "saving", "error", "refused", "conflict"];
    const words = Object.fromEntries(all.map(state => [state, saveWords({ state, said: null })]));
    expect(words).toEqual({
      saved: "Saved", waiting: WORDS.editor.unsaved, saving: WORDS.editor.saving, error: WORDS.editor.notSaved,
      refused: WORDS.editor.unsaved, conflict: WORDS.editor.unsaved,
    });
    expect(all.filter(state => saveWords({ state, said: "A reason." }) === "Saved")).toEqual(["saved"]);
  });
});
