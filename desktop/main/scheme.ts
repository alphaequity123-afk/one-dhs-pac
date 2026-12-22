/**
 * The application's own address: course-builder://app/. Every page, script, style, photograph and recording the
 * builder shows is read from the application's own folder of files through this one handler, never from the
 * network and never by a file: address. The scheme is registered as standard and secure, so the page has an origin of
 * its own and the browser features that need a secure page work (crypto.subtle, blob: addresses, CompressionStream).
 *
 *   course-builder://app/...                    a file of the application (the payload the build makes)
 *   course-builder://app/kept/<course>/<name>   a file an author added to a course, from the courses folder
 *   course-builder://app/chosen/<token>         a course file the person just chose in the system's Open window, once
 *
 * An address is checked before anything is opened: it must be exactly this scheme and host, name no parent folder in
 * any spelling, and, once resolved, still lie inside the folder it is served from.
 */
import { createReadStream } from "node:fs";
import { realpath, stat } from "node:fs/promises";
import { extname, isAbsolute, relative, resolve, sep } from "node:path";
import { Readable } from "node:stream";
import { COURSE_ID } from "./names";

export const SCHEME = "course-builder";
export const ORIGIN = `${SCHEME}://app`;

/** What the builder's page may load: its own files only. No inline script, no address outside the application. */
export const PAGE_POLICY = "default-src 'none'; script-src 'self'; style-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; font-src 'self'; connect-src 'self' blob:; frame-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'; worker-src 'none'";
/**
 * The preview is the course player's own page, which is written with scripts and handlers inside the page (the same
 * page the websites and the packages use), so it alone allows them. It still loads nothing from outside the application.
 */
export const PREVIEW_POLICY = "default-src 'self'; script-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'";
export const policyFor = (file: string) => file === "preview.html" ? PREVIEW_POLICY : PAGE_POLICY;

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".webp": "image/webp", ".avif": "image/avif", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".ico": "image/x-icon",
  ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".mp4": "video/mp4", ".vtt": "text/vtt; charset=utf-8", ".woff2": "font/woff2",
  ".pdf": "application/pdf", ".txt": "text/plain; charset=utf-8", ".xml": "text/xml; charset=utf-8", ".xsd": "text/xml; charset=utf-8",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ".doc": "application/msword",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};
export const typeOf = (name: string) => TYPES[extname(name).toLowerCase()] ?? "application/octet-stream";

export type Located =
  | { status: 400 | 404 | 405 }
  | { kind: "app"; file: string }
  | { kind: "kept"; course: string; file: string }
  | { kind: "chosen"; token: string };

const OWN_NAME = /^[a-z0-9][a-z0-9-]{0,79}\.[a-z0-9]{2,4}$/;
const PART = /^[^<>:"/\\|?*\u0000-\u001f\u007f]+$/;

/** What an address asks for, or why it is refused. Nothing on the disk is touched here. */
export function locate(address: string, method = "GET"): Located {
  if (method !== "GET" && method !== "HEAD") return { status: 405 };
  let url: URL;
  try { url = new URL(address); } catch { return { status: 400 }; }
  if (url.protocol !== `${SCHEME}:` || url.hostname !== "app" || url.port || url.username || url.password) return { status: 404 };
  // The address as it was written: a slash, a backslash, a dot, an empty byte or a percent sign spelled in percent
  // signs is refused outright, so nothing can be hidden from this check by spelling it twice over.
  if (/%2f|%5c|%2e|%00|%25|\\/i.test(url.pathname)) return { status: 400 };
  let path: string;
  try { path = decodeURIComponent(url.pathname); } catch { return { status: 400 }; }
  const parts = path.split("/").slice(1);
  if (parts.length === 1 && parts[0] === "") return { kind: "app", file: "index.html" };
  if (parts.some(part => !part || part === "." || part === ".." || part.startsWith(".") || /[. ]$/.test(part) || !PART.test(part))) return { status: 400 };
  if (parts[0] === "kept") return parts.length === 3 && COURSE_ID.test(parts[1]) && OWN_NAME.test(parts[2]) ? { kind: "kept", course: parts[1], file: parts[2] } : { status: 404 };
  if (parts[0] === "chosen") return parts.length === 2 && /^[a-f0-9]{32}$/.test(parts[1]) ? { kind: "chosen", token: parts[1] } : { status: 404 };
  return { kind: "app", file: parts.join("/") };
}

/** `file` inside `root`, or nothing when it resolves anywhere else, also by way of a link. */
export async function within(root: string, file: string): Promise<string | undefined> {
  const full = resolve(root, file), from = relative(root, full);
  if (!from || from.startsWith("..") || isAbsolute(from)) return undefined;
  try {
    const [realRoot, real] = await Promise.all([realpath(root), realpath(full)]);
    return real.startsWith(realRoot.endsWith(sep) ? realRoot : realRoot + sep) ? real : undefined;
  } catch { return undefined; }
}

const plain = (status: number, words: string) => new Response(words, { status, headers: { "content-type": "text/plain; charset=utf-8", "content-security-policy": "default-src 'none'", "x-content-type-options": "nosniff" } });

/** A file as a response, whole or the part a recording's player asks for. */
export async function fileResponse(path: string, request: { method: string; headers: Headers }, name = path, policy = PAGE_POLICY): Promise<Response> {
  let size: number;
  try { const found = await stat(path); if (!found.isFile()) return plain(404, "Not found."); size = found.size; } catch { return plain(404, "Not found."); }
  const headers: Record<string, string> = { "content-type": typeOf(name), "accept-ranges": "bytes", "x-content-type-options": "nosniff", "cache-control": "no-cache", "content-security-policy": policy };
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");
  let from = 0, to = size - 1, status = 200;
  if (range && (range[1] || range[2])) {
    from = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    to = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (from > to || from >= size) return new Response(null, { status: 416, headers: { ...headers, "content-range": `bytes */${size}` } });
    status = 206; headers["content-range"] = `bytes ${from}-${to}/${size}`;
  }
  headers["content-length"] = String(size ? to - from + 1 : 0);
  if (request.method === "HEAD" || !size) return new Response(null, { status, headers });
  return new Response(Readable.toWeb(createReadStream(path, { start: from, end: to })) as ReadableStream, { status, headers });
}

export type Places = {
  /** The folder of the application's own files. */
  app: string;
  /** Where a file an author added is, when the course and the name are ones the courses folder can hold. */
  kept(course: string, file: string): string | undefined;
  /** The course file a token stands for, handed over once. */
  chosen(token: string): { path: string; name: string } | undefined;
};

/** Answers one request to the application's address. */
export async function respond(request: { url: string; method: string; headers: Headers }, places: Places): Promise<Response> {
  const located = locate(request.url, request.method);
  if ("status" in located) return plain(located.status, located.status === 405 ? "Only reading is allowed." : "Not found.");
  if (located.kind === "kept") {
    const path = places.kept(located.course, located.file);
    return path ? fileResponse(path, request, located.file) : plain(404, "Not found.");
  }
  if (located.kind === "chosen") {
    const file = places.chosen(located.token);
    return file ? fileResponse(file.path, request, "course.json") : plain(404, "Not found.");
  }
  const path = await within(places.app, located.file);
  return path ? fileResponse(path, request, located.file, policyFor(located.file)) : plain(404, "Not found.");
}
