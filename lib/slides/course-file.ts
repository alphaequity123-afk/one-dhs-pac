/**
 * The slide course file: one zip that holds a whole slide course, so it can be kept, sent and opened again on another
 * computer. Its name ends ".slide-course.zip". Inside it:
 *
 * - course.slides.json, the course in the slide course format (docs/SLIDE-FORMAT.md), written by `fileText`;
 * - media/<sha256>.<ending>, one entry for each file the author added, named by the SHA-256 of its bytes. The course
 *   names the same file "bucket:<sha256>.<ending>". Each is kept as it is, not packed, whatever its kind.
 *
 * Files the application already has (a "/path" in the course) are not in it: every copy of the application has them.
 * Unzipped, it is what the command line takes: `npm run course:export -- course.slides.json --media media`.
 *
 * This file writes one and names its parts. Opening one that came from someone else is lib/slides/open-course-file.ts,
 * which refuses by default. Nothing here needs Node, a server or a database.
 *
 * Imports here are relative, so scripts can load this file with Node as it is.
 */
import { fileText } from "./draft.ts";
import type { MediaItem, SlideCourse, SlideCourseFile } from "./schema.ts";
import type { ZipSource } from "../../scripts/courses/package/zip.ts";

/** The course, inside a course file. */
export const COURSE_ENTRY = "course.slides.json";
/** The endings a file in a course file can have: the forms the Slide builder keeps an added file in. No video yet. */
export const ENDINGS = ["webp", "jpg", "png", "avif", "mp3", "m4a", "vtt", "pdf", "docx", "xlsx", "pptx"] as const;
export type Ending = typeof ENDINGS[number];
/** An added file, as a course names it: "bucket:<sha256>.<ending>". */
export const OWN_FILE = /^bucket:([a-f0-9]{64})\.([a-z0-9]{2,5})$/;
/** An added file, as a course file holds it: "media/<sha256>.<ending>". */
export const MEDIA_ENTRY = new RegExp(`^media/([a-f0-9]{64})\\.(${ENDINGS.join("|")})$`);

/** A course file's name: "<short name>.slide-course.zip". */
export const courseFileName = (course: Pick<SlideCourse, "slug">) => `${course.slug}.slide-course.zip`;

/** One file the author added: how the course names it, its name in the media folder, and the first media item that names it. */
export type OwnFile = { src: string; name: string; sha256: string; ending: string; item: MediaItem };

/**
 * The files the author added to a course, each once, in the order the course first names them. `unfit` are added
 * files of a kind a course file cannot hold yet, by the names the course gives them.
 */
export function ownFiles(course: Pick<SlideCourse, "media">): { files: OwnFile[]; unfit: string[] } {
  const files: OwnFile[] = [], unfit: string[] = [], seen = new Set<string>();
  for (const item of course.media) {
    const own = OWN_FILE.exec(item.src ?? "");
    if (!own || seen.has(item.src!)) continue;
    seen.add(item.src!);
    if ((ENDINGS as readonly string[]).includes(own[2])) files.push({ src: item.src!, name: `${own[1]}.${own[2]}`, sha256: own[1], ending: own[2], item });
    else unfit.push(item.src!);
  }
  return { files, unfit };
}

/** The SHA-256 of some bytes, as 64 small hexadecimal characters: the name an added file is kept under. */
export async function sha256(data: Uint8Array): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error("This place cannot check a file against its name: it has no SHA-256.");
  return [...new Uint8Array(await subtle.digest("SHA-256", data as Uint8Array<ArrayBuffer>))].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * What a course file holds, in the order it is zipped: the course, then each added file. Hand it to `zipStream`
 * (scripts/courses/package/zip.ts): `read` is asked for one file's bytes when the writer reaches it, so one file is
 * held at a time. The course is packed; the added files are kept as they are.
 *
 * `read` must give the file the course names. This does not check it: `courseFile` in lib/slides/publish.ts does.
 * `text` is the course's text when it has already been made (a published version is kept as text first).
 */
export function courseFileSources(file: SlideCourseFile, read: (own: OwnFile) => Uint8Array | Promise<Uint8Array>, text: string = fileText(file.course)): ZipSource[] {
  return [
    { name: COURSE_ENTRY, data: new TextEncoder().encode(text), stored: false },
    ...ownFiles(file.course).files.map((own): ZipSource => ({ name: `media/${own.name}`, data: () => read(own), stored: true })),
  ];
}
