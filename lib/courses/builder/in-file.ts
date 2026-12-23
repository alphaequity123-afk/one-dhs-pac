/**
 * Photographs, recordings and documents an author adds in the course builder. They are kept inside the course: in
 * this browser with the course (lib/courses/builder/store.ts), and in the course file the author downloads, which
 * holds each one as base64 under `media`. No server keeps them.
 *
 * The course names such a file by an address under /course-media/in-file/, which fits the format's rule for a file
 * on this site. The preview gives the player blob: addresses in their place; the packages hold each file at
 * course-media/in-file/<name>; and `npm run course:add` writes them to public/course-media/<course>/.
 *
 * Imports here are relative, so the export script can load this file with Node as it is.
 */

/** Where a course names a file it keeps inside itself. */
export const IN_FILE = "/course-media/in-file/";
export const isInFile = (address: string) => address.startsWith(IN_FILE);
export const inFileName = (address: string) => address.slice(IN_FILE.length);
export const inFileAddress = (name: string) => `${IN_FILE}${name}`;

/** One file can be up to 20 MB, and a note shows when a course's files pass 200 MB (owner choices). */
export const FILE_LIMIT = 20 * 1024 * 1024;
export const COURSE_NOTE = 200 * 1024 * 1024;
/**
 * The most a course's own files can come to. A course file holds them as base64 text, a third larger than the files,
 * and a browser opens a course file as one piece of text; past about 380 MB of files some browsers can no longer write
 * or read it. 300 MB leaves room for the course's words.
 */
export const COURSE_LIMIT = 300 * 1024 * 1024;

/** Why one more file cannot be kept with a course, or nothing: `total` is what its files come to now. */
export function roomProblem(total: number, size: number, name: string): string {
  if (total + size <= COURSE_LIMIT) return "";
  return `“${name}” would bring this course’s own files to ${sizeOf(total + size)}. A course file can hold up to ${sizeOf(COURSE_LIMIT)} of them and still be saved and opened again. Use a smaller file, or remove files the course no longer uses.`;
}

export type FileKind = "picture" | "recording" | "document";
/** The kinds of file a course can hold, by type: the ending of its name, and what it is. */
export const FILE_TYPES: Record<string, { ending: string; kind: FileKind; label: string }> = {
  "image/webp": { ending: "webp", kind: "picture", label: "WebP picture" },
  "image/jpeg": { ending: "jpg", kind: "picture", label: "JPEG picture" },
  "image/png": { ending: "png", kind: "picture", label: "PNG picture" },
  "audio/mpeg": { ending: "mp3", kind: "recording", label: "MP3 recording" },
  "audio/mp4": { ending: "m4a", kind: "recording", label: "M4A recording" },
  "application/pdf": { ending: "pdf", kind: "document", label: "PDF document" },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": { ending: "docx", kind: "document", label: "Word document" },
  "application/msword": { ending: "doc", kind: "document", label: "Word document" },
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": { ending: "xlsx", kind: "document", label: "Excel workbook" },
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": { ending: "pptx", kind: "document", label: "PowerPoint presentation" },
  "text/plain": { ending: "txt", kind: "document", label: "Plain text file" },
};
/** What a course can hold, as an author reads it. */
export const ALLOWED = "photographs (JPEG, PNG or WebP), recordings (MP3 or M4A), and Word, PDF, Excel, PowerPoint or plain text documents";

/** The kind of document a Download block names for a file, by the ending of its name. */
const DOCUMENT_BY_ENDING = { pdf: "PDF", docx: "Word", doc: "Word", xlsx: "Excel", pptx: "PowerPoint", txt: "Plain text" } as const;
export const documentType = (file: string) => DOCUMENT_BY_ENDING[file.split(".").pop()?.toLowerCase() as keyof typeof DOCUMENT_BY_ENDING];

/** A file's name inside the course: small letters, numbers and hyphens, then the ending its type has. */
const NAME = /^[a-z0-9][a-z0-9-]{0,79}\.[a-z0-9]{2,4}$/;
export const fitsName = (name: string, type: string) => NAME.test(name) && FILE_TYPES[type]?.ending === name.split(".").pop();

/** A file as the course file holds it: its type, the name it had on the author's computer, and its bytes in base64. */
export type FileEntry = { type: string; name: string; data: string };
/** A file with its bytes. */
export type InFile = { type: string; name: string; data: Uint8Array };

/** Base64 of some bytes, a part at a time so a large recording does not overflow the call stack. */
export function toBase64(bytes: Uint8Array): string {
  let text = "";
  for (let at = 0; at < bytes.length; at += 0x8000) text += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  return btoa(text);
}
/** The bytes base64 stands for, or null when it is not base64. */
export function fromBase64(text: string): Uint8Array | null {
  let binary: string;
  try { binary = atob(text); } catch { return null; }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Every value in a course, depth first, so an address is found wherever the format allows one. */
function strings(value: unknown, found: (text: string) => void) {
  if (typeof value === "string") found(value);
  else if (Array.isArray(value)) for (const item of value) strings(item, found);
  else if (value && typeof value === "object") for (const item of Object.values(value)) strings(item, found);
}

/** The names of the files a course keeps inside itself that it uses, in the order it names them. */
export function usedNames(course: unknown): string[] {
  const names = new Set<string>();
  strings(course, text => { if (isInFile(text)) names.add(inFileName(text)); });
  return [...names];
}

/** The course with every address of a file kept inside it changed, for the preview and for a page in the application. */
export function rewriteInFile<T>(course: T, to: (name: string) => string): T {
  const walk = (value: unknown): unknown => {
    if (typeof value === "string") return isInFile(value) ? to(inFileName(value)) : value;
    if (Array.isArray(value)) return value.map(walk);
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, walk(item)]));
    return value;
  };
  return walk(course) as T;
}

/** The files a course file holds (`media`), read and checked: a problem in words, or the files with their bytes. */
export function readFiles(value: unknown): { files: Record<string, InFile>; problem?: string } {
  if (value === undefined) return { files: {} };
  if (!value || typeof value !== "object" || Array.isArray(value)) return { files: {}, problem: "The files in this course file are not in the form the course builder saves." };
  const files: Record<string, InFile> = {};
  for (const [name, entry] of Object.entries(value)) {
    const { type, name: original, data } = (entry ?? {}) as Partial<FileEntry>;
    if (typeof type !== "string" || typeof original !== "string" || typeof data !== "string") return { files: {}, problem: `The file ${name} in this course file is not in the form the course builder saves.` };
    if (!FILE_TYPES[type]) return { files: {}, problem: `“${original}” is a kind of file a course cannot hold. A course holds ${ALLOWED}.` };
    if (!fitsName(name, type)) return { files: {}, problem: `The file ${name} in this course file has a name the course builder does not give.` };
    const bytes = fromBase64(data);
    if (!bytes) return { files: {}, problem: `“${original}” in this course file could not be read.` };
    files[name] = { type, name: original, data: bytes };
  }
  return { files };
}

/**
 * An address under /course-media/in-file/ with no file beside the course, in words. Empty when every one has its file,
 * or when the file says it was written without it (`absent`: the builder that wrote it did not have it).
 */
export function missingProblem(course: unknown, files: Record<string, unknown>, absent: string[] = []): string {
  const missing = usedNames(course).filter(name => !(name in files) && !absent.includes(name));
  if (!missing.length) return "";
  return missing.length === 1
    ? `The course names a file the course file does not hold: ${missing[0]}.`
    : `The course names files the course file does not hold: ${missing.join(", ")}.`;
}

/** The files a course uses, as the course file holds them. Files nothing uses are left out. */
export function fileEntries(course: unknown, files: Record<string, InFile>): Record<string, FileEntry> {
  return Object.fromEntries(usedNames(course).flatMap(name => files[name] ? [[name, { type: files[name].type, name: files[name].name, data: toBase64(files[name].data) }]] : []));
}

/** A name for a file inside the course, from its name on the author's computer and a fingerprint of its bytes. */
export function nameFor(original: string, type: string, print: string, taken: (name: string) => boolean = () => false): string {
  const ending = FILE_TYPES[type]?.ending ?? "bin";
  const stem = original.replace(/\.[^.]*$/, "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50).replace(/-+$/, "") || "file";
  const short = print.replace(/[^a-z0-9]/g, "").slice(0, 8) || "0";
  let name = `${stem}-${short}.${ending}`;
  for (let n = 2; taken(name); n++) name = `${stem}-${short}-${n}.${ending}`;
  return name;
}

/** About how large a size is, as a person reads it: "820 KB", "3.4 MB". */
export function sizeOf(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  const mb = bytes / (1024 * 1024);
  return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
}

/** Length of an MP3 in seconds, counted from its frame headers. */
export function mp3Seconds(data: Uint8Array): number {
  let at = data[0] === 0x49 && data[1] === 0x44 && data[2] === 0x33 ? 10 + ((data[6] << 21) | (data[7] << 14) | (data[8] << 7) | data[9]) : 0;
  let seconds = 0;
  while (at + 4 <= data.length) {
    if (data[at] !== 0xff || (data[at + 1] & 0xe0) !== 0xe0) { at++; continue; }
    const v1 = (data[at + 1] >> 3 & 3) === 3;
    const kbps = (v1 ? [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320] : [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160])[data[at + 2] >> 4];
    const rate = [44100, 48000, 32000][data[at + 2] >> 2 & 3] / (v1 ? 1 : (data[at + 1] >> 3 & 3) === 2 ? 2 : 4);
    if (!kbps || !rate) { at++; continue; }
    const samples = v1 ? 1152 : 576;
    seconds += samples / rate;
    at += Math.floor(samples / 8 * kbps * 1000 / rate) + (data[at + 2] >> 1 & 1);
  }
  return seconds;
}

/** The boxes an M4A or MP4 is made of, between two places in it: the four letters of each, and where what it holds starts and ends. */
export function* boxes(data: Uint8Array, start = 0, end = data.length): Generator<{ name: string; from: number; to: number }> {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  for (let at = start; at + 8 <= end;) {
    let size = view.getUint32(at), head = 8;
    if (size === 1 && at + 16 <= end) { size = Number(view.getBigUint64(at + 8)); head = 16; }
    if (size === 0) size = end - at;
    if (size < head || at + size > end) return;
    yield { name: String.fromCharCode(...data.subarray(at + 4, at + 8)), from: at + head, to: at + size };
    at += size;
  }
}

/** Length of an M4A recording in seconds, from its movie header (moov holds mvhd), or 0 when it has none. */
export function m4aSeconds(data: Uint8Array): number {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  for (const moov of boxes(data)) {
    if (moov.name !== "moov") continue;
    for (const { name, from, to } of boxes(data, moov.from, moov.to)) {
      if (name !== "mvhd") continue;
      const long = data[from] === 1;
      if (to - from < (long ? 32 : 20)) return 0;
      const scale = view.getUint32(from + (long ? 20 : 12));
      const length = long ? Number(view.getBigUint64(from + 24)) : view.getUint32(from + 16);
      return scale ? length / scale : 0;
    }
  }
  return 0;
}

/** The length of a recording in whole seconds, at least one, read from its bytes; 0 when it cannot be read. */
export function recordingSeconds(data: Uint8Array, type: string): number {
  const seconds = type === "audio/mp4" ? m4aSeconds(data) : mp3Seconds(data);
  return seconds > 0 ? Math.max(1, Math.round(seconds)) : 0;
}

/** The number of pages in a PDF, counted from its page objects; 0 when it cannot be told. */
export function pdfPages(data: Uint8Array): number {
  const text = new TextDecoder("latin1").decode(data);
  const counts = [...text.matchAll(/\/Type\s*\/Pages\b[^>]*?\/Count\s+(\d+)/g)].map(match => Number(match[1]));
  if (counts.length) return Math.max(...counts);
  return (text.match(/\/Type\s*\/Page\b(?!s)/g) ?? []).length;
}
