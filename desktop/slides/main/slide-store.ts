/**
 * Slide Builder's courses folder: every slide course kept as ordinary files, in a folder of Slide Builder's own.
 *
 *   <courses folder>/                 the Slide Builder folder in Documents, unless the person chose another
 *     Slide courses/
 *       <course id>/
 *         course.json            the course as it is kept: what a list shows of it, and the course file itself
 *         versions/<time>.json   each kept version, named by the moment it was kept
 *         published/<n>.json     each published version, named by its number; one is never written twice
 *         files/<sha256>.<ext>   the author's own pictures, recordings, captions and documents, named by their bytes
 *         about/<name>.json      what each of those files is (slide-files.ts)
 *         published.json         the folder under Published this course is published into
 *     Published/
 *       <course name>/           what Publish writes
 *
 * It is kept by the same means as Course Builder keeps page courses, and with the same code wherever the thing done
 * is the same (main/atomic.ts, main/store.ts): every file is written whole and put in place in one step; changes to
 * one course wait for the one before; a file that cannot be read is never taken for one that is not there; and
 * taking a course away for good writes a mark first, so a stop part-way is finished at the next start and never
 * leaves half a course listed. A new course that comes with files (a copy, or a course file that was opened) carries
 * the same mark until all of it is there.
 *
 * None of these names is one Course Builder writes in its own folder, so neither program can take the other's
 * folder for its own.
 */
import { statfs } from "node:fs/promises";
import { join } from "node:path";
import { ID_PATTERN } from "../../../lib/slides/ids";
import { codeOf, disk, namesIn, polite, readIfThere, removeFile, sweep, UNFINISHED, WAITS, writeAtomic, type Files } from "../../main/atomic";
import { digest } from "../../main/move";
import { isObject, LOW_ROOM, lookFile, printOf, publishedFolder, REMOVING, REMOVING_WORDS, text, turns, type Unread } from "../../main/store";
import { Refused } from "../../main/validate";
import { SLIDE_FILE, type SlideKept, type SlideKeptVersion, type SlideListed, type SlideOpened, type SlidePublishedAnswer, type SlidePublishedVersion, type SlideStarted, type SlideVersionReason } from "../shared/bridge";
import type { Checked } from "./validate";

/** The folders Slide Builder's courses folder holds, the one that holds the courses first. */
export const SLIDES = "Slide courses";
export const PUBLISHED = "Published";
/** Everything this module and slide-files.ts put in a course's folder. A folder holding anything else is not taken away. */
const OWN_PARTS = new Set(["course.json", "versions", "published", "files", "about", "published.json", REMOVING]);
const REASONS: readonly string[] = ["daily", "replace", "restore", "elsewhere"];

/** A slide course as it is kept: `deleted` is when it was deleted, while it can still be restored. */
type Stored = { kind: "slides"; id: string; title: string; slides: number; changed: number; deleted?: number; file: Record<string, unknown> };

/** The names of kept files some text names ("bucket:<sha256>.<ending>"), as their names in a course's folder. */
export const namedIn = (words: string): Set<string> => new Set([...words.matchAll(/bucket:([a-f0-9]{64}\.[a-z0-9]{2,5})/g)].map(found => found[1]).filter(name => SLIDE_FILE.test(name)));
/** The word that stands for a course file: the SHA-256 of it written without spaces, so the same course always has the same one. */
export const printOfFile = (file: unknown) => printOf(Buffer.from(JSON.stringify(file), "utf8"));

export type SlideFolder = ReturnType<typeof slideFolder>;
/** Puts the files a new course comes with in its folder, before the course itself is written there. */
export type Bring = (folder: string) => Promise<void>;

export function slideFolder(root: string, fs: Files = disk, waits: number[] = WAITS, clock: () => number = Date.now) {
  const courses = join(root, SLIDES), publishedRoot = join(root, PUBLISHED);
  // An id is a small letter and then small letters and digits: a safe name as it is, and never one Windows keeps for a device.
  const of = (id: string) => { if (!ID_PATTERN.test(id)) throw new Error("That is not the id of a slide course."); return join(courses, id); };
  const inTurn = turns();
  const ids = async () => (await namesIn(courses, fs)).filter(name => ID_PATTERN.test(name));
  const isSlide = (value: unknown, id: string): value is Stored =>
    isObject(value) && value.kind === "slides" && value.id === id && typeof value.changed === "number" && (value.deleted === undefined || typeof value.deleted === "number")
    && isObject(value.file) && value.file.format === "slide-course" && isObject(value.file.course) && value.file.course.id === id;
  const stored = (checked: Checked, changed: number): Stored => ({ kind: "slides", id: checked.id, title: checked.title, slides: checked.slides, changed, file: checked.file });
  const write = (record: Stored) => writeAtomic(join(of(record.id), "course.json"), text(record), fs, waits);
  /**
   * The course as its file says it now: the record, "none" when no file is there, "broken" when what is there is not
   * a whole slide course. A file that cannot be read fails: it is never taken for either.
   */
  const read = async (id: string): Promise<Stored | "none" | "broken"> => {
    const bytes = await readIfThere(join(of(id), "course.json"), fs, waits);
    if (!bytes) return "none";
    try { const value: unknown = JSON.parse(bytes.toString("utf8")); return isSlide(value, id) ? value : "broken"; } catch { return "broken"; }
  };
  /** The course when it is kept here and not deleted; nothing otherwise. */
  const kept = async (id: string): Promise<Stored | undefined> => { const seen = await read(id); return typeof seen === "string" || seen.deleted !== undefined ? undefined : seen; };
  // The numbers already used, by the names of the files: a version that cannot be read still holds its number.
  const numbersOf = async (id: string) => (await namesIn(join(of(id), "published"), fs)).flatMap(name => /^[1-9]\d{0,8}\.json$/.test(name) ? [Number(name.slice(0, -5))] : []);
  const listed = async (record: Stored): Promise<SlideListed> => ({
    id: record.id, title: typeof record.title === "string" ? record.title : "", slides: typeof record.slides === "number" ? record.slides : 0, changed: record.changed,
    published: Math.max(0, ...await numbersOf(record.id)) || null,
  });
  const newest = (a: SlideListed, b: SlideListed) => b.changed - a.changed;
  let troubles: Unread[] = [];
  /** Takes the mark of a delete off a course that is being kept: it is in use, so it is not being deleted. */
  const unmark = (id: string) => removeFile(join(of(id), REMOVING), fs, waits).catch(() => undefined);
  /** True when a folder holds nothing but what the application writes, and its mark is the application's own. */
  const ours = async (id: string, names: string[]) => {
    if (!names.every(name => OWN_PARTS.has(name) || UNFINISHED.test(name))) return false;
    try { return (await fs.readFile(join(of(id), REMOVING), "utf8")) === REMOVING_WORDS; } catch { return false; }
  };
  const room = async (): Promise<{ free: number; short: boolean }> => {
    try { const { bavail, bsize } = await statfs(root); const free = Number(bavail) * Number(bsize); return { free, short: free < LOW_ROOM }; } catch { return { free: Infinity, short: false }; }
  };
  /**
   * Writes a new course that comes with files: the files, then the course itself. The folder carries the mark of a
   * delete until the course is written, so a stop part-way leaves a folder to clear away, never a course without its
   * files; and when any of it fails, the folder goes again.
   */
  const writeWith = async (record: Stored, bring: Bring) => {
    const folder = of(record.id);
    try {
      await writeAtomic(join(folder, REMOVING), REMOVING_WORDS, fs, waits);
      await bring(folder);
      await write(record);
      await unmark(record.id);
    } catch (error) {
      await polite(() => fs.rm(folder, { recursive: true, force: true }), waits).catch(() => undefined);
      throw error;
    }
  };
  /** What a copy of a course comes with: the files of the course it is made from that it names. */
  const copiesFrom = async (record: Stored, from: string): Promise<Bring> => {
    if (!await kept(from)) throw new Refused("The course to copy is not kept here any more, so no copy was made.");
    const wanted: { name: string; size: number }[] = [];
    for (const name of namedIn(JSON.stringify(record.file))) {
      const found = await fs.stat(join(of(from), "files", name)).catch(() => undefined);
      if (found?.isFile()) wanted.push({ name, size: found.size });
    }
    if (wanted.reduce((sum, file) => sum + file.size, 0) > (await room()).free) throw new Refused("There is not enough room on this computer's disk for a copy of this course. Make room on it, then try again.");
    return async folder => {
      for (const { name } of wanted) {
        await fs.mkdir(join(folder, "files"), { recursive: true });
        // COPYFILE_EXCL (1): a file already there is never replaced.
        await polite(() => fs.copyFile(join(of(from), "files", name), join(folder, "files", name), 1), waits);
        if (await digest(join(folder, "files", name)) !== name.slice(0, 64)) throw new Refused("A file of the course being copied is no longer the file its name says, so no copy was made.");
        const about = await readIfThere(join(of(from), "about", `${name}.json`), fs, waits);
        if (about) await writeAtomic(join(folder, "about", `${name}.json`), about, fs, waits);
      }
    };
  };
  const versionOf = (value: unknown, id: string, time: number): (SlideKeptVersion & { file: Record<string, unknown> }) | undefined => {
    if (!isObject(value) || value.kind !== "slides-version" || value.course !== id || value.time !== time || !isObject(value.file)) return undefined;
    return {
      time, title: typeof value.title === "string" ? value.title : "", slides: typeof value.slides === "number" ? value.slides : 0,
      ...(typeof value.name === "string" ? { name: value.name } : {}), ...(REASONS.includes(value.reason as string) ? { reason: value.reason as SlideVersionReason } : {}), file: value.file,
    };
  };
  const publishedOf = (value: unknown, id: string, number: number): (SlidePublishedVersion & { file: Record<string, unknown> }) | undefined => {
    if (!isObject(value) || value.kind !== "slides-published" || value.course !== id || value.number !== number || !isObject(value.file)) return undefined;
    return { number, time: typeof value.time === "number" ? value.time : 0, title: typeof value.title === "string" ? value.title : "", slug: typeof value.slug === "string" ? value.slug : "", slides: typeof value.slides === "number" ? value.slides : 0, file: value.file };
  };
  /** The readable files of one kind in a course's folder, each named by a number, read by `as`. */
  const numbered = async <T>(id: string, part: "versions" | "published", as: (value: unknown, id: string, number: number) => T | undefined): Promise<T[]> => {
    const found: T[] = [];
    for (const name of await namesIn(join(of(id), part), fs)) {
      if (!/^\d+\.json$/.test(name)) continue;
      const seen = await lookFile(join(of(id), part, name), fs, waits), value = seen && "value" in seen ? as(seen.value, id, Number(name.slice(0, -5))) : undefined;
      if (value) found.push(value);
    }
    return found;
  };
  const one = async <T>(id: string, part: "versions" | "published", number: number, as: (value: unknown, id: string, number: number) => T | undefined): Promise<T | undefined> => {
    if (!Number.isSafeInteger(number) || number < 0) throw new Error("That is not the number of a kept file.");
    const seen = await lookFile(join(of(id), part, `${number}.json`), fs, waits);
    return seen && "value" in seen ? as(seen.value, id, number) : undefined;
  };

  return {
    root,
    /** One course's turn: work on a course's own files (slide-files.ts) waits here with every other change to it. */
    inTurn,
    /** A course's folder, and where a file kept with it is. */
    folderOf: of,
    filePath: (id: string, file: string) => join(of(id), "files", file),
    /** Whether a course is kept here now, and not deleted. */
    isKept: async (id: string) => Boolean(await kept(id)),
    room,
    /**
     * Makes the folder of courses, sweeps away writes a stopped run left unfinished, and finishes what it had begun
     * to take away: only a folder whose course is already gone, and which holds nothing but the application's own files.
     */
    async recover(now = Date.now()): Promise<{ swept: number; removed: number }> {
      await fs.mkdir(courses, { recursive: true });
      let swept = await sweep(root, fs, now) + await sweep(courses, fs, now), removed = 0;
      for (const id of await ids()) {
        const folder = of(id), names = await namesIn(folder, fs);
        if (names.includes(REMOVING)) {
          if (!names.includes("course.json")) {
            if (await ours(id, names)) { await polite(() => fs.rm(folder, { recursive: true, force: true }), waits).catch(() => undefined); removed++; continue; }
          } else if (typeof await read(id).catch(() => "broken" as const) !== "string") await unmark(id);
        }
        for (const part of ["", "versions", "published", "files", "about"]) swept += await sweep(join(folder, part), fs, now);
      }
      for (const name of await namesIn(publishedRoot, fs)) swept += await sweep(join(publishedRoot, name), fs, now).catch(() => 0);
      return { swept, removed };
    },
    /**
     * Every slide course that can be read, and the deleted ones that can still be restored. Each is read on its own:
     * one that cannot be read, or is not a whole slide course, is left out here and named by `unread`. Fails only
     * when the folder of courses itself cannot be read.
     */
    async list(): Promise<{ courses: SlideListed[]; deleted: SlideListed[] }> {
      const found: SlideListed[] = [], deleted: SlideListed[] = [], unread: Unread[] = [];
      for (const id of await ids()) {
        const path = join(of(id), "course.json"), seen = await lookFile(path, fs, waits);
        if (!seen) continue;
        if ("why" in seen) unread.push({ course: id, part: "course", file: path, why: seen.why });
        else if (isSlide(seen.value, id)) (seen.value.deleted === undefined ? found : deleted).push(await listed(seen.value));
        else unread.push({ course: id, part: "course", file: path, why: "broken" });
      }
      troubles = unread;
      return { courses: found.sort(newest), deleted: deleted.sort(newest) };
    },
    /** How many slide courses can be read, deleted ones too: a folder that holds any is a courses folder. */
    async count(): Promise<number> { const all = await this.list(); return all.courses.length + all.deleted.length; },
    /** The courses the last `list` could not read. */
    unread: async (): Promise<Unread[]> => troubles,
    /**
     * Keeps a new course. Never over anything: a folder of that id that holds anything at all is somebody's. `from`
     * is what it comes with: the id of the course it is a copy of, or what puts its files in its folder.
     */
    start: (checked: Checked, from?: string | Bring): Promise<SlideStarted> => inTurn(checked.id, async () => {
      if ((await namesIn(of(checked.id), fs)).length) return { started: false, why: "taken" };
      const record = stored(checked, clock());
      if (from === undefined) await write(record); else await writeWith(record, typeof from === "string" ? await copiesFrom(record, from) : from);
      return { started: true, course: await listed(record), print: printOfFile(record.file) };
    }),
    async open(id: string): Promise<SlideOpened | null> {
      const seen = await kept(id);
      return seen ? { file: text(seen.file), print: printOfFile(seen.file), changed: seen.changed } : null;
    },
    /**
     * Keeps the course over the one kept now, when that is still the one `since` stands for (or `over` says to keep it
     * anyway). A course that is not there, or is deleted, is "gone": nothing is made for it.
     */
    put: (checked: Checked, since: string, over: boolean): Promise<SlideKept> => inTurn(checked.id, async () => {
      const seen = await read(checked.id);
      if (seen === "none" || (seen !== "broken" && seen.deleted !== undefined)) return { kept: false, why: "gone" };
      if (!over && (seen === "broken" || printOfFile(seen.file) !== since)) return { kept: false, why: "newer" };
      // Each keep is later than the one before, whatever the computer's clock has done since.
      const record = stored(checked, seen === "broken" ? clock() : Math.max(clock(), seen.changed + 1));
      await write(record);
      await unmark(checked.id);
      return { kept: true, print: printOfFile(record.file), changed: record.changed };
    }),
    /**
     * Deletes a course. It stays in its folder, marked as deleted and off the list, until it is restored; `forGood`
     * takes the folder away: the mark first, then course.json (so it is off every list in one step), then the rest.
     */
    remove: (id: string, forGood: boolean): Promise<boolean> => inTurn(id, async () => {
      if (!forGood) {
        const seen = await kept(id);
        if (!seen) return false;
        const { file, ...rest } = seen;
        await write({ ...rest, deleted: clock(), file });
        return true;
      }
      if (!(await namesIn(of(id), fs)).length) return false;
      await writeAtomic(join(of(id), REMOVING), REMOVING_WORDS, fs, waits);
      // If the course itself cannot be taken away it is still whole, so it is not being deleted: the mark comes off again.
      try { await removeFile(join(of(id), "course.json"), fs, waits); } catch (error) { await unmark(id); throw error; }
      await polite(() => fs.rm(of(id), { recursive: true, force: true }), waits);
      return true;
    }),
    restore: (id: string): Promise<boolean> => inTurn(id, async () => {
      const seen = await read(id);
      if (typeof seen === "string" || seen.deleted === undefined) return false;
      const { deleted: _deleted, ...rest } = seen;
      await write(rest);
      return true;
    }),
    /** Keeps the course, as it is kept now, as a version: named by the moment, and never over another version. */
    keepVersion: (id: string, how: { name?: string; reason?: SlideVersionReason }): Promise<SlideKeptVersion | null> => inTurn(id, async () => {
      const seen = await kept(id);
      if (!seen) return null;
      const taken = new Set(await namesIn(join(of(id), "versions"), fs));
      let time = clock();
      while (taken.has(`${time}.json`)) time++;
      const version: SlideKeptVersion = { time, title: seen.title, slides: seen.slides, ...(how.name === undefined ? {} : { name: how.name }), ...(how.reason === undefined ? {} : { reason: how.reason }) };
      await writeAtomic(join(of(id), "versions", `${time}.json`), text({ kind: "slides-version", course: id, ...version, file: seen.file }), fs, waits);
      return version;
    }),
    /** A course's kept versions that can be read, newest first. One that cannot be read is left out, and left as it is. */
    async listVersions(id: string): Promise<SlideKeptVersion[]> {
      return (await numbered(id, "versions", versionOf)).map(({ file: _file, ...version }) => version).sort((a, b) => b.time - a.time);
    },
    async getVersion(id: string, time: number): Promise<string | null> { const found = await one(id, "versions", time, versionOf); return found ? text(found.file) : null; },
    removeVersion: (id: string, time: number) => inTurn(id, async () => {
      if (!Number.isSafeInteger(time) || time < 0) throw new Error("That is not the time of a version.");
      await removeFile(join(of(id), "versions", `${time}.json`), fs, waits);
    }),
    /**
     * Keeps the course as the published version `number`, which must be the next one. The number is looked for and
     * taken inside the course's turn, so two publishes never share one, and a version is never written twice.
     */
    publish: (checked: Checked, number: number): Promise<SlidePublishedAnswer> => inTurn(checked.id, async () => {
      const id = checked.id;
      if (!await kept(id)) return { published: false, why: "gone" };
      const next = Math.max(0, ...await numbersOf(id)) + 1;
      if (number !== next) return { published: false, why: "number", next };
      const version: SlidePublishedVersion = { number, time: clock(), title: checked.title, slug: checked.slug, slides: checked.slides };
      await writeAtomic(join(of(id), "published", `${number}.json`), text({ kind: "slides-published", course: id, ...version, file: checked.file }), fs, waits);
      return { published: true, version };
    }),
    /** A course's published versions that can be read, newest first. */
    async publishedList(id: string): Promise<SlidePublishedVersion[]> {
      return (await numbered(id, "published", publishedOf)).map(({ file: _file, ...version }) => version).sort((a, b) => b.number - a.number);
    },
    async publishedGet(id: string, number: number): Promise<string | null> { const found = await one(id, "published", number, publishedOf); return found ? text(found.file) : null; },
    /**
     * Every published version as it was kept, oldest first: what the next one needs, so that each slide keeps the
     * number they gave it. The list ends with null at the first that is missing or cannot be read.
     */
    async publishedTexts(id: string): Promise<(string | null)[]> {
      const last = Math.max(0, ...await numbersOf(id)), found: (string | null)[] = [];
      while (found.length < last && found.at(-1) !== null) found.push(await this.publishedGet(id, found.length + 1));
      return found;
    },
    /**
     * The kept files a course still names: as it is kept now, in a kept version, or in a published version. It fails
     * when any of those cannot be read, so a file is never taken for unused on half the facts.
     */
    async uses(id: string): Promise<Set<string>> {
      const found = new Set<string>();
      const scan = async (path: string) => {
        let bytes: Buffer | undefined;
        try { bytes = await readIfThere(path, fs, waits); } catch (error) { if (codeOf(error) === "EISDIR") return; throw error; }
        if (bytes) for (const name of namedIn(bytes.toString("utf8"))) found.add(name);
      };
      await scan(join(of(id), "course.json"));
      for (const part of ["versions", "published"]) for (const name of await namesIn(join(of(id), part), fs)) if (!UNFINISHED.test(name)) await scan(join(of(id), part, name));
      return found;
    },
    /** The folder under Published a course is published into (main/store.ts, publishedFolder: the same naming as a page course's). */
    publishFolder: (id: string, title: string) => inTurn(id, () => publishedFolder({ publishedRoot, of, ids }, id, title, fs, waits)),
  };
}
