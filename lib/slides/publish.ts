/**
 * Publishing a slide course where there is no server: in Course Builder on a person's own computer, in a page, or in a
 * test. The website does the same work in three places (the versions handler checks and numbers a version, the store
 * keeps it, lib/slides/server/packages.ts makes each download); this is that work in one place with nothing of the
 * website in it. Whoever calls it hands over the course, the versions published before, a way to read each of the
 * course's files, a way to read the player's fixed files, and the compression to use.
 *
 * What it gives for a course and a version is what the website gives, byte for byte, when it is handed the same
 * compression (tests/slides-desktop-publish.test.ts): the kept version's text, the web copy and the TrainLink file
 * (SCORM 1.2). Both packages come from scripts/courses/package/slides.ts, the one packager for slide courses. It
 * gives a third file the website does not: the course file, one zip with the course and every file the author added
 * (lib/slides/course-file.ts), which opens in Course Builder again.
 *
 * - Nothing here needs Node, a server or a database, and nothing is fetched: every byte comes through `read` and
 *   `fixed`.
 * - One file at a time. Every file is first read once to be checked, then read again when a zip reaches it, so a
 *   course's recordings are never all held at once: what is held is one file, the piece being written, the player's
 *   fixed files and the course's captions. Each zip comes out in pieces (PIECE_BYTES) to be written as they come.
 * - An author's own file is named by its SHA-256 ("bucket:<sha256>.<ending>"). Each one is checked against its name
 *   at the first reading, so a package never holds a file other than the one the course names. Every file read again
 *   for a zip must have the length and the CRC-32 of its first reading, so each zip holds the file that was checked.
 * - The application a package is for (One DSD or One DHS) is the caller's to say. A slide course does not say it: the
 *   slide format has no field for it.
 *
 * Imports here are relative, so scripts can load this file with Node as it is.
 */
import { WORDS } from "./builder-words.ts";
import { runChecks } from "./checks.ts";
import { courseFileName, courseFileSources, OWN_FILE, ownFiles, sha256, type OwnFile } from "./course-file.ts";
import { fileText, toFile } from "./draft.ts";
import { keepPublishedNumbers } from "./ids.ts";
import { openSlideFile } from "./migrate.ts";
import { checkSlideFile, type MediaItem, type SlideCourse, type SlideCourseFile } from "./schema.ts";
import type { CourseSite } from "../../scripts/courses/package/page.ts";
import { mediaWithFiles, packageNames, SLIDE_KIT, slidePackageSources, type SlideKit, type SlideKitName } from "../../scripts/courses/package/slides.ts";
import { sizeWords, UNZIP_LIMITS, type UnzipLimits } from "../../scripts/courses/package/unzip.ts";
import { inPieces, zipStream, type AsyncZipTools, type ZipSource } from "../../scripts/courses/package/zip.ts";

/**
 * The applications a slide package can be for: the words in its header, and the address its links to the application
 * open. The same two, with the same words, that a page course can be for.
 */
export const APPLICATIONS = {
  dsd: { name: "One DSD", organization: "Disability Services Division", address: "https://dsd.peopleaccessculture.com" },
  dhs: { name: "One DHS", organization: "People, Access and Culture", address: "https://dhs.peopleaccessculture.com" },
} as const satisfies Record<string, CourseSite>;
export type Application = keyof typeof APPLICATIONS;

/** What each published file is for, in words an author reads. The same words page courses use. */
export const FILE_USES = {
  web: "The web copy. Unzip it and open index.html to see the course in a browser, or put its files on any web server.",
  scorm: "The TrainLink file (SCORM 1.2). Add it to a learning system such as TrainLink as it is, without unzipping it.",
  course: "The course file. Keep it: it opens in Course Builder again at any time, with everything in the course.",
} as const;

/** Each zip is handed over in pieces of this many bytes (4 MB), the last one perhaps shorter. */
export const PIECE_BYTES = 4 * 1024 * 1024;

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
  number: (number: unknown, earlier: number) => `A version number is a whole number above the ${earlier} published before; ${String(number)} is not.`,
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
 * Some of the course's files cannot go into a package: `missing` are not there, `changed` are own files whose bytes
 * are not the ones their names say. `problems` says it in lines for a person; the first line is a sentence.
 */
export type FilesStopped = { ok: false; stage: "files"; problems: string[]; missing: string[]; changed: string[] };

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

/** The slide numbers of a published version, read loosely: a version that cannot be read gives none. */
function numbered(document: unknown): Pick<SlideCourse, "nextNumber" | "sections"> | null {
  const course = (document as { course?: Partial<SlideCourse> } | null)?.course;
  if (!course || !Number.isInteger(course.nextNumber) || !Array.isArray(course.sections)) return null;
  const sections = course.sections.map(section => ({ ...section, slides: (Array.isArray(section?.slides) ? section.slides : []).filter(slide => typeof slide?.id === "string" && Number.isInteger(slide?.number)) }));
  return { nextNumber: course.nextNumber as number, sections };
}

/**
 * The course as its next version, or what keeps it from being published. `earlier` is every version published before,
 * oldest first, as each was kept. Reads no file.
 *
 * Anything the check marks "stops publishing" stops it, and nothing else does. Each slide keeps the number earlier
 * versions gave it, so a learner's saved place stays with its slide (keepPublishedNumbers).
 */
export function readyToPublish(course: SlideCourse, earlier: readonly unknown[] = []): Ready | Stopped | Unfit {
  const fits = checkSlideFile(toFile(course));
  if (!fits.ok) return { ok: false, stage: "format", problems: fits.problems };
  const stops = runChecks(fits.file.course).filter(item => item.stops);
  if (stops.length) return { ok: false, stage: "check", problems: stops.map(item => `${item.where}: ${item.words}`), stops: stops.map(item => item.key) };
  const kept = keepPublishedNumbers(fits.file.course, earlier.map(numbered).filter(entry => entry !== null));
  const before = fits.file.course.sections.flatMap(section => section.slides);
  const renumbered = kept === fits.file.course ? 0 : kept.sections.flatMap(section => section.slides).filter((slide, index) => slide.number !== before[index].number).length;
  const text = fileText(kept);
  // The packages are made from the kept text read back, as the website makes them from the version it stored.
  const opened = openSlideFile(JSON.parse(text));
  if (!opened.ok) return { ok: false, stage: "format", problems: opened.problems };
  return { ok: true, course: opened.file.course, file: opened.file, text, renumbered, names: packageNames(opened.file.course) };
}

export type PackageInput = {
  /** A version as it was kept: a slide course file. */
  file: SlideCourseFile;
  read: ReadFile;
  fixed: ReadFixed;
  /** The compression and checksum to use: the page's own (CompressionStream), or Node's zlib on the command line. */
  zip: AsyncZipTools;
  /** The application the packages are for. One DSD when nothing is said. */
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

/** What the first reading found of one file: its length and CRC-32. */
type Seen = { bytes: number; crc: number };
/** What the first reading of a course's files found: each file by the name the course gives it, and the captions files' bytes. */
type Gathered = { ok: true; seen: Map<string, Seen>; captions: Map<string, Uint8Array> };

/**
 * Reads each file once, one at a time, and keeps its length and checksum and nothing else, but for captions files:
 * those are small, and their words go into the course data. Stops when a file is not there or an own file is not the
 * file its name says.
 */
async function gather(items: readonly MediaItem[], read: ReadFile, zip: AsyncZipTools, progress: (words: string) => void): Promise<Gathered | FilesStopped> {
  const seen = new Map<string, Seen>(), captions = new Map<string, Uint8Array>();
  const missing: string[] = [], changed: string[] = [];
  let done = 0;
  for (const item of items) {
    const src = item.src!;
    const data = await read(item);
    const own = OWN_FILE.exec(src);
    if (!data) {
      if (!missing.includes(src)) missing.push(src);
    } else if (own && await sha256(data) !== own[1]) {
      if (!changed.includes(src)) changed.push(src);
    } else {
      seen.set(src, { bytes: data.length, crc: zip.crc32(data) >>> 0 });
      if (item.kind === "captions") captions.set(item.id, data);
    }
    done++;
    if (done === items.length || done % 10 === 0) progress(PUBLISH_WORDS.gathering(done, items.length));
  }
  if (missing.length || changed.length) {
    return { ok: false, stage: "files", missing, changed, problems: [
      ...(missing.length ? [WORDS.publish.missing(missing.length), ...missing] : []),
      ...(changed.length ? [PUBLISH_WORDS.changed(changed.length), ...changed] : []),
    ] };
  }
  return { ok: true, seen, captions };
}

/**
 * Reading a file a second time, for a zip. `again` gives the file's bytes when they are the bytes the first reading
 * found, and stops the zip when they are not. `tools` are the zip's tools: the checksum `again` has just worked out
 * is handed to the writer rather than worked out twice.
 */
function reading(read: ReadFile, seen: ReadonlyMap<string, Seen>, zip: AsyncZipTools): { again(item: MediaItem): Promise<Uint8Array>; tools: AsyncZipTools } {
  let last: Uint8Array | undefined, value = 0;
  return {
    async again(item) {
      const data = await read(item), first = seen.get(item.src!);
      const crc = data ? zip.crc32(data) >>> 0 : 0;
      if (!data || !first || data.length !== first.bytes || crc !== first.crc) throw new Error(PUBLISH_WORDS.moved(item.src!));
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
async function prepare({ file, read, fixed, zip, application = "dsd", progress = () => {} }: PackageInput): Promise<Prepared | FilesStopped | Unfit> {
  const fits = checkSlideFile(file);
  if (!fits.ok) return { ok: false, stage: "format", problems: fits.problems };
  const course = fits.file.course;
  const kit = await kitFiles(fixed);
  const gathered = await gather(mediaWithFiles(course), read, zip, progress);
  if (!gathered.ok) return gathered;
  const from = reading(read, gathered.seen, zip);
  let sources;
  try {
    // A package must hold every caption, so a captions file that cannot be read stops it.
    sources = slidePackageSources({ file: fits.file, captions: item => gathered.captions.get(item.id), read: from.again, kit, site: APPLICATIONS[application] });
  } catch (error) {
    return { ok: false, stage: "files", missing: [], changed: [], problems: [(error as Error).message] };
  }
  gathered.captions.clear();
  const names = packageNames(course);
  return { ok: true, file: fits.file, seen: gathered.seen, from, files: [zipped("web", names.web, sources.web, from.tools, progress), zipped("scorm", names.scorm, sources.scorm, from.tools, progress)] };
}

/**
 * The web copy and the TrainLink file of a kept version, in that order. This is what the website's two downloads of a
 * version are, and what `npm run course:export` writes for the same course file.
 *
 * Stops, and makes nothing, when a file the course names is not there, when an own file is not the file its name
 * says, or when a captions file cannot be read. Throws when the application's own files cannot be read.
 */
export async function packageVersion(input: PackageInput): Promise<Packaged | FilesStopped | Unfit> {
  const prepared = await prepare(input);
  return prepared.ok ? { ok: true, files: prepared.files } : prepared;
}

/** What a course file may hold, so that it opens again: the zip reader's own limits (scripts/courses/package/unzip.ts). */
export type CourseFileRoom = Pick<UnzipLimits, "entries" | "entryBytes" | "totalBytes">;

/**
 * Why a course's own files cannot go into a course file, in lines for a person; no lines when they can. A course file
 * that is written must open again, so nothing is written that the reader would refuse for its kind, size or number.
 */
function cannotHold(own: { files: OwnFile[]; unfit: string[] }, text: string, seen: ReadonlyMap<string, Seen>, room: CourseFileRoom): string[] {
  if (own.unfit.length) return [PUBLISH_WORDS.unfit(own.unfit.length), ...own.unfit];
  if (own.files.length > room.entries - 1) return [PUBLISH_WORDS.crowded(own.files.length, room.entries - 1)];
  const heavy = own.files.filter(file => seen.get(file.src)!.bytes > room.entryBytes).map(file => file.src);
  if (heavy.length) return [PUBLISH_WORDS.heavy(heavy.length, room.entryBytes), ...heavy];
  // Each character of the course's text is at most three bytes, and almost always one.
  const total = own.files.reduce((sum, file) => sum + seen.get(file.src)!.bytes, text.length);
  return total > room.totalBytes ? [PUBLISH_WORDS.full(total, room.totalBytes)] : [];
}

/** The course file of a course whose own files have been read once: the course's text, then each own file as it is. */
function courseFileOf(file: SlideCourseFile, text: string, from: Reading, progress: (words: string) => void): PackageFile {
  return zipped("course", courseFileName(file.course), courseFileSources(file, own => from.again(own.item), text), from.tools, progress);
}

export type CourseFileInput = Pick<PackageInput, "file" | "read" | "zip" | "progress"> & {
  /** What a course file may hold. The zip reader's limits when nothing is given. */
  room?: Partial<CourseFileRoom>;
};

/**
 * The course file of a course: one zip with the course and every file the author added to it, which opens in Course
 * Builder again (lib/slides/course-file.ts). Only the author's own files are read; a file the application has is not
 * part of a course file. A course need not pass the check to be kept this way.
 *
 * Stops, and makes nothing, when an own file is not there, is not the file its name says, is of a kind a course file
 * cannot hold yet, or when the files are larger or more than a course file can hold and still open again.
 */
export async function courseFile({ file, read, zip, progress = () => {}, room }: CourseFileInput): Promise<{ ok: true; file: PackageFile } | FilesStopped | Unfit> {
  const fits = checkSlideFile(file);
  if (!fits.ok) return { ok: false, stage: "format", problems: fits.problems };
  const own = ownFiles(fits.file.course), text = fileText(fits.file.course);
  const stopped = (problems: string[]): FilesStopped => ({ ok: false, stage: "files", missing: [], changed: [], problems });
  if (own.unfit.length) return stopped(cannotHold(own, text, new Map(), { ...UNZIP_LIMITS, ...room }));
  const gathered = await gather(own.files.map(found => found.item), read, zip, progress);
  if (!gathered.ok) return gathered;
  gathered.captions.clear();
  const problems = cannotHold(own, text, gathered.seen, { ...UNZIP_LIMITS, ...room });
  return problems.length ? stopped(problems) : { ok: true, file: courseFileOf(fits.file, text, reading(read, gathered.seen, zip), progress) };
}

export type PublishInput = Omit<PackageInput, "file"> & Pick<CourseFileInput, "room"> & {
  /** The course as the author has it now. */
  course: SlideCourse;
  /** Every version published before, oldest first, as each was kept. */
  earlier: readonly unknown[];
  /** The number this version is published as: a whole number above every earlier one. */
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
 * The course file is left out, with notes that say so and why, when the course's own files are of a kind, a size or a
 * number a course file cannot hold. The packages are still made.
 */
export async function publishSlideCourse({ course, earlier, number, room, ...rest }: PublishInput): Promise<Published | Stopped | Unfit | FilesStopped> {
  if (!Number.isInteger(number) || number < 1 || number <= earlier.length) throw new RangeError(PUBLISH_WORDS.number(number, earlier.length));
  const progress = rest.progress ?? (() => {});
  progress(PUBLISH_WORDS.checking);
  const ready = readyToPublish(course, earlier);
  if (!ready.ok) return ready;
  const prepared = await prepare({ ...rest, file: ready.file });
  if (!prepared.ok) return prepared;
  const problems = cannotHold(ownFiles(ready.course), ready.text, prepared.seen, { ...UNZIP_LIMITS, ...room });
  const files = problems.length ? prepared.files : [...prepared.files, courseFileOf(ready.file, ready.text, prepared.from, progress)];
  return { ...ready, number, files, notes: problems.length ? [PUBLISH_WORDS.leftOut, ...problems] : [] };
}
