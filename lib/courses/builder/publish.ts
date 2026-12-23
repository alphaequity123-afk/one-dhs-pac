/**
 * Publishing from the builder: the web copy and the TrainLink file (SCORM 1.2), made in the browser with the same
 * code the command line uses (lib/courses/engine/packages.ts). The fixed files and the application's own photographs,
 * recordings and documents are fetched from the application; the author's own files come from this browser, where
 * they are kept with the course. Nothing is sent anywhere: the packages are downloaded.
 */
import { APPLICATIONS, applicationOf, courseFiles, KIT, packages, type Kit, type KitName } from "@/lib/courses/engine/packages";
import { homeFor, type Course } from "@/lib/courses/schema";
import { crc32, zipAsync, type AsyncZipTools } from "@/scripts/courses/package/zip";
import { forPackages, toFile, type CourseFile, type Draft } from "./draft";
import type { PublishFolder } from "./host";
import { inFileName, isInFile } from "./in-file";
import type { Look } from "./look";
import { downloadParts, fileName, type CourseStore } from "./store";

/** In the browser, a zip is compressed with CompressionStream and checked with a small CRC-32 table. */
export const BROWSER_ZIP: AsyncZipTools = {
  deflate: async data => {
    const stream = new Blob([data as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new CompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  },
  crc32,
};

/** Reads one file the application serves, by its address; undefined when there is none. */
export type Fetch = (address: string) => Promise<Uint8Array | undefined>;

/** Fetches a file from the application this page is on. */
export const fromApplication: Fetch = async address => {
  const response = await fetch(address, { cache: "no-cache" });
  return response.ok ? new Uint8Array(await response.arrayBuffer()) : undefined;
};

export type Made = { web: Uint8Array; scorm: Uint8Array };
export type PublishInput = {
  /** The packages' name: small letters, numbers and hyphens. */
  id: string;
  course: Course;
  look: Look;
  /** The page of the application the course is on, if it has one. A course from the builder has none. */
  home?: string;
  /** The address the copy's links to the application open, when it is not the public address of the course's application. */
  address?: string;
  /** The author's own files, by their name under /course-media/in-file/. */
  files: Record<string, Blob | Uint8Array>;
  /** Where the fixed files and the application's media come from. */
  fetch?: Fetch;
  /** Where the zips are made; the command line hands over Node's zlib instead. */
  zip?: AsyncZipTools;
  /** Told what is happening, in words for the live region. */
  progress?: (words: string) => void;
};

/** Both packages' files, before they are zipped. */
export async function packageEntries({ id, course, look, home = "", address, files, fetch: get = fromApplication, progress = () => {} }: PublishInput) {
  const addresses = courseFiles(course);
  const kitNames = Object.keys(KIT) as KitName[];
  const total = addresses.length + kitNames.length;
  let done = 0;
  const step = () => { done++; if (done === total || done % 10 === 0) progress(`Gathering the course's files: ${done} of ${total}.`); };

  const kit = {} as Kit;
  for (const name of kitNames) {
    const data = await get(KIT[name]);
    if (!data) throw new Error(`Course Builder did not give ${KIT[name]}, one of its own files.`);
    kit[name] = data;
    step();
  }
  const found = new Map<string, Uint8Array>();
  for (const at of addresses) {
    if (isInFile(at)) {
      const own = files[inFileName(at)];
      if (own) found.set(at, own instanceof Uint8Array ? own : new Uint8Array(await own.arrayBuffer()));
    } else {
      const data = await get(at);
      if (data) found.set(at, data);
    }
    step();
  }
  return packages({ id, course, look, home, address, kit, file: at => found.get(at) });
}

/** Both packages, zipped. */
export async function makePackages(input: PublishInput): Promise<Made> {
  const progress = input.progress ?? (() => {});
  const { web, scorm } = await packageEntries(input);
  const tools = input.zip ?? BROWSER_ZIP;
  progress("Making the web copy.");
  const webZip = await zipAsync(web, tools);
  progress("Making the TrainLink file.");
  const scormZip = await zipAsync(scorm, tools);
  return { web: webZip, scorm: scormZip };
}

/**
 * What an author reads when a package could not be made: what could not be done, in plain words, and what to do next.
 * The browser's own message is never shown.
 */
export function packageFailure(error: unknown, what: "web" | "scorm"): string {
  const thing = what === "web" ? "The web copy" : "The TrainLink file";
  const said = error instanceof Error ? `${error.name} ${error.message}` : "";
  if (typeof CompressionStream === "undefined" || /CompressionStream/.test(said)) return `${thing} could not be made, because this copy of Course Builder cannot make zip files. Install the current version of Course Builder, and publish from there.`;
  if (/not there/.test(said)) return `${thing} could not be made, because some photographs, recordings or documents the course uses could not be found. Close Course Builder, open it again and try again. If it happens again, open Files to see each file the course uses.`;
  if (/did not give|fetch|network|load failed/i.test(said)) return `${thing} could not be made, because Course Builder's own files could not be read. Close Course Builder, open it again and try again.`;
  if (/quota|memory|RangeError|allocation/i.test(said)) return `${thing} could not be made, because the course is too large to package at once. Close other programs, then try again.`;
  return `${thing} could not be made. Try again. The course is kept as it is.`;
}

/** A package's name, from the course file's name: "meeting-a-new-colleague". */
export const packageId = (courseFileName: string) => courseFileName.replace(/\.course\.json$/, "").replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "") || "course";

/** A course that can be published: as its packages carry it, as its course file holds it, and the names of its three files. */
export type Ready = { course: Course; file: CourseFile; names: { web: string; scorm: string; course: string } };

/**
 * The course as it will be published, or why it cannot be. It is checked as the command line checks it: the Toolkit
 * course with its worksheets, any other course on its own.
 */
export function readyToPublish(draft: Draft, id?: string): ({ ok: true } & Ready) | { ok: false; problem: string } {
  const checked = forPackages(draft);
  if (!checked.ok) return checked;
  const file = toFile(draft);
  // The course's id names the files when its title has no plain letter to name them by.
  const course = fileName(file.course.title, id), name = packageId(course);
  return { ok: true, course: checked.course, file, names: { web: `${name}-web.zip`, scorm: `${name}-scorm12.zip`, course } };
}

/** One published file: its name, its size in bytes, and what it is for, in words an author reads. */
export type PublishedFile = { kind: "web" | "scorm" | "course"; name: string; bytes: number; use: string };
export type PublishedCourse =
  | { ok: true; files: PublishedFile[]; /** Files the course names that are not kept with it. */ absent: string[] }
  /** `make`: the packages could not be made. `write`: they could not all be written into the folder. */
  | { ok: false; stage: "make" | "write"; error: unknown };

/**
 * Publishes a course into a folder: the web copy, the TrainLink file (SCORM 1.2) and the course file, in that order.
 * The Publish window and the application's own self-check (desktop/renderer/self-check.ts) both publish through here,
 * so what the self-check proves is what an author gets.
 */
export async function publishInto(ready: Ready, { id, store, into, fetch: get, progress = () => {} }: {
  /** The course's id where it is kept. */
  id: string; store: CourseStore; into: PublishFolder; fetch: Fetch;
  /** Told what is happening, in words for the live region. */
  progress?: (words: string, stage: "making" | "writing") => void;
}): Promise<PublishedCourse> {
  let made: Made, kept: Awaited<ReturnType<CourseStore["listFiles"]>>;
  try {
    kept = await store.listFiles(id);
    made = await makePackages({
      id: packageId(ready.names.course), course: ready.course, look: ready.file.look, home: homeFor(ready.course), files: Object.fromEntries(kept.map(item => [item.file, item.data])),
      fetch: get, progress: words => progress(words, "making"),
    });
  } catch (error) { return { ok: false, stage: "make", error }; }
  try {
    progress("Writing the files into the folder…", "writing");
    await into.write(ready.names.web, made.web);
    await into.write(ready.names.scorm, made.scorm);
    const parts = await downloadParts(id, ready.file, kept);
    await into.write(ready.names.course, parts.parts);
    const application = APPLICATIONS[applicationOf(ready.file.course)].name;
    return { ok: true, absent: parts.absent, files: [
      { kind: "web", name: ready.names.web, bytes: made.web.length, use: "The web copy. Unzip it and open index.html to see the course in a browser, or put its files on any web server." },
      { kind: "scorm", name: ready.names.scorm, bytes: made.scorm.length, use: "The TrainLink file (SCORM 1.2). Add it to a learning system such as TrainLink as it is, without unzipping it." },
      { kind: "course", name: ready.names.course, bytes: parts.size, use: `The course file. Keep it: it opens in Course Builder again at any time, with everything in the course. ${application} cannot show a course from this file as a page yet.` },
    ] };
  } catch (error) { return { ok: false, stage: "write", error }; }
}
