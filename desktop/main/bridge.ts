/**
 * The main process's side of the bridge (shared/bridge.ts). Each call from the page is checked (validate.ts) and then
 * acted on here. This module knows nothing of Electron: the windows it needs (Save, Open, a folder) and the folder it
 * shows are handed in, so the tests call it directly with the same checks the application runs.
 *
 * Files are written in two places only: inside the courses folder, by a course's id and a file's own name; and in a
 * place the person has just chosen in a system window, which the page knows only as a grant. A page that sends a path
 * in place of a grant, an id or a name is refused.
 */
import { randomBytes } from "node:crypto";
import { basename, join, relative, resolve } from "node:path";
import { FULL, type Aside, type Bridge, type FolderNote, type FoundCopy, type Granted, type MoveOffer, type Trouble } from "../shared/bridge";
import { codeOf, disk, namesIn, readIfThere, removeFile, writeAtomic, writer as openWriter, type Files, type Writer } from "./atomic";
import { clearUnfinished, isInside, moveCourses, planMove, readUnfinished, UNFINISHED_MOVE } from "./move";
import { COURSE_ID, PUBLISH_LIMIT, tooLong } from "./names";
import { within } from "./scheme";
import { courseFolder, type CourseFolder, type Unread, type Why } from "./store";
import * as check from "./validate";
import { Refused } from "./validate";

export type Windows = {
  /** The system's Save window, offering a name. Gives back the place chosen, or nothing. */
  save(name: string): Promise<string | undefined>;
  /** The system's folder window. Gives back the folder chosen, or nothing. */
  folder(title: string, button: string): Promise<string | undefined>;
  /** Shows a folder in the system's file window. */
  show(folder: string): Promise<void>;
};
export type Deps = {
  windows: Windows;
  /** Where courses are kept now, and whether that is the usual place. */
  place(): { path: string; usual: boolean };
  /** Keeps courses somewhere else from now on. */
  setPlace(path: string): Promise<void>;
  /** The usual place: the Course Builder folder in Documents. Without it, the place used now is taken as usual. */
  usualPath?(): string;
  /** The courses folder that was open the last time the application ran, if it remembers one; and remembering one. */
  last?(): string | undefined;
  remember?(path: string): Promise<void>;
  /** The folders the program itself runs from. Courses are never kept inside one: an update replaces everything there. */
  own?: string[];
  /** A folder of the application's own, outside the courses folder, for a course that could not be kept. */
  aside?: string;
  about: { name: string; version: string; parts: string[] };
  closeReady(): void;
  closeHeld?(): void;
  fs?: Files;
};

/**
 * What the page is told when a call fails: plain words, and never a path or the system's own message. A refusal's
 * words are already plain; anything else is worded by its cause.
 */
export function refusal(error: unknown): Refused {
  if (error instanceof Refused) return error;
  const code = codeOf(error);
  if (code === "ENOSPC" || code === "EDQUOT") return new Refused(FULL);
  if (code === "EBUSY" || code === "EPERM" || code === "EACCES") return new Refused("Another program is holding one of the course's files, or the folder cannot be written in. Wait a moment, then try again.");
  if (ONLINE.has(code)) return new Refused(`The disk could not give or take one of the course's files. ${ONLINE_HELP}`);
  if (code === "ENOENT" || code === "ENOTDIR") return new Refused("The courses folder, or a file in it, is no longer where it was.");
  return new Refused("Course Builder could not finish that. Try again.");
}

const ONLINE = new Set(["UNKNOWN", "EIO", "ETIMEDOUT", "ENETDOWN", "ENETUNREACH", "EHOSTUNREACH", "ECONNRESET", "ENOTCONN", "EREMOTEIO"]);
const ONLINE_HELP = "If your courses folder is in OneDrive, the file may be kept online only. Connect to the internet, or in File Explorer right-click the Course Builder folder and choose “Always keep on this device”. Then try again.";
/** Why a file could not be used, in plain words. Nothing in the file is changed by any of these. */
const WHY: Record<Why, string> = {
  online: `The disk could not give this file. ${ONLINE_HELP}`,
  held: "Another program is holding this file. Wait a moment, then try again.",
  broken: "This file is not whole: it was cut short while it was written or synced. Course Builder has left it exactly as it is. A kept version of the course, or a course file you downloaded or published, holds the course as it was.",
  unreadable: "This file could not be read. Try again.",
};
const COPY_WORDS = "This is another copy of the course, beside the one Course Builder opens. A sync program such as OneDrive makes one when the course is changed on two computers at once. Open Versions for the course to keep it as a version.";
const noteOf = (item: Unread): FolderNote => ({ part: item.part, file: item.file, why: item.part === "copy" ? COPY_WORDS : WHY[item.why] });

/** What the page is told when the courses folder is not opened; `trouble()` gives the page the rest. */
const TROUBLE: Record<Trouble["kind"], string> = {
  missing: "The courses folder is not where it was.",
  elsewhere: "The usual courses folder is new and empty, and the folder used last time still holds courses.",
  closed: "The courses folder cannot be opened.",
  program: "The courses folder is inside the folder Course Builder itself is installed in.",
  unfinished: "A move of the courses into this folder did not finish.",
};

type Grant = { kind: "file"; path: string } | { kind: "folder"; path: string } | { kind: "move"; to: string; stuck: boolean };
const word = () => randomBytes(16).toString("hex");
/** A grant is good for this long, except a published folder's, which lasts so that Open the folder keeps working. */
const GRANT_LIFE = 30 * 60 * 1000;

export function bridge(deps: Deps) {
  const fs = deps.fs ?? disk;
  let folder: CourseFolder | undefined, openedWords = "";
  const grants = new Map<string, Grant & { until: number }>();
  const writers = new Map<string, { out: Writer; path: string }>();
  const grant = (to: Grant, life = GRANT_LIFE): string => { const id = word(); grants.set(id, { ...to, until: Date.now() + life }); return id; };
  const granted = (id: unknown): Grant => {
    const found = grants.get(check.token(id));
    if (!found || found.until < Date.now()) throw new Refused("That place is no longer open for writing. Choose it again.");
    return found;
  };
  const samePlace = (a: string, b: string) => resolve(a) === resolve(b) || (process.platform === "win32" && resolve(a).toLowerCase() === resolve(b).toLowerCase());
  const holdsCourses = async (path: string) => { try { return (await fs.readdir(join(path, "Courses"))).length > 0; } catch { return false; } };
  /** Why the courses folder is not open, when it is not; and the folders the person has agreed to start empty in. */
  let trouble: Trouble | null = null;
  const agreed = new Set<string>();
  /**
   * Looks at the folder courses are kept in before anything is made there. A folder that was there last time and is
   * gone, or courses left behind in the folder used last time, is a question for the person, never a new empty folder.
   */
  const lookAt = async (): Promise<Trouble | null> => {
    const here = deps.place(), last = deps.last?.() ?? "";
    const base = { path: here.path, usual: here.usual, usualPath: deps.usualPath?.() ?? here.path, last };
    for (const own of deps.own ?? []) if (await isInside(here.path, own, fs)) return { kind: "program", ...base };
    const moving = await readUnfinished(here.path, fs);
    if (moving && !moving.complete) return { kind: "unfinished", ...base, last: moving.from };
    try { await fs.readdir(join(here.path, "Courses")); return null; } catch (error) { if (codeOf(error) !== "ENOENT") return { kind: "closed", ...base }; }
    if (agreed.has(here.path)) return null;
    if (last && samePlace(last, here.path)) return { kind: "missing", ...base };
    if (last && await holdsCourses(last)) return { kind: "elsewhere", ...base };
    return null;
  };
  /** The courses folder, opened: put right if a run stopped part-way, and made only when it never was or the person agreed. */
  const courses = async (): Promise<CourseFolder> => {
    const here = deps.place();
    if (folder && folder.root === here.path) return folder;
    trouble = await lookAt();
    if (trouble) throw new Refused(TROUBLE[trouble.kind]);
    const next = courseFolder(here.path, fs);
    const made = !(await fs.stat(join(here.path, "Courses")).then(() => true, () => false));
    let done: { swept: number; removed: number };
    try { done = await next.recover(); } catch {
      trouble = { kind: "closed", path: here.path, usual: here.usual, usualPath: deps.usualPath?.() ?? here.path, last: deps.last?.() ?? "" };
      throw new Refused(TROUBLE.closed);
    }
    const { swept, removed } = done;
    // A move that had copied and checked everything, and stopped before it could say so: this folder is whole.
    const moved = await readUnfinished(here.path, fs);
    if (moved) await removeFile(join(here.path, UNFINISHED_MOVE), fs).catch(() => undefined);
    openedWords = [
      made ? `Your courses are kept in a new folder: ${here.path}` : "",
      moved ? `The move of your courses to this folder had finished when Course Builder last stopped. The old copies may still be in ${moved.from}: they are spare copies, and can be deleted there.` : "",
      swept ? `${swept === 1 ? "One unfinished save" : `${swept} unfinished saves`} from an earlier run ${swept === 1 ? "was" : "were"} cleared away; every course is as it was last kept.` : "",
      removed ? `${removed === 1 ? "A course" : `${removed} courses`} you deleted ${removed === 1 ? "has" : "have"} now been removed completely.` : "",
    ].filter(Boolean).join(" ");
    folder = next;
    const last = deps.last?.();
    if (deps.remember && (!last || !samePlace(last, here.path))) await deps.remember(here.path).catch(() => undefined);
    return next;
  };
  const asideName = (id: string) => join(deps.aside ?? "", `${id}.json`);
  const notYet = async (): Promise<never> => { throw new Refused("Course Builder cannot keep slide courses yet."); };

  const calls: { [Name in keyof Bridge]: (...args: unknown[]) => ReturnType<Bridge[Name]> } = {
    list: async () => (await courses()).list(),
    get: async id => (await courses()).get(check.courseId(id)),
    put: async value => { await (await courses()).put(check.record(value)); },
    remove: async id => { await (await courses()).remove(check.courseId(id)); },
    listVersions: async id => (await courses()).listVersions(check.courseId(id)),
    putVersion: async value => { await (await courses()).putVersion(check.version(value)); },
    removeVersion: async (id, time) => { await (await courses()).removeVersion(check.courseId(id), check.versionTime(time)); },
    listFiles: async id => (await courses()).listFiles(id === undefined ? undefined : check.courseId(id)),
    putFile: async (about, bytes) => { await (await courses()).putFile(check.about(about), check.bytes(bytes, check.OWN_FILE_LIMIT)); },
    removeFile: async (id, file) => { await (await courses()).removeFile(check.courseId(id), check.ownName(file)); },
    room: async () => ({ short: (await (await courses()).room()).short }),
    opened: async () => { await courses(); return openedWords; },
    unread: async id => (await (await courses()).unread(id === undefined ? undefined : check.courseId(id))).map(noteOf),
    copies: async (id): Promise<FoundCopy[]> => (await courses()).copies(check.courseId(id)),
    keepCopy: async (id, where, name) => {
      if (!await (await courses()).keepCopy(check.courseId(id), check.copyWhere(where), check.copyName(name))) throw new Refused("That copy is no longer there.");
    },
    trouble: async () => {
      try { await courses(); return null; } catch { return trouble ?? { kind: "closed", path: deps.place().path, usual: deps.place().usual, usualPath: deps.usualPath?.() ?? deps.place().path, last: deps.last?.() ?? "" }; }
    },
    startEmpty: async () => {
      await courses().catch(() => undefined);
      if (!trouble || (trouble.kind !== "missing" && trouble.kind !== "elsewhere")) throw new Refused();
      agreed.add(deps.place().path);
      await courses();
    },
    useUsual: async () => {
      await courses().catch(() => undefined);
      const usual = deps.usualPath?.();
      if (!trouble || !usual) throw new Refused();
      agreed.add(usual);
      await deps.setPlace(usual);
      folder = undefined;
      await courses();
    },
    useLast: async () => {
      await courses().catch(() => undefined);
      if (!trouble || !trouble.last || (trouble.kind !== "elsewhere" && trouble.kind !== "unfinished")) throw new Refused();
      await deps.setPlace(trouble.last);
      folder = undefined;
      await courses();
    },
    asidePut: async (id, text) => {
      if (!deps.aside) throw new Refused();
      const name = asideName(check.courseId(id)), words = check.asideText(text);
      await fs.mkdir(deps.aside, { recursive: true });
      await writeAtomic(name, words, fs);
    },
    asideList: async (): Promise<Aside[]> => {
      if (!deps.aside) return [];
      const found: Aside[] = [];
      for (const name of await namesIn(deps.aside, fs).catch(() => [])) {
        const id = name.endsWith(".json") ? name.slice(0, -5) : "";
        if (!COURSE_ID.test(id)) continue;
        const bytes = await readIfThere(asideName(id), fs).catch(() => undefined);
        if (bytes) found.push({ id, text: bytes.toString("utf8") });
      }
      return found;
    },
    asideClear: async id => { if (deps.aside) await removeFile(asideName(check.courseId(id)), fs); },

    chooseSave: async name => {
      const path = await deps.windows.save(check.saveName(name));
      return path ? { grant: grant({ kind: "file", path }), path } : null;
    },
    choosePublish: async (course, choose): Promise<Granted | null> => {
      const { id, title } = check.publishing(course);
      if (!check.flag(choose)) {
        const path = await (await courses()).publishFolder(id, title);
        return { grant: grant({ kind: "folder", path }, Infinity), path };
      }
      const path = await deps.windows.folder("Choose a folder to publish into", "Publish here");
      if (!path) return null;
      const long = tooLong(path, PUBLISH_LIMIT);
      if (long) throw new Refused(long);
      return { grant: grant({ kind: "folder", path }, Infinity), path };
    },
    writeBegin: async (id, name) => {
      const to = granted(id);
      if (to.kind === "move") throw new Refused();
      const path = to.kind === "file" ? (check.nothing(name), to.path) : join(to.path, check.publishedName(name));
      const writer = word();
      writers.set(writer, { out: await openWriter(path, fs), path });
      return writer;
    },
    writeChunk: async (id, bytes) => {
      const writer = writers.get(check.token(id));
      if (!writer) throw new Refused();
      const part = check.chunk(bytes);
      if (writer.out.written + part.byteLength > check.WRITE_LIMIT) { writers.delete(id as string); await writer.out.cancel(); throw new Refused("That file is too large to save."); }
      try { await writer.out.write(part); } catch { writers.delete(id as string); throw new Refused(`${basename(writer.path)} could not be written. The disk may be full, or the folder may no longer be there.`); }
    },
    writeEnd: async id => {
      const writer = writers.get(check.token(id));
      if (!writer) throw new Refused();
      writers.delete(id as string);
      try { await writer.out.end(); } catch { throw new Refused(`${basename(writer.path)} could not be put in place. Another program may have it open: close it there and try again.`); }
      return writer.path;
    },
    writeCancel: async id => {
      const writer = writers.get(check.token(id));
      if (writer) { writers.delete(id as string); await writer.out.cancel(); }
    },
    publishedId: async (id, name) => {
      const to = granted(id), file = check.publishedName(name);
      if (to.kind !== "folder" || !file.endsWith(".course.json")) throw new Refused();
      let handle: Awaited<ReturnType<Files["open"]>>;
      try { handle = await fs.open(join(to.path, file), "r"); } catch (error) { if (codeOf(error) === "ENOENT") return null; throw error; }
      // A course file begins with its form, its version and the course's id, so its first lines say whose it is.
      try {
        const { buffer, bytesRead } = await handle.read(Buffer.alloc(4096), 0, 4096, 0);
        return /^\uFEFF?\{\s*"format":\s*"course-builder",\s*"version":\s*\d+,\s*"id":\s*"([a-z0-9][a-z0-9-]{0,63})"/.exec(buffer.subarray(0, bytesRead).toString("utf8"))?.[1] ?? "";
      } finally { await handle.close(); }
    },

    where: async () => deps.place(),
    openFolder: async id => {
      if (id === undefined) { await deps.windows.show((await courses()).root).catch(() => { throw new Refused("The courses folder could not be opened."); }); return; }
      const to = granted(id);
      if (to.kind !== "folder") throw new Refused();
      await deps.windows.show(to.path);
    },
    planMove: async (): Promise<MoveOffer | null> => {
      const chosen = await deps.windows.folder("Choose where to keep your courses", "Keep courses here");
      if (!chosen) return null;
      // When the folder used now cannot be opened, nothing can be moved from it: the chosen folder can only be used as it is.
      let from = deps.place().path, stuck = false;
      try { from = (await courses()).root; } catch { stuck = true; }
      const plan = await planMove(from, chosen, fs, { own: deps.own, stuck });
      return { ...plan, path: plan.to, grant: plan.problem ? "" : grant({ kind: "move", to: plan.to, stuck }) };
    },
    move: async (id, way) => {
      const to = granted(id), how = check.how(way);
      if (to.kind !== "move") throw new Refused();
      if (writers.size) throw new Refused("A file is still being saved. Wait for it to finish, then move the courses.");
      grants.delete(id as string);
      let left = false;
      if (how === "use") {
        const moving = await readUnfinished(to.to, fs);
        if (moving && !moving.complete) throw new Refused("An earlier move of courses into that folder did not finish, so what is there is not complete. Move the courses there again instead.");
        for (const own of deps.own ?? []) if (await isInside(to.to, own, fs)) throw new Refused();
        // The person chose this folder in the system's folder window, so it is made if it is empty.
        agreed.add(to.to);
        await deps.setPlace(to.to);
      } else {
        if (to.stuck) throw new Refused();
        const from = (await courses()).root;
        // What an earlier move left there, unfinished, is cleared away first: exactly the files its own list names.
        const moving = await readUnfinished(to.to, fs);
        if (moving && !await clearUnfinished(to.to, fs)) throw new Refused("The copies an earlier move left in the folder you chose could not be cleared away, so nothing was moved. Close any program that has them open, then try again.");
        if ((await courseFolder(to.to, fs).list()).length) throw new Refused("That folder now holds courses, so nothing was moved.");
        left = !(await moveCourses(from, to.to, () => { agreed.add(to.to); return deps.setPlace(to.to); }, fs)).cleared;
      }
      folder = undefined;
      await courses();
      return { path: to.to, left };
    },
    about: async () => deps.about,
    closeReady: async () => { deps.closeReady(); },
    closeHeld: async () => { deps.closeHeld?.(); },

    // The slide builder's calls (shared/bridge.ts). Until the slide store is built, each one refuses in plain words.
    slideList: notYet, slideUnread: notYet, slideStart: notYet, slideRemove: notYet, slideRestore: notYet, slideOpen: notYet, slidePut: notYet,
    slideAsideGet: notYet, slideAsidePut: notYet, slideAsideClear: notYet,
    slideKeepVersion: notYet, slideListVersions: notYet, slideGetVersion: notYet, slideRemoveVersion: notYet,
    slidePublishedList: notYet, slidePublishedGet: notYet, slidePublish: notYet,
    slideAddChosen: notYet, slideAddBegin: notYet, slideAddChunk: notYet, slideAddEnd: notYet, slideAddCancel: notYet,
    slideFiles: notYet, slideFileRemove: notYet, slideCaptions: notYet, slideChooseSave: notYet, slideChoosePublish: notYet,
  };
  // Calls that are still at work are counted, so the application never quits in the middle of one (`idle`).
  let running = 0;
  const waiting: (() => void)[] = [];
  const guarded = {} as typeof calls;
  for (const name of Object.keys(calls) as (keyof Bridge)[]) {
    (guarded as Record<string, unknown>)[name] = async (...args: unknown[]) => {
      running++;
      try { return await (calls[name] as (...values: unknown[]) => Promise<unknown>)(...args); } catch (error) { throw refusal(error); }
      finally { running--; if (!running) for (const done of waiting.splice(0)) done(); }
    };
  }
  return {
    calls: guarded,
    /** Where a file an author added is, for the application's own address (scheme.ts): inside the courses folder, also by way of a link. */
    kept: async (course: string, file: string) => folder ? within(folder.root, relative(folder.root, folder.filePath(course, file))) : undefined,
    /** True while a call from the page is still at work: a course being kept, a file being written. */
    busy: () => running > 0,
    /** Settles when no call is at work any more. */
    idle: () => running ? new Promise<void>(done => waiting.push(done)) : Promise.resolve(),
    /** Stops every write of a saved or published file in progress, leaving the files they would have replaced as they are. */
    async stop() { for (const [id, writer] of writers) { writers.delete(id); await writer.out.cancel(); } },
  };
}
