/**
 * Make two packages from one course: a web copy anyone can open, and a SCORM 1.2 file for a learning system.
 * Usage: npm run course:export -- <course>     writes dist/courses/<course>-web.zip and <course>-scorm12.zip
 * <course> is the name of its file in data/courses/, without .json, or the path of a course file the course builder
 * saved (<name>.course.json), whose look (block backgrounds) the packages keep. See docs/COURSE-ENGINE.md.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { backgroundCss, hasBackgrounds, lookProblems, readCourseFile, type Look } from "../../lib/courses/builder/look.ts";
import { course as anyCourse, PHOTO_WIDTHS, toolkitCourse, WEBP_WIDTHS, type Course } from "../../lib/courses/schema.ts";
import { DSD_PUBLIC_ADDRESS } from "../../lib/site-origins.ts";
import { compileSource } from "../browser/build.mjs";
import { COURSES } from "./build.ts";
import { manifest, SCORM_DEFINITIONS } from "./package/manifest.ts";
import { page, type CourseSite } from "./package/page.ts";
import { zip, type ZipEntry } from "./package/zip.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const SITE: CourseSite = { name: "One DSD", organization: "Disability Services Division", address: DSD_PUBLIC_ADDRESS };

/** SCORM 1.2 keeps 4,096 characters for a course. Finished lessons may use this many; the rest is for places in recordings. */
const FINISHED_LIMIT = 3900;
const LESSON_ID_LIMIT = 255;

/** A course to export: its name (the packages are named after it), the course, and the look beside it. */
export type CourseSource = { id: string; source: string; course: Course; look: Look };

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
    const known = existsSync(folder) ? readdirSync(folder).filter(file => file.endsWith(".json")).map(file => file.slice(0, -5)).sort() : [];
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
  if (file.lookProblem) throw new Error(`The backgrounds in ${source} are not in the form the course builder saves:\n${file.lookProblem}`);
  // A course that carries the analysis tool's worksheet (full, scan and mapping) is checked with it, wherever it was saved.
  const schema: z.ZodType<Course> = COURSES.find(entry => entry.source === source)?.schema ?? ("full" in file.course ? toolkitCourse : anyCourse);
  const result = schema.safeParse(file.course);
  if (!result.success) throw new Error(`${source} does not match the course format:\n${z.prettifyError(result.error)}`);
  const problems = lookProblems(result.data, file.look);
  if (problems.length) throw new Error(`The backgrounds in ${source} do not match its lessons:\n${problems.map(problem => `  ${problem}`).join("\n")}`);
  return { id, source, course: result.data, look: file.look };
}

/** A course from data/courses/, checked against the format. */
export function readCourse(id: string, base = root): Course {
  return readSource(id, base).course;
}

/** The address of every file the course shows, plays or offers, once each. */
export function courseFiles(course: Course): string[] {
  const files = new Set<string>();
  // A cover laid out with no photograph shows none, so its picture is not carried.
  const cover = course.coverLayout === "none" ? undefined : course.cover;
  if (cover && "src" in cover) files.add(cover.src);
  if (cover && "base" in cover) for (const width of WEBP_WIDTHS) files.add(`${cover.base}-${width}.webp`);
  for (const lesson of course.lessons) {
    // A spoken introduction is optional.
    if (lesson.introduction) files.add(lesson.introduction.src);
    if (lesson.narration) files.add(lesson.narration.src);
    for (const block of lesson.blocks) {
      if (block.kind === "image") {
        for (const width of PHOTO_WIDTHS) files.add(`${block.photo.base}-${width}.avif`);
        for (const width of WEBP_WIDTHS) files.add(`${block.photo.base}-${width}.webp`);
      }
      if (block.kind === "recording") files.add(block.recording.src);
      if (block.kind === "downloads") for (const item of block.items) files.add(item.href);
      if (block.kind === "scenario") for (const line of block.lines) files.add(`/equity-toolkit-player/images/C${line.cast}.webp`);
    }
  }
  return [...files].sort();
}

/**
 * Both packages, as the files each one holds. `name` is a course in data/courses/ or a course file's path; `base` is
 * where data/courses/ and the media in public/ are.
 */
export function coursePackages(name: string, base = root): { web: ZipEntry[]; scorm: ZipEntry[] } {
  return packages(readSource(name, base), base);
}

function packages({ id, source, course, look }: CourseSource, base: string): { web: ZipEntry[]; scorm: ZipEntry[] } {
  const own = (path: string) => readFileSync(join(root, path));
  const script = (path: string): Buffer => Buffer.from(compileSource(own(path).toString("utf8"), path));

  const addresses = courseFiles(course);
  const missing = addresses.filter(address => !existsSync(join(base, "public", address)));
  if (missing.length) throw new Error(`${source} names ${missing.length === 1 ? "a file that is" : "files that are"} not in public/:\n${missing.map(address => `  ${address}`).join("\n")}`);
  const tooLong = course.lessons.find(lesson => lesson.id.length > LESSON_ID_LIMIT);
  if (tooLong) throw new Error(`The lesson id "${tooLong.id.slice(0, 40)}..." is too long for a learning system. Use at most ${LESSON_ID_LIMIT} characters.`);
  const finished = JSON.stringify(course.lessons.map(lesson => lesson.id)).length;
  if (finished > FINISHED_LIMIT) throw new Error(`The lesson ids add up to ${finished} characters, and a learning system can keep ${FINISHED_LIMIT}. Shorten the ids or split the course.`);

  const home = COURSES.find(entry => entry.source === source)?.page ?? "";
  const media = addresses.map(address => ({ name: address.slice(1), data: readFileSync(join(base, "public", address)) }));
  // The look travels as the builder's preview gives it to the player: backgrounds beside the course, and their style.
  const styled = hasBackgrounds(look);
  const lookFiles: ZipEntry[] = styled ? [
    { name: "course-copy/look.css", data: Buffer.from(backgroundCss() + "\n") },
    { name: "course-copy/look.js", data: Buffer.from(`window.COURSE_LOOK = ${JSON.stringify(look)};\n`) },
  ] : [];
  const shared: ZipEntry[] = [
    { name: "course-copy/copy.css", data: own("scripts/courses/package/copy.css") },
    { name: "course-copy/copy.js", data: script("browser/course-copy/copy.ts") },
    { name: "course-copy/course-data.js", data: Buffer.from(`window.COURSE = ${JSON.stringify(course)};\n`) },
    ...lookFiles,
    { name: "equity-toolkit-additions/additions.css", data: own("public/equity-toolkit-additions/additions.css") },
    { name: "equity-toolkit-player/app.js", data: script("browser/equity-toolkit-player/app.ts") },
    { name: "equity-toolkit-player/logo-3x.webp", data: own("public/equity-toolkit-player/logo-3x.webp") },
    { name: "equity-toolkit-player/sans.woff2", data: own("public/equity-toolkit-player/sans.woff2") },
    { name: "equity-toolkit-player/style.css", data: own("public/equity-toolkit-player/style.css") },
    ...media,
  ];
  const index = (scorm: boolean): ZipEntry => ({ name: "index.html", data: Buffer.from(page({ id, course, site: SITE, home, scorm, look: styled })) });
  const scorm: ZipEntry[] = [
    index(true),
    ...SCORM_DEFINITIONS.map(name => ({ name, data: own(`scripts/courses/package/scorm12/${name}`) })),
    { name: "course-copy/scorm.js", data: script("browser/course-copy/scorm.ts") },
    ...shared,
  ];
  return {
    web: [index(false), ...shared],
    scorm: [{ name: "imsmanifest.xml", data: Buffer.from(manifest({ id, title: course.title, files: scorm.map(entry => entry.name) })) }, ...scorm],
  };
}

export function exportCourse(name: string, { base = root, out = join(root, "dist/courses") } = {}): { path: string; bytes: number; files: number }[] {
  const course = readSource(name, base), id = course.id;
  const { web, scorm } = packages(course, base);
  mkdirSync(out, { recursive: true });
  return ([["web", web], ["scorm12", scorm]] as const).map(([kind, entries]) => {
    const path = join(out, `${id}-${kind}.zip`), data = zip([...entries]);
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
