/**
 * Check each course in data/courses/ against its schema (lib/courses/schema.ts, or lib/courses/rise.ts for the Rise
 * copy) and write the script its player loads.
 * Usage: node scripts/courses/build.ts           check and write
 *        node scripts/courses/build.ts --check   stop if a course is invalid or its script is out of date
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { toolkitCourse } from "../../lib/courses/schema.ts";
import { riseCourse } from "../../lib/courses/rise.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");

/** `global` is the property of window the script sets. The Rise copy is served to One DSD only (app/learn/equity-toolkit). */
export const COURSES = [
  { source: "data/courses/equity-analysis-toolkit.json", output: "public/equity-toolkit-player/course-data.js", schema: toolkitCourse, global: "COURSE" },
  { source: "data/courses/equity-analysis-toolkit-rise.json", output: "public/equity-toolkit-player/course-data-rise.js", schema: riseCourse, global: "RISE_COURSE" },
];

/** The served script for a course: its data, exactly as the schema accepted it. */
export function courseScript({ source, schema, global }: (typeof COURSES)[number], base = root): string {
  const result = schema.safeParse(JSON.parse(readFileSync(join(base, source), "utf8")));
  if (!result.success) throw new Error(`${source} does not match its schema in lib/courses/:\n${z.prettifyError(result.error)}`);
  return `window.${global} = ${JSON.stringify(result.data)};\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const check = process.argv.includes("--check");
  for (const entry of COURSES) {
    const script = courseScript(entry);
    const output = join(root, entry.output);
    if (check && (!existsSync(output) || readFileSync(output, "utf8") !== script)) throw new Error(`${entry.output} is out of date. Run node scripts/courses/build.ts.`);
    if (!check) writeFileSync(output, script);
    console.log(`${entry.source}: ${check ? "matches" : "written to"} ${entry.output}`);
  }
}
