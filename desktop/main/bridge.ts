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
import { basename, join } from "node:path";
import { FULL, type Bridge, type Granted, type MoveOffer } from "../shared/bridge";
import { codeOf, disk, writer as openWriter, type Files, type Writer } from "./atomic";
import { moveCourses, planMove } from "./move";
import { PUBLISH_LIMIT, tooLong } from "./names";
import { courseFolder, type CourseFolder } from "./store";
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
  about: { name: string; version: string; parts: string[] };
  closeReady(): void;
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
  if (code === "ENOENT" || code === "ENOTDIR") return new Refused("The courses folder, or a file in it, is no longer where it was.");
  return new Refused("Course Builder could not finish that. Try again.");
}

type Grant = { kind: "file"; path: string } | { kind: "folder"; path: string } | { kind: "move"; to: string };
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
  /** The courses folder, opened: made if it is not there, and put right if a run stopped part-way. */
  const courses = async (): Promise<CourseFolder> => {
    if (folder && folder.root === deps.place().path) return folder;
    const next = courseFolder(deps.place().path, fs);
    const { swept, removed } = await next.recover();
    openedWords = [swept ? `${swept === 1 ? "One unfinished save" : `${swept} unfinished saves`} from an earlier run ${swept === 1 ? "was" : "were"} cleared away; every course is as it was last kept.` : "", removed ? `${removed === 1 ? "A course" : `${removed} courses`} you deleted ${removed === 1 ? "has" : "have"} now been removed completely.` : ""].filter(Boolean).join(" ");
    folder = next;
    return next;
  };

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

    where: async () => deps.place(),
    openFolder: async id => {
      if (id === undefined) { await deps.windows.show((await courses()).root); return; }
      const to = granted(id);
      if (to.kind !== "folder") throw new Refused();
      await deps.windows.show(to.path);
    },
    planMove: async (): Promise<MoveOffer | null> => {
      const chosen = await deps.windows.folder("Choose where to keep your courses", "Keep courses here");
      if (!chosen) return null;
      const plan = await planMove((await courses()).root, chosen, fs);
      return { ...plan, path: plan.to, grant: plan.problem ? "" : grant({ kind: "move", to: plan.to }) };
    },
    move: async (id, way) => {
      const to = granted(id), how = check.how(way);
      if (to.kind !== "move") throw new Refused();
      if (writers.size) throw new Refused("A file is still being saved. Wait for it to finish, then move the courses.");
      const from = (await courses()).root;
      grants.delete(id as string);
      let left = false;
      if (how === "use") await deps.setPlace(to.to); else {
        if ((await courseFolder(to.to, fs).list()).length) throw new Refused("That folder now holds courses, so nothing was moved.");
        left = !(await moveCourses(from, to.to, () => deps.setPlace(to.to), fs)).cleared;
      }
      folder = undefined;
      await courses();
      return { path: to.to, left };
    },
    about: async () => deps.about,
    closeReady: async () => { deps.closeReady(); },
  };
  const guarded = {} as typeof calls;
  for (const name of Object.keys(calls) as (keyof Bridge)[]) {
    (guarded as Record<string, unknown>)[name] = async (...args: unknown[]) => {
      try { return await (calls[name] as (...values: unknown[]) => Promise<unknown>)(...args); } catch (error) { throw refusal(error); }
    };
  }
  return {
    calls: guarded,
    /** Where a file an author added is, for the application's own address (scheme.ts). */
    kept: (course: string, file: string) => folder?.filePath(course, file),
    /** Stops every write in progress, leaving the files they would have replaced as they are. */
    async stop() { for (const [id, writer] of writers) { writers.delete(id); await writer.out.cancel(); } },
  };
}
