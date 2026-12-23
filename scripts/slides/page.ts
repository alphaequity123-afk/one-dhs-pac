/**
 * A slide course's player page and every file beside it, on this computer: the course engine's slide packager
 * (scripts/courses/package/slides.ts) with the player compiled from browser/, the fixed files from public/ and the
 * course's own files from public/ (or the slide fixtures' own files, for the tests). The web copy, the SCORM 1.2
 * package, the export command and the tests all start from here.
 *
 * Usage: node scripts/slides/page.ts <course.slides.json> <folder> [--scorm] [--stand-in]
 *   writes the page and its files into <folder>. With --stand-in (and --scorm), writes the SCORM stand-in learning
 *   system as <folder>/index.html and the package into <folder>/course/, as scripts/slides/check-player.mjs opens it.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { openSlideFile } from "../../lib/slides/migrate.ts";
import type { SlideCourseFile } from "../../lib/slides/schema.ts";
import { DSD_PUBLIC_ADDRESS } from "../../lib/site-origins.ts";
import { compileSource } from "../browser/build.mjs";
import type { CourseSite } from "../courses/package/page.ts";
import type { LearnerCourse } from "../../lib/slides/learner.ts";
import { learnerCopy, mediaWithFiles, SLIDE_KIT, slidePackages, type SlideKit, type ZipEntry } from "../courses/package/slides.ts";

export { courseData, packagedName, playerPage, PLAYER_SCRIPTS } from "../courses/package/slides.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");

/** Whose course it is when the course names no application: the words in the header and where its site addresses ("/learn") open. */
export const SITE: CourseSite = { name: "One DSD", organization: "Disability Services Division", address: DSD_PUBLIC_ADDRESS };

export type PageEntry = ZipEntry;

/** Where a "/..." file named by a course is on disk: public/, then the slide fixtures' own files (for the tests). */
export function findFile(src: string, base = root): string | null {
  if (!src.startsWith("/") || src.includes("..")) return null;
  for (const folder of ["public", "tests/fixtures/slides/files"]) {
    const path = join(base, folder, src);
    if (existsSync(path)) return path;
  }
  return null;
}

/** The learner's copy of a course as a package holds it: media at media/<id>.<ext>, captions files read into cues. */
export function packagedCourse(file: SlideCourseFile, base = root): LearnerCourse {
  return learnerCopy(file.course, item => {
    const path = item.src ? findFile(item.src, base) : null;
    return path ? new Uint8Array(readFileSync(path)) : undefined;
  });
}

/** The files every slide package holds: the player's scripts compiled from browser/, the rest from public/. */
export function slideKitFiles(base = root): SlideKit {
  return Object.fromEntries(Object.entries(SLIDE_KIT).map(([name, address]) => {
    const source = name.endsWith(".js") ? join("browser", name.replace(/\.js$/, ".ts")) : "";
    const data = source ? Buffer.from(compileSource(readFileSync(join(base, source), "utf8"), source)) : readFileSync(join(base, "public", address));
    return [name, new Uint8Array(data.buffer, data.byteOffset, data.byteLength)];
  })) as SlideKit;
}

/**
 * Every file of a web copy (`scorm: false`) or a SCORM 1.2 package, with the page at the top. With no `site`, the
 * header and address are those of the application the course names, or One DSD's (SITE) when it names none.
 */
export function playerEntries(file: SlideCourseFile, { scorm, base = root, site }: { scorm: boolean; base?: string; site?: CourseSite }): PageEntry[] {
  const media = new Map<string, Uint8Array>();
  for (const item of mediaWithFiles(file.course)) {
    const path = findFile(item.src!, base);
    if (path) media.set(item.id, new Uint8Array(readFileSync(path)));
  }
  const made = slidePackages({ file, media, kit: slideKitFiles(base), site });
  return scorm ? made.scorm : made.web;
}

/** Writes entries into a folder, replacing what was there. */
export function writeEntries(entries: PageEntry[], folder: string): void {
  rmSync(folder, { recursive: true, force: true });
  for (const { name, data } of entries) {
    mkdirSync(dirname(join(folder, name)), { recursive: true });
    writeFileSync(join(folder, name), data);
  }
}

/** Reads and checks a slide course file, stopping with every problem it has. */
export function readSlideFile(path: string): SlideCourseFile {
  let data: unknown;
  try {
    data = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new Error(`${path} is not valid JSON: ${(error as Error).message}`);
  }
  const opened = openSlideFile(data);
  if (!opened.ok) throw new Error(`${path} is not a slide course that fits the format:\n${opened.problems.map(problem => `  ${problem}`).join("\n")}`);
  return opened.file;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [source, folder] = process.argv.slice(2).filter(arg => !arg.startsWith("--"));
  if (!source || !folder) throw new Error("Usage: node scripts/slides/page.ts <course.slides.json> <folder> [--scorm] [--stand-in]");
  const scorm = process.argv.includes("--scorm");
  const entries = playerEntries(readSlideFile(source), { scorm });
  if (scorm && process.argv.includes("--stand-in")) {
    writeEntries(entries, join(folder, "course"));
    writeFileSync(join(folder, "index.html"), readFileSync(join(root, "scripts/courses/package/stand-in.html")));
  } else writeEntries(entries, folder);
  console.log(`${folder}: ${entries.length} files`);
}
