/**
 * The main process's side of the bridge (shared/bridge.ts). Each call from the page is checked (validate.ts) and then
 * acted on here. This module knows nothing of Electron: the windows it needs (Save, Open, a folder) and the folder it
 * shows are handed in, so the tests call it directly with the same checks the application runs.
 *
 * Files are written in two places only: inside the courses folder, by a course's id and a file's own name; and in a
 * place the person has just chosen in a system window, which the page knows only as a grant. A page that sends a path
 * in place of a grant, an id or a name is refused.
 */
import { join, relative } from "node:path";
import type { Aside, Bridge, FolderNote, FoundCopy, Granted } from "../shared/bridge";
import { codeOf, namesIn, readIfThere, removeFile, writeAtomic, type Files } from "./atomic";
import { keptFolder, refusalFor, whyWords, type FolderDeps, type Program } from "./folder";
import { COURSE_BUILDER } from "./move";
import { COURSE_ID, PUBLISH_LIMIT, tooLong } from "./names";
import { within } from "./scheme";
import { courseFolder, type CourseFolder, type Unread } from "./store";
import * as check from "./validate";
import { Refused } from "./validate";

export type Windows = FolderDeps["windows"] & {
  /** The system's Save window, offering a name. Gives back the place chosen, or nothing. */
  save(name: string): Promise<string | undefined>;
};
export type Deps = FolderDeps & {
  windows: Windows;
  /** A folder of the application's own, outside the courses folder, for a course that could not be kept. */
  aside?: string;
};

/** Course Builder, as the folder's own code knows a program (folder.ts): its name, its folders, its store. */
const PROGRAM: Program<CourseFolder> = { name: COURSE_BUILDER.name, moving: COURSE_BUILDER, open: (root, fs) => courseFolder(root, fs), publishedName: check.publishedName };

/**
 * What the page is told when a call fails: plain words, and never a path or the system's own message. A refusal's
 * words are already plain; anything else is worded by its cause.
 */
export const refusal = refusalFor(PROGRAM.name);

/** Why a file could not be used, in plain words. Nothing in the file is changed by any of these. */
const WHY = whyWords(PROGRAM.name);
const COPY_WORDS = "This is another copy of the course, beside the one Course Builder opens. A sync program such as OneDrive makes one when the course is changed on two computers at once. Open Versions for the course to keep it as a version.";
const noteOf = (item: Unread): FolderNote => ({ part: item.part, file: item.file, why: item.part === "copy" ? COPY_WORDS : WHY[item.why] });

export function bridge(deps: Deps) {
  const kept = keptFolder(deps, PROGRAM);
  const { fs, grant, granted } = kept, courses = kept.open;
  const asideName = (id: string) => join(deps.aside ?? "", `${id}.json`);

  const calls: { [Name in keyof Bridge]: (...args: unknown[]) => ReturnType<Bridge[Name]> } = {
    // The courses folder itself, and files written where the person chose (folder.ts). Course Builder is never told of another program's folders, so its trouble is never that one.
    ...kept.calls,
    trouble: kept.calls.trouble as Bridge["trouble"],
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
    unread: async id => (await (await courses()).unread(id === undefined ? undefined : check.courseId(id))).map(noteOf),
    copies: async (id): Promise<FoundCopy[]> => (await courses()).copies(check.courseId(id)),
    keepCopy: async (id, where, name) => {
      if (!await (await courses()).keepCopy(check.courseId(id), check.copyWhere(where), check.copyName(name))) throw new Refused("That copy is no longer there.");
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
  };
  return {
    calls: kept.guard(calls),
    /** Where a file an author added is, for the application's own address (scheme.ts): inside the courses folder, also by way of a link. */
    kept: async (course: string, file: string) => { const folder = kept.current(); return folder ? within(folder.root, relative(folder.root, folder.filePath(course, file))) : undefined; },
    /** True while a call from the page is still at work: a course being kept, a file being written. */
    busy: kept.busy,
    /** Settles when no call is at work any more. */
    idle: kept.idle,
    /** Stops every write of a saved or published file in progress, leaving the files they would have replaced as they are. */
    stop: kept.stop,
  };
}
