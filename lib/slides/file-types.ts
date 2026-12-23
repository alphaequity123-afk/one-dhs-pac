/**
 * What an uploaded file is, read from its first bytes rather than its name, and how large each kind may be
 * (docs/SLIDE-BUILDER.md, uploads). A file whose contents do not match a kind the Slide builder takes is refused, and
 * so is one named as one kind that holds another: a text file renamed photo.jpg is not a picture.
 *
 * Also the size of a picture (JPEG, PNG, WebP, AVIF) and the length of a recording (MP3, M4A), read from the file.
 *
 * Nothing here needs Node: every file is read as plain bytes (a Uint8Array), so the same checks run on a server, in a
 * script and in a page. Imports here are relative, so scripts can load this file with Node as it is.
 */
import { boxes, m4aSeconds, mp3Seconds } from "../courses/builder/in-file.ts";
import { srtToVtt } from "./captions.ts";

export type MediaKind = "picture" | "audio" | "captions" | "document";
export type FileType = { kind: MediaKind; type: string; ext: string; name: string };

const MB = 1024 * 1024;
/** The most each kind may weigh. Video comes later. */
export const LIMITS: Record<MediaKind, number> = { picture: 15 * MB, audio: 60 * MB, captions: 1 * MB, document: 25 * MB };
/** The largest upload of any kind, for refusing a request before it is read. */
export const LARGEST = Math.max(...Object.values(LIMITS));
export const limitWords = (kind: MediaKind) => `${LIMITS[kind] / MB} MB`;
export const KIND_WORDS: Record<MediaKind, string> = { picture: "Picture", audio: "Recording", captions: "Captions file", document: "Document" };

const ascii = (data: Uint8Array, from: number, length: number) => String.fromCharCode(...data.subarray(from, from + length));
const startsWith = (data: Uint8Array, bytes: number[], at = 0) => bytes.every((byte, i) => data[at + i] === byte);
const text = (data: Uint8Array) => new TextDecoder("utf-8", { fatal: false }).decode(data.subarray(0, Math.min(data.length, 4096))).replace(/^\uFEFF/, "");

/** How a zip starts. */
const ZIP = [0x50, 0x4b, 0x03, 0x04];

/** The brand of an ISO media file (AVIF, M4A, MP4), or "". */
function isoBrand(data: Uint8Array): string {
  return data.length >= 12 && ascii(data, 4, 4) === "ftyp" ? ascii(data, 8, 4) : "";
}

/** What each track of an M4A or MP4 is: "soun" for sound, "vide" for film. The boxes that say so can be the last in the file. */
function tracks(data: Uint8Array): string[] {
  let found = [{ from: 0, to: data.length }];
  for (const name of ["moov", "trak", "mdia", "hdlr"]) found = found.flatMap(({ from, to }) => [...boxes(data, from, to)].filter(box => box.name === name));
  return found.map(({ from }) => ascii(data, from + 8, 4));
}

/** Whether a zip holds an entry whose name starts with `folder`: Word, Excel and PowerPoint files are zips. */
function zipHolds(data: Uint8Array, folder: string): boolean {
  const name = new TextEncoder().encode(folder);
  outer: for (let at = 0; at + name.length <= data.length; at++) {
    for (let i = 0; i < name.length; i++) if (data[at + i] !== name[i]) continue outer;
    return true;
  }
  return false;
}

/** What the file's contents are, whatever it is called, or null when it is none of the kinds taken. */
export function sniff(data: Uint8Array): Omit<FileType, "name"> | null {
  if (startsWith(data, [0xff, 0xd8, 0xff])) return { kind: "picture", type: "image/jpeg", ext: "jpg" };
  if (startsWith(data, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { kind: "picture", type: "image/png", ext: "png" };
  if (ascii(data, 0, 4) === "RIFF" && ascii(data, 8, 4) === "WEBP") return { kind: "picture", type: "image/webp", ext: "webp" };
  const brand = isoBrand(data);
  if (brand === "avif" || brand === "avis") return { kind: "picture", type: "image/avif", ext: "avif" };
  const inside = brand ? tracks(data) : [];
  // An iPhone names a recording M4A. Many other phones and programs name it an MP4, as they do a film: its tracks tell the two apart.
  if (brand === "M4A " || brand === "M4B " || (inside.includes("soun") && !inside.includes("vide"))) return { kind: "audio", type: "audio/mp4", ext: "m4a" };
  if (ascii(data, 0, 3) === "ID3" || (data[0] === 0xff && (data[1] & 0xe0) === 0xe0 && (data[1] & 0x06) !== 0)) return { kind: "audio", type: "audio/mpeg", ext: "mp3" };
  if (ascii(data, 0, 5) === "%PDF-") return { kind: "document", type: "application/pdf", ext: "pdf" };
  if (startsWith(data, ZIP)) {
    if (zipHolds(data, "word/")) return { kind: "document", type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ext: "docx" };
    if (zipHolds(data, "xl/")) return { kind: "document", type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ext: "xlsx" };
    if (zipHolds(data, "ppt/")) return { kind: "document", type: "application/vnd.openxmlformats-officedocument.presentationml.presentation", ext: "pptx" };
    return null;
  }
  const start = text(data);
  if (/^WEBVTT(?:[ \t].*)?(?:\r?\n|$)/.test(start)) return { kind: "captions", type: "text/vtt", ext: "vtt" };
  if (/^\s*\d+\s*\r?\n\d{1,2}:\d{2}:\d{2}[,.]\d{3}\s*-->\s*\d{1,2}:\d{2}:\d{2}[,.]\d{3}/.test(start)) return { kind: "captions", type: "application/x-subrip", ext: "srt" };
  return null;
}

/** The ending of a file's name, in small letters. */
const endingOf = (name: string) => /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase();
/** The kinds each name's ending claims. */
const CLAIMS: Record<string, string[]> = {
  jpg: ["jpg"], jpeg: ["jpg"], png: ["png"], webp: ["webp"], avif: ["avif"], mp3: ["mp3"], m4a: ["m4a"],
  vtt: ["vtt"], srt: ["srt"], pdf: ["pdf"], docx: ["docx"], xlsx: ["xlsx"], pptx: ["pptx"],
};

/**
 * What a file may still turn out to be when its first part alone does not say, or nothing: a Word, Excel or PowerPoint
 * file is a zip, and a recording can be an MP4, each known by what comes further on in it. The whole file says.
 */
export function mayBe(name: string, start: Uint8Array): MediaKind | null {
  const ending = endingOf(name);
  if (startsWith(start, ZIP)) return "document";
  return isoBrand(start) && (!ending || ending === "m4a") ? "audio" : null;
}

export type Checked = { ok: true; file: FileType } | { ok: false; reason: "empty" | "type" | "name" | "size"; found?: string; kind?: MediaKind };

/** Checks an upload: what it holds, that its name agrees, and that it is not too large for its kind. */
export function checkUpload(name: string, data: Uint8Array): Checked {
  if (!data.length) return { ok: false, reason: "empty" };
  const found = sniff(data);
  if (!found) return { ok: false, reason: "type" };
  const ending = endingOf(name);
  if (ending && CLAIMS[ending] && !CLAIMS[ending].includes(found.ext)) return { ok: false, reason: "name", found: `${KIND_WORDS[found.kind].toLowerCase()} (${found.ext.toUpperCase()})` };
  if (ending && !CLAIMS[ending]) return { ok: false, reason: "type" };
  if (data.length > LIMITS[found.kind]) return { ok: false, reason: "size", kind: found.kind };
  return { ok: true, file: { ...found, name } };
}

/** Whether a camera's note in a JPEG says to turn the picture a quarter, as a phone held upright writes: `tiff` is where the note's own numbers start, `end` where it ends. */
function quarterTurned(view: DataView, tiff: number, end: number): boolean {
  if (tiff + 8 > end) return false;
  const little = view.getUint16(tiff) === 0x4949, table = tiff + view.getUint32(tiff + 4, little);
  if (table + 2 > end) return false;
  for (let left = view.getUint16(table, little), at = table + 2; left > 0 && at + 12 <= end; left--, at += 12) {
    if (view.getUint16(at, little) === 0x0112) return view.getUint16(at + 8, little) >= 5;
  }
  return false;
}

/** A picture's width and height in pixels as it is seen, from its header. */
export function pictureSize(data: Uint8Array, type: string): { width: number; height: number } | null {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (type === "image/png" && data.length >= 24) return { width: view.getUint32(16), height: view.getUint32(20) };
  if (type === "image/jpeg") {
    let turned = false;
    for (let at = 2; at + 9 < data.length;) {
      if (data[at] !== 0xff) { at++; continue; }
      const marker = data[at + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        const high = view.getUint16(at + 5), wide = view.getUint16(at + 7);
        return turned ? { width: high, height: wide } : { width: wide, height: high };
      }
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { at += 2; continue; }
      const next = at + 2 + view.getUint16(at + 2);
      if (marker === 0xe1 && ascii(data, at + 4, 6) === "Exif\0\0") turned = quarterTurned(view, at + 10, Math.min(next, data.length));
      at = next;
    }
    return null;
  }
  if (type === "image/webp" && data.length >= 30) {
    const chunk = ascii(data, 12, 4);
    if (chunk === "VP8X") return { width: 1 + (data[24] | data[25] << 8 | data[26] << 16), height: 1 + (data[27] | data[28] << 8 | data[29] << 16) };
    if (chunk === "VP8 ") return { width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff };
    if (chunk === "VP8L") {
      const bits = view.getUint32(21, true);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    return null;
  }
  if (type === "image/avif") return avifSize(data);
  return null;
}

/** Width and height of an AVIF picture, from its image-size boxes ("ispe"): the widest one, which is the picture itself. */
export function avifSize(data: Uint8Array): { width: number; height: number } | null {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let best: { width: number; height: number } | null = null;
  // "ispe" is i, s, p, e: 0x69 0x73 0x70 0x65. The box's two numbers follow its four bytes of version and flags.
  for (let at = data.indexOf(0x69); at >= 0 && at + 16 <= data.length; at = data.indexOf(0x69, at + 1)) {
    if (data[at + 1] !== 0x73 || data[at + 2] !== 0x70 || data[at + 3] !== 0x65) continue;
    const size = { width: view.getUint32(at + 8), height: view.getUint32(at + 12) };
    if (!best || size.width > best.width) best = size;
    at += 3;
  }
  return best;
}

/** The length of a recording in seconds, to three places. */
export function audioSeconds(data: Uint8Array, type: string): number | null {
  const seconds = type === "audio/mpeg" ? mp3Seconds(data) : m4aSeconds(data);
  return seconds > 0 ? Math.round(seconds * 1000) / 1000 : null;
}

/** The bytes to keep: captions in SRT are kept as WebVTT, the form the player reads. */
export function keptForm(file: FileType, data: Uint8Array): { data: Uint8Array; type: string; ext: string } {
  if (file.ext !== "srt") return { data, type: file.type, ext: file.ext };
  return { data: new TextEncoder().encode(srtToVtt(new TextDecoder().decode(data).replace(/^\uFEFF/, ""))), type: "text/vtt", ext: "vtt" };
}
