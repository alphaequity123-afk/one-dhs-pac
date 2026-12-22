/**
 * Moving the courses folder to another place, and never silently: the person chooses the place in the system's folder
 * window, is told what will happen, and agrees before anything is copied.
 *
 * The move copies first and removes last. Every file under Courses and Published is copied to the new place and read
 * back to check it is the same, byte for byte. Only when all of them are checked does the application start using the
 * new place (one small settings file, put in place in one step), and only then are the old copies removed. If
 * anything fails before that, what was copied is taken away again and the courses stay where they were. A stop
 * part-way leaves the courses in the old place, whole.
 */
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { codeOf, disk, namesIn, polite, writeAtomic, type Files } from "./atomic";
import { ROOT_LIMIT, sameName, tooLong } from "./names";
import { courseFolder } from "./store";
import { Refused } from "./validate";

/** The folders a courses folder holds. Nothing else in it is the application's, and nothing else is moved. */
export const PARTS = ["Courses", "Published"];
export const FOLDER_NAME = "Course Builder";

const isInside = (inner: string, outer: string) => { const from = relative(outer, inner); return from === "" || (!from.startsWith("..") && !from.startsWith(sep) && resolve(outer, from) === resolve(inner)); };

/**
 * Where courses would be kept, given the folder a person chose: that folder when it is a courses folder already (it
 * holds Courses), is named Course Builder, or is empty; otherwise a new folder named Course Builder inside it.
 */
export async function targetFor(chosen: string, fs: Files = disk): Promise<string> {
  const names = await namesIn(chosen, fs);
  return names.includes("Courses") || sameName(basename(chosen), FOLDER_NAME) || !names.length ? chosen : join(chosen, FOLDER_NAME);
}

export type Plan = { from: string; to: string; courses: number; there: number; problem: string };

/** What moving the courses to a chosen folder would do. Nothing is changed, except that the folder is tried for writing. */
export async function planMove(from: string, chosen: string, fs: Files = disk): Promise<Plan> {
  const to = await targetFor(chosen, fs);
  const plan: Plan = { from, to, courses: (await courseFolder(from, fs).list()).length, there: 0, problem: "" };
  if (isInside(to, from)) return { ...plan, problem: resolve(to) === resolve(from) ? "That is the folder your courses are kept in now." : "That folder is inside the folder your courses are kept in now. Choose a folder somewhere else." };
  if (isInside(from, to) && to !== chosen) return { ...plan, problem: "The folder your courses are kept in now is inside that folder. Choose a folder somewhere else." };
  const long = tooLong(to, ROOT_LIMIT);
  if (long) return { ...plan, problem: long };
  try {
    const probe = join(to, "course-builder-can-write-here");
    await writeAtomic(probe, "", fs, [50, 200]);
    await fs.unlink(probe);
    if (to !== chosen && !(await namesIn(to, fs)).length) await fs.rmdir(to).catch(() => undefined);
  } catch { return { ...plan, problem: "Course Builder cannot write in that folder. Choose a folder you can save files in." }; }
  plan.there = (await courseFolder(to, fs).list()).length;
  return plan;
}

const digest = (path: string) => new Promise<string>((done, fail) => {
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

/**
 * Copies the courses to `to` and checks every file. `use` is then called to make the application keep courses there;
 * the old copies are removed only after it has. Gives back how many files were moved, and whether the old folder could
 * be emptied (another program may hold a file for a moment: the copies left behind are spare, never the only ones).
 */
export async function moveCourses(from: string, to: string, use: () => Promise<void>, fs: Files = disk): Promise<{ files: number; cleared: boolean }> {
  const written: string[] = [];
  let files = 0;
  try {
    for (const part of PARTS) {
      for (const source of await filesUnder(join(from, part), fs)) {
        const target = join(to, relative(from, source));
        await fs.mkdir(dirname(target), { recursive: true });
        // COPYFILE_EXCL (1): a file already there is never replaced.
        await polite(() => fs.copyFile(source, target, 1));
        written.push(target);
        if (await digest(source) !== await digest(target)) throw new Error("A file did not copy correctly.");
        files++;
      }
    }
    await use();
  } catch (error) {
    for (const path of written) await fs.unlink(path).catch(() => undefined);
    throw new Refused(codeOf(error) === "EEXIST" ? "The folder you chose already holds some of these files, so nothing was moved." : codeOf(error) === "ENOSPC" ? "There is not enough room in the folder you chose, so nothing was moved." : "The courses could not be copied to the folder you chose, so nothing was moved.");
  }
  let cleared = true;
  for (const part of PARTS) await polite(() => fs.rm(join(from, part), { recursive: true, force: true })).catch(() => { cleared = false; });
  if (cleared && !(await namesIn(from, fs)).length) await fs.rmdir(from).catch(() => undefined);
  return { files, cleared };
}
