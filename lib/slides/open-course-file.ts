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
 * - the course is larger than a course can be (checked before it is unpacked) or is not text;
 * - the course holds more than a course does: one piece of text, one list, the number of values in all or the depth
 *   of lists inside lists past COURSE_ROOM. This is looked at before the format is checked, so a small file made to
 *   keep the check busy for minutes, or to fill the memory with its problems, is turned away at once;
 * - the course does not fit the format; the first few problems are listed in the format's own words, with anything
 *   they quote from the file cut short and cleared of what cannot be seen (`tidy`);
 * - the course names a "/path" that is not plain, or is not in the list of the application's own files the caller
 *   gives. A course from someone else can name any path at all; only the application knows which are its files;
 * - the course names an added file that is not in it, or it holds a file the course does not name;
 * - a media file's SHA-256 is not the one in its name, its first bytes are not the kind its name's ending says, it is
 *   empty, it is larger than its kind may be, or the course uses it as another kind or type than it is.
 *
 * Nothing here writes a file, reads a file from a disk, or uses a name from the zip or the course as a path. Whoever
 * calls it writes each media file under the name given back, which is always "<sha256>.<ending>": 64 small
 * hexadecimal characters, a dot and a known ending.
 *
 * The bytes come through a ByteSource, so a large course file is read from disk a piece at a time: one media file is
 * held at once. Each media file is read once to be checked when the file is opened, and checked again every time it is
 * read after that, in case the file on disk has changed since. A ByteSource that fails gives a refusal; one that never
 * answers is the caller's to stop.
 *
 * The sentences given back quote the file. Show them as text, never as markup.
 *
 * Nothing here needs Node (tests/slides-desktop-publish.test.ts follows every import). Imports here are relative, so
 * scripts can load this file with Node as it is.
 */
import { COURSE_ENTRY, COURSE_ROOM, MEDIA_ENTRY, ownFileProblem, ownFiles, sha256, shapeProblem, shownEntry, strangePaths, tidy, tooLarge, type CourseRoom, type Ending } from "./course-file.ts";
import { fileText } from "./draft.ts";
import type { MediaKind } from "./file-types.ts";
import { upgradeSlideFile } from "./migrate.ts";
import { checkSlideFile, VERSION, type SlideCourseFile } from "./schema.ts";
import { openZip, sizesApart, UNZIP_LIMITS, ZipRefused, type ByteSource, type RefusedReason, type UnzipLimits, type UnzipTools, type ZipFile } from "../../scripts/courses/package/unzip.ts";

/** The zip reader's limits, and what a course file may hold beside them. */
export type CourseFileLimits = UnzipLimits & CourseRoom;

/** The limits when none are given: the zip reader's own, and the room a course file has (COURSE_ROOM). */
export const COURSE_FILE_LIMITS: CourseFileLimits = { ...UNZIP_LIMITS, ...COURSE_ROOM };

export type CourseFileReason = RefusedReason
  | "no-course" | "stray" | "packed" | "course-size" | "course-text" | "course-shape" | "course-format" | "path" | "missing" | "unused" | "changed" | "kind" | "file-size";

export type OpenOptions = {
  /** Limits to use in place of COURSE_FILE_LIMITS, each one that is given. */
  limits?: Partial<CourseFileLimits>;
  /**
   * The application's own files a course may name, each as the course names it ("/folder/name.ext"). A course that
   * names any other path is refused. With no list, a course may name only the files the course file holds.
   */
  applicationFiles?: Iterable<string>;
};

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
    /** The course's text as a course file is written (`fileText`), made from the course that was checked. */
    text: string;
    /** The format version the file was saved in, when it was brought up to the current one. */
    upgradedFrom?: number;
    /** Each added file the course names, once, in the order the course first names them. */
    media: OpenedMedia[];
  }
  | {
    ok: false;
    reason: CourseFileReason;
    /** A sentence for a person. It ends with a colon when `details` lists what it speaks of. Show it as text. */
    problem: string;
    details: string[];
  };

const CANNOT = "This course file cannot be opened.";
/** The most problems with the course, or paths it may not name, that are listed. */
const MOST_LISTED = 8;
/** What is said of a file whose format has a name that is not a short plain word. */
const NOT_A_COURSE = "This file does not hold a slide course.";

/** The first few of a list, each made safe to show, and how many more there are. */
function listed(all: readonly string[]): string[] {
  const more = all.length - MOST_LISTED;
  return [...all.slice(0, MOST_LISTED).map(line => tidy(line)), ...(more > 0 ? [`And ${more.toLocaleString("en-US")} more.`] : [])];
}

/**
 * Opens a slide course file, or says in a sentence why it was not opened. Reads and checks every file in it before
 * giving anything back. The limits are COURSE_FILE_LIMITS unless others are given. Never throws for what the file
 * holds or for a failure to read it.
 */
export async function openCourseFile(source: ByteSource, tools: UnzipTools, options: OpenOptions = {}): Promise<OpenedCourseFile> {
  const limits: CourseFileLimits = { ...COURSE_FILE_LIMITS, ...options.limits };
  const refused = (reason: CourseFileReason, words: string, details: string[] = []): OpenedCourseFile => ({ ok: false, reason, problem: `${CANNOT} ${words}`, details });
  /** What a failed read is: a refusal the zip reader gave, or bytes that could not be had at all. */
  const fromZip = (error: unknown): OpenedCourseFile => {
    if (!(error instanceof ZipRefused) || error.reason === "read") return refused("read", "It could not be read from where it is kept. Try again, or copy the file to this computer first.");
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
    if (!media) return refused("stray", `${shownEntry(file.name)} does not belong in a course file. A course file holds the course and the files the course names, and nothing else.`);
    if (!file.stored) return refused("packed", `${shownEntry(file.name)} is packed. A course file keeps each picture, recording, captions file and document as it is.`);
    held.set(`${media[1]}.${media[2]}`, { file, ending: media[2] as Ending, sha: media[1] });
  }
  if (course.size > limits.courseBytes) {
    const [size, most] = sizesApart(course.size, limits.courseBytes);
    return refused("course-size", `Its course is ${size}. The most a course can be is ${most}.`);
  }
  for (const { file, ending } of held.values()) {
    const large = tooLarge(shownEntry(file.name), ending, file.size, limits.kindBytes);
    if (large) return refused("file-size", large);
  }

  // The course: text, in the slide course format.
  let bytes: Uint8Array, value: unknown;
  try {
    bytes = await zip.read(course);
  } catch (error) {
    return fromZip(error);
  }
  try {
    value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return refused("course-text", "Its course is not kept as text that can be read.");
  }
  // How much it holds, before anything walks all of it: the check's work and its list of problems grow with the course.
  const shape = shapeProblem(value, limits);
  if (shape) return refused("course-shape", shape);
  let file: SlideCourseFile, from: number;
  try {
    const upgraded = upgradeSlideFile(value);
    // The one sentence that quotes the file names its format. It is used only when that name is a short plain word.
    const format = (value as { format?: unknown } | null)?.format;
    if (!upgraded.ok) return refused("course-format", typeof format === "string" && !/^[a-z0-9-]{1,40}$/.test(format) ? NOT_A_COURSE : tidy(upgraded.problem));
    const checked = checkSlideFile(upgraded.value);
    if (!checked.ok) return refused("course-format", "Its course does not fit the slide course format:", listed(checked.problems));
    file = checked.file;
    from = upgraded.from;
  } catch {
    // The check is not expected to fail on anything in the room above. If it ever does, that is a refusal too.
    return refused("course-format", "Its course could not be checked against the slide course format.");
  }

  // A path in the course is only ever a name. It must be one of the application's own files, said by the caller.
  const strange = strangePaths(file.course, options.applicationFiles);
  if (strange.length) {
    return refused("path", strange.length === 1
      ? "Its course names a file that is not one of this application's own files and is not in the course file:"
      : `Its course names ${strange.length.toLocaleString("en-US")} files that are not this application's own files and are not in the course file:`, listed(strange));
  }

  // The course and the media folder must name the same files.
  const own = ownFiles(file.course);
  if (own.unfit.length) return refused("kind", own.unfit.length === 1 ? "Its course names a file of a kind a course file cannot hold:" : "Its course names files of a kind a course file cannot hold:", listed(own.unfit));
  const missing = own.files.filter(wanted => !held.has(wanted.name)).map(wanted => wanted.name);
  if (missing.length) return refused("missing", missing.length === 1 ? "Its course names a file that is not in it:" : `Its course names ${missing.length.toLocaleString("en-US")} files that are not in it:`, listed(missing));
  const named = new Set(own.files.map(wanted => wanted.name));
  for (const [name, { file: entry }] of held) if (!named.has(name)) return refused("unused", `It holds a file its course does not use: ${shownEntry(entry.name)}.`);

  // Each file: the bytes its name says, of the kind its name says, used by the course as what it is.
  const media: OpenedMedia[] = [];
  for (const wanted of own.files) {
    const { file: entry, sha, ending } = held.get(wanted.name)!;
    const show = shownEntry(entry.name);
    const changed = `${show} was changed or damaged after the course file was made: it is not the file the course names.`;
    let data: Uint8Array, hash: string;
    try {
      data = await zip.read(entry);
      hash = data.length ? await sha256(data) : sha;
    } catch (error) {
      return fromZip(error);
    }
    if (data.length && hash !== sha) return refused("changed", changed);
    const problem = ownFileProblem(show, ending, data, wanted.users, limits.kindBytes);
    if (problem) return refused(problem.reason, problem.words);
    const found = { kind: wanted.users[0].kind as MediaKind, type: wanted.users[0].type };
    media.push({
      src: wanted.src, name: wanted.name, kind: found.kind, type: found.type, bytes: data.length,
      async read() {
        const again = await zip.read(entry);
        if (await sha256(again) !== sha) throw new Error(changed);
        return again;
      },
    });
  }

  const text = fileText(file.course);
  return from < VERSION ? { ok: true, file, text, upgradedFrom: from, media } : { ok: true, file, text, media };
}
