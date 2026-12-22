/**
 * Puts the finished web copy of the course "DHS Equity Analysis Toolkit" where One DSD serves it.
 * Usage: node scripts/courses/install-web-copy.ts <the finished web zip, or the folder it was unpacked into>
 *
 * The finished copy is the authoring tool's Web download after the finishing step gave it the DHS header and colours.
 * In the zip everything sits under one folder, content/. A folder may hold content/ or the course's files themselves.
 *
 * The whole copy is read and checked before anything is changed. Then public/equity-analysis-toolkit/ is replaced
 * completely, so no file of an earlier export stays behind, and data/courses/equity-analysis-toolkit-web-copy.json is
 * written: every file with its size and fingerprint. tests/toolkit-web-copy.test.ts fails when the folder and that list
 * disagree. Files are written byte for byte as they arrived; nothing in them is edited.
 * See docs/EQUITY-ANALYSIS-TOOLKIT-WEB-COPY.md.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { crc32, inflateRawSync } from "node:zlib";
import { COURSE_HASHED_FILE } from "../../lib/static-cache.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");

/** Where the copy is served from, and the list that records exactly what was installed. */
export const WEB_COPY_FOLDER = "public/equity-analysis-toolkit";
export const WEB_COPY_LIST = "data/courses/equity-analysis-toolkit-web-copy.json";
/** Where a new copy is written first. output/ is not kept by git and is on the same disk, so the last step is one rename. */
const INCOMING = "output/equity-analysis-toolkit-incoming";

/**
 * The kinds of file the copy holds today. Any other kind stops the install. Before adding one, find out why the export
 * has it, and give it a rule in lib/static-cache.ts if browsers should keep it.
 */
const ALLOWED = new Set(["html", "js", "css", "mp3", "jpg", "png", "webp", "docx", "pdf", "woff", "woff2", "ttf"]);
/** The hosting does not send a file over 30 MiB in one piece (tests/recording-playback.test.ts). */
const LARGEST = 30 * 1024 * 1024;
const MOST_FILES = 2000;
/** A file the authoring tool named after its contents; browsers keep these for a year (lib/static-cache.ts). */
const NAMED_AFTER_CONTENTS = new RegExp(`^${COURSE_HASHED_FILE}$`);

export type CourseFile = { path: string; data: Buffer };
export type ListedFile = { path: string; size: number; sha256: string };
export type WebCopyList = { course: string; folder: string; totals: { files: number; bytes: number }; files: ListedFile[] };

/** A path that can only name a file inside the folder it is written to, on any system. */
function safePath(path: string): boolean {
  return path.length <= 400 && path.split("/").every(part => part.length > 0 && part !== "." && part !== ".." && !/[\\:\u0000-\u001f\u007f]/.test(part));
}

/**
 * Every file in a zip, read from the list of files at its end. Node's own decompression is used: the application has
 * no zip package of its own (the ones in node_modules belong to the Word and Excel exporters).
 */
export function unzip(zip: Buffer): CourseFile[] {
  const unreadable = "The zip is damaged or made in a way this script does not read. Unpack it and give the folder instead.";
  let end = zip.length - 22;
  while (end >= 0 && !(zip.readUInt32LE(end) === 0x06054b50 && end + 22 + zip.readUInt16LE(end + 20) === zip.length)) end--;
  if (end < 0) throw new Error("This is not a zip file, or it was cut short.");
  const count = zip.readUInt16LE(end + 10);
  let at = zip.readUInt32LE(end + 16);
  if (count === 0xffff || at === 0xffffffff) throw new Error(unreadable);
  const files: CourseFile[] = [];
  for (let entry = 0; entry < count; entry++) {
    if (at + 46 > zip.length || zip.readUInt32LE(at) !== 0x02014b50) throw new Error(unreadable);
    const flags = zip.readUInt16LE(at + 8), method = zip.readUInt16LE(at + 10), checksum = zip.readUInt32LE(at + 16);
    const packed = zip.readUInt32LE(at + 20), size = zip.readUInt32LE(at + 24), nameLength = zip.readUInt16LE(at + 28);
    const kind = (zip.readUInt32LE(at + 38) >>> 16) & 0o170000, local = zip.readUInt32LE(at + 42);
    const path = zip.toString("utf8", at + 46, at + 46 + nameLength);
    at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
    // Zips made on Unix record what each entry is. Only ordinary files and folders are accepted.
    if (kind === 0o120000) throw new Error(`"${path}" is a link. A course copy holds ordinary files only.`);
    if (kind !== 0 && kind !== 0o100000 && kind !== 0o040000) throw new Error(`"${path}" is not an ordinary file.`);
    if (path.endsWith("/") && size === 0) continue;
    if (!safePath(path)) throw new Error(`"${path}" is not a plain path inside the copy. Nothing may start at the top of the disk, climb out with "..", or use a backslash or a colon.`);
    if (flags & 1 || (method !== 0 && method !== 8) || packed === 0xffffffff || size === 0xffffffff || local + 30 > zip.length || zip.readUInt32LE(local) !== 0x04034b50) throw new Error(unreadable);
    if (size > LARGEST) throw new Error(`"${path}" is over 30 MiB, which the hosting does not send in one piece.`);
    if (files.length >= MOST_FILES) throw new Error(`The zip holds more than ${MOST_FILES} files. This is not a course copy.`);
    const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    let data: Buffer;
    try {
      data = method === 0 ? Buffer.from(zip.subarray(start, start + packed)) : inflateRawSync(zip.subarray(start, start + packed), { maxOutputLength: Math.max(size, 1) });
    } catch {
      throw new Error(`"${path}" could not be unpacked. ${unreadable}`);
    }
    if (data.length !== size || crc32(data) !== checksum) throw new Error(`"${path}" did not unpack to the bytes the zip records. ${unreadable}`);
    files.push({ path, data });
  }
  return files;
}

/** Every file under a folder. A link is refused, never followed, so nothing from outside the folder is copied in. */
export function readFolder(folder: string, inside = "", found = { files: 0 }): CourseFile[] {
  return readdirSync(join(folder, inside), { withFileTypes: true }).flatMap(entry => {
    const path = inside ? `${inside}/${entry.name}` : entry.name;
    if (entry.isDirectory()) return readFolder(folder, path, found);
    if (!entry.isFile()) throw new Error(`"${path}" is ${entry.isSymbolicLink() ? "a link" : "not an ordinary file"}. A course copy holds ordinary files only.`);
    if (++found.files > MOST_FILES) throw new Error(`${folder} holds more than ${MOST_FILES} files. This is not a course copy.`);
    if (statSync(join(folder, path)).size > LARGEST) throw new Error(`"${path}" is over 30 MiB, which the hosting does not send in one piece.`);
    return [{ path, data: readFileSync(join(folder, path)) }];
  });
}

/** The course's files with their paths inside the copy, from the finished zip or from a folder. */
export function readCopy(source: string): CourseFile[] {
  if (!existsSync(source)) throw new Error(`There is nothing at ${source}.`);
  if (statSync(source).isDirectory()) {
    const folder = existsSync(join(source, "content/index.html")) ? join(source, "content") : source;
    if (!existsSync(join(folder, "index.html"))) throw new Error(`${source} has no index.html, on its own or in a content/ folder. Give the folder the finished web zip was unpacked into.`);
    return readFolder(folder);
  }
  const files = unzip(readFileSync(source));
  if (!files.some(file => file.path.startsWith("content/"))) return files;
  const beside = [...new Set(files.filter(file => !file.path.startsWith("content/")).map(file => file.path.split("/")[0]))];
  if (beside.length) throw new Error(`Beside content/ the zip also holds ${beside.slice(0, 5).join(", ")}. The finished web copy holds content/ and nothing else.`);
  return files.map(file => ({ ...file, path: file.path.slice("content/".length) }));
}

const sha256 = (data: Buffer) => createHash("sha256").update(data).digest("hex");

/** The record of a copy: every file with its size and fingerprint, in one fixed order, and the totals. */
export function listOf(files: CourseFile[]): WebCopyList {
  const listed = files.map(({ path, data }) => ({ path, size: data.length, sha256: sha256(data) })).sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  return { course: "DHS Equity Analysis Toolkit", folder: WEB_COPY_FOLDER, totals: { files: listed.length, bytes: listed.reduce((sum, file) => sum + file.size, 0) }, files: listed };
}

/** The addresses index.html loads its scripts, style sheets and pictures from. */
function loadedBy(page: string): string[] {
  return [...page.matchAll(/<(script|img|link)\b[^>]*>/gi)]
    .filter(([tag, name]) => name.toLowerCase() !== "link" || /\brel=["']?stylesheet/i.test(tag))
    .flatMap(([tag]) => [...tag.matchAll(/\s(src|href|srcset)=(?:"([^"]*)"|'([^']*)')/gi)].flatMap(([, name, double, single]) => {
      const value = double ?? single ?? "";
      return name.toLowerCase() === "srcset" ? value.split(",").map(part => part.trim().split(/\s+/)[0]) : [value];
    }));
}

/** The file a relative address names, without its query, and with %20 and the like read as the characters they stand for. */
function fileOf(address: string): string {
  const path = address.split(/[?#]/)[0].replace(/^\.\//, "");
  try { return decodeURI(path); } catch { return path; }
}

/**
 * What is wrong with a copy, in plain words; an empty list when it may be installed. `before` is the list of the copy
 * being replaced, when there is one.
 */
export function problemsWith(files: CourseFile[], before?: WebCopyList): string[] {
  const problems: string[] = [];
  const byPath = new Map(files.map(file => [file.path, file]));
  const seen = new Set<string>();
  if (files.length > MOST_FILES) problems.push(`The copy holds ${files.length} files, more than ${MOST_FILES}. This is not a course copy.`);
  for (const { path, data } of files) {
    if (!safePath(path)) problems.push(`"${path}" is not a plain path inside the copy.`);
    const kind = /\.([A-Za-z0-9]+)$/.exec(path)?.[1].toLowerCase();
    if (!kind || !ALLOWED.has(kind)) problems.push(`${path}: ${kind ? `.${kind} files are` : "a file without an ending is"} not among the kinds a course copy may hold (${[...ALLOWED].join(", ")}).`);
    if (data.length > LARGEST) problems.push(`${path} is over 30 MiB, which the hosting does not send in one piece.`);
    if (seen.has(path.toLowerCase())) problems.push(`${path} differs from another file only by capital letters.`);
    seen.add(path.toLowerCase());
  }
  const page = byPath.get("index.html")?.data.toString("utf8");
  if (page === undefined) problems.push("index.html is missing.");
  else {
    if (!/<div id="app"[\s>]/.test(page)) problems.push('index.html has no <div id="app">, so it is not the course page the authoring tool writes.');
    // The course is opened at an address inside its folder (lib/unit-redirects.ts), so it must load its own files by
    // relative addresses, and each of them must be in the copy.
    for (const address of loadedBy(page)) {
      if (!address || /^data:/i.test(address)) continue;
      if (/^(?:[a-z][a-z0-9+.-]*:|\/)/i.test(address)) problems.push(`index.html loads ${address}, which is not a relative address inside the copy.`);
      else if (!byPath.has(fileOf(address))) problems.push(`index.html loads ${address}, which is not in the copy.`);
    }
  }
  if (!byPath.has("runtime-data.js")) problems.push("runtime-data.js is missing.");
  if (!files.some(file => file.path.startsWith("lib/"))) problems.push("The lib/ folder is missing or empty.");
  if (!files.some(file => file.path.startsWith("assets/"))) problems.push("The assets/ folder is missing or empty.");
  if (!files.some(file => file.path.startsWith("dhs/"))) problems.push("The dhs/ folder is missing or empty: this copy has not been through the finishing step that adds the DHS header.");
  if (files.some(file => file.path === "imsmanifest.xml" || file.path.startsWith("scormcontent/"))) problems.push("This looks like the package for a learning system. Give the Web download instead.");
  // Browsers keep a file named after its contents for a year. If one changed under the same name, readers would mix
  // old and new files, so the cache rule in lib/static-cache.ts has to be shortened before such a copy is installed.
  const earlier = new Map((before?.files ?? []).map(file => [file.path, file.sha256]));
  for (const { path, data } of files) {
    if (NAMED_AFTER_CONTENTS.test(path) && earlier.has(path) && earlier.get(path) !== sha256(data)) problems.push(`${path} changed but kept its name. Browsers keep such files for a year (lib/static-cache.ts); shorten that rule first.`);
  }
  return problems;
}

export type Installed = { list: WebCopyList; before?: WebCopyList };

/** Check the copy at `source`, then replace the served folder and write the list. Nothing is changed unless every check passes. */
export function install(source: string, base = root): Installed {
  const target = join(base, WEB_COPY_FOLDER), listPath = join(base, WEB_COPY_LIST), incoming = join(base, INCOMING);
  const fromTarget = relative(resolve(target), resolve(source));
  if (!fromTarget.startsWith("..") && !isAbsolute(fromTarget)) throw new Error(`${source} is the installed copy itself. Give the finished web zip, or the folder it was unpacked into.`);
  const files = readCopy(source);
  let before: WebCopyList | undefined;
  try {
    if (existsSync(listPath)) before = JSON.parse(readFileSync(listPath, "utf8")) as WebCopyList;
  } catch {
    throw new Error(`Nothing was changed. ${WEB_COPY_LIST} cannot be read. Bring it back from git, or delete it together with ${WEB_COPY_FOLDER}, and run the installer again.`);
  }
  const problems = problemsWith(files, before);
  if (problems.length) throw new Error(`Nothing was changed. ${source} cannot be installed:\n- ${problems.join("\n- ")}`);

  rmSync(incoming, { recursive: true, force: true });
  for (const { path, data } of files) {
    const to = resolve(incoming, path);
    if (!to.startsWith(resolve(incoming) + sep)) throw new Error(`"${path}" would be written outside the course folder. Nothing was changed.`);
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(to, data);
  }
  rmSync(target, { recursive: true, force: true });
  mkdirSync(dirname(target), { recursive: true });
  renameSync(incoming, target);
  // The list is made from what is now in the folder, and must be what was read from the source.
  const list = listOf(readFolder(target));
  if (JSON.stringify(list) !== JSON.stringify(listOf(files))) throw new Error(`${WEB_COPY_FOLDER} does not hold what was read from ${source}. Run the installer again.`);
  mkdirSync(dirname(listPath), { recursive: true });
  writeFileSync(listPath, JSON.stringify(list, null, 2) + "\n");
  return { list, before };
}

/** A few plain lines on what was installed. */
export function summary(source: string, { list, before }: Installed): string {
  const number = (value: number) => value.toLocaleString("en-US");
  const kinds = new Map<string, number>();
  for (const { path } of list.files) {
    const kind = path.slice(path.lastIndexOf(".") + 1).toLowerCase();
    kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
  }
  const earlier = new Map((before?.files ?? []).map(file => [file.path, file.sha256]));
  const now = new Map(list.files.map(file => [file.path, file.sha256]));
  const added = list.files.filter(file => !earlier.has(file.path)).length, changed = list.files.filter(file => earlier.has(file.path) && earlier.get(file.path) !== file.sha256).length;
  const removed = [...earlier.keys()].filter(path => !now.has(path)).length;
  const tool = list.files.filter(file => file.path.startsWith("lib/"));
  const plain = tool.filter(file => !NAMED_AFTER_CONTENTS.test(file.path)).map(file => file.path);
  return [
    `Installed the web copy of the course "${list.course}" from ${source}.`,
    `  ${WEB_COPY_FOLDER}: ${number(list.totals.files)} files, ${number(list.totals.bytes)} bytes (${(list.totals.bytes / 1e6).toFixed(1)} MB).`,
    `  Kinds: ${[...kinds].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([kind, count]) => `${count} ${kind}`).join(", ")}.`,
    before ? `  Compared with the copy it replaced: ${added} added, ${removed} removed, ${changed} changed, ${list.totals.files - added - changed} the same.` : "  No copy was installed before.",
    `  Under lib/: ${tool.length - plain.length} files named after their contents, which browsers keep for a year; ${plain.length} checked every time${plain.length ? ` (${plain.slice(0, 5).join(", ")}${plain.length > 5 ? ", ..." : ""})` : ""}.`,
    `  List written: ${WEB_COPY_LIST}.`,
    "Next: run the tests (npm test), then commit the folder and the list together.",
  ].join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const source = process.argv[2];
  if (!source || process.argv.length > 3) {
    console.error("Usage: node scripts/courses/install-web-copy.ts <the finished web zip, or the folder it was unpacked into>");
    process.exit(2);
  }
  try {
    console.log(summary(source, install(source)));
  } catch (error) {
    console.error((error as Error).message);
    process.exit(1);
  }
}
