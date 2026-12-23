/**
 * A program's courses folder, as its bridge uses it: opening it, saying why it is not open, choosing and moving it,
 * and writing a file where the person chose. Course Builder's bridge (bridge.ts) and Slide Builder's
 * (slides/main/bridge.ts) are both built on this, each for its own folder: what differs between them is handed in as
 * `program`, and nothing here names either one.
 *
 * Files are written in two places only: inside the courses folder, by the program's own store; and in a place the
 * person has just chosen in a system window, which the page knows only as a grant. A page that sends a path in place
 * of a grant is refused.
 */
import { randomBytes } from "node:crypto";
import { basename, join, resolve } from "node:path";
import { FULL, type MoveOffer, type Trouble } from "../shared/bridge";
import { codeOf, disk, removeFile, writer as openWriter, type Files, type Writer } from "./atomic";
import { apartProblem, clearUnfinished, isInside, moveCourses, planMove, readUnfinished, type Apart, type Moving } from "./move";
import type { Why } from "./store";
import * as check from "./validate";
import { Refused } from "./validate";

/** What a courses folder's store gives this module, whichever program's it is. */
export type Opened = { root: string; recover(): Promise<{ swept: number; removed: number }>; room(): Promise<{ free: number; short: boolean }> };
export type Program<Store extends Opened> = {
  /** The program's name, as its words say it. */
  name: string;
  /** What a move must know of the program (move.ts): its folders, its mark, how its courses are counted. */
  moving: Moving;
  /** The program's store over a courses folder. Nothing is made or read by opening one. */
  open(root: string, fs: Files): Store;
  /** The name of a file written into a published folder, checked; any other name is refused. */
  publishedName(value: unknown): string;
};
export type FolderDeps = {
  windows: {
    /** The system's folder window. Gives back the folder chosen, or nothing. */
    folder(title: string, button: string): Promise<string | undefined>;
    /** Shows a folder in the system's file window. */
    show(folder: string): Promise<void>;
  };
  /** Where courses are kept now, and whether that is the usual place. */
  place(): { path: string; usual: boolean };
  /** Keeps courses somewhere else from now on. */
  setPlace(path: string): Promise<void>;
  /** The usual place: the program's own folder in Documents. Without it, the place used now is taken as usual. */
  usualPath?(): string;
  /** The courses folder that was open the last time the application ran, if it remembers one; and remembering one. */
  last?(): string | undefined;
  remember?(path: string): Promise<void>;
  /** The folders the program itself runs from. Courses are never kept inside one: an update replaces everything there. */
  own?: string[];
  /** Another program's folders (move.ts). Courses are never kept in one, in a folder inside one, or in a folder that holds one. */
  apart?(): Apart | Promise<Apart>;
  about: { name: string; version: string; parts: string[] };
  closeReady(): void;
  closeHeld?(): void;
  fs?: Files;
};

const NOT_UNDERSTOOD = new Refused().message;
const ONLINE = new Set(["UNKNOWN", "EIO", "ETIMEDOUT", "ENETDOWN", "ENETUNREACH", "EHOSTUNREACH", "ECONNRESET", "ENOTCONN", "EREMOTEIO"]);
const onlineHelp = (name: string) => `If your courses folder is in OneDrive, the file may be kept online only. Connect to the internet, or in File Explorer right-click the ${name} folder and choose “Always keep on this device”. Then try again.`;

/**
 * What the page is told when a call fails: plain words, and never a path or the system's own message. A refusal's
 * words are already plain; anything else is worded by its cause.
 */
export const refusalFor = (name: string) => (error: unknown): Refused => {
  // The checks shared with Course Builder refuse in its name: another program says the same in its own.
  if (error instanceof Refused) return error.message === NOT_UNDERSTOOD && !NOT_UNDERSTOOD.startsWith(`${name} `) ? new Refused(`${name} did not understand that request.`) : error;
  const code = codeOf(error);
  if (code === "ENOSPC" || code === "EDQUOT") return new Refused(FULL);
  if (code === "EBUSY" || code === "EPERM" || code === "EACCES") return new Refused("Another program is holding one of the course's files, or the folder cannot be written in. Wait a moment, then try again.");
  if (ONLINE.has(code)) return new Refused(`The disk could not give or take one of the course's files. ${onlineHelp(name)}`);
  if (code === "ENOENT" || code === "ENOTDIR") return new Refused("The courses folder, or a file in it, is no longer where it was.");
  return new Refused(`${name} could not finish that. Try again.`);
};

/** Why a file could not be used, in plain words. Nothing in the file is changed by any of these. */
export const whyWords = (name: string): Record<Why, string> => ({
  online: `The disk could not give this file. ${onlineHelp(name)}`,
  held: "Another program is holding this file. Wait a moment, then try again.",
  broken: `This file is not whole: it was cut short while it was written or synced. ${name} has left it exactly as it is. A kept version of the course, or a course file you downloaded or published, holds the course as it was.`,
  unreadable: "This file could not be read. Try again.",
});

/** Why a courses folder is not open: Course Builder's own kinds, and `other` when the folder is another program's. */
export type Found = Omit<Trouble, "kind"> & { kind: Trouble["kind"] | "other" };
/** What the page is told when the courses folder is not opened; `trouble()` gives the page the rest. */
export const troubleWords = (name: string, other = "another program"): Record<Found["kind"], string> => ({
  missing: "The courses folder is not where it was.",
  elsewhere: "The usual courses folder is new and empty, and the folder used last time still holds courses.",
  closed: "The courses folder cannot be opened.",
  program: `The courses folder is inside the folder ${name} itself is installed in.`,
  unfinished: "A move of the courses into this folder did not finish.",
  other: `The courses folder is one ${other} keeps its courses in, or is inside it, or holds it. ${name} has not opened it, and has changed nothing in it.`,
});

type Grant = { kind: "file"; path: string } | { kind: "folder"; path: string } | { kind: "move"; to: string; stuck: boolean };
const word = () => randomBytes(16).toString("hex");
/** A grant is good for this long, except a published folder's, which lasts so that Open the folder keeps working. */
const GRANT_LIFE = 30 * 60 * 1000;

export function keptFolder<Store extends Opened>(deps: FolderDeps, program: Program<Store>) {
  const fs = deps.fs ?? disk, name = program.name, moving = program.moving, part = moving.parts[0];
  const refusal = refusalFor(name);
  let folder: Store | undefined, openedWords = "", otherName = "another program";
  const grants = new Map<string, Grant & { until: number }>();
  const writers = new Map<string, { out: Writer; path: string }>();
  const grant = (to: Grant, life = GRANT_LIFE): string => { const id = word(); grants.set(id, { ...to, until: Date.now() + life }); return id; };
  const granted = (id: unknown): Grant => {
    const found = grants.get(check.token(id));
    if (!found || found.until < Date.now()) throw new Refused("That place is no longer open for writing. Choose it again.");
    return found;
  };
  const samePlace = (a: string, b: string) => resolve(a) === resolve(b) || (process.platform === "win32" && resolve(a).toLowerCase() === resolve(b).toLowerCase());
  const holdsCourses = async (path: string) => { try { return (await fs.readdir(join(path, part))).length > 0; } catch { return false; } };
  /** Why the courses folder is not open, when it is not; and the folders the person has agreed to start empty in. */
  let trouble: Found | null = null;
  const agreed = new Set<string>();
  const apart = async (): Promise<Apart | undefined> => { const found = deps.apart ? await deps.apart() : undefined; if (found) otherName = found.name; return found; };
  /**
   * Looks at the folder courses are kept in before anything is made there. A folder that was there last time and is
   * gone, or courses left behind in the folder used last time, is a question for the person, never a new empty folder.
   */
  const lookAt = async (): Promise<Found | null> => {
    const here = deps.place(), last = deps.last?.() ?? "";
    const base = { path: here.path, usual: here.usual, usualPath: deps.usualPath?.() ?? here.path, last };
    for (const own of deps.own ?? []) if (await isInside(here.path, own, fs)) return { kind: "program", ...base };
    if (await apartProblem(here.path, await apart(), fs, name)) return { kind: "other", ...base };
    const unfinished = await readUnfinished(here.path, fs, moving);
    if (unfinished && !unfinished.complete) return { kind: "unfinished", ...base, last: unfinished.from };
    try { await fs.readdir(join(here.path, part)); return null; } catch (error) { if (codeOf(error) !== "ENOENT") return { kind: "closed", ...base }; }
    if (agreed.has(here.path)) return null;
    if (last && samePlace(last, here.path)) return { kind: "missing", ...base };
    if (last && await holdsCourses(last)) return { kind: "elsewhere", ...base };
    return null;
  };
  /** The courses folder, opened: put right if a run stopped part-way, and made only when it never was or the person agreed. */
  const courses = async (): Promise<Store> => {
    const here = deps.place();
    if (folder && folder.root === here.path) return folder;
    trouble = await lookAt();
    if (trouble) throw new Refused(troubleWords(name, otherName)[trouble.kind]);
    const next = program.open(here.path, fs);
    const made = !(await fs.stat(join(here.path, part)).then(() => true, () => false));
    let done: { swept: number; removed: number };
    try { done = await next.recover(); } catch {
      trouble = { kind: "closed", path: here.path, usual: here.usual, usualPath: deps.usualPath?.() ?? here.path, last: deps.last?.() ?? "" };
      throw new Refused(troubleWords(name).closed);
    }
    const { swept, removed } = done;
    // A move that had copied and checked everything, and stopped before it could say so: this folder is whole.
    const moved = await readUnfinished(here.path, fs, moving);
    if (moved) await removeFile(join(here.path, moving.mark), fs).catch(() => undefined);
    openedWords = [
      made ? `Your courses are kept in a new folder: ${here.path}` : "",
      moved ? `The move of your courses to this folder had finished when ${name} last stopped. The old copies may still be in ${moved.from}: they are spare copies, and can be deleted there.` : "",
      swept ? `${swept === 1 ? "One unfinished save" : `${swept} unfinished saves`} from an earlier run ${swept === 1 ? "was" : "were"} cleared away; every course is as it was last kept.` : "",
      removed ? `${removed === 1 ? "A course" : `${removed} courses`} you deleted ${removed === 1 ? "has" : "have"} now been removed completely.` : "",
    ].filter(Boolean).join(" ");
    folder = next;
    const last = deps.last?.();
    if (deps.remember && (!last || !samePlace(last, here.path))) await deps.remember(here.path).catch(() => undefined);
    return next;
  };

  const calls = {
    room: async () => ({ short: (await (await courses()).room()).short }),
    opened: async () => { await courses(); return openedWords; },
    trouble: async (): Promise<Found | null> => {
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
    writeBegin: async (id: unknown, file?: unknown) => {
      const to = granted(id);
      if (to.kind === "move") throw new Refused();
      const path = to.kind === "file" ? (check.nothing(file), to.path) : join(to.path, program.publishedName(file));
      const writer = word();
      writers.set(writer, { out: await openWriter(path, fs), path });
      return writer;
    },
    writeChunk: async (id: unknown, bytes: unknown) => {
      const writer = writers.get(check.token(id));
      if (!writer) throw new Refused();
      const part = check.chunk(bytes);
      if (writer.out.written + part.byteLength > check.WRITE_LIMIT) { writers.delete(id as string); await writer.out.cancel(); throw new Refused("That file is too large to save."); }
      try { await writer.out.write(part); } catch { writers.delete(id as string); throw new Refused(`${basename(writer.path)} could not be written. The disk may be full, or the folder may no longer be there.`); }
    },
    writeEnd: async (id: unknown) => {
      const writer = writers.get(check.token(id));
      if (!writer) throw new Refused();
      writers.delete(id as string);
      try { await writer.out.end(); } catch { throw new Refused(`${basename(writer.path)} could not be put in place. Another program may have it open: close it there and try again.`); }
      return writer.path;
    },
    writeCancel: async (id: unknown) => {
      const writer = writers.get(check.token(id));
      if (writer) { writers.delete(id as string); await writer.out.cancel(); }
    },

    where: async () => deps.place(),
    openFolder: async (id?: unknown) => {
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
      const plan = await planMove(from, chosen, fs, { own: deps.own, stuck, apart: await apart() }, moving);
      return { ...plan, path: plan.to, grant: plan.problem ? "" : grant({ kind: "move", to: plan.to, stuck }) };
    },
    move: async (id: unknown, way: unknown) => {
      const to = granted(id), how = check.how(way);
      if (to.kind !== "move") throw new Refused();
      if (writers.size) throw new Refused("A file is still being saved. Wait for it to finish, then move the courses.");
      grants.delete(id as string);
      // Looked at again as the move begins: the folder may have become another program's since it was planned.
      const theirs = await apartProblem(to.to, await apart(), fs, name);
      if (theirs) throw new Refused(theirs);
      let left = false;
      if (how === "use") {
        const unfinished = await readUnfinished(to.to, fs, moving);
        if (unfinished && !unfinished.complete) throw new Refused("An earlier move of courses into that folder did not finish, so what is there is not complete. Move the courses there again instead.");
        for (const own of deps.own ?? []) if (await isInside(to.to, own, fs)) throw new Refused();
        // The person chose this folder in the system's folder window, so it is made if it is empty.
        agreed.add(to.to);
        await deps.setPlace(to.to);
      } else {
        if (to.stuck) throw new Refused();
        const from = (await courses()).root;
        // What an earlier move left there, unfinished, is cleared away first: exactly the files its own list names.
        const unfinished = await readUnfinished(to.to, fs, moving);
        if (unfinished && !await clearUnfinished(to.to, fs, undefined, moving)) throw new Refused("The copies an earlier move left in the folder you chose could not be cleared away, so nothing was moved. Close any program that has them open, then try again.");
        if (await moving.count(to.to, fs)) throw new Refused("That folder now holds courses, so nothing was moved.");
        left = !(await moveCourses(from, to.to, () => { agreed.add(to.to); return deps.setPlace(to.to); }, fs, undefined, moving)).cleared;
      }
      folder = undefined;
      await courses();
      return { path: to.to, left };
    },
    about: async () => deps.about,
    closeReady: async () => { deps.closeReady(); },
    closeHeld: async () => { deps.closeHeld?.(); },
  };

  // Calls that are still at work are counted, so the application never quits in the middle of one (`idle`).
  let running = 0;
  const waiting: (() => void)[] = [];
  /** The calls as the page reaches them: each counted while it is at work, and each failure put into plain words. */
  const guard = <Calls extends object>(all: Calls): Calls => {
    const guarded = {} as Record<string, unknown>;
    for (const call of Object.keys(all)) {
      guarded[call] = async (...args: unknown[]) => {
        running++;
        try { return await (all as Record<string, (...values: unknown[]) => Promise<unknown>>)[call](...args); } catch (error) { throw refusal(error); }
        finally { running--; if (!running) for (const done of waiting.splice(0)) done(); }
      };
    }
    return guarded as Calls;
  };
  return {
    fs, calls, guard, grant, granted,
    /** The courses folder, opened; refused in plain words while it is not (`trouble` says why). */
    open: courses,
    /** The courses folder if it is open now. Nothing is opened by asking. */
    current: () => folder,
    /** True while a call from the page is still at work: a course being kept, a file being written. */
    busy: () => running > 0,
    /** Settles when no call is at work any more. */
    idle: () => running ? new Promise<void>(done => waiting.push(done)) : Promise.resolve(),
    /** Stops every write of a saved or published file in progress, leaving the files they would have replaced as they are. */
    async stop() { for (const [id, writer] of writers) { writers.delete(id); await writer.out.cancel(); } },
  };
}
