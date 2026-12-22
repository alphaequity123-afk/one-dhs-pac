/**
 * The courses folder: every course kept as ordinary files, where the builder as a web page kept them in the browser.
 *
 *   <courses folder>/
 *     Courses/
 *       <course id>/
 *         course.json            the course as the builder keeps it (a CourseRecord: lib/courses/builder/store.ts)
 *         versions/<time>.json   each kept version, named by the moment it was kept
 *         files/<name>           the author's own photographs, recordings and documents, under their name in the course
 *         about/<name>.json      what each of those files is: its type, its name on the author's computer, its fingerprint
 *         published.json         the folder under Published this course was last published into
 *     Published/
 *       <course name>/           what Publish writes: the web copy, the TrainLink file and the course file
 *
 * Every file is written whole and put in place in one step (atomic.ts), so a crash leaves each file as it was before
 * or as it is after, never between. Two things take more than one file, and each is ordered so that stopping part-way
 * loses nothing that was kept:
 * - A file an author adds is its bytes and then its `about`. It is listed only when both are there, so a stop between
 *   the two leaves the course without the new file, exactly as before, and adding it again writes both.
 * - Removing a course first writes `removing` into its folder, then takes away course.json, then the rest. The next
 *   time the folder is opened, a course marked `removing` is taken away completely (`recover`).
 * Nothing this module cannot account for is ever deleted: a folder or file it did not write is left where it is.
 */
import { createHash } from "node:crypto";
import { statfs } from "node:fs/promises";
import { join } from "node:path";
import { codeOf, disk, namesIn, polite, readJson, removeFile, sweep, WAITS, writeAtomic, type Files } from "./atomic";
import { courseFolderName, courseIdOf, freeName, safeName, sameName } from "./names";

/** A course as the builder keeps it. The builder gives and takes it whole; this module reads only what it sorts by. */
export type StoredCourse = { id: string; changed: number; [more: string]: unknown };
export type StoredVersion = { course: string; time: number; [more: string]: unknown };
/** What is kept about a file an author added. Its bytes are read from `path` by the application's own address for it. */
export type StoredFile = { course: string; file: string; type: string; name: string; print: string; size: number };

const isObject = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;
const newestFirst = (a: { changed?: number; time?: number }, b: { changed?: number; time?: number }) => (b.changed ?? b.time ?? 0) - (a.changed ?? a.time ?? 0);
/** Less than this much room left on the disk, and the author is asked to make room: a course's own files can come to 300 MB. */
export const LOW_ROOM = 500 * 1024 * 1024;

export type CourseFolder = ReturnType<typeof courseFolder>;

export function courseFolder(root: string, fs: Files = disk, waits: number[] = WAITS) {
  const courses = join(root, "Courses"), publishedRoot = join(root, "Published");
  const of = (id: string) => join(courses, courseFolderName(id));
  const versionPath = (id: string, time: number) => {
    if (!Number.isSafeInteger(time) || time < 0) throw new Error("That is not the time of a version.");
    return join(of(id), "versions", `${time}.json`);
  };
  // Changes to one course wait for the one before, so two keeps of the same file never cross inside the application.
  const lines = new Map<string, Promise<unknown>>();
  const inTurn = <T>(key: string, work: () => Promise<T>): Promise<T> => {
    const next = (lines.get(key) ?? Promise.resolve()).then(work, work);
    const settled = next.catch(() => undefined);
    lines.set(key, settled);
    void settled.then(() => { if (lines.get(key) === settled) lines.delete(key); });
    return next;
  };
  const ids = async () => (await namesIn(courses, fs)).flatMap(name => courseIdOf(name) ?? []);
  const read = async (id: string): Promise<StoredCourse | undefined> => {
    const value = await readJson(join(of(id), "course.json"), fs, waits);
    return isObject(value) && value.id === id && typeof value.changed === "number" && isObject(value.file) ? value as StoredCourse : undefined;
  };
  const filesOf = async (id: string): Promise<StoredFile[]> => {
    const found: StoredFile[] = [];
    for (const name of await namesIn(join(of(id), "about"), fs)) {
      if (!name.endsWith(".json")) continue;
      const file = name.slice(0, -".json".length);
      const about = await readJson(join(of(id), "about", name), fs, waits);
      if (!isObject(about) || typeof about.type !== "string" || typeof about.name !== "string" || typeof about.print !== "string") continue;
      try {
        const { size } = await fs.stat(join(of(id), "files", file));
        found.push({ course: id, file, type: about.type, name: about.name, print: about.print, size });
      } catch (error) { if (codeOf(error) !== "ENOENT") throw error; }
    }
    return found;
  };
  /** Takes a course's folder away. course.json goes first, so the course is off the list in one step. */
  const takeAway = async (id: string) => {
    await removeFile(join(of(id), "course.json"), fs, waits);
    await polite(() => fs.rm(of(id), { recursive: true, force: true }), waits);
  };

  return {
    root,
    /** Makes the folders, sweeps away writes a stopped run left unfinished, and finishes removals it had begun. */
    async recover(now = Date.now()): Promise<{ swept: number; removed: number }> {
      await fs.mkdir(courses, { recursive: true });
      let swept = await sweep(root, fs, now) + await sweep(courses, fs, now), removed = 0;
      for (const id of await ids()) {
        const folder = of(id);
        if ((await namesIn(folder, fs)).includes("removing")) { await takeAway(id).catch(() => undefined); removed++; continue; }
        for (const part of ["", "versions", "files", "about"]) swept += await sweep(join(folder, part), fs, now);
      }
      for (const name of await namesIn(publishedRoot, fs)) swept += await sweep(join(publishedRoot, name), fs, now).catch(() => 0);
      return { swept, removed };
    },
    async list(): Promise<StoredCourse[]> {
      const found: StoredCourse[] = [];
      for (const id of await ids()) { const record = await read(id); if (record) found.push(record); }
      return found.sort(newestFirst);
    },
    get: read,
    put: (record: StoredCourse) => inTurn(record.id, () => writeAtomic(join(of(record.id), "course.json"), text(record), fs, waits)),
    remove: (id: string) => inTurn(id, async () => {
      if (!(await namesIn(of(id), fs)).length) return;
      await writeAtomic(join(of(id), "removing"), "This course is being deleted.\n", fs, waits);
      await takeAway(id);
    }),
    async listVersions(id: string): Promise<StoredVersion[]> {
      const found: StoredVersion[] = [];
      for (const name of await namesIn(join(of(id), "versions"), fs)) {
        if (!/^\d+\.json$/.test(name)) continue;
        const value = await readJson(join(of(id), "versions", name), fs, waits);
        if (isObject(value) && value.course === id && value.time === Number(name.slice(0, -5))) found.push(value as StoredVersion);
      }
      return found.sort(newestFirst);
    },
    putVersion: (version: StoredVersion) => inTurn(version.course, () => writeAtomic(versionPath(version.course, version.time), text(version), fs, waits)),
    removeVersion: (id: string, time: number) => inTurn(id, () => removeFile(versionPath(id, time), fs, waits)),
    async listFiles(id?: string): Promise<StoredFile[]> {
      const found: StoredFile[] = [];
      for (const course of id === undefined ? await ids() : [id]) found.push(...await filesOf(course));
      return found.sort((a, b) => a.course.localeCompare(b.course) || a.file.localeCompare(b.file));
    },
    putFile: (about: Omit<StoredFile, "size">, bytes: Uint8Array) => inTurn(about.course, async () => {
      // The bytes first, then what they are: the file is listed only once both are there.
      await writeAtomic(join(of(about.course), "files", about.file), bytes, fs, waits);
      await writeAtomic(join(of(about.course), "about", `${about.file}.json`), text({ type: about.type, name: about.name, print: about.print }), fs, waits);
    }),
    removeFile: (id: string, file: string) => inTurn(id, async () => {
      // What it is goes first, so the file is off the list in one step; its bytes follow.
      await removeFile(join(of(id), "about", `${file}.json`), fs, waits);
      await removeFile(join(of(id), "files", file), fs, waits);
    }),
    /** Where a file an author added is on the disk. */
    filePath: (id: string, file: string) => join(of(id), "files", file),
    /** How much room is left on the disk the folder is on, and whether that is little. */
    async room(): Promise<{ free: number; short: boolean }> {
      try { const { bavail, bsize } = await statfs(root); const free = Number(bavail) * Number(bsize); return { free, short: free < LOW_ROOM }; } catch { return { free: Infinity, short: false }; }
    },
    /**
     * The folder under Published a course is published into: its title as a safe name. The course keeps the name, so
     * publishing again goes to the same folder. Another course with the same title (whatever its capitals) gets
     * "Title (2)", so neither replaces the other's files.
     */
    publishFolder: (id: string, title: string) => inTurn(id, async () => {
      const wanted = safeName(title);
      const remembered = async (course: string) => { const value = await readJson(join(of(course), "published.json"), fs, waits); return isObject(value) && typeof value.folder === "string" ? value.folder : undefined; };
      const mine = await remembered(id);
      const fits = (name: string) => sameName(name, wanted) || new RegExp(`^ \\(\\d+\\)$`).test(name.slice(wanted.length)) && sameName(name.slice(0, wanted.length), wanted);
      let name = mine && fits(mine) ? mine : undefined;
      if (!name) {
        const others: string[] = [];
        for (const course of await ids()) if (course !== id) { const theirs = await remembered(course); if (theirs) others.push(theirs); }
        name = freeName(wanted, others);
        if ((await namesIn(of(id), fs)).length) await writeAtomic(join(of(id), "published.json"), text({ folder: name }), fs, waits);
      }
      const path = join(publishedRoot, name);
      await fs.mkdir(path, { recursive: true });
      return path;
    }),
  };
}

/** The fingerprint (SHA-256) of some bytes, as the builder writes one. */
export const printOf = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
