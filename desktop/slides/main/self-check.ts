/**
 * The self-check, main side: what the disk shows after Slide Builder's check of itself. The page has written, kept and
 * published a small course with the program's own code (renderer/self-check.ts); this looks at what is there, from
 * outside the page. The command, its folder, the count of network use and the report are the ones Course Builder has
 * (main/self-check.ts).
 *
 * The zip files are read here with the check's own small reader (main/zip-read.ts), not with the code that wrote them.
 * Then the course file is opened as a person would open it, by the program's own code (course-file.ts), into a folder
 * of its own beside the program's data for this run. Nothing among the courses is changed.
 */
import { createHash } from "node:crypto";
import { basename, dirname, join, relative } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { COURSE_ENTRY, MEDIA_ENTRY } from "../../../lib/slides/course-file";
import { didNotPass, everyFile, nothingUnfinished, passed, published, read, sure, trainLinkFile, webCopy, type Places } from "../../main/self-check";
import { REMOVING } from "../../main/store";
import { zipFile, zipFiles } from "../../main/zip-read";
import type { PageResult, Step } from "../../shared/self-check";
import { addCourseFile } from "./course-file";
import { slideFolder, SLIDES } from "./slide-store";

/** The player's own code: without it the pages of a published course are only their first words. */
const PLAYER = "slide-player/app.js";
/** The folder the published course file is opened in, beside the program's own data for this run. */
const AGAIN = "course file opened again";

const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const others = (count: number) => `${count} other ${count === 1 ? "file" : "files"}`;
const named = (count: number) => count === 1 ? "1 file, with the SHA-256 it is named for" : `${count} files, each with the SHA-256 it is named for`;
const json = (bytes: Uint8Array): unknown => JSON.parse(Buffer.from(bytes).toString("utf8"));
type Kept = { id: string; title: string; folder: string; file: unknown; own: string[] };

/** The course the page wrote, as its folder keeps it, with the names of the files its author added. */
function keptIn(courses: string, page: PageResult): Kept {
  sure(page.course, "The page did not say which course it wrote.");
  const { id, title } = page.course, folder = join(courses, SLIDES, id), { file } = json(read(join(folder, "course.json"))) as { file?: unknown };
  return { id, title, folder, file, own: everyFile(join(folder, "files")).map(path => basename(path)).filter(name => !name.endsWith(".tmp")) };
}
/** That a package holds each of the course's own files, byte for byte, whatever it calls them. */
function holds(name: string, bytes: Uint8Array, names: string[], own: string[]) {
  const prints = new Set(names.map(one => sha256(zipFile(bytes, one)!)));
  for (const file of own) sure(prints.has(file.slice(0, 64)), `${name} does not hold ${file} as the course keeps it.`);
}
/** The course a course file holds. */
function courseIn(name: string, bytes: Uint8Array): unknown {
  const entry = zipFile(bytes, COURSE_ENTRY);
  sure(entry, `${name} holds no ${COURSE_ENTRY}.`);
  return json(entry);
}

export async function checkOnDisk(places: Places, page: PageResult): Promise<Step[]> {
  const steps: Step[] = [];
  const step = async (name: string, work: () => string | Promise<string>) => { try { steps.push(passed(name, await work())); } catch (error) { steps.push(didNotPass(name, error)); } };

  await step("The web copy is a zip file that holds index.html and the player", () => {
    const { name, bytes, names } = webCopy(places, page), { own } = keptIn(places.courses, page);
    sure(names.includes(PLAYER), `${name} holds no ${PLAYER}, so its pages would not work.`);
    holds(name, bytes, names, own);
    return `${name} (${bytes.length} bytes) holds index.html, the player, the course's own files (${own.length}, byte for byte) and ${others(names.length - own.length - 2)}.`;
  });

  await step("The TrainLink file (SCORM 1.2) holds imsmanifest.xml and the page it starts", () => {
    const { name, bytes, names, starts } = trainLinkFile(places, page), { own } = keptIn(places.courses, page);
    holds(name, bytes, names, own);
    return `${name} (${bytes.length} bytes) holds imsmanifest.xml, which starts ${starts}, that page, the course's own files (${own.length}, byte for byte) and ${others(names.length - own.length - 2)}.`;
  });

  await step("The course file holds the course and its files, each under the SHA-256 of its bytes", () => {
    const { name, bytes } = published(places, page, "course"), { own } = keptIn(places.courses, page);
    courseIn(name, bytes);
    const media = zipFiles(bytes).map(file => file.name).filter(one => one !== COURSE_ENTRY);
    for (const one of media) {
      const named = MEDIA_ENTRY.exec(one)?.[1];
      sure(named, `${name} holds ${one}, which is not part of a course.`);
      sure(sha256(zipFile(bytes, one)!) === named, `${one} in ${name} is not the file it is named for.`);
    }
    for (const file of own) sure(media.includes(`media/${file}`), `${name} does not hold ${file}, which is kept beside the course.`);
    return `${name} (${bytes.length} bytes) holds ${COURSE_ENTRY} and ${named(media.length)}.`;
  });

  await step("The course kept in the folder is the course that was published", () => {
    const { title, folder, file, own } = keptIn(places.courses, page), { name, bytes } = published(places, page, "course");
    const version = (json(read(join(folder, "published", "1.json"))) as { file?: unknown }).file;
    sure(file && isDeepStrictEqual(file, version), "The course in the courses folder and version 1 of it do not hold the same course.");
    sure(isDeepStrictEqual(version, courseIn(name, bytes)), `Version 1 of the course and ${name} do not hold the same course.`);
    for (const one of own) sure(sha256(read(join(folder, "files", one))) === one.slice(0, 64), `${one}, kept beside the course, is not the file it is named for.`);
    return `“${title}” in ${folder}, version 1 of it and ${name} hold the same course. Kept beside it: ${named(own.length)}.`;
  });

  await step("The course file opens again as the same course", async () => {
    const { path, name } = published(places, page, "course"), course = keptIn(places.courses, page);
    const root = join(places.data, AGAIN), opened = await addCourseFile(path, slideFolder(root));
    sure(opened.opened, `${name} did not open. ${opened.opened ? "" : opened.problem}`);
    const again = keptIn(root, { steps: [], course: opened.course });
    sure(again.id === course.id && isDeepStrictEqual(again.file, course.file) && isDeepStrictEqual([...again.own].sort(), [...course.own].sort()), `${name} did not open as the course that is kept.`);
    return `${name} opened as “${again.title}” in ${root}: the same course, with the same ${again.own.length === 1 ? "file" : `${again.own.length} files`}.`;
  });

  await step("Nothing was left half-written", () => {
    // A course carries this mark until all of its files are there, and while it is being removed.
    const marked = everyFile(join(places.courses, SLIDES)).filter(path => basename(path) === REMOVING).map(path => relative(places.courses, dirname(path)));
    sure(marked.length === 0, `A course was left part-way through being written or removed: ${marked.join(", ")}.`);
    return nothingUnfinished(places);
  });
  return steps;
}
