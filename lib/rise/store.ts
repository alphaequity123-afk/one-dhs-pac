import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { courseIdOf, type RiseCourseFile } from "./page";

/**
 * The prepared Rise file for a course (data/rise/<course id>.json, written by `npm run kb:build`), found from the
 * older course address a resource carries. Null when there is none, which leaves the page in the reading view.
 */
export function riseCourseFile(legacyHref: string | null | undefined): RiseCourseFile | null {
  const id = courseIdOf(legacyHref);
  if (!id) return null;
  try {
    const file = JSON.parse(readFileSync(join(process.cwd(), "data", "rise", `${id.courseId}.json`), "utf8")) as RiseCourseFile;
    return file.schemaVersion === 1 && file.courseId === id.courseId ? file : null;
  } catch {
    return null;
  }
}
