/**
 * "Slide Builder.exe" --add-course-file <file> <result folder>: puts the course a file holds in the list of courses of
 * the person signed in to the computer, and ends. Nothing is shown, so a course can be in someone's list before they
 * first open Slide Builder, without anything happening on their screen.
 *
 * The file is opened as "Open a course file" opens one (course-file.ts), into the courses folder that person's own
 * settings name. So what is refused there is refused here in the same words, and a file that is added twice is there
 * twice. What happened is written in <result folder>/add-course-file.json, and the program ends with a code: 0 when
 * the course was added, 1 when it was not, and 2, with no result, when the command names no file or no folder, or a
 * folder that cannot be written in.
 *
 * This module knows nothing of Electron: main/shell.ts runs it, and the tests call it directly.
 */
import { join, resolve } from "node:path";
import { disk, WAITS, writeAtomic } from "../../main/atomic";
import { refusalFor } from "../../main/folder";
import type { Trouble } from "../shared/bridge";
import type { Added } from "./course-file";
import { SLIDE_BUILDER } from "./program";

export const SWITCH = "--add-course-file";
export const RESULT = "add-course-file.json";

export type Asked = { file: string; folder: string };
/** What the result file holds. `problem` and each of the notes is a sentence, or a few; they can quote the course. */
export type Result = { added: true; title: string; id: string; notes: string[] } | { added: false; problem: string };
/** The main process's side of the bridge, as far as this needs it (bridge.ts). */
export type Adder = { addCourseFile(path: string): Promise<Added>; calls: { trouble(): Promise<Trouble | null> } };

const NAME = SLIDE_BUILDER.name;
const refusal = refusalFor(NAME);
const NEEDS = `${SWITCH} needs a course file, and then a folder for the result: ${SWITCH} <file> <result folder>`;
const UNFINISHED = `${NAME} stopped before it could say whether the course was added. Open ${NAME} and look for it in the list of courses.`;
const OPEN = `${NAME} is open, or is adding another course, so this course was not added. Close ${NAME}, or wait for it to finish, then add the course again.`;

/** The course file and the folder named on the command line, when it asks for this; a problem in words when either one is not named. */
export function addAsked(argv: readonly string[]): Asked | { problem: string } | undefined {
  const at = argv.findIndex(word => word === SWITCH || word.startsWith(`${SWITCH}=`));
  if (at < 0) return undefined;
  const [file, folder] = argv.slice(at + 1), named = (word?: string): word is string => Boolean(word) && !word!.startsWith("--");
  return argv[at] === SWITCH && named(file) && named(folder) ? { file: resolve(file), folder: resolve(folder) } : { problem: NEEDS };
}

async function add(file: string, open: () => Promise<Adder | undefined>): Promise<Result> {
  try {
    const program = await open();
    if (!program) return { added: false, problem: OPEN };
    // A courses folder that is not where it was, or is another program's, is a question for the person: never answered here.
    const trouble = await program.calls.trouble();
    if (trouble) return { added: false, problem: `${trouble.words} Open ${NAME} to put this right, then add the course again.` };
    const answer = await program.addCourseFile(file);
    return answer.opened ? { added: true, title: answer.course.title, id: answer.course.id, notes: answer.notes } : { added: false, problem: answer.problem };
  } catch (error) { return { added: false, problem: refusal(error).message }; }
}

/**
 * Adds the course, writes what happened and gives back the code the program ends with. `open` gives the program once
 * it may use the courses folder, and nothing when another copy of it is open. It is not asked until the result folder
 * has been written in: until the end, what is there says that the program did not finish.
 */
export async function addWithNoWindow({ file, folder }: Asked, open: () => Promise<Adder | undefined>, waits: number[] = WAITS): Promise<number> {
  const path = join(folder, RESULT), write = (result: Result) => writeAtomic(path, `${JSON.stringify(result, null, 2)}\n`, disk, waits);
  try {
    await disk.mkdir(folder, { recursive: true });
    await write({ added: false, problem: UNFINISHED });
  } catch { console.error(`The result cannot be written in ${folder}, so no course was added.`); return 2; }
  const result = await add(file, open), whole = await write(result).then(() => true, () => false);
  console.log(`${result.added ? `“${result.title}” was added, as ${result.id}.` : `The course was not added. ${result.problem}`} ${whole ? `The result is ${path}.` : `The result could not be written in ${folder}.`}`);
  return result.added && whole ? 0 : 1;
}
