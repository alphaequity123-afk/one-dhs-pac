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
 * - Removing a course first writes `removing` into its folder, then takes away course.json, then the rest. The mark
 *   means "finish taking this away" only while course.json is gone: if course.json could not be taken away the mark is
 *   taken off again, and keeping the course again takes it off too. The next time the folder is opened (`recover`), a
 *   marked folder with no course.json, and holding nothing but what this module writes, is taken away completely; a
 *   mark beside a whole course is taken off and the course stays.
 * Nothing this module cannot account for is ever deleted: a folder or file it did not write is left where it is.
 *
 * A file that cannot be read is never treated as a file that is not there. The courses folder is usually inside
 * OneDrive, which can keep a file online only: reading it without a connection fails. Each course is read on its own,
 * so one that cannot be read does not hide the others, and `unread` names it with the reason.
 */
import { createHash } from "node:crypto";
import { statfs } from "node:fs/promises";
import { join } from "node:path";
import { codeOf, disk, namesIn, polite, readIfThere, readJson, removeFile, sweep, UNFINISHED, WAITS, writeAtomic, type Files } from "./atomic";
import { courseFolderName, courseIdOf, freeName, isSafeName, safeName, sameName } from "./names";

/** A course as the builder keeps it. The builder gives and takes it whole; this module reads only what it sorts by. */
export type StoredCourse = { id: string; changed: number; [more: string]: unknown };
export type StoredVersion = { course: string; time: number; [more: string]: unknown };
/** What is kept about a file an author added. Its bytes are read from `path` by the application's own address for it. */
export type StoredFile = { course: string; file: string; type: string; name: string; print: string; size: number };

export const isObject = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
/** A value as the text of a JSON file: two spaces a step, and a last line end. */
export const text = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;
const newestFirst = (a: { changed?: number; time?: number }, b: { changed?: number; time?: number }) => (b.changed ?? b.time ?? 0) - (a.changed ?? a.time ?? 0);
/** Less than this much room left on the disk, and the author is asked to make room: a course's own files can come to 300 MB. */
export const LOW_ROOM = 500 * 1024 * 1024;

/** The mark a course's folder carries while the course is being deleted, and the words it holds. */
export const REMOVING = "removing";
export const REMOVING_WORDS = "This course is being deleted.\n";
/** Everything this module puts in a course's folder. A folder holding anything else is not taken away. */
const OWN_PARTS = new Set(["course.json", "versions", "files", "about", "published.json", REMOVING]);

/**
 * Why a file could not be used: `online` when the disk could not give it (a OneDrive file kept online only, with no
 * connection), `held` when another program has it, `broken` when it was read and is not whole, `unreadable` otherwise.
 */
export type Why = "online" | "held" | "broken" | "unreadable";
/** A file the folder holds and could not use, or (`copy`) another copy of a course that a sync program left beside it. */
export type Unread = { course: string; part: "course" | "version" | "copy"; file: string; why: Why };
/** Another copy of a course, or of one of its versions, found beside the real one under a name this module never writes. */
export type Copy = { where: "course" | "versions"; name: string; changed: number; title: string };

const ONLINE = new Set(["UNKNOWN", "EIO", "ETIMEDOUT", "ENETDOWN", "ENETUNREACH", "EHOSTUNREACH", "ECONNRESET", "ENOTCONN", "EREMOTEIO"]);
const HELD = new Set(["EBUSY", "EPERM", "EACCES", "EMFILE", "ENFILE", "EAGAIN"]);
export const whyOf = (error: unknown): Why => ONLINE.has(codeOf(error)) ? "online" : HELD.has(codeOf(error)) ? "held" : "unreadable";

/**
 * Turns, one line for each key: work on one course waits for the work before it, so two keeps of the same file never
 * cross inside the application.
 */
export function turns() {
  const lines = new Map<string, Promise<unknown>>();
  return <T>(key: string, work: () => Promise<T>): Promise<T> => {
    const next = (lines.get(key) ?? Promise.resolve()).then(work, work);
    const settled = next.catch(() => undefined);
    lines.set(key, settled);
    void settled.then(() => { if (lines.get(key) === settled) lines.delete(key); });
    return next;
  };
}

/** A JSON file as it is on the disk: what it holds, that it is not there, or why it could not be used. */
export async function lookFile(path: string, fs: Files = disk, waits: number[] = WAITS): Promise<{ value: unknown } | { why: Why } | undefined> {
  let bytes: Buffer | undefined;
  try { bytes = await readIfThere(path, fs, waits); } catch (error) { return { why: whyOf(error) }; }
  if (!bytes) return undefined;
  try { return { value: JSON.parse(bytes.toString("utf8")) }; } catch { return { why: "broken" }; }
}

/**
 * The folder under Published a course is published into: its title as a safe name. The course keeps the name, so
 * publishing again goes to the same folder. Another course with the same title (whatever its capitals) gets
 * "Title (2)", so neither replaces the other's files. `at` says where the courses and the published folders are.
 */
export async function publishedFolder(at: { publishedRoot: string; of(id: string): string; ids(): Promise<string[]> }, id: string, title: string, fs: Files = disk, waits: number[] = WAITS): Promise<string> {
  const { of } = at, wanted = safeName(title);
  const remembered = async (course: string) => { const value = await readJson(join(of(course), "published.json"), fs, waits); return isObject(value) && typeof value.folder === "string" ? value.folder : undefined; };
  const mine = await remembered(id);
  const fits = (name: string) => sameName(name, wanted) || new RegExp(`^ \\(\\d+\\)$`).test(name.slice(wanted.length)) && sameName(name.slice(0, wanted.length), wanted);
  let name = mine && fits(mine) ? mine : undefined;
  if (!name) {
    const others: string[] = [];
    for (const course of await at.ids()) if (course !== id) { const theirs = await remembered(course); if (theirs) others.push(theirs); }
    name = freeName(wanted, others);
    if ((await namesIn(of(id), fs)).length) await writeAtomic(join(of(id), "published.json"), text({ folder: name }), fs, waits);
  }
  const path = join(at.publishedRoot, name);
  await fs.mkdir(path, { recursive: true });
  return path;
}

export type CourseFolder = ReturnType<typeof courseFolder>;

export function courseFolder(root: string, fs: Files = disk, waits: number[] = WAITS) {
  const courses = join(root, "Courses"), publishedRoot = join(root, "Published");
  const of = (id: string) => join(courses, courseFolderName(id));
  const versionPath = (id: string, time: number) => {
    if (!Number.isSafeInteger(time) || time < 0) throw new Error("That is not the time of a version.");
    return join(of(id), "versions", `${time}.json`);
  };
  // Changes to one course wait for the one before, so two keeps of the same file never cross inside the application.
  const inTurn = turns();
  const ids = async () => (await namesIn(courses, fs)).flatMap(name => courseIdOf(name) ?? []);
  const isCourse = (value: unknown, id: string): value is StoredCourse => isObject(value) && value.id === id && typeof value.changed === "number" && isObject(value.file);
  const isVersion = (value: unknown, id: string): value is StoredVersion => isObject(value) && value.course === id && typeof value.time === "number" && isObject(value.file);
  const read = async (id: string): Promise<StoredCourse | undefined> => {
    const value = await readJson(join(of(id), "course.json"), fs, waits);
    return isCourse(value, id) ? value : undefined;
  };
  /** What the last look at the courses could not read. */
  let troubles: Unread[] = [];
  const look = (path: string) => lookFile(path, fs, waits);
  const isCopyName = (name: string) => /\.json$/i.test(name) && isSafeName(name) && !UNFINISHED.test(name);
  /** Other copies of a course or its versions: files beside the real ones that hold the same course under another name. */
  const copiesOf = async (id: string): Promise<Copy[]> => {
    const found: Copy[] = [];
    for (const name of await namesIn(of(id), fs)) {
      if (!isCopyName(name) || sameName(name, "course.json") || sameName(name, "published.json")) continue;
      const seen = await look(join(of(id), name));
      if (seen && "value" in seen && isCourse(seen.value, id)) found.push({ where: "course", name, changed: seen.value.changed, title: typeof seen.value.title === "string" ? seen.value.title : "" });
    }
    for (const name of await namesIn(join(of(id), "versions"), fs)) {
      if (!isCopyName(name) || /^\d+\.json$/.test(name)) continue;
      const seen = await look(join(of(id), "versions", name));
      if (seen && "value" in seen && isVersion(seen.value, id)) found.push({ where: "versions", name, changed: seen.value.time, title: typeof seen.value.title === "string" ? seen.value.title : "" });
    }
    return found;
  };
  /** Takes the mark of a delete off a course that is being kept: it is in use, so it is not being deleted. */
  const unmark = (id: string) => removeFile(join(of(id), REMOVING), fs, waits).catch(() => undefined);
  /** True when a folder holds nothing but what this module writes, and its mark is this module's own. */
  const ours = async (id: string, names: string[]) => {
    if (!names.every(name => OWN_PARTS.has(name) || UNFINISHED.test(name))) return false;
    try { return (await fs.readFile(join(of(id), REMOVING), "utf8")) === REMOVING_WORDS; } catch { return false; }
  };
  const filesOf = async (id: string): Promise<StoredFile[]> => {
    const found: StoredFile[] = [];
    for (const name of await namesIn(join(of(id), "about"), fs)) {
      if (!name.endsWith(".json")) continue;
      const file = name.slice(0, -".json".length);
      // A file whose record cannot be read now is left out, and the others are still listed.
      const about = await readJson(join(of(id), "about", name), fs, waits).catch(() => undefined);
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
    /**
     * Makes the folders, sweeps away writes a stopped run left unfinished, and finishes removals it had begun: only of
     * a course that is already gone, in a folder that holds nothing but this module's own files.
     */
    async recover(now = Date.now()): Promise<{ swept: number; removed: number }> {
      await fs.mkdir(courses, { recursive: true });
      let swept = await sweep(root, fs, now) + await sweep(courses, fs, now), removed = 0;
      for (const id of await ids()) {
        const folder = of(id), names = await namesIn(folder, fs);
        if (names.includes(REMOVING)) {
          if (!names.includes("course.json")) {
            if (await ours(id, names)) { await takeAway(id).catch(() => undefined); removed++; continue; }
          } else if (await read(id).catch(() => undefined)) await unmark(id);
        }
        for (const part of ["", "versions", "files", "about"]) swept += await sweep(join(folder, part), fs, now);
      }
      for (const name of await namesIn(publishedRoot, fs)) swept += await sweep(join(publishedRoot, name), fs, now).catch(() => 0);
      return { swept, removed };
    },
    /**
     * Every course that can be read. Each is read on its own: one that cannot be read, or is not whole, is left out
     * here and named by `unread`. Fails only when the folder of courses itself cannot be read.
     */
    async list(): Promise<StoredCourse[]> {
      const found: StoredCourse[] = [], unread: Unread[] = [];
      for (const id of await ids()) {
        const path = join(of(id), "course.json"), seen = await look(path);
        if (!seen) continue;
        if ("why" in seen) unread.push({ course: id, part: "course", file: path, why: seen.why });
        else if (isCourse(seen.value, id)) found.push(seen.value);
        else unread.push({ course: id, part: "course", file: path, why: "broken" });
        for (const copy of await copiesOf(id).catch(() => [])) if (copy.where === "course") unread.push({ course: id, part: "copy", file: join(of(id), copy.name), why: "unreadable" });
      }
      troubles = unread;
      return found.sort(newestFirst);
    },
    /**
     * What could not be read: the courses the last `list` left out, with other copies it found beside a course; and,
     * for one course, the versions of it that cannot be read now.
     */
    async unread(id?: string): Promise<Unread[]> {
      if (id === undefined) return troubles;
      const found: Unread[] = [];
      for (const name of await namesIn(join(of(id), "versions"), fs)) {
        if (!/^\d+\.json$/.test(name)) continue;
        const path = join(of(id), "versions", name), seen = await look(path);
        if (seen && "why" in seen) found.push({ course: id, part: "version", file: path, why: seen.why });
      }
      return found;
    },
    get: read,
    put: (record: StoredCourse) => inTurn(record.id, async () => { await writeAtomic(join(of(record.id), "course.json"), text(record), fs, waits); await unmark(record.id); }),
    remove: (id: string) => inTurn(id, async () => {
      if (!(await namesIn(of(id), fs)).length) return;
      await writeAtomic(join(of(id), REMOVING), REMOVING_WORDS, fs, waits);
      // If the course itself cannot be taken away it is still whole, so it is not being deleted: the mark comes off again.
      try { await removeFile(join(of(id), "course.json"), fs, waits); } catch (error) { await unmark(id); throw error; }
      await polite(() => fs.rm(of(id), { recursive: true, force: true }), waits);
    }),
    /** A course's versions that can be read. One that cannot be read now is left out, and named by `unread(id)`. */
    async listVersions(id: string): Promise<StoredVersion[]> {
      const found: StoredVersion[] = [];
      for (const name of await namesIn(join(of(id), "versions"), fs)) {
        if (!/^\d+\.json$/.test(name)) continue;
        const seen = await look(join(of(id), "versions", name));
        if (seen && "value" in seen && isVersion(seen.value, id) && seen.value.time === Number(name.slice(0, -5))) found.push(seen.value);
      }
      return found.sort(newestFirst);
    },
    putVersion: (version: StoredVersion) => inTurn(version.course, async () => { await writeAtomic(versionPath(version.course, version.time), text(version), fs, waits); await unmark(version.course); }),
    copies: copiesOf,
    /**
     * Keeps another copy of a course as a version of it, named so that it is never cleared away automatically, and
     * then takes the copy's file away: what it held is in the version.
     */
    keepCopy: (id: string, where: Copy["where"], name: string) => inTurn(id, async () => {
      const copy = (await copiesOf(id)).find(item => item.where === where && item.name === name);
      if (!copy) return false;
      const path = where === "course" ? join(of(id), name) : join(of(id), "versions", name);
      const seen = await look(path);
      if (!seen || !("value" in seen) || !isObject(seen.value)) return false;
      const from = seen.value;
      const taken = new Set((await namesIn(join(of(id), "versions"), fs)).map(item => Number(item.slice(0, -5))));
      let time = Math.max(0, Math.floor(copy.changed));
      while (taken.has(time)) time++;
      const named = typeof from.name === "string" && from.name.trim() ? from.name.trim() : "Another copy found beside the course";
      const version: StoredVersion = {
        course: id, time, name: `${named} (${name})`.slice(0, 120), file: from.file,
        ...(Array.isArray(from.openedOrder) ? { openedOrder: from.openedOrder } : {}),
        title: copy.title, lessons: typeof from.lessons === "number" ? from.lessons : 0, blocks: typeof from.blocks === "number" ? from.blocks : 0,
      };
      await writeAtomic(versionPath(id, time), text(version), fs, waits);
      await removeFile(path, fs, waits);
      return true;
    }),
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
      await unmark(about.course);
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
    /** The folder under Published a course is published into (publishedFolder, above). */
    publishFolder: (id: string, title: string) => inTurn(id, () => publishedFolder({ publishedRoot, of, ids }, id, title, fs, waits)),
  };
}

/** The fingerprint (SHA-256) of some bytes, as the builder writes one. */
export const printOf = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
