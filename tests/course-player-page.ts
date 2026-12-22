import { readFileSync } from "node:fs";
import vm from "node:vm";
import { compileSource } from "../scripts/browser/build.mjs";

/**
 * The course player (browser/equity-toolkit-player/app.ts) run against a small stand-in for its page, for the tests.
 * With `copy`, the page is a copied course (browser/course-copy/copy.ts), and with `api` too, one a learning system
 * opened (browser/course-copy/scorm.ts). IntersectionObserver is a stand-in the test drives: `reachFoot()` tells the
 * lesson on the page that its foot has come into view.
 */
export type Stub = Record<string, unknown> & { innerHTML: string; textContent: string; onclick?: () => void; listeners: Record<string, ((event: unknown) => void)[]> };

export type PlayerPage = {
  /** What the player has drawn in #view. */
  view(): string;
  /** The element the player finds with document.querySelector, kept between calls as a page keeps it. */
  element(selector: string): Stub;
  /** Goes to an address in the page, as a link does. */
  go(hash: string): void;
  /** The foot of the lesson on the page comes into view. */
  reachFoot(): void;
  /** Presses a button the player found by this selector. */
  press(selector: string): void;
  /** A click inside #view, on a stand-in for the element clicked: the player's own click handling takes it. */
  click(target: unknown): void;
  /** Sends an event to the listeners the player added to an element it found, such as a dialog's close. */
  fire(selector: string, type: string): void;
  hash(): string;
  /** What the player keeps in this browser: the application's record, or a web copy's own. */
  kept(): { completed?: Record<string, boolean>; lesson?: number };
  /** Timers a copied course set; running them sends what was waiting. */
  timers: (() => void)[];
};

const compiled = new Map<string, string>();
const scripts = (names: string[]) => names.map(path => {
  if (!compiled.has(path)) compiled.set(path, compileSource(readFileSync(path, "utf8"), path));
  return compiled.get(path)!;
});

export function openPlayer({ course, look, hash = "", copy = false, api, stored = {} }: {
  course: unknown; look?: unknown; hash?: string; copy?: boolean; api?: unknown; stored?: Record<string, string>;
}): PlayerPage {
  const found = new Map<string, Stub>();
  const element = (): Stub => {
    const stub: Stub = {
      innerHTML: "", textContent: "", hidden: false, open: false, scrollTop: 0, clientHeight: 0, style: {}, dataset: {}, listeners: {},
      classList: { toggle() {}, add() {}, remove() {}, contains: () => false },
      addEventListener(type: string, listener: (event: unknown) => void) { (stub.listeners[type] ??= []).push(listener); },
      setAttribute() {}, removeAttribute() {}, getAttribute: () => null, focus() {}, scrollIntoView() {}, close() { stub.open = false; }, showModal() { stub.open = true; },
      querySelector: () => element(), querySelectorAll: () => [], closest: () => null, matches: () => false, getBoundingClientRect: () => ({ top: 0 }),
    };
    return stub;
  };
  const store = new Map(Object.entries(stored));
  const listeners: Record<string, (() => void)[]> = {};
  const observers: { callback: (entries: { isIntersecting: boolean; target: unknown }[]) => void; targets: unknown[]; on: boolean }[] = [];
  const timers: (() => void)[] = [];
  let address = hash;
  const location = {
    get hash() { return address; },
    set hash(value: string) { address = value.startsWith("#") ? value : `#${value}`; for (const listener of listeners.hashchange ?? []) listener(); },
    reload() {},
  };
  const document = {
    title: "",
    documentElement: { dataset: { course: "copy", site: "", home: "" } },
    querySelector: (selector: string) => { if (!found.has(selector)) found.set(selector, element()); return found.get(selector); },
    querySelectorAll: () => [],
    getElementById: (id: string) => found.get(`#${id}`) ?? null,
  };
  class IntersectionObserver {
    entry: (typeof observers)[number];
    constructor(callback: (typeof observers)[number]["callback"]) { this.entry = { callback, targets: [], on: true }; observers.push(this.entry); }
    observe(target: unknown) { this.entry.targets.push(target); }
    disconnect() { this.entry.on = false; }
  }
  const context: Record<string, unknown> = {
    COURSE: course, COURSE_LOOK: look, document, location, IntersectionObserver,
    history: { replaceState: (_: unknown, __: string, to: string) => { address = to; }, scrollRestoration: "auto" },
    localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); }, removeItem: (k: string) => { store.delete(k); } },
    matchMedia: () => ({ matches: false }), scrollTo() {}, confirm: () => true,
    addEventListener: (type: string, listener: () => void) => { (listeners[type] ??= []).push(listener); },
    setTimeout: (run: () => void) => timers.push(run), clearTimeout() {},
    ...(api ? { API: api } : {}),
  };
  context.window = context;
  context.parent = context;
  vm.createContext(context);
  const sources = [...(copy ? [...(api ? ["browser/course-copy/scorm.ts"] : []), "browser/course-copy/copy.ts"] : []), "browser/equity-toolkit-player/app.ts"];
  for (const script of scripts(sources)) vm.runInContext(script, context);
  const press = (selector: string) => { const button = found.get(selector); if (!button?.onclick) throw new Error(`Nothing to press at ${selector}.`); button.onclick(); };
  return {
    view: () => String(found.get("#view")?.innerHTML),
    element: selector => document.querySelector(selector)!,
    go: to => { location.hash = to; },
    reachFoot() {
      const live = observers.filter(entry => entry.on).at(-1);
      if (!live) throw new Error("No lesson is watching its foot.");
      live.callback(live.targets.map(target => ({ isIntersecting: true, target })));
    },
    press,
    click: target => { for (const listener of found.get("#view")?.listeners.click ?? []) listener({ target }); },
    fire: (selector, type) => { for (const listener of found.get(selector)?.listeners[type] ?? []) listener({}); },
    hash: () => address,
    kept: () => JSON.parse(store.get(copy ? "course:copy" : "dhs-toolkit-player-v1") ?? "{}"),
    timers,
  };
}

/** A small course in the format: three lessons, the first and last without a spoken introduction. */
export function smallCourse(extra: Record<string, unknown> = {}) {
  const recording = { title: "Welcome", src: "/media/welcome.mp3", seconds: 30, transcript: ["Welcome to the lesson."] };
  const lesson = (id: string, title: string, spoken: boolean) => ({
    id, title, minutes: 5, section: "Lessons", ...(spoken ? { introduction: recording } : {}),
    blocks: [{ kind: "text", heading: `About ${title}`, paragraphs: [`The words of ${title}.`] }],
  });
  return {
    title: "Meeting a new colleague", summary: "Welcome a new colleague well.", description: ["For anyone who greets a new member of the team."],
    outcomes: ["Plan a first week."], sources: [], sections: ["Lessons"],
    lessons: [lesson("first", "First lesson", false), lesson("second", "Second lesson", true), lesson("third", "Third lesson", false)],
    ...extra,
  };
}
