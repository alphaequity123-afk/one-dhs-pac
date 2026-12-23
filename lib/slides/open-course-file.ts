/**
 * Opening a slide course file (lib/slides/course-file.ts) that came from someone else. It refuses by default: a file
 * is opened only when it is a plain zip the strict reader takes (scripts/courses/package/unzip.ts), holds a course
 * that fits the slide course format, and holds exactly the files that course names, each one the file its name says.
 * Every refusal is a sentence a person can read, and nothing is handed back until every file has passed.
 *
 * Beyond what the zip reader refuses, a course file is refused when:
 * - it has no course.slides.json, or holds anything that is not the course or a media/<sha256>.<ending> file of a
 *   kind a course can hold;
 * - one of its media files is packed rather than kept as it is, so no small file can swell when it is written out;
 * - the course is larger than a course can be (checked before it is unpacked), is not text, or does not fit the
 *   format; the problems are listed in the format's own words, with anything they quote from the file cut short and
 *   cleared of control and direction characters;
 * - the course names an added file that is not in it, or it holds a file the course does not name;
 * - a media file's SHA-256 is not the one in its name, its first bytes are not the kind its name's ending says, it is
 *   larger than its kind may be, or the course uses it as another kind or type than it is.
 *
 * Nothing here writes a file or uses a name from the zip as a path. Whoever calls it writes each media file under the
 * name given back, which is always "<sha256>.<ending>": 64 small hexadecimal characters, a dot and a known ending.
 *
 * The bytes come through a ByteSource, so a large course file is read from disk a piece at a time: one media file is
 * held at once. Each media file is read once to be checked when the file is opened, and checked again every time it is
 * read after that, in case the file on disk has changed since.
 *
 * Imports here are relative, so scripts can load this file with Node as it is.
 */
import { COURSE_ENTRY, MEDIA_ENTRY, ownFiles, sha256, type Ending } from "./course-file.ts";
import { KIND_WORDS, LIMITS, sniff, type MediaKind } from "./file-types.ts";
import { upgradeSlideFile } from "./migrate.ts";
import { checkSlideFile, VERSION, type MediaItem, type SlideCourseFile } from "./schema.ts";
import { openZip, sizeWords, UNZIP_LIMITS, ZipRefused, type ByteSource, type RefusedReason, type UnzipLimits, type UnzipTools, type ZipFile } from "../../scripts/courses/package/unzip.ts";

export type CourseFileLimits = UnzipLimits & {
  /** The most the course itself (course.slides.json) may hold once unpacked, in bytes. */
  courseBytes: number;
  /** The most a media file of each kind may hold, in bytes: what the Slide builder takes when a file is added. */
  kindBytes: Record<MediaKind, number>;
};

const MB = 1024 * 1024;

/** The limits when none are given: the zip reader's own, 64 MB for the course, and the Slide builder's limit for each kind of file. */
export const COURSE_FILE_LIMITS: CourseFileLimits = { ...UNZIP_LIMITS, courseBytes: 64 * MB, kindBytes: { ...LIMITS } };

export type CourseFileReason = RefusedReason
  | "no-course" | "stray" | "packed" | "course-size" | "course-text" | "course-format" | "missing" | "unused" | "changed" | "kind" | "file-size";

/** One of the course's added files, checked. `name` is "<sha256>.<ending>"; `src` is how the course names it. */
export type OpenedMedia = {
  src: string;
  name: string;
  kind: MediaKind;
  /** Its media type, from its first bytes: "audio/mpeg". */
  type: string;
  bytes: number;
  /** The file's bytes, read and checked again. Throws, with a sentence, when the file has changed since it was opened. */
  read(): Promise<Uint8Array>;
};

export type OpenedCourseFile =
  | {
    ok: true;
    file: SlideCourseFile;
    /** The course's text, as the file holds it. */
    text: string;
    /** The format version the file was saved in, when it was brought up to the current one. */
    upgradedFrom?: number;
    /** Each added file the course names, once, in the order the course first names them. */
    media: OpenedMedia[];
  }
  | {
    ok: false;
    reason: CourseFileReason;
    /** A sentence for a person. It ends with a colon when `details` lists what it speaks of. */
    problem: string;
    details: string[];
  };

const CANNOT = "This course file cannot be opened.";
const KIND_OF: Record<Ending, MediaKind> = { webp: "picture", jpg: "picture", png: "picture", avif: "picture", mp3: "audio", m4a: "audio", vtt: "captions", pdf: "document", docx: "document", xlsx: "document", pptx: "document" };
/** "a picture", "a recording": a kind of file, in a sentence. */
const a = (kind: MediaItem["kind"]) => kind === "video" ? "a video" : `a ${KIND_WORDS[kind].toLowerCase()}`;
/** The most problems with the course that are listed, and the most characters of each. */
const MOST_LISTED = 8, MOST_SHOWN = 240;

/**
 * Words that came out of the file, made safe to show: no control characters, no characters that turn the direction of
 * the text or cannot be seen, and never at length. The format's own messages quote a course's titles and names.
 */
function tidy(words: string): string {
  const seen = [...words.replace(/[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]+/g, " ").replace(/ {2,}/g, " ").trim()];
  return seen.length > MOST_SHOWN ? `${seen.slice(0, MOST_SHOWN).join("")}…` : seen.join("");
}

/** A name from the zip as it is shown: a media file's long name is cut short. The zip reader has made sure it is plain. */
function shown(name: string): string {
  const media = MEDIA_ENTRY.exec(name);
  if (media) return `"media/${media[1].slice(0, 12)}….${media[2]}"`;
  return `"${name.length > 60 ? `${name.slice(0, 60)}…` : name}"`;
}

/**
 * Opens a slide course file, or says in a sentence why it was not opened. Reads and checks every file in it before
 * giving anything back. The limits are COURSE_FILE_LIMITS unless others are given.
 *
 * Throws only when the bytes cannot be read at all (the disk, not the file's contents).
 */
export async function openCourseFile(source: ByteSource, tools: UnzipTools, given: Partial<CourseFileLimits> = {}): Promise<OpenedCourseFile> {
  const limits: CourseFileLimits = { ...COURSE_FILE_LIMITS, ...given };
  const refused = (reason: CourseFileReason, words: string, details: string[] = []): OpenedCourseFile => ({ ok: false, reason, problem: `${CANNOT} ${words}`, details });
  const fromZip = (error: unknown): OpenedCourseFile => {
    if (!(error instanceof ZipRefused)) throw error;
    return refused(error.reason, error.reason === "not-zip" ? "It is not a zip file." : error.message);
  };

  let zip;
  try {
    zip = await openZip(source, tools, limits);
  } catch (error) {
    return fromZip(error);
  }

  // What it holds: the course, and media files of known kinds kept as they are. Nothing is unpacked yet.
  const course = zip.files.find(file => file.name === COURSE_ENTRY);
  if (!course) return refused("no-course", `It holds no course: there is no ${COURSE_ENTRY} in it.`);
  const held = new Map<string, { file: ZipFile; ending: Ending; sha: string }>();
  for (const file of zip.files) {
    if (file === course) continue;
    const media = MEDIA_ENTRY.exec(file.name);
    if (!media) return refused("stray", `${shown(file.name)} does not belong in a course file. A course file holds the course and the files the course names, and nothing else.`);
    if (!file.stored) return refused("packed", `${shown(file.name)} is packed. A course file keeps each picture, recording, captions file and document as it is.`);
    held.set(`${media[1]}.${media[2]}`, { file, ending: media[2] as Ending, sha: media[1] });
  }
  if (course.size > limits.courseBytes) return refused("course-size", `Its course is ${sizeWords(course.size)}. The most a course can be is ${sizeWords(limits.courseBytes)}.`);
  for (const { file, ending } of held.values()) {
    const kind = KIND_OF[ending];
    if (file.size > limits.kindBytes[kind]) return refused("file-size", `${shown(file.name)} is ${sizeWords(file.size)}. The most ${a(kind)} may be is ${sizeWords(limits.kindBytes[kind])}.`);
  }

  // The course: text, in the slide course format.
  let text: string, value: unknown;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(await zip.read(course));
    value = JSON.parse(text);
  } catch (error) {
    if (error instanceof ZipRefused) return fromZip(error);
    return refused("course-text", "Its course is not kept as text that can be read.");
  }
  const upgraded = upgradeSlideFile(value);
  // A sentence that quotes the file is used only when what it quotes is short and plain.
  if (!upgraded.ok) return refused("course-format", tidy(upgraded.problem) === upgraded.problem ? upgraded.problem : "This file does not hold a slide course.");
  const checked = checkSlideFile(upgraded.value);
  if (!checked.ok) {
    const more = checked.problems.length - MOST_LISTED;
    return refused("course-format", "Its course does not fit the slide course format:", [...checked.problems.slice(0, MOST_LISTED).map(tidy), ...(more > 0 ? [`And ${more} more.`] : [])]);
  }
  const file = checked.file;

  // The course and the media folder must name the same files.
  const own = ownFiles(file.course);
  if (own.unfit.length) return refused("kind", own.unfit.length === 1 ? "Its course names a file of a kind a course file cannot hold:" : "Its course names files of a kind a course file cannot hold:", own.unfit);
  const missing = own.files.filter(wanted => !held.has(wanted.name)).map(wanted => wanted.name);
  if (missing.length) return refused("missing", missing.length === 1 ? "Its course names a file that is not in it:" : `Its course names ${missing.length} files that are not in it:`, missing);
  const named = new Set(own.files.map(wanted => wanted.name));
  for (const [name, { file: entry }] of held) if (!named.has(name)) return refused("unused", `It holds a file its course does not use: ${shown(entry.name)}.`);

  // Each file: the bytes its name says, of the kind its name says, used by the course as what it is.
  const users = new Map<string, MediaItem[]>();
  for (const item of file.course.media) if (item.src) users.set(item.src, [...(users.get(item.src) ?? []), item]);
  const media: OpenedMedia[] = [];
  for (const wanted of own.files) {
    const { file: entry, sha, ending } = held.get(wanted.name)!;
    const show = shown(entry.name);
    const changed = `${show} was changed or damaged after the course file was made: it is not the file the course names.`;
    let data: Uint8Array;
    try {
      data = await zip.read(entry);
    } catch (error) {
      return fromZip(error);
    }
    if (!data.length) return refused("kind", `${show} is empty.`);
    if (await sha256(data) !== sha) return refused("changed", changed);
    const found = sniff(data);
    if (!found) return refused("kind", `${show} is not a picture, recording, captions file or document a course can hold.`);
    if (found.ext !== ending) return refused("kind", `${show} has a name that ends in .${ending}, but it holds ${a(found.kind)} (${found.ext.toUpperCase()}).`);
    for (const item of users.get(wanted.src) ?? []) {
      if (item.kind !== found.kind) return refused("kind", `Its course uses ${show} as ${a(item.kind)}, but it is ${a(found.kind)}.`);
      if (item.type !== found.type) return refused("kind", `Its course gives ${show} the type ${tidy(item.type)}, but it is ${found.type}.`);
    }
    media.push({
      src: wanted.src, name: wanted.name, kind: found.kind, type: found.type, bytes: data.length,
      async read() {
        const again = await zip.read(entry);
        if (await sha256(again) !== sha) throw new Error(changed);
        return again;
      },
    });
  }

  return upgraded.from < VERSION ? { ok: true, file, text, upgradedFrom: upgraded.from, media } : { ok: true, file, text, media };
}
