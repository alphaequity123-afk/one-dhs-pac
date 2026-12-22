/**
 * Put a course the course builder saved into the application.
 * Usage: npm run course:add -- path/to/<name>.course.json
 *
 * Writes data/courses/<name>.json, and the photographs, recordings and documents the course file holds to
 * public/course-media/<name>/, with the course's addresses changed to point there. When the course has block
 * backgrounds, they are written beside it as data/courses/<name>.look.json, and the exporter keeps them. Nothing is
 * overwritten: a course of the same name stops it, and so does a different file of the same name. See
 * docs/COURSE-ENGINE.md.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { rewriteInFile, usedNames } from "../../lib/courses/builder/in-file.ts";
import { hasBackgrounds } from "../../lib/courses/builder/look.ts";
import { course as anyCourse, toolkitCourse, type Course } from "../../lib/courses/schema.ts";
import { readSource } from "./export.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");

/** Names the site already uses under /course-media/ for other things. */
const RESERVED = ["in-file", "to-add"];

export type Added = { course: string; look?: string; files: string[] };

/**
 * Writes the course and its files into the repository at `base`, and says what it wrote (paths relative to `base`).
 * Throws, writing nothing, when anything would be overwritten.
 */
export function addCourse(path: string, base = root): Added {
  if (!path.endsWith(".course.json")) throw new Error(`Give the path of a course file the course builder saved, such as my-course.course.json.`);
  const source = readSource(path, base);
  const name = source.id;
  if (RESERVED.includes(name)) throw new Error(`A course cannot be named ${name}; the site uses /course-media/${name}/ for something else. Rename the course file.`);
  const coursePath = `data/courses/${name}.json`, lookPath = `data/courses/${name}.look.json`;
  if (existsSync(join(base, coursePath))) throw new Error(`There is already a course named ${name} in data/courses/. Rename the course file, or remove that course first. Nothing was written.`);
  if (existsSync(join(base, lookPath))) throw new Error(`There is already ${lookPath}. Remove it first. Nothing was written.`);

  const folder = `public/course-media/${name}`;
  const files = usedNames(source.course).map(file => ({ file, path: `${folder}/${file}`, data: source.files[file] }));
  for (const item of files) {
    const at = join(base, item.path);
    if (existsSync(at) && !Buffer.from(item.data).equals(readFileSync(at))) throw new Error(`${item.path} is already there, with different bytes. Nothing was written.`);
  }

  const course = rewriteInFile(source.course, file => `/course-media/${name}/${file}`);
  // The course is checked again with its new addresses, against the schema it was read with.
  const schema: z.ZodType<Course> = "full" in course ? toolkitCourse : anyCourse;
  const checked = schema.safeParse(course);
  if (!checked.success) throw new Error(`The course does not match the format once its files are moved:\n${z.prettifyError(checked.error)}`);

  mkdirSync(join(base, "data/courses"), { recursive: true });
  if (files.length) mkdirSync(join(base, folder), { recursive: true });
  for (const item of files) writeFileSync(join(base, item.path), item.data);
  writeFileSync(join(base, coursePath), JSON.stringify(course, null, 2) + "\n");
  const look = hasBackgrounds(source.look) ? lookPath : undefined;
  if (look) writeFileSync(join(base, look), JSON.stringify({ backgrounds: source.look.backgrounds }, null, 2) + "\n");
  return { course: coursePath, ...(look ? { look } : {}), files: files.map(item => item.path) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    const path = process.argv[2];
    if (!path) throw new Error("Give the path of a course file: npm run course:add -- path/to/<name>.course.json");
    const added = addCourse(path);
    console.log(`Wrote ${added.course}`);
    if (added.look) console.log(`Wrote ${added.look}`);
    for (const file of added.files) console.log(`Wrote ${file}`);
    const name = added.course.replace(/^data\/courses\//, "").replace(/\.json$/, "");
    console.log(`Make its packages with: npm run course:export -- ${name}`);
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  }
}
