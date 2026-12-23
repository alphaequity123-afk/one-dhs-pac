/**
 * Publishing a slide course where there is no server: in Slide Builder on a person's own computer, in a page, or in a
 * test. The website does the same work in three places (the versions handler checks and numbers a version, the store
 * keeps it, lib/slides/server/packages.ts makes each download); this is that work in one place with nothing of the
 * website in it. Whoever calls it hands over the course, the versions published before, a way to read each of the
 * course's files, a way to read the player's fixed files, and the compression to use.
 *
 * What it gives for a course and a version is what the website gives, byte for byte, when it is handed the same
 * compression (tests/slides-desktop-publish.test.ts): the kept version's text, the web copy and the TrainLink file
 * (SCORM 1.2). Both packages come from scripts/courses/package/slides.ts, the one packager for slide courses. It
 * gives a third file the website does not: the course file, one zip with the course and every file the author added
 * (lib/slides/course-file.ts), which opens in Slide Builder again.
 *
 * - Nothing here needs Node, a server or a database, and nothing is fetched: every byte comes through `read` and
 *   `fixed`.
 * - One file at a time. Every file is first read once to be checked, then read again when a zip reaches it, so a
 *   course's recordings are never all held at once: what is held is one file, the piece being written, the player's
 *   fixed files and the course's captions. Each zip comes out in pieces (PIECE_BYTES) to be written as they come.
 * - An author's own file is named by its SHA-256 ("bucket:<sha256>.<ending>"). Each one is checked against its name
 *   at the first reading, so a package never holds a file other than the one the course names. Every file read again
 *   for a zip must have the length and the CRC-32 of its first reading, so each zip holds the file that was checked.
 * - A course can come from someone else, and can name any path at all. `read` is asked only for the course's own
 *   files and for paths in the list of the application's files the caller gives (`applicationFiles`); a course that
 *   names any other path is not published, and nothing is read for it. A plain path only: no "..", backslash, drive
 *   letter or "%" (plainPath in lib/slides/course-file.ts).
 * - A course file is written only when it will open again: the rules that open one (lib/slides/open-course-file.ts)
 *   are applied to the course and to each of its files first, from the same functions. Otherwise it is left out, with
 *   a note that says why.
 * - The lines given back for a person quote the course. Show them as text, never as markup.
 * - The application a package is for (One DSD or One DHS) is the one the course names in `application`, or One DSD
 *   when it names none (lib/slides/applications.ts). The caller may say otherwise for the packages it asks for; the
 *   kept version always holds the course's own word.
 *
 * Imports here are relative, so scripts can load this file with Node as it is.
 */
import { siteOf, type Application } from "./applications.ts";
import { WORDS } from "./builder-words.ts";
import { runChecks } from "./checks.ts";
import { COURSE_ROOM, courseFileName, courseFileSources, OWN_FILE, ownFileProblem, ownFiles, plainPath, sha256, shapeProblem, shownEntry, strangePaths, tidy, type CourseRoom, type OwnFile } from "./course-file.ts";
import { fileText, toFile } from "./draft.ts";
import { keepPublishedNumbers } from "./ids.ts";
import { openSlideFile } from "./migrate.ts";
import { checkSlideFile, type MediaItem, type SlideCourse, type SlideCourseFile } from "./schema.ts";
import { mediaWithFiles, packageNames, SLIDE_KIT, slidePackageSources, type SlideKit, type SlideKitName } from "../../scripts/courses/package/slides.ts";
import { sizesApart, sizeWords, UNZIP_LIMITS, type UnzipLimits } from "../../scripts/courses/package/unzip.ts";
import { inPieces, zipStream, type AsyncZipTools, type ZipSource } from "../../scripts/courses/package/zip.ts";

/** The applications a slide package can be for, under the names this file has always given them. */
export { APPLICATIONS, type Application } from "./applications.ts";

/** What each published file is for, in words an author reads. The same words page courses use. */
export const FILE_USES = {
  web: "The web copy. Unzip it and open index.html to see the course in a browser, or put its files on any web server.",
  scorm: "The TrainLink file (SCORM 1.2). Add it to a learning system such as TrainLink as it is, without unzipping it.",
  course: "The course file. Keep it: it opens in Slide Builder again at any time, with everything in the course.",
} as const;

/** Each zip is handed over in pieces of this many bytes (4 MB), the last one perhaps shorter. */
export const PIECE_BYTES = 4 * 1024 * 1024;

/** The largest number a version can be published as. */
export const MOST_VERSIONS = 100_000;
/** The longest a line for a person is, when it quotes the course or one of its files. */
const LINE = 400;
/** The most separate problems with a course's own files that are listed. */
const MOST_LISTED = 8;

/** Words for what stops a package, beside the ones the Publish dialog already has (WORDS.publish). */
export const PUBLISH_WORDS = {
  checking: "Checking the course.",
  gathering: (done: number, total: number) => `Gathering the course's files: ${done} of ${total}.`,
  making: { web: "Making the web copy.", scorm: "Making the TrainLink file.", course: "Making the course file." },
  changed: (n: number) => n === 1
    ? "A file the course names is not the file that was added to it. Add it to the course again:"
    : `${n} files the course names are not the files that were added to them. Add them to the course again:`,
  notGiven: (address: string) => `The application did not give ${address}, one of its own files.`,
  moved: (src: string) => `A file the course names changed or went away while the course was being published (${src}). Publish the course again.`,
  leftOut: "The course file was not made.",
  unfit: (n: number) => n === 1 ? "A course file cannot hold a file of this kind yet:" : "A course file cannot hold files of these kinds yet:",
  crowded: (count: number, most: number) => `This course has ${count.toLocaleString("en-US")} added files. A course file can hold ${most.toLocaleString("en-US")}.`,
  heavy: (n: number, most: number) => n === 1
    ? `A course file can hold files of up to ${sizeWords(most)} each. This one is larger:`
    : `A course file can hold files of up to ${sizeWords(most)} each. These are larger:`,
  full: (total: number, most: number) => `The files added to this course come to ${sizeWords(total)} together. A course file can hold ${sizeWords(most)}.`,
  long: (bytes: number, most: number) => {
    const [is, room] = sizesApart(bytes, most);
    return `The course's text is ${is}. The most a course file can hold is ${room}.`;
  },
  more: (n: number) => `And ${n.toLocaleString("en-US")} more.`,
  outside: (n: number) => n === 1
    ? "The course names a file that is not one of this application's own files and was not added to the course:"
    : `The course names ${n.toLocaleString("en-US")} files that are not this application's own files and were not added to the course:`,
  unread: (version: number) => `Version ${version.toLocaleString("en-US")} of this course, published before, could not be read, so this version was not published. Each slide keeps the number earlier versions gave it, and that takes every one of them.`,
  number: (number: unknown, earlier: number) => `A version number is a whole number from 1 to ${MOST_VERSIONS.toLocaleString("en-US")}, above the ${earlier.toLocaleString("en-US")} published before; ${tidy(String(number), 40)} is not.`,
} as const;

/** Reads one of the course's files: an own file ("bucket:<sha256>.<ending>") or one the application has ("/path"). Nothing when it is not there. */
export type ReadFile = (item: MediaItem) => Promise<Uint8Array | undefined> | Uint8Array | undefined;
/** Reads one of the player's fixed files by the address the application has it at (SLIDE_KIT). Nothing when it is not there. */
export type ReadFixed = (address: string) => Promise<Uint8Array | undefined> | Uint8Array | undefined;

/**
 * One published file. Its bytes are made when `data()` is read: pieces of PIECE_BYTES, in order, never all held at
 * once by this code. Write each piece before asking for the next, and do not change it. When reading stops with an
 * error, discard what was written: a file the course names changed or went away part way through.
 */
export type PackageFile = { kind: "web" | "scorm" | "course"; name: string; use: string; data(): AsyncIterable<Uint8Array> };

/** The course has an item that stops publishing (lib/slides/checks.ts). */
export type Stopped = { ok: false; stage: "check"; problems: string[]; stops: string[] };
/** The course does not fit the slide format. */
export type Unfit = { ok: false; stage: "format"; problems: string[] };
/**
 * Some of the course's files cannot go into a package: `outside` are paths that are not the course's own files or the
 * application's (nothing was read for any file), `missing` are not there, `changed` are own files whose bytes are
 * not the ones their names say. `problems` says it in lines for a person; the first line is a sentence.
 */
export type FilesStopped = { ok: false; stage: "files"; problems: string[]; missing: string[]; changed: string[]; outside: string[] };
/** A version published before could not be read, so the slides' numbers cannot be kept safely. Nothing was read or made. */
export type EarlierUnread = { ok: false; stage: "earlier"; problems: string[] };

export type Ready = {
  ok: true;
  /** The course as it is published: each slide with the number earlier versions gave it. */
  course: SlideCourse;
  file: SlideCourseFile;
  /** The version to keep, as text: exactly what the website keeps for a version. */
  text: string;
  /** How many slides were given a new number so that no earlier slide's number is used twice. */
  renumbered: number;
  names: { web: string; scorm: string };
};

type Numbered = Parameters<typeof keepPublishedNumbers>[1][number];

/**
 * The slide numbers of a version published before: as it was kept, or as the text it was kept as. Nothing when it
 * cannot be read as a course whose every slide has an id and a number.
 */
function numbered(document: unknown): Numbered | null {
  let value = document;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return null;
    }
  }
  const course = (value as { course?: { nextNumber?: unknown; sections?: unknown } } | null)?.course;
  if (!course || typeof course !== "object" || !Number.isSafeInteger(course.nextNumber) || !Array.isArray(course.sections)) return null;
  const sections: { slides: { id: string; number: number }[] }[] = [];
  for (const section of course.sections as { slides?: unknown }[]) {
    if (!section || !Array.isArray(section.slides)) return null;
    const slides: { id: string; number: number }[] = [];
    for (const slide of section.slides as { id?: unknown; number?: unknown }[]) {
      if (!slide || typeof slide.id !== "string" || !Number.isSafeInteger(slide.number)) return null;
      slides.push({ id: slide.id, number: slide.number as number });
    }
    sections.push({ slides });
  }
  return { nextNumber: course.nextNumber as number, sections };
}

/** Lines that quote a course, made safe to show (`tidy`). The check's own sentences are never cut short. */
const safe = (lines: readonly string[], most = LINE) => lines.map(line => tidy(line, most));

/**
 * The course as its next version, or what keeps it from being published. `earlier` is every version published before,
 * oldest first, each as it was kept or as the text it was kept as. Reads no file.
 *
 * Anything the check marks "stops publishing" stops it. So does an earlier version that cannot be read: each slide
 * keeps the number earlier versions gave it, so a learner's saved place stays with its slide (keepPublishedNumbers),
 * and without every earlier version a slide could be given a number another slide had.
 */
export function readyToPublish(course: SlideCourse, earlier: readonly unknown[] = []): Ready | Stopped | Unfit | EarlierUnread {
  const fits = checkSlideFile(toFile(course));
  if (!fits.ok) return { ok: false, stage: "format", problems: safe(fits.problems) };
  const stops = runChecks(fits.file.course).filter(item => item.stops);
  if (stops.length) return { ok: false, stage: "check", problems: safe(stops.map(item => `${item.where}: ${item.words}`), 2000), stops: stops.map(item => item.key) };
  const before: Numbered[] = [];
  for (const [index, document] of earlier.entries()) {
    const read = numbered(document);
    if (!read) return { ok: false, stage: "earlier", problems: [PUBLISH_WORDS.unread(index + 1)] };
    before.push(read);
  }
  const kept = keepPublishedNumbers(fits.file.course, before);
  const slides = fits.file.course.sections.flatMap(section => section.slides);
  const renumbered = kept === fits.file.course ? 0 : kept.sections.flatMap(section => section.slides).filter((slide, index) => slide.number !== slides[index].number).length;
  const text = fileText(kept);
  // The packages are made from the kept text read back, as the website makes them from the version it stored.
  const opened = openSlideFile(JSON.parse(text));
  if (!opened.ok) return { ok: false, stage: "format", problems: safe(opened.problems) };
  return { ok: true, course: opened.file.course, file: opened.file, text, renumbered, names: packageNames(opened.file.course) };
}

export type PackageInput = {
  /** A version as it was kept: a slide course file. */
  file: SlideCourseFile;
  read: ReadFile;
  fixed: ReadFixed;
  /** The compression and checksum to use: the page's own (CompressionStream), or Node's zlib on the command line. */
  zip: AsyncZipTools;
  /**
   * The application's own files a course may name, each as a course names it ("/images/welcome/opening.webp"). A
   * course that names any other path is not published, and `read` is not asked for it. With no list, a course may
   * name only files that were added to it.
   */
  applicationFiles?: Iterable<string>;
  /**
   * The application the packages are for, when it is not the one the course names. Left out, the packages follow the
   * course's `application`, and are for One DSD when the course names none.
   */
  application?: Application;
  /** Told what is happening, in words for a live region. */
  progress?: (words: string) => void;
};

export type Packaged = { ok: true; files: PackageFile[] };

/** The player's fixed files, each read from the application. */
async function kitFiles(fixed: ReadFixed): Promise<SlideKit> {
  const kit = {} as SlideKit;
  for (const name of Object.keys(SLIDE_KIT) as SlideKitName[]) {
    const data = await fixed(SLIDE_KIT[name]);
    if (!data) throw new Error(PUBLISH_WORDS.notGiven(SLIDE_KIT[name]));
    kit[name] = data;
  }
  return kit;
}

/** What the first reading found of one file: its length and CRC-32, and for an own file, why a course file cannot hold it. */
type Seen = { bytes: number; crc: number; cannot?: string };
/** What the first reading of a course's files found: each file by the name the course gives it, and the captions files' bytes. */
type Gathered = { ok: true; seen: Map<string, Seen>; captions: Map<string, Uint8Array> };

const isBytes = (data: unknown): data is Uint8Array => Object.prototype.toString.call(data) === "[object Uint8Array]";

/**
 * The paths a course names that are not its own files or the application's, as what stops it; nothing when there are
 * none. This comes before any file is read.
 */
function outside(course: Pick<SlideCourse, "media">, applicationFiles: ReadonlySet<string>): FilesStopped | null {
  const paths = strangePaths(course, applicationFiles);
  return paths.length ? { ok: false, stage: "files", missing: [], changed: [], outside: paths, problems: [PUBLISH_WORDS.outside(paths.length), ...paths] } : null;
}

/**
 * The reader, kept to the course's own files and the application's. Whatever asks, it is never handed a path that is
 * not plain or not in the application's list: this is the one place a course's words reach the reader from.
 */
const kept = (read: ReadFile, applicationFiles: ReadonlySet<string>): ReadFile => item => {
  const src = item.src;
  return src !== undefined && (OWN_FILE.test(src) || (plainPath(src) && applicationFiles.has(src))) ? read(item) : undefined;
};

/**
 * Reads each file once, one at a time, and keeps its length and checksum and nothing else, but for captions files:
 * those are small, and their words go into the course data. Stops when a file is not there or an own file is not the
 * file its name says. For each own file a course file could hold (`own`, by the name the course gives it), it also
 * notes why this one cannot be in a course file, by the rule the opener uses.
 */
async function gather(items: readonly MediaItem[], own: ReadonlyMap<string, OwnFile>, read: ReadFile, zip: AsyncZipTools, progress: (words: string) => void, kindBytes: CourseRoom["kindBytes"]): Promise<Gathered | FilesStopped> {
  const seen = new Map<string, Seen>(), captions = new Map<string, Uint8Array>();
  const missing: string[] = [], changed: string[] = [];
  let done = 0;
  for (const item of items) {
    const src = item.src!;
    const data = await read(item);
    const named = OWN_FILE.exec(src);
    if (!isBytes(data)) {
      if (!missing.includes(src)) missing.push(src);
    } else if (named && await sha256(data) !== named[1]) {
      if (!changed.includes(src)) changed.push(src);
    } else {
      const file = own.get(src);
      const cannot = file && ownFileProblem(shownEntry(`media/${file.name}`), file.ending, data, file.users, kindBytes)?.words;
      seen.set(src, { bytes: data.length, crc: zip.crc32(data) >>> 0, ...(cannot ? { cannot } : {}) });
      if (item.kind === "captions") captions.set(item.id, data);
    }
    done++;
    if (done === items.length || done % 10 === 0) progress(PUBLISH_WORDS.gathering(done, items.length));
  }
  if (missing.length || changed.length) {
    return { ok: false, stage: "files", missing, changed, outside: [], problems: [
      ...(missing.length ? [WORDS.publish.missing(missing.length), ...missing] : []),
      ...(changed.length ? [PUBLISH_WORDS.changed(changed.length), ...changed] : []),
    ] };
  }
  return { ok: true, seen, captions };
}

/** A file the course names changed or went away after it was checked, while a zip was being made. `src` is the course's name for it. */
export class FileMoved extends Error {
  readonly src: string;
  constructor(src: string) {
    super(PUBLISH_WORDS.moved(tidy(src, 120)));
    this.src = src;
  }
}

/**
 * Reading a file a second time, for a zip. `again` gives the file's bytes when they are the bytes the first reading
 * found, and stops the zip when they are not (FileMoved). `tools` are the zip's tools: the checksum `again` has just
 * worked out is handed to the writer rather than worked out twice.
 */
function reading(read: ReadFile, seen: ReadonlyMap<string, Seen>, zip: AsyncZipTools): { again(item: MediaItem): Promise<Uint8Array>; tools: AsyncZipTools } {
  let last: Uint8Array | undefined, value = 0;
  return {
    async again(item) {
      // Only a file the first reading passed is read again.
      const first = seen.get(item.src!), data = first ? await read(item) : undefined;
      const crc = isBytes(data) ? zip.crc32(data) >>> 0 : 0;
      if (!isBytes(data) || !first || data.length !== first.bytes || crc !== first.crc) throw new FileMoved(item.src!);
      last = data;
      value = crc;
      return data;
    },
    tools: {
      deflate: zip.deflate,
      crc32(data) {
        if (data !== last) return zip.crc32(data);
        last = undefined;
        return value;
      },
    },
  };
}

/** One zip as a published file: made when it is read, one file at a time, and handed over in pieces. */
function zipped(kind: PackageFile["kind"], name: string, sources: ZipSource[], zip: AsyncZipTools, progress: (words: string) => void): PackageFile {
  return {
    kind, name, use: FILE_USES[kind],
    data: async function* () {
      progress(PUBLISH_WORDS.making[kind]);
      yield* inPieces(zipStream(sources, zip), PIECE_BYTES);
    },
  };
}

type Reading = ReturnType<typeof reading>;
type Prepared = { ok: true; file: SlideCourseFile; seen: Map<string, Seen>; files: PackageFile[]; from: Reading };

/** The first reading of every file, and the two packages ready to be made. */
async function prepare({ file, read, fixed, zip, applicationFiles, application, progress = () => {} }: PackageInput, kindBytes: CourseRoom["kindBytes"] = COURSE_ROOM.kindBytes): Promise<Prepared | FilesStopped | Unfit> {
  const fits = checkSlideFile(file);
  if (!fits.ok) return { ok: false, stage: "format", problems: safe(fits.problems) };
  const course = fits.file.course;
  const allowed = new Set(applicationFiles);
  const stopped = outside(course, allowed);
  if (stopped) return stopped;
  const guarded = kept(read, allowed);
  const kit = await kitFiles(fixed);
  const gathered = await gather(mediaWithFiles(course), new Map(ownFiles(course).files.map(own => [own.src, own])), guarded, zip, progress, kindBytes);
  if (!gathered.ok) return gathered;
  const from = reading(guarded, gathered.seen, zip);
  let sources;
  try {
    // A package must hold every caption, so a captions file that cannot be read stops it.
    sources = slidePackageSources({ file: fits.file, captions: item => gathered.captions.get(item.id), read: from.again, kit, site: siteOf(course, application) });
  } catch (error) {
    // The sentence quotes the captions file, which can hold anything.
    return { ok: false, stage: "files", missing: [], changed: [], outside: [], problems: [tidy(error instanceof Error ? error.message : "A captions file could not be read.", LINE)] };
  }
  gathered.captions.clear();
  const names = packageNames(course);
  return { ok: true, file: fits.file, seen: gathered.seen, from, files: [zipped("web", names.web, sources.web, from.tools, progress), zipped("scorm", names.scorm, sources.scorm, from.tools, progress)] };
}

/**
 * The web copy and the TrainLink file of a kept version, in that order. This is what the website's two downloads of a
 * version are, and what `npm run course:export` writes for the same course file.
 *
 * Stops, and makes nothing, when the course names a path that is not its own file or the application's, when a file
 * the course names is not there, when an own file is not the file its name says, or when a captions file cannot be
 * read. Throws when the application's own files cannot be read.
 */
export async function packageVersion(input: PackageInput): Promise<Packaged | FilesStopped | Unfit> {
  const prepared = await prepare(input);
  return prepared.ok ? { ok: true, files: prepared.files } : prepared;
}

/**
 * What a course file may hold, so that it opens again: the zip reader's limits (scripts/courses/package/unzip.ts) and
 * the room the opener gives a course (COURSE_ROOM in lib/slides/course-file.ts).
 */
export type CourseFileRoom = Pick<UnzipLimits, "entries" | "entryBytes" | "totalBytes" | "ratio"> & CourseRoom;
const ROOM: CourseFileRoom = { ...UNZIP_LIMITS, ...COURSE_ROOM };

const encoder = new TextEncoder();

/**
 * Why a course cannot be kept as a course file, in lines for a person; no lines when it can. A course file that is
 * written must open again, so nothing is written that the opener would refuse: these are the opener's rules, from the
 * functions the opener uses, in the order it applies them where that matters to what is said.
 */
function cannotHold(course: Pick<SlideCourse, "media">, own: { files: OwnFile[]; unfit: string[] }, text: string, seen: ReadonlyMap<string, Seen>, room: CourseFileRoom, applicationFiles: ReadonlySet<string>): string[] {
  if (own.unfit.length) return [PUBLISH_WORDS.unfit(own.unfit.length), ...own.unfit];
  const paths = strangePaths(course, applicationFiles);
  if (paths.length) return [PUBLISH_WORDS.outside(paths.length), ...paths];
  if (own.files.length > room.entries - 1) return [PUBLISH_WORDS.crowded(own.files.length, room.entries - 1)];
  const wrong = own.files.flatMap(file => seen.get(file.src)?.cannot ?? []);
  if (wrong.length) return [...wrong.slice(0, MOST_LISTED), ...(wrong.length > MOST_LISTED ? [PUBLISH_WORDS.more(wrong.length - MOST_LISTED)] : [])];
  const heavy = own.files.filter(file => seen.get(file.src)!.bytes > room.entryBytes).map(file => file.src);
  if (heavy.length) return [PUBLISH_WORDS.heavy(heavy.length, room.entryBytes), ...heavy];
  const bytes = encoder.encode(text).length;
  if (bytes > room.courseBytes) return [PUBLISH_WORDS.long(bytes, room.courseBytes)];
  const shape = shapeProblem(JSON.parse(text), room);
  if (shape) return [shape];
  const total = own.files.reduce((sum, file) => sum + seen.get(file.src)!.bytes, bytes);
  return total > room.totalBytes ? [PUBLISH_WORDS.full(total, room.totalBytes)] : [];
}

/**
 * The course file of a course whose own files have been read once: the course's text, then each own file as it is.
 * The text is packed, unless it is so even that it would pack to less than one part in `ratio` of itself: the reader
 * refuses a file that grows back by more than that, so such a text is kept as it is.
 */
function courseFileOf(file: SlideCourseFile, text: string, from: Reading, progress: (words: string) => void, ratio: number): PackageFile {
  return {
    kind: "course", name: courseFileName(file.course), use: FILE_USES.course,
    data: async function* () {
      progress(PUBLISH_WORDS.making.course);
      const bytes = encoder.encode(text);
      const keep = bytes.length > ratio * (await from.tools.deflate(bytes)).length;
      yield* inPieces(zipStream(courseFileSources(file, own => from.again(own.item), text, keep), from.tools), PIECE_BYTES);
    },
  };
}

export type CourseFileInput = Pick<PackageInput, "file" | "read" | "zip" | "progress" | "applicationFiles"> & {
  /** What a course file may hold. What the opener opens when nothing is given. */
  room?: Partial<CourseFileRoom>;
};

/**
 * The course file of a course: one zip with the course and every file the author added to it, which opens in Slide
 * Builder again (lib/slides/course-file.ts). Only the author's own files are read; a file the application has is not
 * part of a course file. A course need not pass the check to be kept this way.
 *
 * Stops, and makes nothing, when the course names a path that is not its own file or the application's, when an own
 * file is not there, is not the file its name says, or is of a kind a course file cannot hold, and whenever the
 * course or its files are more than a course file can hold and still open again.
 */
export async function courseFile({ file, read, zip, applicationFiles, progress = () => {}, room }: CourseFileInput): Promise<{ ok: true; file: PackageFile } | FilesStopped | Unfit> {
  const fits = checkSlideFile(file);
  if (!fits.ok) return { ok: false, stage: "format", problems: safe(fits.problems) };
  const course = fits.file.course, own = ownFiles(course), text = fileText(course), all = { ...ROOM, ...room };
  const allowed = new Set(applicationFiles);
  const strange = outside(course, allowed);
  if (strange) return strange;
  const stopped = (problems: string[]): FilesStopped => ({ ok: false, stage: "files", missing: [], changed: [], outside: [], problems });
  if (own.unfit.length) return stopped(cannotHold(course, own, text, new Map(), all, allowed));
  const guarded = kept(read, allowed);
  const gathered = await gather(own.files.map(found => found.item), new Map(own.files.map(found => [found.src, found])), guarded, zip, progress, all.kindBytes);
  if (!gathered.ok) return gathered;
  gathered.captions.clear();
  const problems = cannotHold(course, own, text, gathered.seen, all, allowed);
  return problems.length ? stopped(problems) : { ok: true, file: courseFileOf(fits.file, text, reading(guarded, gathered.seen, zip), progress, all.ratio) };
}

export type PublishInput = Omit<PackageInput, "file"> & Pick<CourseFileInput, "room"> & {
  /** The course as the author has it now. */
  course: SlideCourse;
  /** Every version published before, oldest first, as each was kept. */
  earlier: readonly unknown[];
  /** The number this version is published as: a whole number above the count of earlier ones, and at most MOST_VERSIONS. */
  number: number;
};

export type Published = Ready & {
  number: number;
  /** The web copy, the TrainLink file and the course file, in that order. */
  files: PackageFile[];
  /** Anything the author should be told beside the files, in lines for a person. Empty when there is nothing. */
  notes: string[];
};

/**
 * Publishes a course as version `number`: runs the check, keeps each slide's number, and gives the version's text and
 * its files. Keep `text` as the version first, then write each file from its `data()`: the files are made from that
 * text, so a package always matches a kept version, and the course file holds exactly that text.
 *
 * The course file is left out, with notes that say so and why, whenever it would not open again: the course's own
 * files are of a kind, a size or a number a course file cannot hold, one of them is not the kind of file its name or
 * the course says, or the course itself is more than a course file holds. The packages are still made.
 *
 * Stops, with `stage: "earlier"`, when a version published before cannot be read. Throws a RangeError for a version
 * number that is not a whole number from 1 to MOST_VERSIONS above the count of earlier versions.
 */
export async function publishSlideCourse({ course, earlier, number, room, ...rest }: PublishInput): Promise<Published | Stopped | Unfit | FilesStopped | EarlierUnread> {
  if (typeof number !== "number" || !Number.isSafeInteger(number) || number < 1 || number > MOST_VERSIONS || number <= earlier.length) throw new RangeError(PUBLISH_WORDS.number(number, earlier.length));
  const progress = rest.progress ?? (() => {});
  progress(PUBLISH_WORDS.checking);
  const ready = readyToPublish(course, earlier);
  if (!ready.ok) return ready;
  const all = { ...ROOM, ...room };
  const prepared = await prepare({ ...rest, file: ready.file }, all.kindBytes);
  if (!prepared.ok) return prepared;
  const problems = cannotHold(ready.course, ownFiles(ready.course), ready.text, prepared.seen, all, new Set(rest.applicationFiles));
  const files = problems.length ? prepared.files : [...prepared.files, courseFileOf(ready.file, ready.text, prepared.from, progress, all.ratio)];
  return { ...ready, number, files, notes: problems.length ? [PUBLISH_WORDS.leftOut, ...problems] : [] };
}
