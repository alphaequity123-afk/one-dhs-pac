/**
 * Pack a slide course for a computer that has none of the website's files: one course file with every picture,
 * recording, captions file and document of the course inside it.
 * Usage: npm run course:pack -- <course>.slides.json <public folder> <name>.slide-course.zip
 *
 * A course written for the website names each file by its path there, such as "/photos/team.webp". Each one is read
 * from the public folder and goes into the course file as the course's own, named by what it holds
 * ("bucket:<sha256>.<ending>"), with the size it has. The player's own files (SLIDE_KIT) stay the paths they are:
 * every copy of the application has them. Nothing else in the course changes, no word and no slide number. The course
 * file is opened again before it is kept. See docs/SLIDE-COURSE-FILE.md.
 */
import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { courseFileName, ENDINGS, ownFileProblem, sha256, tidy, type Ending } from "../../lib/slides/course-file.ts";
import { readMediaFile } from "../../lib/slides/media-files.ts";
import { openCourseFile } from "../../lib/slides/open-course-file.ts";
import { courseFile, PUBLISH_WORDS } from "../../lib/slides/publish.ts";
import type { MediaItem } from "../../lib/slides/schema.ts";
import { NODE_ZIP, readSlideSource } from "./export.ts";
import { NODE_UNZIP } from "./package/node-tools.ts";
import { ending, SLIDE_KIT } from "./package/slides.ts";
import { fromBytes, sizeWords } from "./package/unzip.ts";
import type { AsyncZipTools } from "./package/zip.ts";

/** The player's own files, which every copy of the application has: a course goes on naming these by their paths. */
const KIT: ReadonlySet<string> = new Set(Object.values(SLIDE_KIT));
/** Node's own compression, as the writer takes it. */
const ZIP: AsyncZipTools = { ...NODE_ZIP, deflate: async data => NODE_ZIP.deflate(data) };

/** Stops with every reason, each a sentence, one to a line. */
function stop(reasons: Iterable<string>): never {
  throw new Error([PUBLISH_WORDS.leftOut, ...reasons].join("\n  "));
}

/** A website file as the course's own file: its name ("bucket:<sha256>.<ending>") and its size. Or why it cannot be one, in a sentence. */
async function ownFile(item: MediaItem, site: string): Promise<{ src: string; bytes: number } | string> {
  const src = item.src!, show = `"${tidy(src, 120)}"`, path = join(site, src);
  // Where the file really is: the reader below stops at "..", but it follows a link wherever the link leads.
  if (!(existsSync(path) ? realpathSync(path) : path).startsWith(site + sep)) return `${show} leads outside the public folder.`;
  const named = ending(src).slice(1).replace(/^jpeg$/, "jpg") as Ending;
  if (!ENDINGS.includes(named)) return `${PUBLISH_WORDS.unfit(1)} ${show}.`;
  const data = await readMediaFile(item, { publicFolder: site });
  if (!data) return `${show} is not in the public folder.`;
  return ownFileProblem(show, named, data, [item])?.words ?? { src: `bucket:${await sha256(data)}.${named}`, bytes: data.length };
}

/** The course file, and what was found in it when it was opened again: its slides, and the files beside the course. */
export type Packed = { path: string; bytes: number; slides: number; files: number };

/**
 * Writes the course at `source` to `out` as a course file, with the website's files it names read from `publicFolder`,
 * and says what is in it. Throws, with a sentence for each reason, when a file is outside the public folder, is not
 * there or is not what its ending says, or when the course file does not open again. What was at `out` is then as it was.
 */
export async function packCourse(source: string, publicFolder: string, out: string): Promise<Packed> {
  const { file } = await readSlideSource(source);
  const path = resolve(out);
  if (!path.endsWith(".slide-course.zip")) throw new Error(`Give the course file a name that ends in .slide-course.zip, such as ${courseFileName(file.course)}.`);
  if (!existsSync(publicFolder)) throw new Error(`There is no folder at ${publicFolder}.`);
  const site = realpathSync(publicFolder);
  /** Where each file was, by the name the course file gives it. */
  const from = new Map<string, string>();
  const media: MediaItem[] = [], problems = new Set<string>();
  for (const item of file.course.media) {
    if (!item.src?.startsWith("/") || KIT.has(item.src)) {
      media.push(item);
      continue;
    }
    const own = await ownFile(item, site);
    if (typeof own === "string") problems.add(own);
    else {
      from.set(own.src, item.src);
      media.push({ ...item, ...own });
    }
  }
  if (problems.size) stop(problems);
  const made = await courseFile({
    file: { ...file, course: { ...file.course, media } },
    read: item => readMediaFile({ src: from.get(item.src!) }, { publicFolder: site }),
    zip: ZIP, applicationFiles: KIT,
  });
  if (!made.ok) stop(made.problems);
  // Written under another name and opened from there, so only a course file that opens is ever put at `out`.
  const part = `${path}.part`;
  mkdirSync(dirname(path), { recursive: true });
  try {
    await writeFile(part, made.file.data());
    const opened = await openCourseFile(fromBytes(readFileSync(part)), NODE_UNZIP, { applicationFiles: KIT });
    if (!opened.ok) stop([opened.problem, ...opened.details]);
    renameSync(part, path);
    return { path, bytes: statSync(path).size, slides: opened.file.course.sections.flatMap(section => section.slides).length, files: opened.media.length };
  } finally {
    rmSync(part, { force: true });
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    const [source, publicFolder, out, ...more] = process.argv.slice(2);
    if (!out || more.length) throw new Error("Give the course, the public folder its files are in and the course file to write: npm run course:pack -- <course>.slides.json <public folder> <name>.slide-course.zip");
    const { path, bytes, slides, files } = await packCourse(source, publicFolder, out);
    console.log(`${path}  ${sizeWords(bytes)}`);
    console.log(`Opened again and checked: ${slides} ${slides === 1 ? "slide" : "slides"}, ${files} ${files === 1 ? "file" : "files"}.`);
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  }
}
