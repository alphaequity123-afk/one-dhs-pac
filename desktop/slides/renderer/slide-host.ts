/**
 * The slide builder's host in Slide Builder (lib/slides/host.ts): slide courses kept as files in the courses folder,
 * and files chosen, saved and published through the system's own windows, all by way of the bridge (shared/bridge.ts).
 * `slideDesktopHost` takes the bridge as a value, so the tests join it straight to the main process's side.
 *
 * What this file does not do, because the main process does it: it makes no package and reads none, it checks no
 * course for publishing and numbers no version, and it never learns where anything is on the disk.
 *
 * What comes back over the bridge is looked at before it is believed. Only an answer of the right shape counts as
 * done: anything else is said as a failure, so nothing is ever shown as kept, published or saved that was not. The
 * sentences that come back can quote a course a stranger wrote. They are passed on as they are, as text, for the
 * screens to show as text.
 */
import { WORDS } from "@/lib/slides/builder-words";
import { allSlides, courseIds, fileText, newCourse, openCourse } from "@/lib/slides/draft";
import { pageNav, type Added, type Done, type FileData, type FileOpened, type Kept, type Listed, type ListedCourse, type OpenWork, type Opened, type PackageKind, type PageNav, type Published, type PublishedFolder, type PublishedVersion, type Removed, type Saved, type SlideCourses, type SlideHost, type SlideMedia, type SlideStore, type Start, type Started } from "@/lib/slides/host";
import { newId } from "@/lib/slides/ids";
import { importChecked, isScriptLesson, type ScriptLesson } from "@/lib/slides/import-script";
import { SLIDE_PAGES } from "@/lib/slides/preview";
import type { MediaItem, SlideCourse } from "@/lib/slides/schema";
import { CHUNK, SLIDE_CHOSEN, SLIDE_KEPT, slideFileOf, slideKeptAddress, type Granted, type PageBridge, type SlideListed, type SlidePublishedVersion } from "../shared/bridge";

/** The program's name, where the builder's screens say what they are. */
const PRODUCT = "Slide Builder";
/** Said when a call failed and the main process gave no words for it. What the system itself said is never shown. */
const COULD_NOT = "Slide Builder could not finish that. Try again.";
const GONE = "This course is not kept here any more.";
const CANNOT_PUBLISH = "Slide Builder cannot publish a course yet.";
const CANNOT_OPEN_FILE = "Slide Builder cannot open a course file yet.";
/** The address of a file that is not this program's to load: an empty one, so the page shows the file as missing. */
const NOWHERE = "data:,";
/** How many ids are tried for a new course before it is given up on. */
const TRIES = 5;

/** Publishing a course, saving a version's package and opening a course file: calls of the bridge the page asks for only where they are there. */
export type LaterCalls = {
  /** Publishes the course as it is kept, when that is still the course `since` stands for. */
  slidePublishNow(id: string, since: string): Promise<
    | {
      published: true; version: SlidePublishedVersion; versions: SlidePublishedVersion[]; renumbered: number;
      /** The folder the version's files were written into: where it is, and the word that has it shown. */
      folder: Granted; files: { kind: string; name: string; use: string; bytes: number }[]; notes: string[];
    }
    | { published: false; stage: "not-written"; problems: string[]; version: SlidePublishedVersion; versions: SlidePublishedVersion[] }
    | { published: false; stage: string; problems: string[] }>;
  /** Makes a version's package and writes it where the person chooses. */
  slideSavePackage(id: string, number: number, kind: PackageKind): Promise<{ saved: true } | { saved: false; why: "canceled" } | { saved: false; why: "failed"; problem: string }>;
  /** Opens a course file as a new course: the one the person chose from the menu, by its token, or one they choose now. */
  slideOpenFile(token?: string): Promise<{ opened: true; course: SlideListed; notes: string[] } | { opened: false; why: "canceled" } | { opened: false; why: "refused"; problem: string }>;
  /** Saves the course as it is kept, with its files, as a course file where the person chooses. */
  slideSaveCourseFile(id: string, since: string): Promise<{ saved: true } | { saved: false; why: "canceled" } | { saved: false; why: "failed"; problem: string }>;
};
export type DesktopBridge = PageBridge & Partial<LaterCalls>;

export type DesktopOptions = {
  /**
   * How a file of the person's own is added: chosen in the system's own window (the usual way), or through a field in
   * the page. The program's check of itself shows no window, so it uses the field.
   */
  adding?: "window" | "field";
  /** Told each time the list of courses was asked for, and whether it could be read. */
  listed?: (read: boolean) => void;
  /**
   * Asks the person what to do when the open course is being left with changes that could not be kept: to stay, to go
   * without them, or to have them tried once more. With nobody to ask, the course stays open.
   */
  ask?: (about: NotKept) => Promise<"stay" | "go" | "again">;
  /** Told when the changes the person was asked about were kept after all, once tried again. */
  kept?: () => void;
};

/** What the person is told before changes that could not be kept are left behind. */
export type NotKept = {
  /** What they asked for: to close the window, or to leave the course for another screen. */
  going: "close" | "leave";
  /** Why the changes could not be kept, as a sentence; empty when nothing said why. */
  why: string;
  /** Whether a copy of the course as it is now is put aside. It is offered the next time the course is opened. */
  aside: boolean;
};

export type SlideDesktopHost = SlideHost & {
  nav: PageNav;
  courses: SlideCourses & Required<Pick<SlideCourses, "restore" | "openFile">>;
  /** Opens the course file the person chose from the menu, by the word the main process gave for it. */
  openCourseFile(token: string): Promise<FileOpened>;
  /** Asks the person before changes the editor could not keep are left behind for another screen. True to leave them. */
  mayLeave(): Promise<boolean>;
  /** The same for a screen asked for from the menu: the open course is kept first, and the person asked only if it was not. */
  leaveCourse(): Promise<boolean>;
};

/** The words of a refusal from the main process, without what the bridge puts in front of them; a plain sentence for any other failure. */
export function said(error: unknown): string {
  const words = error instanceof Error ? /(?:^|: )Refused: ([\s\S]+)$/.exec(error.message)?.[1].trim() : undefined;
  return words || COULD_NOT;
}

const encoder = new TextEncoder();
/** A file's parts as pieces small enough for one call each. Words are cut between letters, never inside one. */
export function* pieces(data: FileData, size = CHUNK): Generator<Uint8Array> {
  const parts = typeof data === "string" || data instanceof Uint8Array ? [data] : data;
  for (const part of parts) {
    if (typeof part !== "string") {
      for (let at = 0; at < part.length; at += size) yield part.subarray(at, Math.min(part.length, at + size));
      continue;
    }
    // A letter is three bytes at most, or four where it takes two places in the string.
    const step = Math.max(2, Math.floor(size / 3));
    for (let at = 0; at < part.length;) {
      let end = Math.min(part.length, at + step);
      const last = part.charCodeAt(end - 1);
      if (end < part.length && last >= 0xd800 && last <= 0xdbff) end--;
      yield encoder.encode(part.slice(at, end));
      at = end;
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Answers, looked at before they are believed

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
/** Every value of a list as `one` reads it, or null when the list is not a list or one of its values is not one. */
function every<Read>(values: unknown, one: (value: unknown) => Read | null): Read[] | null {
  if (!Array.isArray(values)) return null;
  const read: Read[] = [];
  for (const value of values) { const found = one(value); if (found === null) return null; read.push(found); }
  return read;
}
const moment = (time: unknown): string | null => typeof time === "number" && Math.abs(time) <= 8.64e15 ? new Date(time).toISOString() : null;
const sentences = (values: unknown): string[] => Array.isArray(values) ? values.filter((value): value is string => typeof value === "string" && value !== "") : [];

/** A course as the screens list it, from the way the bridge lists it. */
function listed(value: unknown): ListedCourse | null {
  if (!isObject(value)) return null;
  const { id, title, changed, published = null } = value, updatedAt = moment(changed);
  if (typeof id !== "string" || typeof title !== "string" || updatedAt === null || !(published === null || typeof published === "number")) return null;
  return { id, title, updatedAt, shownVersion: published };
}

function publishedVersion(value: unknown): PublishedVersion | null {
  if (!isObject(value)) return null;
  const { number, time, title, slug, slides } = value, createdAt = moment(time);
  if (typeof number !== "number" || createdAt === null || typeof title !== "string" || typeof slug !== "string" || typeof slides !== "number") return null;
  return { number, createdAt, title, slug, slides };
}

/** What saving a file through a window of the main process's came to. */
function savedAs(answer: unknown): Saved {
  if (isObject(answer) && answer.saved === true) return { saved: true };
  if (isObject(answer) && answer.saved === false && answer.why === "canceled") return { saved: false, why: "canceled" };
  return { saved: false, why: "failed", problem: isObject(answer) && answer.saved === false && typeof answer.problem === "string" && answer.problem ? answer.problem : COULD_NOT };
}

const notAdded = (...problems: string[]): Added => ({ ok: false, why: "refused", problems });
function added(answer: unknown): Added {
  if (isObject(answer) && answer.ok === true && isObject(answer.item) && typeof answer.item.src === "string" && slideFileOf(answer.item.src)) return { ok: true, item: answer.item as Omit<MediaItem, "id"> };
  if (isObject(answer) && answer.ok === false && answer.why === "canceled") return { ok: false, why: "canceled" };
  const problems = isObject(answer) && answer.ok === false ? sentences(answer.problems) : [];
  return notAdded(...(problems.length ? problems : [COULD_NOT]));
}

// ---------------------------------------------------------------------------------------------------------------

/** What came of the last try at keeping an open course, and the copy of it handed over last to be put aside. */
type LastTry = { id: string; why: string; copy: string | null };

/** A file of the program's own, by its address: plain names between single slashes, and nothing that climbs or leads elsewhere. */
const OWN_FILE = /^(?:\/[A-Za-z0-9_-][A-Za-z0-9._-]*)+$/;

export function slideDesktopHost(bridge: DesktopBridge, options: DesktopOptions = {}): SlideDesktopHost {
  const adding = options.adding ?? "window";

  // ---------------------------------------------------------------------------------------------------------------
  // The list of courses

  /** Keeps a new course. An id another course has is changed for another, so no course is ever replaced by a new one. */
  const begin = async (course: SlideCourse, from?: string): Promise<Started> => {
    const tried = courseIds(course);
    let next = course;
    for (let tries = 0; tries < TRIES; tries++) {
      const answer: unknown = await (from === undefined ? bridge.slideStart(fileText(next)) : bridge.slideStart(fileText(next), from));
      if (isObject(answer) && answer.started === true) {
        const kept = listed(answer.course);
        return kept ? { ok: true, course: kept, slides: allSlides(next).length, sections: next.sections.length } : { ok: false, problems: [COULD_NOT] };
      }
      if (!isObject(answer) || answer.started !== false || answer.why !== "taken") break;
      const id = newId(tried);
      tried.add(id);
      next = { ...next, id };
    }
    return { ok: false, problems: [COULD_NOT] };
  };

  const start = async (how: Start): Promise<Started> => {
    const title = "title" in how && typeof how.title === "string" && /\S/.test(how.title) ? how.title.trim().slice(0, 120) : undefined;
    switch (how.start) {
      case "new":
        return begin(newCourse(title ?? WORDS.starter.courseTitle));
      case "file": {
        const opened = openCourse(how.file);
        return opened.ok ? begin(opened.course) : { ok: false, problems: opened.problems };
      }
      case "script": {
        const lessons = Array.isArray(how.lessons) ? how.lessons.flat() : [];
        if (!lessons.length || !lessons.every(isScriptLesson)) return { ok: false, problems: [WORDS.list.scriptUnreadable] };
        let read: ReturnType<typeof importChecked>;
        try {
          const inOrder = [...lessons as ScriptLesson[]].sort((a, b) => (Number(a.lesson) || 0) - (Number(b.lesson) || 0));
          // A recording a script names is one still to add: the program has no recordings of its own to look among.
          read = importChecked(inOrder, title ? { title } : {});
        } catch (error) {
          return { ok: false, problems: [WORDS.list.scriptUnreadable, ...(error instanceof Error ? error.message.split("\n").slice(1, 6) : [])] };
        }
        const made = await begin(read.file.course);
        return made.ok ? { ...made, notes: read.report.notes.length } : made;
      }
      case "copy": {
        const source: unknown = await bridge.slideOpen(how.id);
        if (source === null) return { ok: false, problems: [WORDS.shell.courseGone] };
        const opened = isObject(source) && typeof source.file === "string" ? openCourse(source.file) : { ok: false as const, problems: [COULD_NOT] };
        if (!opened.ok) return { ok: false, problems: opened.problems };
        const { course } = opened;
        return begin({ ...course, id: newId(courseIds(course)), title: WORDS.starter.copy(course.title).slice(0, 120), slug: `${course.slug.slice(0, 55)}-copy` }, how.id);
      }
      default:
        return { ok: false, problems: [WORDS.list.unreadable] };
    }
  };

  /** Deleting and restoring answer yes or no: no is that there was no such course to delete or to bring back. */
  const done = async (call: Promise<unknown>): Promise<Done> => {
    try {
      const answer = await call;
      return answer === true ? { ok: true } : { ok: false, problem: answer === false ? WORDS.shell.courseGone : COULD_NOT };
    } catch (error) {
      return { ok: false, problem: said(error) };
    }
  };

  const openFile = async (token?: string): Promise<FileOpened> => {
    if (!("slideOpenFile" in bridge) || !bridge.slideOpenFile) return { ok: false, problems: [CANNOT_OPEN_FILE] };
    try {
      const answer: unknown = await (token === undefined ? bridge.slideOpenFile() : bridge.slideOpenFile(token));
      if (isObject(answer) && answer.opened === true) {
        const course = listed(answer.course), notes = sentences(answer.notes);
        if (course) return { ok: true, course, ...(notes.length ? { notes } : {}) };
      }
      if (isObject(answer) && answer.opened === false && answer.why === "canceled") return { ok: false, canceled: true };
      if (isObject(answer) && answer.opened === false && typeof answer.problem === "string" && answer.problem) return { ok: false, problems: [answer.problem] };
      return { ok: false, problems: [COULD_NOT] };
    } catch (error) {
      return { ok: false, problems: [said(error)] };
    }
  };

  const courses: SlideDesktopHost["courses"] = {
    async list(): Promise<Listed> {
      let read: Listed;
      try {
        const answer: unknown = await bridge.slideList();
        const kept = isObject(answer) ? every(answer.courses, listed) : null, deleted = isObject(answer) ? every(answer.deleted, listed) : null;
        read = kept && deleted ? { ok: true, courses: kept, deleted } : { ok: false, problem: COULD_NOT };
      } catch (error) {
        read = { ok: false, problem: said(error) };
      }
      options.listed?.(read.ok);
      return read;
    },
    async start(how) { try { return await start(how); } catch (error) { return { ok: false, problems: [said(error)] }; } },
    remove: (id): Promise<Removed> => done(bridge.slideRemove(id)),
    restore: id => done(bridge.slideRestore(id)),
    openFile: () => openFile(),
  };

  // ---------------------------------------------------------------------------------------------------------------
  // One open course

  const mediaOf = (id: string): SlideMedia => ({
    address(src) {
      const file = slideFileOf(src);
      if (file) return slideKeptAddress(id, file);
      // Files kept with a course have only the address above, so a course cannot name another course's.
      return OWN_FILE.test(src) && !src.startsWith(SLIDE_KEPT) && !src.startsWith(SLIDE_CHOSEN) ? src : NOWHERE;
    },
    adding,
    async add(file, wanted): Promise<Added> {
      let writer: string | null = null;
      try {
        if (!file) return adding === "window" ? added(await bridge.slideAddChosen(id, wanted)) : notAdded(WORDS.uploads.noFile);
        // A file the page holds is handed over a piece at a time, so a long recording is never one block in the page.
        writer = await bridge.slideAddBegin(id, file.name, file.size, wanted);
        for (let at = 0; at < file.size; at += CHUNK) {
          const piece = new Uint8Array(await file.slice(at, at + CHUNK).arrayBuffer());
          if (!(await bridge.slideAddChunk(writer, piece))) break;
        }
        return added(await bridge.slideAddEnd(writer));
      } catch (error) {
        if (writer !== null) await bridge.slideAddCancel(writer).catch(() => undefined);
        return notAdded(said(error));
      }
    },
    // The program has no files of its own to offer beside the person's.
    library: async () => [],
    fromLibrary: async () => notAdded(WORDS.uploads.notSiteFile),
    async captions(src) {
      const file = slideFileOf(src);
      if (!file?.endsWith(".vtt")) return null;
      try {
        const words: unknown = await bridge.slideCaptions(id, file);
        return typeof words === "string" ? words : null;
      } catch {
        return null;
      }
    },
  });

  /** The copy of a version's files the main process wrote as it published: where, what each is for, and how it is shown. */
  const publishedInto = (answer: Record<string, unknown>): PublishedFolder | undefined => {
    const { folder } = answer;
    if (!isObject(folder) || typeof folder.path !== "string" || typeof folder.grant !== "string") return undefined;
    const { grant } = folder;
    const files = every(answer.files, file => isObject(file) && typeof file.name === "string" && typeof file.use === "string" ? { name: file.name, use: file.use } : null) ?? [];
    return {
      where: folder.path, files,
      async open() { try { await bridge.openFolder(grant); return { ok: true }; } catch (error) { return { ok: false, problem: said(error) }; } },
    };
  };

  const storeOf = (id: string, file: string, print: string, last: LastTry): SlideStore => ({
    id, file, media: mediaOf(id),
    // `print` stands for the course as this page last kept it, or read it. The main process keeps, puts aside and
    // publishes only against that course, so newer work brought from another computer is never written over unasked.
    async put(course, how): Promise<Kept> {
      let answer: unknown;
      last.why = "";
      try {
        answer = await bridge.slidePut(id, fileText(course.course), print, how?.over === true ? true : undefined);
      } catch (error) {
        last.why = said(error);
        return { kept: false, why: "failed", problem: last.why };
      }
      if (!isObject(answer)) return { kept: false, why: "failed" };
      if (answer.kept === true && typeof answer.print === "string" && answer.print) { print = answer.print; return { kept: true }; }
      if (answer.kept === false && answer.why === "newer") { last.why = WORDS.shell.newer.body; return { kept: false, why: "newer" }; }
      const problem = answer.kept !== false ? undefined : answer.why === "gone" ? GONE : answer.why === "refused" && typeof answer.problem === "string" ? answer.problem : undefined;
      if (problem === undefined) return { kept: false, why: "failed" };
      last.why = problem;
      return { kept: false, why: "refused", problem: WORDS.editor.refusedSave(problem) };
    },
    async newer() {
      try {
        const kept: unknown = await bridge.slideOpen(id);
        if (kept === null) return { ok: false, problem: WORDS.shell.courseGone };
        if (!isObject(kept) || typeof kept.file !== "string" || typeof kept.print !== "string") return { ok: false, problem: COULD_NOT };
        const opened = openCourse(kept.file);
        if (!opened.ok) return { ok: false, problem: opened.problems[0] ?? COULD_NOT };
        print = kept.print;
        return { ok: true, file: kept.file };
      } catch (error) {
        return { ok: false, problem: said(error) };
      }
    },
    // The main process makes the file, with the course's own files in it. Without that the page saves the course's text.
    ...("slideSaveCourseFile" in bridge && bridge.slideSaveCourseFile ? {
      async saveFile(): Promise<Saved> { try { return savedAs(await bridge.slideSaveCourseFile!(id, print)); } catch (error) { return { saved: false, why: "failed", problem: said(error) }; } },
    } : {}),
    aside: {
      async get() {
        try {
          const copy: unknown = await bridge.slideAsideGet(id);
          return typeof copy === "string" ? copy : null;
        } catch {
          return null;
        }
      },
      put: text => { last.copy = text; return bridge.slideAsidePut(id, text, print); },
      clear: () => { last.copy = null; return bridge.slideAsideClear(id); },
    },
    publishing: {
      async versions() {
        const versions = every(await bridge.slidePublishedList(id).catch((error: unknown) => { throw new Error(said(error)); }), publishedVersion);
        if (!versions) throw new Error(COULD_NOT);
        return { versions, shown: null };
      },
      async publish(): Promise<Published> {
        const failed = (...problems: string[]): Published => ({ ok: false, why: "failed", problems });
        if (!("slidePublishNow" in bridge) || !bridge.slidePublishNow) return failed(CANNOT_PUBLISH);
        try {
          const answer: unknown = await bridge.slidePublishNow(id, print);
          if (!isObject(answer)) return failed(COULD_NOT);
          const version = publishedVersion(answer.version), versions = every(answer.versions, publishedVersion), problems = sentences(answer.problems);
          if (answer.published === true && version && versions) {
            const folder = publishedInto(answer), notes = sentences(answer.notes);
            return { ok: true, version, versions, renumbered: typeof answer.renumbered === "number" ? answer.renumbered : 0, ...(folder ? { folder } : {}), ...(notes.length ? { notes } : {}) };
          }
          if (answer.published !== false || typeof answer.stage !== "string") return failed(COULD_NOT);
          if (answer.stage === "not-written" && version && versions) return { ok: false, why: "not-written", problems, version, versions };
          return { ok: false, why: answer.stage === "changed" ? "not-kept" : "failed", problems };
        } catch (error) {
          return failed(said(error));
        }
      },
      ...("slideSavePackage" in bridge && bridge.slideSavePackage ? {
        packages: {
          async save(number: number, kind: PackageKind): Promise<Saved> {
            try {
              return savedAs(await bridge.slideSavePackage!(id, number, kind));
            } catch (error) {
              return { saved: false, why: "failed", problem: said(error) };
            }
          },
        },
      } : {}),
    },
  });

  // ---------------------------------------------------------------------------------------------------------------
  // Leaving the open course: closing the window, or going to another screen

  let work: (OpenWork & { last: LastTry | null }) | null = null;
  // The course opened last: the one the editor is about to tell the host of.
  let opened: LastTry | null = null;
  /** What is being done about the open course's changes, and for what. One thing at a time. */
  let leaving: { going: NotKept["going"]; asking: boolean } | null = null;

  const keep = (open: OpenWork) => open.keep().then(kept => kept === true, () => false);
  /** Whether the copy put aside last is the course as it is now. The main process is asked: a copy it does not have is no copy. */
  const setAside = async (last: LastTry | null) => {
    if (!last || last.copy === null) return false;
    try { return await bridge.slideAsideGet(last.id) === last.copy; } catch { return false; }
  };
  /** The person says what becomes of changes that could not be kept. True to go on without them, or once they are kept after all. */
  const letGo = async (now: NonNullable<typeof leaving>, open: NonNullable<typeof work>): Promise<boolean> => {
    for (;;) {
      // Held first, for the window closes by itself when the main process hears nothing for a few seconds.
      if (now.going === "close") await bridge.closeHeld();
      now.asking = true;
      const choice = await options.ask?.({ going: now.going, why: open.last?.why ?? "", aside: await setAside(open.last) });
      now.asking = false;
      if (choice === "go") return true;
      if (choice !== "again") return false;
      if (await keep(open)) { options.kept?.(); return true; }
    }
  };
  const leave = async (going: NotKept["going"], tryFirst: boolean): Promise<boolean> => {
    const open = work;
    if (!open?.unkept()) return true;
    if (leaving) return false;
    const now = leaving = { going, asking: false };
    try { return (tryFirst && await keep(open)) || await letGo(now, open); } finally { leaving = null; }
  };
  /**
   * The window is closing. It closes when nothing is left to keep, or once the changes are kept. When they cannot be
   * kept it is held open and the person is asked.
   */
  const close = async () => {
    // Something is being done about the changes already. The main process waits only a few seconds for an answer to each
    // closing and then closes, so this one is answered too, and the window stays until the person has chosen. A closing
    // that is still keeping them answers for both.
    if (leaving) { if (leaving.asking || leaving.going !== "close") await bridge.closeHeld(); return; }
    if (await leave("close", true)) await bridge.closeReady();
  };
  bridge.listen(event => { if (event.type === "closing") void close().catch(() => undefined); });

  return {
    nav: pageNav(),
    words: { keptAgain: WORDS.shell.keptAgain, asideBody: WORDS.shell.asideBody, newer: WORDS.shell.newer, product: PRODUCT },
    courses,
    openCourseFile: token => openFile(token),
    async open(id): Promise<Opened> {
      try {
        const kept: unknown = await bridge.slideOpen(id);
        if (kept === null) return { ok: false, problems: [WORDS.shell.courseGone] };
        if (!isObject(kept) || typeof kept.file !== "string" || typeof kept.print !== "string") return { ok: false, problems: [COULD_NOT] };
        opened = { id, why: "", copy: null };
        return { ok: true, store: storeOf(id, kept.file, kept.print, opened) };
      } catch (error) {
        return { ok: false, problems: [said(error)] };
      }
    },
    frames: {
      canvas: `/${SLIDE_PAGES.canvas}`,
      preview: at => `/${SLIDE_PAGES.preview}?start=${encodeURIComponent(at.start)}&view=${at.view}`,
    },
    async save(name, _type, data): Promise<Saved> {
      let writer: string | null = null;
      try {
        const place = await bridge.slideChooseSave(name);
        if (!place) return { saved: false, why: "canceled" };
        const contents = data();
        writer = await bridge.writeBegin(place.grant);
        for (const piece of pieces(contents)) await bridge.writeChunk(writer, piece);
        await bridge.writeEnd(writer);
        return { saved: true };
      } catch (error) {
        if (writer !== null) await bridge.writeCancel(writer).catch(() => undefined);
        return { saved: false, why: "failed", problem: said(error) };
      }
    },
    leaving(open) {
      const now = work = { unkept: open.unkept, keep: open.keep, last: opened };
      return () => { if (work === now) work = null; };
    },
    mayLeave: () => leave("leave", false),
    leaveCourse: () => leave("leave", true),
  };
}
