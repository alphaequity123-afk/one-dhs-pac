/**
 * What Slide Builder's tests of course files and of publishing share: a course with a file of each kind its author
 * added to it, the course file it travels in, the program's own files as an installed copy has them, and what the
 * website's packager makes of a version, to compare with.
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { crc32, deflateRawSync } from "node:zlib";
import { expect } from "vitest";
import { COURSE_ENTRY } from "@/lib/slides/course-file";
import { fileText, toFile } from "@/lib/slides/draft";
import { courseFile } from "@/lib/slides/publish";
import type { MediaItem, SlideCourse, SlideCourseFile } from "@/lib/slides/schema";
import { mediaWithFiles, SLIDE_KIT, slidePackages } from "@/scripts/courses/package/slides";
import { zip } from "@/scripts/courses/package/zip";
import { slideKitFiles } from "@/scripts/slides/page";
import { cleanCourse } from "@/tests/fixtures/slides/check-courses";
import { rawZip, words, type RawEntry } from "@/tests/zip-raw";

export const sha = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
export const png = (width: number, height: number) => { const bytes = Buffer.alloc(64, 7); bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]); bytes.writeUInt32BE(width, 16); bytes.writeUInt32BE(height, 20); return new Uint8Array(bytes); };

/** What the author of the course below added to it: a picture, a recording, a captions file and a document. */
export const ADDED = {
  png: { bytes: png(640, 480), type: "image/png", is: { kind: "picture", width: 640, height: 480 } },
  mp3: { bytes: new Uint8Array(readFileSync(new URL("../../../public/audio/organizational-culture/c1.mp3", import.meta.url))), type: "audio/mpeg", is: { kind: "audio", seconds: expect.closeTo(10.4, 0) } },
  vtt: { bytes: words("WEBVTT\n\n00:00.000 --> 00:10.416\nChoose a time that works for the people\nwho most need to be there.\n"), type: "text/vtt", is: { kind: "captions" } },
  pdf: { bytes: words("%PDF-1.4\n% a planning sheet\n"), type: "application/pdf", is: { kind: "document", title: "Planning sheet" } },
} as const;
export const nameOf = (ending: keyof typeof ADDED) => `${sha(ADDED[ending].bytes)}.${ending}`;
export const NAMES = (["mp3", "png", "vtt", "pdf"] as const).map(nameOf);

/** A course that names only its author's own files, with nothing that stops it being published. */
export function authored(change: (course: SlideCourse) => void = () => undefined): SlideCourse {
  const course = cleanCourse(), at = (id: string) => course.media.find(item => item.id === id)!;
  const own = (item: MediaItem, ending: keyof typeof ADDED) => Object.assign(item, { src: `bucket:${nameOf(ending)}`, type: ADDED[ending].type, bytes: ADDED[ending].bytes.length });
  own(at("mpicture01"), "png");
  own(at("maudio0001"), "mp3");
  delete own(at("mcaption02"), "vtt").cues;
  course.media.push(own({ id: "mowndoc001", kind: "document", type: "", bytes: 0, title: "Planning sheet" }, "pdf"));
  course.downloads.push({ id: "download01", title: "Planning sheet", media: "mowndoc001" });
  change(course);
  return course;
}
export const held = new Map(Object.entries(ADDED).map(([ending, file]) => [`bucket:${nameOf(ending as keyof typeof ADDED)}`, file.bytes as Uint8Array]));
/** The course file Publish writes for a course. */
export async function written(course: SlideCourse): Promise<Uint8Array> {
  const made = await courseFile({ file: toFile(course), read: async item => held.get(item.src!), applicationFiles: Object.values(SLIDE_KIT), zip: { deflate: async data => deflateRawSync(data, { level: 9 }), crc32: data => crc32(data) } });
  if (!made.ok) throw new Error(made.problems.join("\n"));
  const parts: Uint8Array[] = [];
  for await (const part of made.file.data()) parts.push(part.slice());
  return new Uint8Array(Buffer.concat(parts));
}
/** A course file made by hand, to be wrong in one way. */
export const byHand = (course: SlideCourse | string, media: RawEntry[] = NAMES.map(name => ({ name: `media/${name}`, data: held.get(`bucket:${name}`)! }))) => rawZip([{ name: COURSE_ENTRY, data: words(typeof course === "string" ? course : fileText(course)), method: 8 }, ...media]);
export const put = (at: string, name: string, bytes: Uint8Array | string) => { writeFileSync(join(at, name), bytes); return join(at, name); };

const kit = slideKitFiles();
/** Puts the program's own files a published course holds into a folder, each where an installed copy has it. */
export function programFiles(folder: string): string {
  for (const [name, address] of Object.entries(SLIDE_KIT)) {
    mkdirSync(dirname(join(folder, address)), { recursive: true });
    writeFileSync(join(folder, address), kit[name as keyof typeof kit]);
  }
  return folder;
}
/** The web copy and the TrainLink file the website makes of a version it kept (lib/slides/server/packages.ts), from the version's text. */
export function website(text: string, files: ReadonlyMap<string, Uint8Array> = held): { web: Uint8Array; scorm: Uint8Array } {
  const file = JSON.parse(text) as SlideCourseFile, tools = { deflate: (data: Uint8Array) => deflateRawSync(data, { level: 9 }), crc32: (data: Uint8Array) => crc32(data) };
  const made = slidePackages({ file, media: new Map(mediaWithFiles(file.course).map(item => [item.id, files.get(item.src!)!])), kit });
  return { web: zip(made.web, tools), scorm: zip(made.scorm, tools) };
}
