/**
 * Make two packages from one course: a web copy anyone can open, and a SCORM 1.2 file for a learning system.
 * Usage: npm run course:export -- <course>     writes dist/courses/<course>-web.zip and <course>-scorm12.zip
 * <course> is the name of its file in data/courses/, without .json, or the path of a course file the course builder
 * saved (<name>.course.json), whose look (block backgrounds) and own files (photographs, recordings and documents
 * under /course-media/in-file/) the packages keep. See docs/COURSE-ENGINE.md.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateRawSync } from "node:zlib";
import { z } from "zod";
import { inFileName, isInFile, missingProblem } from "../../lib/courses/builder/in-file.ts";
import { FILE_FORMAT, lookProblems, readCourseFile, type Look } from "../../lib/courses/builder/look.ts";
import { courseFiles, KIT, packages as makePackages, type Kit } from "../../lib/courses/engine/packages.ts";
import { course as anyCourse, toolkitCourse, type Course } from "../../lib/courses/schema.ts";
import { DSD_PUBLIC_ADDRESS } from "../../lib/site-origins.ts";
import { compileSource } from "../browser/build.mjs";
import { COURSES } from "./build.ts";
import { zip, type ZipTools } from "./package/zip.ts";

export { courseFiles } from "../../lib/courses/engine/packages.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");

/** On the command line, a zip is compressed and checked with Node's own zlib. */
export const NODE_ZIP: ZipTools = { deflate: data => deflateRawSync(data, { level: 9 }), crc32: data => crc32(data) };

/** A file in a package, as the command line gives it: its bytes as a Node Buffer. */
export type ZipEntry = { name: string; data: Buffer };

/**
 * A course to export: its name (the packages are named after it), the course, the look beside it, and the files a
 * course file from the builder holds (by their name under /course-media/in-file/).
 */
export type CourseSource = { id: string; source: string; course: Course; look: Look; files: Record<string, Uint8Array> };

/** Whether a name on the command line is a course file's path rather than a course in data/courses/. */
const isPath = (name: string) => name.endsWith(".json") || /[\\/]/.test(name);

/**
 * A course checked against the format, with its look: from data/courses/<name>.json, or from a course file the
 * builder saved. A course on its own has no look; it is exported as it always was.
 */
export function readSource(name: string, base = root): CourseSource {
  let id = name, source = `data/courses/${name}.json`, path = join(base, source);
  if (isPath(name)) {
    path = resolve(name);
    source = name;
    id = basename(name).replace(/\.json$/, "").replace(/\.course$/, "");
    if (!existsSync(path)) throw new Error(`There is no course file at ${name}.`);
    if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`Rename ${name} using only small letters, numbers and hyphens, such as my-course.course.json; the packages are named after it.`);
  } else {
    const folder = join(base, "data/courses");
    const known = existsSync(folder) ? readdirSync(folder).filter(file => file.endsWith(".json") && !file.endsWith(".look.json")).map(file => file.slice(0, -5)).sort() : [];
    if (!known.includes(id)) throw new Error(`There is no course named "${id}". The courses are: ${known.join(", ") || "none yet"}.`);
    if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`Rename data/courses/${id}.json using only small letters, numbers and hyphens; the packages are named after it.`);
  }
  let data: unknown;
  try {
    data = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new Error(`${source} is not valid JSON: ${(error as Error).message}`);
  }
  const file = readCourseFile(data);
  if (!file) throw new Error(`${source} does not hold a course.`);
  // A course that `npm run course:add` put in data/courses/ keeps its block backgrounds beside it, in <name>.look.json.
  const lookPath = join(base, `data/courses/${id}.look.json`);
  if (!isPath(name) && !file.wrapped && existsSync(lookPath)) {
    const beside = readCourseFile({ format: FILE_FORMAT, course: file.course, look: JSON.parse(readFileSync(lookPath, "utf8")) });
    if (beside?.lookProblem) throw new Error(`The backgrounds in data/courses/${id}.look.json are not in the form the course builder saves:\n${beside.lookProblem}`);
    if (beside) file.look = beside.look;
  }
  if (file.lookProblem) throw new Error(`The backgrounds in ${source} are not in the form the course builder saves:\n${file.lookProblem}`);
  // A course that carries the analysis tool's worksheet (full, scan and mapping) is checked with it, wherever it was saved.
  const schema: z.ZodType<Course> = COURSES.find(entry => entry.source === source)?.schema ?? ("full" in file.course ? toolkitCourse : anyCourse);
  const result = schema.safeParse(file.course);
  if (!result.success) throw new Error(`${source} does not match the course format:\n${z.prettifyError(result.error)}`);
  const problems = lookProblems(result.data, file.look);
  if (problems.length) throw new Error(`The backgrounds in ${source} do not match its lessons:\n${problems.map(problem => `  ${problem}`).join("\n")}`);
  // A course file from the builder holds the author's own photographs, recordings and documents (version 2).
  const missing = file.filesProblem ?? missingProblem(result.data, file.files);
  if (missing) throw new Error(`${source}: ${missing}`);
  const files = Object.fromEntries(Object.entries(file.files).map(([name, entry]) => [name, entry.data]));
  return { id, source, course: result.data, look: file.look, files };
}

/** A course from data/courses/, checked against the format. */
export function readCourse(id: string, base = root): Course {
  return readSource(id, base).course;
}

/**
 * Both packages, as the files each one holds. `name` is a course in data/courses/ or a course file's path; `base` is
 * where data/courses/ and the media in public/ are.
 */
export function coursePackages(name: string, base = root): { web: ZipEntry[]; scorm: ZipEntry[] } {
  return packages(readSource(name, base), base);
}

/** The files every package holds beside the course, from this repository: the scripts compiled from browser/, the rest from public/. */
export function kitFiles(base = root): Kit {
  const compiled = (name: string) => name.endsWith(".js") ? join("browser", name.replace(/\.js$/, ".ts")) : "";
  return Object.fromEntries(Object.entries(KIT).map(([name, address]) => {
    const source = compiled(name);
    const data = source ? Buffer.from(compileSource(readFileSync(join(base, source), "utf8"), source)) : readFileSync(join(base, "public", address));
    return [name, data];
  })) as unknown as Kit;
}

function packages({ id, source, course, look, files }: CourseSource, base: string): { web: ZipEntry[]; scorm: ZipEntry[] } {
  const addresses = courseFiles(course);
  const missing = addresses.filter(address => !isInFile(address) && !existsSync(join(base, "public", address)));
  if (missing.length) throw new Error(`${source} names ${missing.length === 1 ? "a file that is" : "files that are"} not in public/:\n${missing.map(address => `  ${address}`).join("\n")}`);
  const home = COURSES.find(entry => entry.source === source)?.page ?? "";
  const made = makePackages({
    id, course, look, home, address: DSD_PUBLIC_ADDRESS, kit: kitFiles(root),
    file: address => isInFile(address) ? files[inFileName(address)] : readFileSync(join(base, "public", address)),
  });
  const buffers = (entries: { name: string; data: Uint8Array }[]) => entries.map(({ name, data }) => ({ name, data: Buffer.isBuffer(data) ? data : Buffer.from(data.buffer, data.byteOffset, data.byteLength) }));
  return { web: buffers(made.web), scorm: buffers(made.scorm) };
}

export function exportCourse(name: string, { base = root, out = join(root, "dist/courses") } = {}): { path: string; bytes: number; files: number }[] {
  const course = readSource(name, base), id = course.id;
  const { web, scorm } = packages(course, base);
  mkdirSync(out, { recursive: true });
  return ([["web", web], ["scorm12", scorm]] as const).map(([kind, entries]) => {
    const path = join(out, `${id}-${kind}.zip`), data = zip([...entries], NODE_ZIP);
    writeFileSync(path, data);
    return { path, bytes: data.length, files: entries.length };
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    const name = process.argv[2];
    if (!name) throw new Error("Name the course to export: npm run course:export -- <course>, or give the path of a course file.");
    for (const { path, bytes, files } of exportCourse(name)) console.log(`${path}  ${(bytes / 1e6).toFixed(1)} MB, ${files} files`);
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  }
}
