/**
 * The slide course file: one zip that holds a whole slide course, so it can be kept, sent and opened again on another
 * computer. Its name ends ".slide-course.zip". Inside it:
 *
 * - course.slides.json, the course in the slide course format (docs/SLIDE-FORMAT.md), written by `fileText`;
 * - media/<sha256>.<ending>, one entry for each file the author added, named by the SHA-256 of its bytes. The course
 *   names the same file "bucket:<sha256>.<ending>". Each is kept as it is, not packed, whatever its kind.
 *
 * Files the application already has (a "/path" in the course) are not in it: every copy of the application has them.
 * Unzipped, it is what the command line takes: `npm run course:export -- course.slides.json --media media`.
 *
 * This file writes one and names its parts. Opening one that came from someone else is lib/slides/open-course-file.ts,
 * which refuses by default. Nothing here needs Node, a server or a database.
 *
 * Imports here are relative, so scripts can load this file with Node as it is.
 */
import { fileText } from "./draft.ts";
import { KIND_WORDS, LIMITS, sniff, type MediaKind } from "./file-types.ts";
import type { MediaItem, SlideCourse, SlideCourseFile } from "./schema.ts";
import { sizesApart } from "../../scripts/courses/package/unzip.ts";
import type { ZipSource } from "../../scripts/courses/package/zip.ts";

/** The course, inside a course file. */
export const COURSE_ENTRY = "course.slides.json";
/** The endings a file in a course file can have: the forms the Slide builder keeps an added file in. No video yet. */
export const ENDINGS = ["webp", "jpg", "png", "avif", "mp3", "m4a", "vtt", "pdf", "docx", "xlsx", "pptx"] as const;
export type Ending = typeof ENDINGS[number];
/** An added file, as a course names it: "bucket:<sha256>.<ending>". */
export const OWN_FILE = /^bucket:([a-f0-9]{64})\.([a-z0-9]{2,5})$/;
/** An added file, as a course file holds it: "media/<sha256>.<ending>". */
export const MEDIA_ENTRY = new RegExp(`^media/([a-f0-9]{64})\\.(${ENDINGS.join("|")})$`);

/** Names Windows keeps for devices. A file named "nul.anything" cannot be made there. */
const DEVICE = /^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])$/i;

/**
 * A course file's name: "<short name>.slide-course.zip". A short name Windows keeps for a device ("nul", "con")
 * is given "course-" in front, so the file can be written on every computer.
 */
export const courseFileName = (course: Pick<SlideCourse, "slug">) => `${DEVICE.test(course.slug) ? "course-" : ""}${course.slug}.slide-course.zip`;

/**
 * What a course file may hold beside what the zip reader allows (UNZIP_LIMITS in scripts/courses/package/unzip.ts).
 * Opening refuses anything past these, and writing leaves the course file out, with a note, for a course past them:
 * the two use the same rules below, so a course file that is written opens again.
 */
export type CourseRoom = {
  /** The most the course's text (course.slides.json) may be, in bytes. */
  courseBytes: number;
  /** The most characters in any one piece of text in the course. */
  textCharacters: number;
  /** The most items in any one list in the course, or fields in any one part of it. */
  listItems: number;
  /** The most values the course may hold in all: every list, part, piece of text, number and setting. */
  values: number;
  /** How deep lists and parts may sit inside one another. */
  depth: number;
  /** The most a file of each kind may be, in bytes: what the Slide builder takes when a file is added. */
  kindBytes: Record<MediaKind, number>;
};

const MB = 1024 * 1024;

/**
 * The room when none is given. A course of 1,000 full slides is about 3 MB of text and 150,000 values; its longest
 * piece of text is a narration script of a few thousand characters.
 */
export const COURSE_ROOM: CourseRoom = { courseBytes: 8 * MB, textCharacters: 100_000, listItems: 10_000, values: 300_000, depth: 40, kindBytes: { ...LIMITS } };

const count = (n: number) => n.toLocaleString("en-US");

/** Characters that take up no room on the screen, turn the direction of text, or are not characters at all. */
const UNSEEN = /[\p{Cf}\p{Cs}\p{Default_Ignorable_Code_Point}\p{Noncharacter_Code_Point}]/gu;
/** What a joiner may sit between, and what a picture-form mark may follow: a letter, a mark on one, or a picture character. */
const JOINABLE = /^[\p{L}\p{M}\p{Extended_Pictographic}]$/u;

/** The whole character that ends just before `at`, and the one that starts at `at`. */
const before = (text: string, at: number) => /[\udc00-\udfff]/.test(text.charAt(at - 1)) && at >= 2 ? text.slice(at - 2, at) : text.charAt(at - 1);
const after = (text: string, at: number) => at < text.length ? String.fromCodePoint(text.codePointAt(at)!) : "";

/**
 * Words that came out of a file, made safe to show as text. A course's titles and names are quoted in the sentences
 * shown about it, and a course can come from someone else.
 *
 * - A control character, a line end or any kind of space becomes one plain space.
 * - A character that cannot be seen, or that turns the direction of the text, is left out. The one kept is a single
 *   joiner between two letters or two picture characters, and the mark that gives a picture character its color
 *   form: words in Persian, Urdu, Hindi and other languages are written with them, and so are many emoji.
 * - At most three marks sit on one letter.
 * - Never at length: cut at `most` characters, with "…".
 *
 * Always show these words as text, never as markup: they may still hold "<" and "&".
 */
export function tidy(words: string, most = 240): string {
  const seen = [...words
    .replace(UNSEEN, (found, at: number, all: string) => {
      if (found === "\u200c" || found === "\u200d") return JOINABLE.test(before(all, at)) && JOINABLE.test(after(all, at + 1)) ? found : "";
      return found === "\ufe0f" && /^\p{Extended_Pictographic}$/u.test(before(all, at)) ? found : "";
    })
    .replace(/[\p{Cc}\p{Zl}\p{Zp}\p{Zs}]+/gu, " ")
    .replace(/(\p{M}{3})\p{M}+/gu, "$1")
    .trim()];
  return seen.length > most ? `${seen.slice(0, most).join("")}…` : seen.join("");
}

/**
 * Why a course is more than a course file can hold, in a sentence, or nothing when it fits. `value` is the course
 * file as it was read from text (anything at all: it is looked at before the format is checked, so a file made to
 * be slow or large to check is turned away first). Looks at each value once and stops at the first one past the room.
 */
export function shapeProblem(value: unknown, room: Pick<CourseRoom, "textCharacters" | "listItems" | "values" | "depth"> = COURSE_ROOM): string | null {
  let values = 0;
  // A list of what is still to be looked at, rather than a function that calls itself: no file is too deep to refuse.
  const waiting: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  for (let next = waiting.pop(); next; next = waiting.pop()) {
    const { value: at, depth } = next;
    if (++values > room.values) return `The course holds more than ${count(room.values)} separate values (its words, numbers, lists and settings). That is the most a course file can hold.`;
    if (typeof at === "string") {
      if (at.length > room.textCharacters) return `One piece of text in the course is ${count(at.length)} characters long. The most one piece of text can be is ${count(room.textCharacters)} characters.`;
      continue;
    }
    if (!at || typeof at !== "object") continue;
    if (depth >= room.depth) return "The course holds lists inside lists more deeply than a slide course does.";
    const inside: unknown[] = Array.isArray(at) ? at : Object.values(at);
    if (inside.length > room.listItems) return `One list in the course has ${count(inside.length)} items. The most one list can have is ${count(room.listItems)}.`;
    if (!Array.isArray(at)) for (const name of Object.keys(at)) if (name.length > room.textCharacters) return `One name in the course is ${count(name.length)} characters long. The most a name can be is ${count(room.textCharacters)} characters.`;
    for (const item of inside) waiting.push({ value: item, depth: depth + 1 });
  }
  return null;
}

/**
 * Whether a course names a file the application has in a plain way: "/folder/name.ext", each part made of letters,
 * numbers, dots, hyphens, underscores and "@", "+", "~", with no part that starts or ends with a dot and no name
 * Windows keeps for a device. So no "..", backslash, drive letter, "%" or "//" can be in it.
 */
export function plainPath(src: string): boolean {
  return src.length <= 400 && /^(?:\/[A-Za-z0-9_@+~-](?:[A-Za-z0-9._@+~-]*[A-Za-z0-9_@+~-])?)+$/.test(src) && !src.split("/").some(part => DEVICE.test(part.split(".")[0]));
}

/**
 * The files of the application a course names that it may not: any "/path" that is not plain (plainPath), or is not
 * in the list of the application's files the caller gives. Each once, made safe to show. With no list, every "/path"
 * is one of them: nothing outside the course's own files is read unless the caller has said it is the application's.
 */
export function strangePaths(course: Pick<SlideCourse, "media">, known: Iterable<string> = []): string[] {
  const allowed = known instanceof Set ? known as ReadonlySet<string> : new Set(known), found = new Set<string>();
  for (const item of course.media) {
    const src = item.src;
    if (src === undefined || OWN_FILE.test(src)) continue;
    if (!plainPath(src) || !allowed.has(src)) found.add(src);
  }
  return [...found].map(src => tidy(src, 120));
}

/**
 * One file the author added: how the course names it, its name in the media folder, the first media item that names
 * it, and every media item that names it.
 */
export type OwnFile = { src: string; name: string; sha256: string; ending: Ending; item: MediaItem; users: MediaItem[] };

/**
 * The files the author added to a course, each once, in the order the course first names them. `unfit` are added
 * files of a kind a course file cannot hold yet, by the names the course gives them.
 */
export function ownFiles(course: Pick<SlideCourse, "media">): { files: OwnFile[]; unfit: string[] } {
  const files: OwnFile[] = [], unfit: string[] = [], seen = new Map<string, OwnFile | null>();
  for (const item of course.media) {
    const own = OWN_FILE.exec(item.src ?? "");
    if (!own) continue;
    const known = seen.get(item.src!);
    if (known !== undefined) {
      known?.users.push(item);
      continue;
    }
    if ((ENDINGS as readonly string[]).includes(own[2])) {
      const file: OwnFile = { src: item.src!, name: `${own[1]}.${own[2]}`, sha256: own[1], ending: own[2] as Ending, item, users: [item] };
      files.push(file);
      seen.set(item.src!, file);
    } else {
      unfit.push(item.src!);
      seen.set(item.src!, null);
    }
  }
  return { files, unfit };
}

/** A file's name in a course file as it is shown: "media/<the first twelve characters>….<ending>". Any other name is cut short. */
export function shownEntry(name: string): string {
  const media = MEDIA_ENTRY.exec(name);
  if (media) return `"media/${media[1].slice(0, 12)}….${media[2]}"`;
  return `"${name.length > 60 ? `${name.slice(0, 60)}…` : name}"`;
}

/** The kind of file each ending is. */
export const KIND_OF: Record<Ending, MediaKind> = { webp: "picture", jpg: "picture", png: "picture", avif: "picture", mp3: "audio", m4a: "audio", vtt: "captions", pdf: "document", docx: "document", xlsx: "document", pptx: "document" };
/** "a picture", "a recording": a kind of file, in a sentence. */
export const aKind = (kind: MediaItem["kind"]) => kind === "video" ? "a video" : `a ${KIND_WORDS[kind].toLowerCase()}`;

/** A file larger than its kind may be, in a sentence, or nothing. `show` is the file as the sentence names it. */
export function tooLarge(show: string, ending: Ending, bytes: number, kindBytes: Record<MediaKind, number> = COURSE_ROOM.kindBytes): string | null {
  const kind = KIND_OF[ending];
  if (bytes <= kindBytes[kind]) return null;
  const [size, most] = sizesApart(bytes, kindBytes[kind]);
  return `${show} is ${size}. The most ${aKind(kind)} may be is ${most}.`;
}

/**
 * Why one of a course's own files cannot be in a course file, in a sentence, or nothing when it can: it is empty, it
 * is not a kind of file a course holds, it is another kind than its name's ending says, it is larger than its kind
 * may be, or the course uses it as another kind or type than it is. `users` are the media items that name it.
 * Whether its bytes are the ones its name says (its SHA-256) is checked apart from this.
 */
export function ownFileProblem(show: string, ending: Ending, data: Uint8Array, users: readonly Pick<MediaItem, "kind" | "type">[], kindBytes: Record<MediaKind, number> = COURSE_ROOM.kindBytes): { reason: "kind" | "file-size"; words: string } | null {
  const kind = (words: string) => ({ reason: "kind" as const, words });
  if (!data.length) return kind(`${show} is empty.`);
  const found = sniff(data);
  if (!found) return kind(`${show} is not a picture, recording, captions file or document a course can hold.`);
  if (found.ext !== ending) return kind(`${show} has a name that ends in .${ending}, but it holds ${aKind(found.kind)} (${found.ext.toUpperCase()}).`);
  const large = tooLarge(show, ending, data.length, kindBytes);
  if (large) return { reason: "file-size", words: large };
  for (const item of users) {
    if (item.kind !== found.kind) return kind(`The course uses ${show} as ${aKind(item.kind)}, but it is ${aKind(found.kind)}.`);
    if (item.type !== found.type) return kind(`The course gives ${show} the type ${tidy(item.type, 80)}, but it is ${found.type}.`);
  }
  return null;
}

/** The SHA-256 of some bytes, as 64 small hexadecimal characters: the name an added file is kept under. */
export async function sha256(data: Uint8Array): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error("This place cannot check a file against its name: it has no SHA-256.");
  return [...new Uint8Array(await subtle.digest("SHA-256", data as Uint8Array<ArrayBuffer>))].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * What a course file holds, in the order it is zipped: the course, then each added file. Hand it to `zipStream`
 * (scripts/courses/package/zip.ts): `read` is asked for one file's bytes when the writer reaches it, so one file is
 * held at a time. The course is packed; the added files are kept as they are.
 *
 * `read` must give the file the course names. This does not check it: `courseFile` in lib/slides/publish.ts does.
 * `text` is the course's text when it has already been made (a published version is kept as text first).
 * `keepCourse` keeps the course's text as it is rather than packed: for a text so even that packing would shrink it
 * past what the zip reader lets a file grow back by (`courseFile` works that out).
 */
export function courseFileSources(file: SlideCourseFile, read: (own: OwnFile) => Uint8Array | Promise<Uint8Array>, text: string = fileText(file.course), keepCourse = false): ZipSource[] {
  return [
    { name: COURSE_ENTRY, data: new TextEncoder().encode(text), stored: keepCourse },
    ...ownFiles(file.course).files.map((own): ZipSource => ({ name: `media/${own.name}`, data: () => read(own), stored: true })),
  ];
}
