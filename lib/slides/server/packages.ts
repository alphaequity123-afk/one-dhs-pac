import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { crc32, deflateRawSync } from "node:zlib";
import { bucketConfig } from "@/lib/media/bucket";
import { readCourseMedia, type MediaSources } from "@/lib/slides/media-files";
import { openSlideFile } from "@/lib/slides/migrate";
import type { SlideCourseFile } from "@/lib/slides/schema";
import type { CourseSite } from "@/scripts/courses/package/page";
import { packageNames, SLIDE_KIT, slidePackages, type SlideKit, type SlideKitName } from "@/scripts/courses/package/slides";
import { zip, type ZipTools } from "@/scripts/courses/package/zip";
import { DSD_PUBLIC_ADDRESS } from "@/lib/site-origins";

/**
 * The web copy and the SCORM 1.2 package of a published version, made in the application with the course engine's
 * slide packager (scripts/courses/package/slides.ts), the same one `npm run course:export` uses. A version never
 * changes, and the packager writes the same bytes for the same course, so the same version downloaded twice gives the
 * same files.
 */

/** One DSD's words and public address: what a package says when its course names no application. */
export const SITE: CourseSite = { name: "One DSD", organization: "Disability Services Division", address: DSD_PUBLIC_ADDRESS };

const TOOLS: ZipTools = { deflate: data => deflateRawSync(data, { level: 9 }), crc32: data => crc32(data) };

const publicFolder = () => join(/*turbopackIgnore: true*/ process.cwd(), "public");

/** Where a course's files are read from: the site's own files, then the media bucket. */
export const mediaSources = (): MediaSources => ({ publicFolder: publicFolder(), bucket: bucketConfig(process.env) ?? undefined });

/** The player and the fixed files every slide package holds, as the application serves them. */
export async function kitFiles(): Promise<SlideKit> {
  const entries = await Promise.all(Object.entries(SLIDE_KIT).map(async ([name, address]) => {
    const data = await readFile(join(/*turbopackIgnore: true*/ publicFolder(), address));
    return [name as SlideKitName, new Uint8Array(data.buffer, data.byteOffset, data.byteLength)] as const;
  }));
  return Object.fromEntries(entries) as SlideKit;
}

/** Reads a stored version as a course file; null when it no longer fits the format. */
export function versionFile(document: unknown): SlideCourseFile | null {
  const opened = openSlideFile(document);
  return opened.ok ? opened.file : null;
}

export type Built = { ok: true; data: Uint8Array; name: string } | { ok: false; missing: string[] };

/** One package of a course file: "web" (the web copy) or "scorm" (SCORM 1.2). */
export async function buildPackage(file: SlideCourseFile, kind: "web" | "scorm", sources = mediaSources()): Promise<Built> {
  const found = await readCourseMedia(file.course, sources);
  if (found.missing.length) return { ok: false, missing: found.missing };
  // Whose course each package says it is comes from the course: the application it names, or One DSD (SITE).
  const made = slidePackages({ file, media: found.media, kit: await kitFiles() });
  return { ok: true, data: zip(made[kind], TOOLS), name: packageNames(file.course)[kind] };
}
