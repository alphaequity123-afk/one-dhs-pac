/**
 * Make two packages from one course: a web copy anyone can open, and a SCORM 1.2 file for a learning system.
 * Usage: npm run course:export -- <course>     writes dist/courses/<course>-web.zip and <course>-scorm12.zip
 * <course> is the name of its file in data/courses/, without .json. See docs/COURSE-ENGINE.md.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { course as anyCourse, PHOTO_WIDTHS, WEBP_WIDTHS, type Course } from "../../lib/courses/schema.ts";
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

/** A course from data/courses/, checked against the format. */
export function readCourse(id: string, base = root): Course {
  const folder = join(base, "data/courses");
  const known = existsSync(folder) ? readdirSync(folder).filter(name => name.endsWith(".json")).map(name => name.slice(0, -5)).sort() : [];
  if (!known.includes(id)) throw new Error(`There is no course named "${id}". The courses are: ${known.join(", ") || "none yet"}.`);
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`Rename data/courses/${id}.json using only small letters, numbers and hyphens; the packages are named after it.`);
  const source = `data/courses/${id}.json`;
  let data: unknown;
  try {
    data = JSON.parse(readFileSync(join(base, source), "utf8"));
  } catch (error) {
    throw new Error(`${source} is not valid JSON: ${(error as Error).message}`);
  }
  const schema: z.ZodType<Course> = COURSES.find(entry => entry.source === source)?.schema ?? anyCourse;
  const result = schema.safeParse(data);
  if (!result.success) throw new Error(`${source} does not match the course format:\n${z.prettifyError(result.error)}`);
  return result.data;
}

/** The address of every file the course shows, plays or offers, once each. */
export function courseFiles(course: Course): string[] {
  const files = new Set<string>();
  if (course.cover) files.add(course.cover.src);
  for (const lesson of course.lessons) {
    files.add(lesson.introduction.src);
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

/** Both packages, as the files each one holds. `base` is where the course and its media are. */
export function coursePackages(id: string, base = root): { web: ZipEntry[]; scorm: ZipEntry[] } {
  const course = readCourse(id, base);
  const own = (path: string) => readFileSync(join(root, path));
  const script = (path: string): Buffer => Buffer.from(compileSource(own(path).toString("utf8"), path));

  const addresses = courseFiles(course);
  const missing = addresses.filter(address => !existsSync(join(base, "public", address)));
  if (missing.length) throw new Error(`data/courses/${id}.json names ${missing.length === 1 ? "a file that is" : "files that are"} not in public/:\n${missing.map(address => `  ${address}`).join("\n")}`);
  const tooLong = course.lessons.find(lesson => lesson.id.length > LESSON_ID_LIMIT);
  if (tooLong) throw new Error(`The lesson id "${tooLong.id.slice(0, 40)}..." is too long for a learning system. Use at most ${LESSON_ID_LIMIT} characters.`);
  const finished = JSON.stringify(course.lessons.map(lesson => lesson.id)).length;
  if (finished > FINISHED_LIMIT) throw new Error(`The lesson ids add up to ${finished} characters, and a learning system can keep ${FINISHED_LIMIT}. Shorten the ids or split the course.`);

  const home = COURSES.find(entry => entry.source === `data/courses/${id}.json`)?.page ?? "";
  const media = addresses.map(address => ({ name: address.slice(1), data: readFileSync(join(base, "public", address)) }));
  const shared: ZipEntry[] = [
    { name: "course-copy/copy.css", data: own("scripts/courses/package/copy.css") },
    { name: "course-copy/copy.js", data: script("browser/course-copy/copy.ts") },
    { name: "course-copy/course-data.js", data: Buffer.from(`window.COURSE = ${JSON.stringify(course)};\n`) },
    { name: "equity-toolkit-additions/additions.css", data: own("public/equity-toolkit-additions/additions.css") },
    { name: "equity-toolkit-player/app.js", data: script("browser/equity-toolkit-player/app.ts") },
    { name: "equity-toolkit-player/logo-3x.webp", data: own("public/equity-toolkit-player/logo-3x.webp") },
    { name: "equity-toolkit-player/sans.woff2", data: own("public/equity-toolkit-player/sans.woff2") },
    { name: "equity-toolkit-player/style.css", data: own("public/equity-toolkit-player/style.css") },
    ...media,
  ];
  const index = (scorm: boolean): ZipEntry => ({ name: "index.html", data: Buffer.from(page({ id, course, site: SITE, home, scorm })) });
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

export function exportCourse(id: string, { base = root, out = join(root, "dist/courses") } = {}): { path: string; bytes: number; files: number }[] {
  const { web, scorm } = coursePackages(id, base);
  mkdirSync(out, { recursive: true });
  return ([["web", web], ["scorm12", scorm]] as const).map(([kind, entries]) => {
    const path = join(out, `${id}-${kind}.zip`), data = zip([...entries]);
    writeFileSync(path, data);
    return { path, bytes: data.length, files: entries.length };
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    const id = process.argv[2];
    if (!id) throw new Error("Name the course to export: npm run course:export -- <course>");
    for (const { path, bytes, files } of exportCourse(id)) console.log(`${path}  ${(bytes / 1e6).toFixed(1)} MB, ${files} files`);
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  }
}
