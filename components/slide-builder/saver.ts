/**
 * Keeping the open course. The editor tells the saver about every change; the saver keeps the course through the
 * host's store a moment later, says what became of it, and tries again by itself when keeping failed.
 *
 * The one rule: "Saved" is shown only after the store has answered `{ kept: true }` for the course as it is now. Any
 * other answer, and a store that throws, is shown as not saved. Until a change is kept, a copy of it is put aside
 * through the store, so it can be offered back if the page goes away first.
 *
 * This is plain code with no React in it, so it is tested by itself (tests/slides-saver.test.ts).
 */
import { WORDS } from "@/lib/slides/builder-words";
import { fileText, openCourse, toFile } from "@/lib/slides/draft";
import type { Kept, SlideStore } from "@/lib/slides/host";
import type { SlideCourse } from "@/lib/slides/schema";

/**
 * - "saved": the store has the course as it is now.
 * - "waiting": a change is about to be kept. "saving": it is being kept now.
 * - "error": keeping failed, and is tried again every few seconds.
 * - "refused": the store refused this course, and says why. The next change is tried.
 * - "conflict": newer work was kept from somewhere else; nothing is kept until the person chooses.
 */
export type SaveState = "saved" | "waiting" | "saving" | "error" | "refused" | "conflict";
/** What the editor shows: the state, and the sentence the store gave for a refusal or a failure, when it gave one. */
export type SaveView = { state: SaveState; said: string | null };

/** What keeping the changes before a preview or publishing came to: kept, or why not. */
export type Saving = { kept: true } | { problem: string };

/** The words shown beside the course title for each state. Only "saved" reads "Saved". */
export function saveWords(view: SaveView): string {
  if (view.state === "saved") return WORDS.editor.saved;
  if (view.state === "saving") return WORDS.editor.saving;
  if (view.state === "error") return view.said ? WORDS.editor.notSavedBecause(view.said) : WORDS.editor.notSaved;
  if (view.state === "refused" && view.said) return view.said;
  return WORDS.editor.unsaved;
}

const WAIT = 700, RETRY = 5000;
const sleep = (ms: number) => new Promise<void>(resolve => { setTimeout(resolve, ms); });

export type SaverOptions = {
  store: SlideStore;
  /** The course as it is now. */
  course(): SlideCourse;
  show(view: SaveView): void;
  announce(text: string): void;
  /** What is announced when keeping works again after it failed. */
  keptAgain?: string;
  /** Why nothing is kept until the person chooses between this copy and newer work kept from somewhere else. */
  newerBody?: string;
};

export type Saver = ReturnType<typeof createSaver>;

export function createSaver({ store, course, show: draw, announce, keptAgain = WORDS.editor.savedAgain, newerBody = WORDS.editor.conflict.body }: SaverOptions) {
  // What the page shows. It is told only when that changes, not for each of many changes that follow each other.
  let shown: SaveView = { state: "saved", said: null };
  const show = (view: SaveView) => { if (view.state !== shown.state || view.said !== shown.said) { shown = view; draw(view); } };
  // The course as the store has it.
  let kept: SlideCourse | null = null;
  let saving = false;
  // Newer work was kept from somewhere else: nothing is sent until the person chooses.
  let holding = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  // The course the store refused. It is not sent again; the next change is.
  let refused: SlideCourse | null = null;
  // What the last failure said, so a failure is announced once and its end once.
  let failure: string | null = null;

  // Both are asked for at once, in the same turn as the change, and never stop the editor when they fail.
  const putAside = (now: SlideCourse) => { try { void store.aside.put(fileText(now)).catch(() => { /* nowhere to put it */ }); } catch { /* nowhere to put it */ } };
  const clearAside = () => { try { void store.aside.clear().catch(() => { /* nothing to clear */ }); } catch { /* nothing to clear */ } };

  const failed = (problem?: string) => {
    const words = problem ? WORDS.editor.notSavedBecause(problem) : WORDS.editor.notSaved;
    show({ state: "error", said: problem ?? null });
    if (failure !== words) announce(words);
    failure = words;
    clearTimeout(timer);
    timer = setTimeout(() => { void save(); }, RETRY);
  };

  /** Keeps the course as it is now. `over` keeps it over newer work kept from somewhere else. */
  async function save(over = false): Promise<void> {
    if (saving || (holding && !over)) return;
    const sending = course();
    if (sending === kept && !over) { show({ state: "saved", said: null }); return; }
    if (sending === refused && !over) return;
    saving = true;
    show({ state: "saving", said: null });
    let again = false;
    try {
      let result: Kept | undefined;
      try { result = await store.put(toFile(sending), over ? { over: true } : undefined); } catch { result = undefined; }
      if (result?.kept !== true) {
        if (result?.why === "newer") {
          holding = true;
          show({ state: "conflict", said: null });
        } else if (result?.why === "refused") {
          // Sending the same course again would be refused again: say why, and wait for a change.
          refused = sending;
          show({ state: "refused", said: result.problem });
          if (failure !== result.problem) announce(result.problem);
          failure = result.problem;
        } else {
          failed(result?.why === "failed" ? result.problem : undefined);
        }
        return;
      }
      kept = sending;
      refused = null;
      if (failure) { failure = null; announce(keptAgain); }
      if (course() === sending) {
        clearAside();
        show({ state: "saved", said: null });
      } else {
        // The course moved on while this was being kept: the copy put aside now belongs to what was just kept.
        putAside(course());
        again = true;
      }
    } finally {
      saving = false;
    }
    if (again) void save();
  }

  return {
    /** Tells the saver which course the store has, once, when the editor opens. */
    start(opened: SlideCourse) { kept ??= opened; },

    /** Called with the course after every change. */
    changed(now: SlideCourse) {
      if (now === kept) return;
      putAside(now);
      if (holding) return;
      show({ state: "waiting", said: null });
      clearTimeout(timer);
      timer = setTimeout(() => { void save(); }, WAIT);
    },

    save,

    /** Whether the course has changes the store does not have. */
    unkept: () => course() !== kept,

    /** Keeps any changes now, trying for a few seconds. Answers that the course is kept, or why it is not. */
    async saveFirst(): Promise<Saving> {
      for (let tries = 0; tries < 50; tries++) {
        if (holding) return { problem: newerBody };
        if (course() === kept && !saving) return { kept: true };
        if (course() === refused && !saving) return { problem: failure ?? WORDS.publish.notSaved };
        clearTimeout(timer);
        if (!saving) await save();
        await sleep(100);
      }
      return { problem: WORDS.publish.notSaved };
    },

    /** One try at keeping what is not kept, after any save already on its way. Resolves whatever came of it. */
    async flush(): Promise<void> {
      for (let waited = 0; saving && waited < 30; waited++) await sleep(100);
      if (saving || holding || course() === kept || course() === refused) return;
      clearTimeout(timer);
      await save();
    },

    /** After "newer": keeps this copy over the other one. */
    async keepThis(): Promise<void> {
      holding = false;
      await save(true);
      announce(WORDS.editor.conflict.kept);
    },

    /** After "newer": reads the newer copy. Answers the course to open, or null when it could not be read. */
    async openNewer(): Promise<SlideCourse | null> {
      let result: Awaited<ReturnType<NonNullable<SlideStore["newer"]>>> | null = null;
      try { result = await store.newer?.() ?? null; } catch { /* could not be read */ }
      const opened = result?.ok ? openCourse(result.file) : null;
      if (!opened?.ok) { announce(result && !result.ok ? result.problem : WORDS.list.failed); return null; }
      kept = opened.course;
      holding = false;
      show({ state: "saved", said: null });
      clearAside();
      return opened.course;
    },

    /** Stops the save that is waiting. A save already sent still ends as it ends. */
    stop() { clearTimeout(timer); },
  };
}
