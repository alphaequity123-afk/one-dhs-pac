// Builds the leadership slide courses on Windows, where leadership-course.mjs's own "run me" check never matches.
// usage: node --experimental-strip-types scripts/slides/build-leadership.mjs all | <style> ...
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build, buildStart, START } from "./courses/leadership-course.mjs";
import { STYLES } from "./courses/outlines/leadership-styles.mjs";
const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const asked = process.argv.slice(2);
const slugs = asked[0] === "all" ? [START, ...Object.keys(STYLES).filter(slug => existsSync(join(root, `data/leadership-courses/${slug}.json`)))] : asked;
let bad = 0;
for (const slug of slugs) {
  try { const out = slug === START ? buildStart() : build(slug); console.log(`${slug}: built${out && typeof out === "object" ? ` ${JSON.stringify(Object.fromEntries(Object.entries(out).filter(([, v]) => typeof v !== "object")))}` : ""}`); }
  catch (error) { bad++; console.log(`${slug}: STOPPED: ${error.message}`); }
}
console.log(`${slugs.length - bad} of ${slugs.length} built`); process.exitCode = bad ? 1 : 0;
