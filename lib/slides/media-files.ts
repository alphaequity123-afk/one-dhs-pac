/**
 * Where a slide course's files are read from when it is packaged: a folder named on the command line (--media), the
 * site's own files in public/, or the media bucket, where an upload is kept as platform/<sha256>.<ext> and the course
 * names it "bucket:<sha256>.<ext>". A file read from the bucket is checked against its name, so a package never holds
 * a file other than the one the course names.
 *
 * Used by the command line (scripts/courses/export.ts) and by the application's downloads, so both read the same
 * files. Imports here are relative, so Node can load this file as it is.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { signedRequest, type BucketConfig } from "../media/bucket.ts";
import type { MediaItem, SlideCourse } from "./schema.ts";

/** The bucket keeps uploads under this prefix (lib/slides/server/uploads.ts). */
export const BUCKET_PREFIX = "platform/";
/** "bucket:<sha256>.<ext>": the name of an upload. */
export const BUCKET_SRC = /^bucket:([a-f0-9]{64})\.([a-z0-9]{2,5})$/;

export type MediaSources = {
  /** Folders to look in first, in order: a file is found at <folder>/<address> or, for an upload, <folder>/<sha256>.<ext>. */
  folders?: string[];
  /** The site's own files: public/. */
  publicFolder: string;
  /** The media bucket, when it is set up. */
  bucket?: BucketConfig | null;
  send?: typeof fetch;
};

export type FoundMedia = { media: Map<string, Uint8Array>; missing: string[] };

/** A file under a folder, never outside it. */
function inside(folder: string, address: string): string | null {
  const base = resolve(/*turbopackIgnore: true*/ folder);
  const path = resolve(/*turbopackIgnore: true*/ base, `.${address.startsWith("/") ? address : `/${address}`}`);
  if (!path.startsWith(base + sep)) return null;
  return existsSync(/*turbopackIgnore: true*/ path) && statSync(/*turbopackIgnore: true*/ path).isFile() ? path : null;
}

const sha256 = (data: Uint8Array) => createHash("sha256").update(data).digest("hex");

/** One file's bytes, or undefined when it is in none of the places. */
export async function readMediaFile(item: Pick<MediaItem, "src">, { folders = [], publicFolder, bucket, send = fetch }: MediaSources): Promise<Uint8Array | undefined> {
  const src = item.src;
  if (!src) return undefined;
  const upload = BUCKET_SRC.exec(src);
  if (upload) {
    const name = `${upload[1]}.${upload[2]}`;
    for (const folder of folders) {
      const path = inside(folder, name);
      if (path) {
        const data = new Uint8Array(readFileSync(/*turbopackIgnore: true*/ path));
        if (sha256(data) === upload[1]) return data;
      }
    }
    if (!bucket) return undefined;
    const request = signedRequest(bucket, "GET", BUCKET_PREFIX + name);
    const response = await send(request.url, { headers: request.headers });
    if (!response.ok) return undefined;
    const data = new Uint8Array(await response.arrayBuffer());
    return sha256(data) === upload[1] ? data : undefined;
  }
  if (!src.startsWith("/") || src.startsWith("//") || src.includes("..")) return undefined;
  for (const folder of [...folders, publicFolder]) {
    const path = inside(folder, src);
    if (path) return new Uint8Array(readFileSync(/*turbopackIgnore: true*/ path));
  }
  return undefined;
}

/** Every file the course names, by media id, and the addresses of those that were not found. */
export async function readCourseMedia(course: SlideCourse, sources: MediaSources): Promise<FoundMedia> {
  const media = new Map<string, Uint8Array>();
  const missing: string[] = [];
  for (const item of course.media) {
    if (!item.src) continue;
    const data = await readMediaFile(item, sources);
    if (data) media.set(item.id, data);
    else missing.push(item.src);
  }
  return { media, missing };
}

/** The site's files folder, from a base folder: <base>/public. */
export const publicFolderOf = (base: string) => join(/*turbopackIgnore: true*/ base, "public");
