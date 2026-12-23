/**
 * The slide player's scripts (browser/slide-player/), run as a page runs them: plain scripts sharing one scope, here in
 * a fresh context without a page. Used by tests/slides-engine.test.ts and tests/slides-saving.test.ts.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import { readVtt } from "../lib/slides/captions";
import { learnerCourse, type LearnerCourse } from "../lib/slides/learner";
import type { SlideCourse } from "../lib/slides/schema";
import { compileSource } from "../scripts/browser/build.mjs";

const script = (path: string) => compileSource(readFileSync(path, "utf8"), path);

/** Loads the scripts named and returns the global functions asked for. */
export function loadPlayer<T>(names: string[], files = ["wording", "engine", "saving", "media"], scorm = false): T {
  const sources = [...(scorm ? [script("browser/course-copy/scorm.ts")] : []), ...files.map(name => script(`browser/slide-player/${name}.ts`))];
  return vm.runInNewContext(`${sources.join("\n;\n")}\n;({${names.join(",")}})`, {}) as T;
}

export const exampleCourse = (): SlideCourse => JSON.parse(readFileSync("tests/fixtures/slides/example.slides.json", "utf8")).course;

/** The example course as the player is given it. */
export function exampleLearner(course = exampleCourse()): LearnerCourse {
  return learnerCourse(course, {
    src: item => `media/${item.id}`,
    cues: item => readVtt(readFileSync(join("tests/fixtures/slides/files", item.src!), "utf8")),
  });
}
