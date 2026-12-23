/**
 * Slide Builder as the code it shares with Course Builder knows a program (main/move.ts, main/folder.ts): its name,
 * the folders it keeps in its courses folder, the mark of an unfinished move, and how its courses are counted. And
 * what it knows of Course Builder, which is only where that program's files are, so that it never keeps its own
 * courses among them.
 *
 * None of Slide Builder's names in a courses folder is one Course Builder looks for there ("Courses", "Move not
 * finished.txt"), so an unchanged Course Builder never takes Slide Builder's folder for a folder of its own courses,
 * and never clears away or finishes Slide Builder's unfinished move.
 */
import { join } from "node:path";
import { disk, readJson, type Files } from "../../main/atomic";
import { COURSE_BUILDER, type Apart, type Moving } from "../../main/move";
import { readSettings } from "../../main/settings";
import { FOLDER_NAME } from "../shared/bridge";
import { PUBLISHED, slideFolder, SLIDES } from "./slide-store";

export const UNFINISHED_MOVE = "Slide Builder move not finished.txt";
export const SLIDE_BUILDER: Moving = { name: FOLDER_NAME, parts: [SLIDES, PUBLISHED], mark: UNFINISHED_MOVE, count: (folder, fs) => slideFolder(folder, fs).count() };

/**
 * Where Course Builder's files are on this computer, as far as can be known without changing anything: its usual
 * courses folder in Documents, the courses folder its own settings name (and the one it used last), its own data
 * folder and the folder it is installed in. Its settings are only read; a settings file that is not there, or cannot
 * be read, adds nothing. `marks` are the names that say a folder holds Course Builder's courses wherever it is.
 */
export async function courseBuilderPlaces(at: { documents: string; appData: string; programs?: string }, fs: Files = disk): Promise<Apart> {
  const name = COURSE_BUILDER.name, data = join(at.appData, name), folders = [join(at.documents, name), data];
  if (at.programs) folders.push(join(at.programs, name), join(at.programs, `${name} runtime`));
  const settings = readSettings(await readJson(join(data, "settings.json"), fs, [0]).catch(() => undefined));
  for (const folder of [settings.coursesFolder, settings.lastFolder]) if (folder && !folders.includes(folder)) folders.push(folder);
  return { name, folders, marks: [COURSE_BUILDER.parts[0], COURSE_BUILDER.mark] };
}
