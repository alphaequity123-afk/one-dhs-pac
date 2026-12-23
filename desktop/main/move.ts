/**
 * Moving the courses folder to another place, and never silently: the person chooses the place in the system's folder
 * window, is told what will happen, and agrees before anything is copied.
 *
 * The move copies first and removes last. Before the first file is copied, a small file saying that a move is not
 * finished (`UNFINISHED_MOVE`) is written in the new place, and it lists each file as it is copied. Every file under
 * Courses and Published is copied to the new place and read back to check it is the same, byte for byte; each
 * course's course.json is copied after everything else, so a course is never listed in the new place before all of
 * it is there. Only when all of them are checked does the application start using the new place (one small settings
 * file, put in place in one step); the file saying the move is not finished is then removed, and only then are the
 * old copies removed. If anything fails before that, what was copied is taken away again and the courses stay where
 * they were. A stop part-way leaves the courses in the old place, whole, and the new place marked as unfinished: it is
 * never offered as a folder of courses, only to be cleared and moved into again.
 *
 * Whether one folder is inside another is decided by where each really is on the disk, links followed, not by how its
 * path is spelled.
 */
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import nodePath, { basename, dirname, join, relative, resolve, sep, type PlatformPath } from "node:path";
import { codeOf, disk, namesIn, polite, readIfThere, removeFile, writeAtomic, type Files } from "./atomic";
import { ROOT_LIMIT, sameName, tooLong } from "./names";
import { courseFolder } from "./store";
import { Refused } from "./validate";

/** The folders a courses folder holds. Nothing else in it is the application's, and nothing else is moved. */
export const PARTS = ["Courses", "Published"];
export const FOLDER_NAME = "Course Builder";
/** The file a move writes in the new place before it copies anything, and removes once the new place is in use. */
export const UNFINISHED_MOVE = "Move not finished.txt";
const LISTED = "Files copied so far:";
/** Written at the end of the list once every file is copied and checked: from then on the new place is whole. */
const COMPLETE = "Every file was copied and checked.";

/**
 * What a move must know of the program it serves. Left out, it is Course Builder: every call below does for Course
 * Builder exactly what it did before another program shared this module.
 */
export type Moving = {
  /** The program's name, as its words say it; also the name of the folder it makes for courses inside a folder a person chose. */
  name: string;
  /** The folders a courses folder holds, the one that holds the courses first. Nothing else in it is the program's, and nothing else is moved. */
  parts: readonly string[];
  /** The file a move writes in the new place before it copies anything. Each program has its own, so neither takes the other's unfinished move for its own. */
  mark: string;
  /** How many courses in a folder can be read. */
  count(folder: string, fs: Files): Promise<number>;
};
export const COURSE_BUILDER: Moving = { name: FOLDER_NAME, parts: PARTS, mark: UNFINISHED_MOVE, count: async (folder, fs) => (await courseFolder(folder, fs).list()).length };
/**
 * Another program's folders, which this program never keeps courses in, and so never sweeps, moves or deletes
 * anything in: `folders` are the ones known to be that program's; `marks` are names only that program writes, so that
 * a folder holding one is known for its own even where it was never heard of (a folder a sync program brought).
 */
export type Apart = { name: string; folders: string[]; marks: string[] };

/** Where a path really is: links followed for as much of it as is there, the rest as it is written. */
export async function realPlace(path: string, fs: Files = disk): Promise<string> {
  const rest: string[] = [];
  for (let at = resolve(path); ;) {
    try { return join(await fs.realpath(at), ...rest.reverse()); } catch {
      const up = dirname(at);
      if (up === at) return resolve(path);
      rest.push(basename(at));
      at = up;
    }
  }
}
/**
 * True when `inner` is `outer` or anywhere under it, by how the two paths are written. Windows has no path from one
 * drive to another, so between two drives the way from `outer` to `inner` comes back as a whole path: that is never
 * inside. `paths` is the system whose rules they are written by, and is given only by the tests.
 */
export function under(inner: string, outer: string, paths: PlatformPath = nodePath): boolean {
  const from = paths.relative(outer, inner);
  return !paths.isAbsolute(from) && from !== ".." && !from.startsWith(`..${paths.sep}`);
}
/** True when `inner` is `outer` or anywhere under it, by where both really are on the disk. */
export async function isInside(inner: string, outer: string, fs: Files = disk): Promise<boolean> {
  return under(await realPlace(inner, fs), await realPlace(outer, fs));
}

/**
 * Where courses would be kept, given the folder a person chose: that folder when it is empty, when it is a courses
 * folder already (at least one course in it can be read), when an unfinished move into it left its mark, or when it is
 * named Course Builder and holds nothing but the folders of a courses folder; otherwise a new folder named Course
 * Builder inside it. A folder that merely has something called Courses in it is not taken for a courses folder.
 */
export async function targetFor(chosen: string, fs: Files = disk, program: Moving = COURSE_BUILDER): Promise<string> {
  const names = await namesIn(chosen, fs);
  if (!names.length || names.includes(program.mark)) return chosen;
  if (await program.count(chosen, fs).catch(() => 0)) return chosen;
  return sameName(basename(chosen), program.name) && names.every(name => program.parts.includes(name)) ? chosen : join(chosen, program.name);
}

export type Plan = {
  from: string; to: string; courses: number; there: number; problem: string;
  /** An earlier move into `to` stopped part-way: what it left there is cleared before the courses are moved again. */
  unfinished: boolean;
  /** The folder courses are kept in now cannot be opened, so nothing can be moved from it: `to` can only be used as it is. */
  stuck: boolean;
};

export const programProblem = (name: string) => `That folder is where ${name} itself is installed. Updating or removing ${name} replaces everything in it, so courses cannot be kept there. Choose a folder somewhere else.`;
export const PROGRAM_PROBLEM = programProblem(FOLDER_NAME);

/**
 * Why a folder is another program's to keep, in a plain sentence; empty when it is not. It is that program's when it
 * is one of its folders or is inside one; and, when all of it is asked (`whole`), when it holds one, or itself holds a
 * name only that program writes.
 */
export async function apartProblem(folder: string, apart: Apart | undefined, fs: Files = disk, own = "This program", whole = true): Promise<string> {
  if (!apart) return "";
  const rest = `${own} keeps its courses in a folder of its own, so that neither program ever changes the other's files. Choose a folder somewhere else.`;
  for (const theirs of apart.folders) {
    const inside = await isInside(folder, theirs, fs), holds = await isInside(theirs, folder, fs);
    if (inside && holds) return `That folder is the one ${apart.name} keeps its courses in. ${rest}`;
    if (inside) return `That folder is inside the folder ${apart.name} keeps its courses in. ${rest}`;
    if (holds && whole) return `That folder holds the folder ${apart.name} keeps its courses in. ${rest}`;
  }
  if (!whole) return "";
  const names = await namesIn(folder, fs).catch(() => [] as string[]);
  return names.some(name => apart.marks.some(mark => sameName(mark, name))) ? `That folder holds ${apart.name}'s courses. ${rest}` : "";
}

/**
 * What moving the courses to a chosen folder would do. Nothing is changed, except that the folder is tried for
 * writing. `own` names the folders the program itself runs from: no place inside one is ever offered. With `stuck`
 * the folder used now is not read at all, and the plan is only to keep courses in the chosen folder from now on.
 */
export async function planMove(from: string, chosen: string, fs: Files = disk, options: { own?: string[]; stuck?: boolean; apart?: Apart } = {}, program: Moving = COURSE_BUILDER): Promise<Plan> {
  // A folder that is another program's, or inside one, is looked at no further: nothing is read in it or tried there.
  const theirs = await apartProblem(chosen, options.apart, fs, program.name, false);
  if (theirs) return { from, to: chosen, courses: 0, there: 0, problem: theirs, unfinished: false, stuck: Boolean(options.stuck) };
  const to = await targetFor(chosen, fs, program), stuck = Boolean(options.stuck);
  const plan: Plan = { from, to, courses: stuck ? 0 : await program.count(from, fs), there: 0, problem: "", unfinished: false, stuck };
  for (const folder of options.own ?? []) if (await isInside(to, folder, fs)) return { ...plan, problem: programProblem(program.name) };
  const apart = await apartProblem(to, options.apart, fs, program.name);
  if (apart) return { ...plan, problem: apart };
  if (await isInside(to, from, fs)) return { ...plan, problem: await isInside(from, to, fs) ? "That is the folder your courses are kept in now." : "That folder is inside the folder your courses are kept in now. Choose a folder somewhere else." };
  if (await isInside(from, to, fs) && to !== chosen) return { ...plan, problem: "The folder your courses are kept in now is inside that folder. Choose a folder somewhere else." };
  const long = tooLong(to, ROOT_LIMIT);
  if (long) return { ...plan, problem: long };
  try {
    const probe = join(to, `${program.name.toLowerCase().replace(/ /g, "-")}-can-write-here`);
    await writeAtomic(probe, "", fs, [50, 200]);
    await fs.unlink(probe);
    if (to !== chosen && !(await namesIn(to, fs)).length) await fs.rmdir(to).catch(() => undefined);
  } catch { return { ...plan, problem: `${program.name} cannot write in that folder. Choose a folder you can save files in.` }; }
  plan.unfinished = (await namesIn(to, fs)).includes(program.mark);
  plan.there = await program.count(to, fs);
  if (plan.unfinished && stuck) return { ...plan, problem: "An earlier move of courses into that folder did not finish, so what is there is not complete. Choose another folder." };
  return plan;
}

/** The SHA-256 of a file, read a part at a time: the whole file is never held in memory. */
export const digest = (path: string) => new Promise<string>((done, fail) => {
  const hash = createHash("sha256");
  createReadStream(path).on("data", part => hash.update(part)).on("error", fail).on("end", () => done(hash.digest("hex")));
});

async function filesUnder(folder: string, fs: Files): Promise<string[]> {
  const found: string[] = [];
  for (const name of await namesIn(folder, fs)) {
    const path = join(folder, name);
    if ((await fs.stat(path)).isDirectory()) found.push(...await filesUnder(path, fs)); else if (!name.endsWith(".tmp")) found.push(path);
  }
  return found;
}

/** What the file an unfinished move left says: where the courses came from, and the files it had copied. */
export async function readUnfinished(to: string, fs: Files = disk, program: Moving = COURSE_BUILDER): Promise<{ from: string; copied: string[]; complete: boolean } | undefined> {
  const bytes = await readIfThere(join(to, program.mark), fs).catch(() => undefined);
  if (!bytes) return undefined;
  const lines = bytes.toString("utf8").split("\n"), at = lines.indexOf(LISTED);
  // Only a name under Courses or Published, spelled with no step up or out, is taken from the list.
  const safe = (line: string) => Boolean(line) && !/[\\:\u0000]/.test(line) && !line.split("/").some(part => !part || part === "." || part === "..") && program.parts.includes(line.split("/")[0]) && under(join(to, ...line.split("/")), to);
  return { from: lines[2] ?? "", copied: at < 0 ? [] : lines.slice(at + 1).filter(safe), complete: lines.includes(COMPLETE) };
}

/**
 * Takes away what an unfinished move copied into `to`: exactly the files its own list names, nothing else. Gives back
 * whether every one of them is gone; the mark itself is removed only then.
 */
export async function clearUnfinished(to: string, fs: Files = disk, waits?: number[], program: Moving = COURSE_BUILDER): Promise<boolean> {
  const left = await readUnfinished(to, fs, program);
  if (!left) return true;
  let cleared = true;
  for (const line of left.copied) await removeFile(join(to, ...line.split("/")), fs, waits).catch(() => { cleared = false; });
  if (cleared) await removeFile(join(to, program.mark), fs, waits).catch(() => { cleared = false; });
  return cleared;
}

/**
 * Copies the courses to `to` and checks every file. `use` is then called to make the application keep courses there;
 * the old copies are removed only after it has. Gives back how many files were moved, and whether the old folder could
 * be emptied (another program may hold a file for a moment: the copies left behind are spare, never the only ones).
 */
export async function moveCourses(from: string, to: string, use: () => Promise<void>, fs: Files = disk, waits?: number[], program: Moving = COURSE_BUILDER): Promise<{ files: number; cleared: boolean }> {
  const mark = join(to, program.mark), written: string[] = [], name = program.name;
  let files = 0, marked = false;
  try {
    if (await isInside(to, from, fs) || await isInside(from, to, fs)) throw new Refused("One of those folders is inside the other, so nothing was moved.");
    if (!await clearUnfinished(to, fs, waits, program)) throw new Refused("The copies an earlier move left in the folder you chose could not be cleared away, so nothing was moved. Close any program that has them open, then try again.");
    await writeAtomic(mark, `${name} was moving courses into this folder and has not finished.\nThe courses are still whole in the folder they came from:\n${from}\nTo finish, open ${name}, choose "Where courses are kept", and choose this folder again: it clears these copies and moves the courses again.\n${LISTED}\n`, fs, waits);
    marked = true;
    const sources: string[] = [];
    for (const part of program.parts) sources.push(...await filesUnder(join(from, part), fs));
    // Each course's course.json goes last: a course is listed in the new place only once everything else of it is there.
    const last = (path: string) => basename(path) === "course.json" && relative(from, path).split(sep).length === 3 ? 1 : 0;
    sources.sort((a, b) => last(a) - last(b));
    for (const source of sources) {
      const target = join(to, relative(from, source));
      await fs.mkdir(dirname(target), { recursive: true });
      // A file already there is not this move's. It is never put on the list, so it can never be cleared away as one of the move's copies.
      if (await fs.stat(target).then(() => true, () => false)) throw Object.assign(new Error("A file is already there."), { code: "EEXIST" });
      await fs.appendFile(mark, `${relative(to, target).split(sep).join("/")}\n`);
      // COPYFILE_EXCL (1): a file already there is never replaced.
      await polite(() => fs.copyFile(source, target, 1), waits);
      written.push(target);
      if (await digest(source) !== await digest(target)) throw new Error("A file did not copy correctly.");
      files++;
    }
    // Looked at again now that the files are there, in case either folder was changed into a link while they were copied.
    if (await isInside(to, from, fs) || await isInside(from, to, fs)) throw new Refused("One of those folders is inside the other, so nothing was moved.");
    await fs.appendFile(mark, `${COMPLETE}\n`);
    await use();
  } catch (error) {
    let tidy = true;
    for (const path of written) await removeFile(path, fs, waits).catch(() => { tidy = false; });
    if (marked && tidy) await removeFile(mark, fs, waits).catch(() => { tidy = false; });
    const left = tidy ? "" : ` Some of the copies made in the folder you chose could not be removed just now. They are marked there as unfinished, and ${name} clears them away if you choose that folder again.`;
    if (error instanceof Refused) throw new Refused(`${error.message}${left}`);
    throw new Refused(`${codeOf(error) === "EEXIST" ? "The folder you chose already holds some of these files, so nothing was moved." : codeOf(error) === "ENOSPC" ? "There is not enough room in the folder you chose, so nothing was moved." : "The courses could not be copied to the folder you chose, so nothing was moved."}${left}`);
  }
  // The new place is in use: it is whole, so it is no longer marked, and the old copies can go.
  await removeFile(mark, fs, waits).catch(() => undefined);
  let cleared = true;
  for (const part of program.parts) await polite(() => fs.rm(join(from, part), { recursive: true, force: true }), waits).catch(() => { cleared = false; });
  if (cleared && !(await namesIn(from, fs)).length) await fs.rmdir(from).catch(() => undefined);
  return { files, cleared };
}
