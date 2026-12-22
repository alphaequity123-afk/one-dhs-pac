/**
 * Publishing a slide course where there is no server: in Course Builder on a person's own computer, in a page, or in a
 * test. The website does the same work in three places (the versions handler checks and numbers a version, the store
 * keeps it, lib/slides/server/packages.ts makes each download); this is that work in one place with nothing of the
 * website in it. Whoever calls it hands over the course, the versions published before, a way to read each of the
 * course's files, a way to read the player's fixed files, and the compression to use.
 *
 * What it gives for a course and a version is what the website gives, byte for byte, when it is handed the same
 * compression (tests/slides-desktop-publish.test.ts): the kept version's text, the web copy and the TrainLink file
 * (SCORM 1.2). Both packages come from scripts/courses/package/slides.ts, the one packager for slide courses.
 *
 * - Nothing here needs Node, a server or a database, and nothing is fetched: every byte comes through `read` and
 *   `fixed`.
 * - An author's own file is named by its SHA-256 ("bucket:<sha256>.<ending>"). Each one is checked against its name as
 *   it is read, so a package never holds a file other than the one the course names.
 * - The application a package is for (One DSD or One DHS) is the caller's to say. A slide course does not say it: the
 *   slide format has no field for it.
 *
 * Imports here are relative, so scripts can load this file with Node as it is.
 */
import { WORDS } from "./builder-words.ts";
import { runChecks } from "./checks.ts";
import { fileText, toFile } from "./draft.ts";
import { keepPublishedNumbers } from "./ids.ts";
import { openSlideFile } from "./migrate.ts";
import { checkSlideFile, type MediaItem, type SlideCourse, type SlideCourseFile } from "./schema.ts";
import type { CourseSite } from "../../scripts/courses/package/page.ts";
import { learnerCopy, mediaWithFiles, packageNames, SLIDE_KIT, slidePackages, type SlideKit, type SlideKitName } from "../../scripts/courses/package/slides.ts";
import { zipAsync, type AsyncZipTools } from "../../scripts/courses/package/zip.ts";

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
} as const;

/** Words for what stops a package, beside the ones the Publish dialog already has (WORDS.publish). */
export const PUBLISH_WORDS = {
  checking: "Checking the course.",
  gathering: (done: number, total: number) => `Gathering the course's files: ${done} of ${total}.`,
  making: { web: "Making the web copy.", scorm: "Making the TrainLink file." },
  changed: (n: number) => n === 1
    ? "A file the course names is not the file that was added to it. Add it to the course again:"
    : `${n} files the course names are not the files that were added to them. Add them to the course again:`,
  notGiven: (address: string) => `The application did not give ${address}, one of its own files.`,
  number: (number: unknown, earlier: number) => `A version number is a whole number above the ${earlier} published before; ${String(number)} is not.`,
} as const;

/** Reads one of the course's files: an own file ("bucket:<sha256>.<ending>") or one the application has ("/path"). Nothing when it is not there. */
export type ReadFile = (item: MediaItem) => Promise<Uint8Array | undefined> | Uint8Array | undefined;
/** Reads one of the player's fixed files by the address the application has it at (SLIDE_KIT). Nothing when it is not there. */
export type ReadFixed = (address: string) => Promise<Uint8Array | undefined> | Uint8Array | undefined;

/** One published file. Its bytes are made when `data()` is read, in order, and are never all held at once by this code. */
export type PackageFile = { kind: "web" | "scorm"; name: string; use: string; data(): AsyncIterable<Uint8Array> };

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

const OWN = /^bucket:([a-f0-9]{64})\.[a-z0-9]{2,5}$/;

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

async function sha256(data: Uint8Array): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error("This place cannot check a file against its name: it has no SHA-256.");
  return [...new Uint8Array(await subtle.digest("SHA-256", data as Uint8Array<ArrayBuffer>))].map(byte => byte.toString(16).padStart(2, "0")).join("");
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

/**
 * The web copy and the TrainLink file of a kept version, in that order. This is what the website's two downloads of a
 * version are, and what `npm run course:export` writes for the same course file.
 *
 * Stops, and makes nothing, when a file the course names is not there, when an own file is not the file its name
 * says, or when a captions file cannot be read. Throws when the application's own files cannot be read.
 */
export async function packageVersion({ file, read, fixed, zip, application = "dsd", progress = () => {} }: PackageInput): Promise<Packaged | FilesStopped | Unfit> {
  const fits = checkSlideFile(file);
  if (!fits.ok) return { ok: false, stage: "format", problems: fits.problems };
  const course = fits.file.course;
  const kit = await kitFiles(fixed);

  const items = mediaWithFiles(course);
  const media = new Map<string, Uint8Array>();
  const missing: string[] = [], changed: string[] = [];
  let done = 0;
  for (const item of items) {
    const data = await read(item);
    const own = OWN.exec(item.src!);
    if (!data) missing.push(item.src!);
    else if (own && await sha256(data) !== own[1]) changed.push(item.src!);
    else media.set(item.id, data);
    done++;
    if (done === items.length || done % 10 === 0) progress(PUBLISH_WORDS.gathering(done, items.length));
  }
  if (missing.length || changed.length) {
    return { ok: false, stage: "files", missing, changed, problems: [
      ...(missing.length ? [WORDS.publish.missing(missing.length), ...missing] : []),
      ...(changed.length ? [PUBLISH_WORDS.changed(changed.length), ...changed] : []),
    ] };
  }
  try {
    // A package must hold every caption, so a captions file that cannot be read stops it.
    learnerCopy(course, item => media.get(item.id));
  } catch (error) {
    return { ok: false, stage: "files", missing: [], changed: [], problems: [(error as Error).message] };
  }

  const made = slidePackages({ file: fits.file, media, kit, site: APPLICATIONS[application] });
  const names = packageNames(course);
  const packed = (kind: "web" | "scorm"): PackageFile => ({
    kind, name: names[kind], use: FILE_USES[kind],
    data: async function* () {
      progress(PUBLISH_WORDS.making[kind]);
      yield await zipAsync(made[kind], zip);
    },
  });
  return { ok: true, files: [packed("web"), packed("scorm")] };
}

export type PublishInput = Omit<PackageInput, "file"> & {
  /** The course as the author has it now. */
  course: SlideCourse;
  /** Every version published before, oldest first, as each was kept. */
  earlier: readonly unknown[];
  /** The number this version is published as: a whole number above every earlier one. */
  number: number;
};

export type Published = Ready & { number: number; files: PackageFile[] };

/**
 * Publishes a course as version `number`: runs the check, keeps each slide's number, and gives the version's text and
 * its files. Keep `text` as the version first, then write each file from its `data()`: the files are made from that
 * text, so a package always matches a kept version.
 */
export async function publishSlideCourse({ course, earlier, number, ...rest }: PublishInput): Promise<Published | Stopped | Unfit | FilesStopped> {
  if (!Number.isInteger(number) || number < 1 || number <= earlier.length) throw new RangeError(PUBLISH_WORDS.number(number, earlier.length));
  (rest.progress ?? (() => {}))(PUBLISH_WORDS.checking);
  const ready = readyToPublish(course, earlier);
  if (!ready.ok) return ready;
  const packaged = await packageVersion({ ...rest, file: ready.file });
  if (!packaged.ok) return packaged;
  return { ...ready, number, files: packaged.files };
}
