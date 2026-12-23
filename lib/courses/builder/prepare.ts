/**
 * Readying a file an author adds in the builder, in the browser: a photograph is made one WebP up to 2,560 pixels
 * wide; a recording's length is read from it; a PDF's pages are counted. Nothing leaves the browser.
 */
import { COURSE_NOTE, FILE_LIMIT, FILE_TYPES, pdfPages, recordingSeconds, sizeOf, type FileKind } from "./in-file";

/** The widest a photograph is kept: wide enough for any screen the player draws it on. */
export const PICTURE_WIDTH = 2560;

/** What each "Add your own ..." accepts, by kind. */
export const ACCEPT: Record<FileKind, string> = {
  picture: "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp",
  recording: "audio/mpeg,audio/mp4,audio/x-m4a,.mp3,.m4a",
  document: [
    "application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/msword",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.openxmlformats-officedocument.presentationml.presentation", "text/plain",
    ".pdf", ".docx", ".doc", ".xlsx", ".pptx", ".txt",
  ].join(","),
};
const KIND_WORDS: Record<FileKind, string> = {
  picture: "a JPEG, PNG or WebP photograph",
  recording: "an MP3 or M4A recording",
  document: "a Word, PDF, Excel, PowerPoint or plain text document",
};
const BY_ENDING: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", mp3: "audio/mpeg", m4a: "audio/mp4", pdf: "application/pdf", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", doc: "application/msword",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", txt: "text/plain" };

/** The type of a chosen file, from the ending of its name, or from what the browser says. */
export function typeOf(file: { name: string; type: string }): string {
  const ending = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (BY_ENDING[ending]) return BY_ENDING[ending];
  return file.type === "audio/x-m4a" ? "audio/mp4" : file.type;
}

/** A readied file. A document's size in bytes is kept, to show where pages do not apply. */
export type Prepared = { type: string; data: Uint8Array; width?: number; height?: number; seconds?: number; pages?: number; bytes?: number };

/** A file made ready to keep with the course, or the reason it cannot be, in words. */
export async function prepare(file: File, kind: FileKind): Promise<Prepared | { problem: string }> {
  const type = typeOf(file);
  if (FILE_TYPES[type]?.kind !== kind) return { problem: `“${file.name}” is not ${KIND_WORDS[kind]}. Choose ${KIND_WORDS[kind]}.` };
  if (file.size > FILE_LIMIT) return { problem: `“${file.name}” is ${sizeOf(file.size)}. A file can be up to ${sizeOf(FILE_LIMIT)}. Make it smaller and add it again.` };
  if (kind === "picture") return picture(file);
  const data = new Uint8Array(await file.arrayBuffer());
  if (kind === "recording") {
    const seconds = recordingSeconds(data, type) || await playedSeconds(file);
    if (!seconds) return { problem: `The length of “${file.name}” could not be read. Save it again as an MP3 and add it again.` };
    return { type, data, seconds };
  }
  return { type, data, bytes: data.length, ...(type === "application/pdf" ? { pages: pdfPages(data) } : {}) };
}

/** A photograph as one WebP up to 2,560 pixels wide. Where a browser cannot write WebP, it is kept as a JPEG. */
async function picture(file: File): Promise<Prepared | { problem: string }> {
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(file); } catch { return { problem: `“${file.name}” could not be opened as a photograph. Save it again as a JPEG and add it again.` }; }
  const scale = Math.min(1, PICTURE_WIDTH / bitmap.width);
  const width = Math.round(bitmap.width * scale), height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return { problem: "The photograph could not be readied. Try again, or save it as a JPEG, PNG or WebP picture first." };
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const made = (type: string, quality: number) => new Promise<Blob | null>(done => canvas.toBlob(done, type, quality));
  let blob = await made("image/webp", 0.85);
  if (!blob || blob.type !== "image/webp") blob = await made("image/jpeg", 0.88);
  if (!blob) return { problem: "The photograph could not be readied. Try again, or save it as a JPEG, PNG or WebP picture first." };
  if (blob.size > FILE_LIMIT) return { problem: `“${file.name}” is still more than ${sizeOf(FILE_LIMIT)} once readied. Make it smaller and add it again.` };
  return { type: blob.type, data: new Uint8Array(await blob.arrayBuffer()), width, height };
}

/** The length of a recording as the browser plays it, for a file whose own header does not say. */
function playedSeconds(file: File): Promise<number> {
  return new Promise(done => {
    const audio = document.createElement("audio");
    const url = URL.createObjectURL(file);
    const finish = (seconds: number) => { URL.revokeObjectURL(url); done(Number.isFinite(seconds) && seconds > 0 ? Math.max(1, Math.round(seconds)) : 0); };
    audio.preload = "metadata";
    audio.onloadedmetadata = () => finish(audio.duration);
    audio.onerror = () => finish(0);
    setTimeout(() => finish(0), 8000);
    audio.src = url;
  });
}

/** A note once the files kept with a course pass 200 MB: the packages and the course file grow with them. */
export function sizeNote(total: number): string {
  return total > COURSE_NOTE ? `This course’s own files come to ${sizeOf(total)}. The course file and the packages hold all of them, so they will be large to download and send.` : "";
}

/** What the builder needs to know of a file already kept with the course: a photograph's size, a recording's length, a PDF's pages. */
export async function readKept(url: string, type: string): Promise<{ width?: number; height?: number; seconds?: number; pages?: number; bytes?: number }> {
  const blob = await (await fetch(url)).blob();
  const kind = FILE_TYPES[type]?.kind;
  if (kind === "picture") { const bitmap = await createImageBitmap(blob); const size = { width: bitmap.width, height: bitmap.height }; bitmap.close(); return size; }
  const data = new Uint8Array(await blob.arrayBuffer());
  if (kind === "recording") return { seconds: recordingSeconds(data, type) || await playedSeconds(new File([blob], "recording", { type })) };
  return { bytes: data.length, ...(type === "application/pdf" ? { pages: pdfPages(data) } : {}) };
}
