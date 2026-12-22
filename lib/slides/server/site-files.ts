import "server-only";
import { existsSync, openSync, readFileSync, readSync, closeSync, readdirSync, statSync } from "node:fs";
import { extname, join, normalize, sep } from "node:path";
import { audioSeconds, pictureSize, sniff, type MediaKind } from "@/lib/slides/file-types";
import type { MediaItem } from "@/lib/slides/schema";

/**
 * The pictures, recordings and documents the application already serves, offered when a file cannot be uploaded and
 * alongside uploads. Only these folders of public/ are offered, and only files of the kinds a slide course uses.
 */
const FOLDERS: { folder: string; keep?: RegExp }[] = [
  { folder: "images" },
  { folder: "equity-toolkit-player/photos", keep: /-1600\.webp$/ },
  { folder: "equity-toolkit-player/images" },
  { folder: "audio" },
  { folder: "equity-toolkit-player/audio" },
  { folder: "documents" },
  { folder: "downloads" },
];
const ENDINGS: Record<string, MediaKind> = {
  ".jpg": "picture", ".jpeg": "picture", ".png": "picture", ".webp": "picture", ".avif": "picture",
  ".mp3": "audio", ".m4a": "audio", ".vtt": "captions",
  ".pdf": "document", ".docx": "document", ".xlsx": "document", ".pptx": "document",
};

export type SiteFile = { src: string; kind: MediaKind; bytes: number };

const publicFolder = (root: string) => join(root, "public");

function walk(root: string, folder: string, keep: RegExp | undefined, found: SiteFile[]) {
  const where = join(publicFolder(root), folder);
  if (!existsSync(where)) return;
  for (const entry of readdirSync(where, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const relative = `${folder}/${entry.name}`;
    if (entry.isDirectory()) { walk(root, relative, keep, found); continue; }
    const kind = ENDINGS[extname(entry.name).toLowerCase()];
    if (!kind || (keep && !keep.test(entry.name))) continue;
    found.push({ src: `/${relative}`, kind, bytes: statSync(join(where, entry.name)).size });
  }
}

let kept: SiteFile[] | undefined;
/** Every file offered, read once: the files in public/ do not change while the application runs. */
export function siteFiles(root = process.cwd()): SiteFile[] {
  if (kept && root === process.cwd()) return kept;
  const found: SiteFile[] = [];
  for (const { folder, keep } of FOLDERS) walk(root, folder, keep, found);
  if (root === process.cwd()) kept = found;
  return found;
}

/** The first bytes of a file, enough to read what it is and a picture's size. */
function head(path: string, bytes = 256 * 1024): Uint8Array {
  const handle = openSync(path, "r");
  try {
    const buffer = new Uint8Array(bytes);
    const read = readSync(handle, buffer, 0, bytes, 0);
    return buffer.subarray(0, read);
  } finally {
    closeSync(handle);
  }
}

/** A media item for one of the offered files, with its size or length read from the file, or null when it is not offered. */
export function siteMediaItem(src: string, root = process.cwd()): Omit<MediaItem, "id"> | null {
  const offered = siteFiles(root).find(file => file.src === src);
  if (!offered) return null;
  const path = normalize(join(publicFolder(root), src));
  if (!path.startsWith(publicFolder(root) + sep) || !existsSync(path)) return null;
  const start = head(path);
  const found = sniff(start);
  if (!found || found.kind !== offered.kind) return null;
  const item: Omit<MediaItem, "id"> = { kind: found.kind, src, type: found.type, bytes: offered.bytes };
  if (found.kind === "picture") Object.assign(item, pictureSize(start, found.type) ?? {});
  if (found.kind === "audio") {
    const seconds = audioSeconds(new Uint8Array(readFileSync(path)), found.type);
    if (seconds) item.seconds = seconds;
  }
  if (found.kind === "document") item.title = src.split("/").pop()!.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ");
  return item;
}
