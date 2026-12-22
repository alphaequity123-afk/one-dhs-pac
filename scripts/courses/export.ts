/**
 * Make two packages from one course: a web copy anyone can open, and a SCORM 1.2 file for a learning system.
 * Usage: npm run course:export -- <course>     writes dist/courses/<course>-web.zip and <course>-scorm12.zip
 * <course> is the name of its file in data/courses/, without .json, or the path of a course file the course builder
 * saved (<name>.course.json), whose look (block backgrounds) and own files (photographs, recordings and documents
 * under /course-media/in-file/) the packages keep. See docs/COURSE-ENGINE.md.
 *
 * A slide course (the second kind, from the Slide builder) is exported the same way:
 *   npm run course:export -- <file>.slides.json [--media <folder>]...
 *   npm run course:export -- store:<course id>[@<version>]       a published version from the course store
 * writes dist/courses/<short name>-web.zip and <short name>-scorm12.zip. Its files are read from each --media folder,
 * then public/, then the media bucket (MEDIA_BUCKET_*), where an upload is kept as platform/<sha256>.<ext>.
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
import { bucketConfig } from "../../lib/media/bucket.ts";
import { readCourseMedia } from "../../lib/slides/media-files.ts";
import { openSlideFile } from "../../lib/slides/migrate.ts";
import type { SlideCourseFile } from "../../lib/slides/schema.ts";
import { readSlideFile, SITE, slideKitFiles } from "../slides/page.ts";
import { packageNames, slidePackages } from "./package/slides.ts";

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

/** Whether a name on the command line is a slide course: a .slides.json file, or a version in the course store. */
export const isSlideSource = (name: string) => name.endsWith(".slides.json") || name.startsWith("store:");

/** "store:<course id>" or "store:<course id>@<version>". */
const STORE = /^store:([a-z0-9]{10})(?:@([1-9][0-9]{0,5}))?$/;

/**
 * A slide course, checked against the format: from a .slides.json file, or a published version in the course store
 * (the latest when no number is given). A version is kept exactly as it was published and is never changed.
 */
export async function readSlideSource(name: string, env: NodeJS.ProcessEnv = process.env): Promise<{ source: string; file: SlideCourseFile }> {
  if (!name.startsWith("store:")) {
    if (!existsSync(resolve(name))) throw new Error(`There is no slide course file at ${name}.`);
    return { source: name, file: readSlideFile(resolve(name)) };
  }
  const found = STORE.exec(name);
  if (!found) throw new Error(`Name a version in the course store as store:<course id> or store:<course id>@<version>, such as store:abcdefghij@2.`);
  if (!env.DATABASE_URL) throw new Error("Set DATABASE_URL to read a version from the course store.");
  const { default: postgres } = await import("postgres");
  const db = postgres(env.DATABASE_URL, { max: 1, prepare: false, ssl: /localhost|127\.0\.0\.1|host=\/|sslmode=disable/.test(env.DATABASE_URL) ? false : "require", onnotice: () => {} });
  try {
    const number = found[2] ? Number(found[2]) : null;
    const [row] = await db<{ number: number; document: unknown }[]>`select v.number, v.document from platform_course_versions v
      join platform_courses c on c.id = v.course_id
      where c.unit = 'dsd' and c.kind = 'slides' and v.course_id = ${found[1]} and v.purpose = 'published'
        and (${number}::int is null or v.number = ${number}::int)
      order by v.number desc limit 1`;
    if (!row) throw new Error(number ? `The course store has no version ${number} of ${found[1]}.` : `The course store has no published version of ${found[1]}.`);
    const opened = openSlideFile(row.document);
    if (!opened.ok) throw new Error(`Version ${row.number} of ${found[1]} does not fit the format:\n${opened.problems.map(problem => `  ${problem}`).join("\n")}`);
    return { source: `${found[1]} version ${row.number}`, file: opened.file };
  } finally {
    await db.end({ timeout: 5 });
  }
}

export type SlideExport = { base?: string; out?: string; media?: string[]; env?: NodeJS.ProcessEnv; send?: typeof fetch };

/** Both packages of a slide course, as the files each one holds. */
export async function slideCoursePackages(file: SlideCourseFile, { base = root, media: folders = [], env = process.env, send = fetch }: SlideExport = {}) {
  const found = await readCourseMedia(file.course, { folders, publicFolder: join(base, "public"), bucket: bucketConfig(env), send });
  if (found.missing.length) {
    throw new Error(`The course names ${found.missing.length === 1 ? "a file that is" : "files that are"} not in ${folders.length ? "the --media folders, " : ""}public/ or the media bucket:\n${found.missing.map(src => `  ${src}`).join("\n")}`);
  }
  return slidePackages({ file, media: found.media, kit: slideKitFiles(base), site: SITE });
}

/** Writes <short name>-web.zip and <short name>-scorm12.zip for a slide course. */
export async function exportSlides(name: string, options: SlideExport = {}): Promise<{ path: string; bytes: number; files: number }[]> {
  const { file } = await readSlideSource(name, options.env);
  const { web, scorm } = await slideCoursePackages(file, options);
  const out = options.out ?? join(root, "dist/courses");
  const names = packageNames(file.course);
  mkdirSync(out, { recursive: true });
  return ([[names.web, web], [names.scorm, scorm]] as const).map(([zipName, entries]) => {
    const path = join(out, zipName), data = zip([...entries], NODE_ZIP);
    writeFileSync(path, data);
    return { path, bytes: data.length, files: entries.length };
  });
}

/** The command line: the course's name, and for a slide course any --media folders. */
export function readArguments(args: string[]): { name?: string; media: string[] } {
  const media: string[] = [];
  let name: string | undefined;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--media") {
      const folder = args[++i];
      if (!folder) throw new Error("Name a folder after --media.");
      media.push(resolve(folder));
    } else if (!name) name = args[i];
    else throw new Error(`Export one course at a time; "${args[i]}" was not expected.`);
  }
  return { name, media };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    const { name, media } = readArguments(process.argv.slice(2));
    if (!name) throw new Error("Name the course to export: npm run course:export -- <course>, or give the path of a course file (.course.json or .slides.json).");
    if (!isSlideSource(name) && media.length) throw new Error("--media is for slide courses (.slides.json) only.");
    const written = isSlideSource(name) ? await exportSlides(name, { media }) : exportCourse(name);
    for (const { path, bytes, files } of written) console.log(`${path}  ${(bytes / 1e6).toFixed(1)} MB, ${files} files`);
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  }
}
