/**
 * Publishing from the builder: the web copy and the TrainLink file (SCORM 1.2), made in the browser with the same
 * code the command line uses (lib/courses/engine/packages.ts). The fixed files and the application's own photographs,
 * recordings and documents are fetched from the application; the author's own files come from this browser, where
 * they are kept with the course. Nothing is sent anywhere: the packages are downloaded.
 */
import { courseFiles, KIT, packages, type Kit, type KitName } from "@/lib/courses/engine/packages";
import type { Course } from "@/lib/courses/schema";
import { crc32, zipAsync, type AsyncZipTools } from "@/scripts/courses/package/zip";
import { inFileName, isInFile } from "./in-file";
import type { Look } from "./look";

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
