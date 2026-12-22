import "server-only";
import { createHash } from "node:crypto";
import { bucketConfig, presignGet, signedRequest, type BucketConfig } from "@/lib/media/bucket";
import { audioSeconds, checkUpload, keptForm, pictureSize } from "@/lib/slides/file-types";
import type { MediaItem } from "@/lib/slides/schema";
import { recordMedia } from "./store";

/**
 * Uploaded files for slide courses: checked by their first bytes, stored once in the media bucket under
 * platform/<sha256>.<ext>, and recorded in platform_media. A course names such a file "bucket:<sha256>.<ext>".
 */
export const PREFIX = "platform/";
export const BUCKET_NAME = /^([a-f0-9]{64})\.([a-z0-9]{2,5})$/;

export const uploadsConfigured = (env: NodeJS.ProcessEnv = process.env) => bucketConfig(env) !== null;

export type Stored = { ok: true; item: Omit<MediaItem, "id"> } | { ok: false; status: number; reason: "empty" | "type" | "name" | "size" | "store"; found?: string; kind?: string };

async function exists(config: BucketConfig, key: string, send: typeof fetch): Promise<boolean> {
  const request = signedRequest(config, "HEAD", key);
  const response = await send(request.url, { method: "HEAD", headers: request.headers });
  return response.ok;
}

/** Checks, stores and records one upload. */
export async function storeUpload(name: string, bytes: Uint8Array, send: typeof fetch = fetch, env: NodeJS.ProcessEnv = process.env): Promise<Stored> {
  const config = bucketConfig(env);
  if (!config) return { ok: false, status: 503, reason: "store" };
  const checked = checkUpload(name, bytes);
  if (!checked.ok) return { ok: false, status: checked.reason === "size" ? 413 : 415, reason: checked.reason, found: checked.found, kind: checked.kind };
  const file = checked.file;
  const kept = keptForm(file, bytes);
  const sha256 = createHash("sha256").update(kept.data).digest("hex");
  const key = `${PREFIX}${sha256}.${kept.ext}`;
  try {
    if (!(await exists(config, key, send))) {
      const request = signedRequest(config, "PUT", key, { "content-type": kept.type });
      const response = await send(request.url, { method: "PUT", headers: request.headers, body: kept.data as unknown as BodyInit });
      if (!response.ok) return { ok: false, status: 502, reason: "store" };
    }
  } catch {
    return { ok: false, status: 502, reason: "store" };
  }
  const size = file.kind === "picture" ? pictureSize(kept.data, kept.type) : null;
  const seconds = file.kind === "audio" ? audioSeconds(kept.data, kept.type) : null;
  const row = await recordMedia({ sha256, kind: file.kind, type: kept.type, bytes: kept.data.length, width: size?.width ?? null, height: size?.height ?? null, seconds, name: name.slice(0, 200) || file.ext });
  const item: Omit<MediaItem, "id"> = { kind: file.kind, src: `bucket:${sha256}.${kept.ext}`, type: kept.type, bytes: kept.data.length };
  if (size) Object.assign(item, size);
  if (seconds) item.seconds = seconds;
  if (row?.alt) item.alt = row.alt;
  // The name the owner knows the file by: a document's title, or the uploaded file's name.
  item.title = file.kind === "document" ? name.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").trim().slice(0, 120) || "Document" : name.trim().slice(0, 120) || file.ext;
  return { ok: true, item };
}

/** A short-lived link to an uploaded file, for the owner's own editor. */
export function uploadLink(file: string, env: NodeJS.ProcessEnv = process.env): string | null {
  const config = bucketConfig(env);
  if (!config || !BUCKET_NAME.test(file)) return null;
  return presignGet(config, PREFIX + file, 900);
}
