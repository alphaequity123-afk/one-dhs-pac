/**
 * The self-check, main side: "Course Builder.exe" --self-check <folder>, and the same for Slide Builder.
 *
 * It proves an installed copy works without touching a person's courses or their screen. The application runs with a
 * courses folder and a data folder of its own inside <folder>, in a window that is never shown. The page writes and
 * publishes a small course with the builder's own code (renderer/self-check.ts). This module then looks at the disk for
 * itself: the web copy holds index.html, the TrainLink file holds imsmanifest.xml and the page it starts, the course in
 * the courses folder is the course that was published, and nothing was left half-written. It writes
 * <folder>/self-check.json, and the application ends with code 0 only when every step passed.
 *
 * The command, its folder, the network record and the report are the same for both programs, and so are the looks at
 * the two packages. What else is looked for on the disk is each program's own: checkOnDisk here is Course Builder's,
 * and Slide Builder's is in slides/main/self-check.ts.
 *
 * This module knows nothing of Electron: main.ts hands it what the page gave back and what the session saw, so the
 * tests call it directly.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { basename, isAbsolute, join, relative, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import type { PageResult, Step } from "../shared/self-check";
import { COURSE_ID, isSafeName } from "./names";
import type { NetRecord } from "./net-record";
import { zipFile, zipFiles } from "./zip-read";

export const SWITCH = "--self-check";
export const REPORT = "self-check.json";
/** The longest the whole check may take before it is stopped and reported as not finished. */
export const TIME_LIMIT = 4 * 60 * 1000;
/** No file the check reads back is larger than this. */
const READ_LIMIT = 256 * 1024 * 1024;

/** The folder a self-check was asked for on the command line; a problem in words when the folder is not named. */
export function selfCheckAsked(argv: readonly string[]): { folder: string } | { problem: string } | undefined {
  for (const [at, word] of argv.entries()) {
    if (word === SWITCH) {
      const next = argv[at + 1];
      return next && !next.startsWith("--") ? { folder: resolve(next) } : { problem: `${SWITCH} needs a folder after it: ${SWITCH} <folder>` };
    }
    if (word.startsWith(`${SWITCH}=`)) {
      const folder = word.slice(SWITCH.length + 1);
      return folder ? { folder: resolve(folder) } : { problem: `${SWITCH} needs a folder after it: ${SWITCH} <folder>` };
    }
  }
  return undefined;
}

export type Places = { folder: string; courses: string; data: string; report: string; record: string };
export const placesIn = (folder: string): Places => ({ folder, courses: join(folder, "courses"), data: join(folder, "user-data"), report: join(folder, REPORT), record: join(folder, "network-record.json") });

/**
 * Makes the folder ready: it is made if it is not there, and it must not already hold an earlier run. Nothing is ever
 * removed from it, so a folder named by mistake loses nothing.
 */
export function readyFolder(places: Places): Step {
  const step = "The folder for the self-check is ready";
  try {
    mkdirSync(places.folder, { recursive: true });
    for (const inside of [places.courses, places.data]) {
      if (existsSync(inside) && (!statSync(inside).isDirectory() || readdirSync(inside).length)) return { step, result: "fail", reason: `${inside} already holds something, perhaps from an earlier run. Give the self-check a new or empty folder. Nothing in this one was removed or changed; only this report was written.` };
    }
    mkdirSync(places.courses, { recursive: true });
    mkdirSync(places.data, { recursive: true });
    return { step, result: "pass", reason: `Courses are kept in ${places.courses} and the application's own data in ${places.data}, for this check only.` };
  } catch (error) {
    return { step, result: "fail", reason: `${places.folder} could not be made ready: ${error instanceof Error ? error.message : String(error)}` };
  }
}

const isStep = (value: unknown): value is Step => Boolean(value) && typeof value === "object" && typeof (value as Step).step === "string" && ((value as Step).result === "pass" || (value as Step).result === "fail") && typeof (value as Step).reason === "string";

/** What the page gave back, with anything that is not as expected left out. The page's word is checked, not trusted. */
export function readPageResult(value: unknown): PageResult {
  const raw = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const result: PageResult = { steps: Array.isArray(raw.steps) ? raw.steps.filter(isStep).map(({ step, result: passed, reason }) => ({ step, result: passed, reason })) : [] };
  const course = raw.course as { id?: unknown; title?: unknown } | undefined;
  if (course && typeof course.id === "string" && COURSE_ID.test(course.id) && typeof course.title === "string") result.course = { id: course.id, title: course.title };
  const published = raw.published as { folder?: unknown; files?: unknown } | undefined;
  if (published && typeof published.folder === "string" && Array.isArray(published.files)) {
    const files = published.files.filter((file): file is { kind: "web" | "scorm" | "course"; name: string; bytes: number } =>
      Boolean(file) && typeof file === "object" && ["web", "scorm", "course"].includes((file as { kind: string }).kind) && typeof (file as { name: unknown }).name === "string" && isSafeName((file as { name: string }).name) && typeof (file as { bytes: unknown }).bytes === "number");
    result.published = { folder: published.folder, files: files.map(({ kind, name, bytes }) => ({ kind, name, bytes })) };
  }
  return result;
}

class Problem extends Error {}
/** Goes on when `value` is there; otherwise the look at the disk stops with these words. */
export function sure(value: unknown, words: string): asserts value { if (!value) throw new Problem(words); }
/** What became of one look at the disk: what it saw, or the words it stopped with. */
export const passed = (step: string, reason: string): Step => ({ step, result: "pass", reason });
export const didNotPass = (step: string, error: unknown): Step => ({ step, result: "fail", reason: error instanceof Problem ? error.message : `It could not be checked: ${error instanceof Error ? error.message : String(error)}` });
const inside = (folder: string, path: string) => { const from = relative(folder, path); return Boolean(from) && !from.startsWith("..") && !isAbsolute(from); };
export const everyFile = (folder: string): string[] => existsSync(folder) ? readdirSync(folder, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? everyFile(join(folder, entry.name)) : [join(folder, entry.name)]) : [];
export function read(path: string): Buffer {
  sure(existsSync(path), `${basename(path)} is not there.`);
  sure(statSync(path).size <= READ_LIMIT, `${basename(path)} is too large for this check to read.`);
  return readFileSync(path);
}

/** One of the three files the page published, read from the disk: inside the check's own courses folder, and nowhere else. */
export function published(places: Places, page: PageResult, kind: "web" | "scorm" | "course"): { path: string; name: string; bytes: Buffer } {
  sure(page.published, "The page did not publish, so there is no file to look at.");
  sure(inside(join(places.courses, "Published"), resolve(page.published.folder)), "The files were published outside the self-check's own courses folder.");
  const file = page.published.files.find(one => one.kind === kind);
  sure(file, "The page did not name this file.");
  const path = join(page.published.folder, file.name);
  return { path, name: file.name, bytes: read(path) };
}
/** The web copy, once it is seen to be a zip file that holds a page to start from. */
export function webCopy(places: Places, page: PageResult): { name: string; bytes: Buffer; names: string[] } {
  const { name, bytes } = published(places, page, "web");
  const names = zipFiles(bytes).map(file => file.name);
  sure(names.includes("index.html"), `${name} holds no index.html.`);
  const first = zipFile(bytes, "index.html");
  sure(first && /<html/i.test(Buffer.from(first).toString("utf8", 0, 2000)), `index.html in ${name} is not a page.`);
  return { name, bytes, names };
}
/** The TrainLink file, once it is seen to hold imsmanifest.xml and the page that starts. */
export function trainLinkFile(places: Places, page: PageResult): { name: string; bytes: Buffer; names: string[]; starts: string } {
  const { name, bytes } = published(places, page, "scorm");
  const names = zipFiles(bytes).map(file => file.name);
  const manifest = zipFile(bytes, "imsmanifest.xml");
  sure(manifest, `${name} holds no imsmanifest.xml.`);
  const starts = /<resource\b[^>]*\bhref="([^"]+)"/.exec(Buffer.from(manifest).toString("utf8"))?.[1];
  sure(starts, `imsmanifest.xml in ${name} does not say which page starts the course.`);
  sure(names.includes(starts), `imsmanifest.xml in ${name} starts ${starts}, which is not in the file.`);
  return { name, bytes, names, starts };
}
/** That no temporary file is left in the courses folder, in words. */
export function nothingUnfinished(places: Places): string {
  const left = everyFile(places.courses).filter(path => path.endsWith(".tmp"));
  sure(left.length === 0, `${left.length === 1 ? "A temporary file was" : `${left.length} temporary files were`} left behind: ${left.map(path => relative(places.courses, path)).join(", ")}.`);
  return `The courses folder holds ${everyFile(places.courses).length} files, and none of them is a temporary file.`;
}

/**
 * What the files on the disk show, looked at from outside the page: the two packages, the course file, the course as
 * it is kept, and that nothing was left half-written.
 */
export function checkOnDisk(places: Places, page: PageResult): Step[] {
  const steps: Step[] = [];
  const step = (name: string, work: () => string) => { try { steps.push(passed(name, work())); } catch (error) { steps.push(didNotPass(name, error)); } };

  step("The web copy is a zip file that holds index.html", () => {
    const { name, bytes, names } = webCopy(places, page);
    return `${name} (${bytes.length} bytes) holds index.html and ${names.length - 1} other files.`;
  });

  step("The TrainLink file (SCORM 1.2) holds imsmanifest.xml and the page it starts", () => {
    const { name, bytes, names, starts } = trainLinkFile(places, page);
    return `${name} (${bytes.length} bytes) holds imsmanifest.xml, which starts ${starts}, and that page is in the file with ${names.length - 2} others.`;
  });

  step("The course kept in the folder is the course that was published", () => {
    sure(page.course, "The page did not say which course it wrote.");
    const folder = join(places.courses, "Courses", page.course.id);
    const kept = JSON.parse(read(join(folder, "course.json")).toString("utf8")) as { title?: string; file?: { course?: { lessons?: { blocks?: unknown[] }[] } } };
    const file = JSON.parse(published(places, page, "course").bytes.toString("utf8")) as { format?: string; course?: unknown; media?: Record<string, { data?: string }> };
    sure(file.format === "course-builder", "The published course file is not in the form Course Builder writes.");
    sure(kept.file?.course && isDeepStrictEqual(kept.file.course, file.course), "The course in the courses folder and the published course file do not hold the same course.");
    const media = Object.entries(file.media ?? {});
    sure(media.length === 1, `The published course file holds ${media.length} files of the author's own; it should hold the one photograph.`);
    for (const [name, entry] of media) {
      sure(isSafeName(name), "The published course file names a file in a way Course Builder does not.");
      sure(read(join(folder, "files", name)).toString("base64") === entry.data, `${name} in the published course file is not the photograph kept beside the course.`);
    }
    const lessons = kept.file.course.lessons ?? [];
    return `“${kept.title}” in ${folder} and the published course file hold the same course: ${lessons.length} lessons, ${lessons.reduce((sum, lesson) => sum + (lesson.blocks?.length ?? 0), 0)} blocks, and the photograph, byte for byte.`;
  });

  step("Nothing was left half-written", () => nothingUnfinished(places));
  return steps;
}

/**
 * What the session and the engine's own network record saw. Both must show nothing. The number is of two things added
 * together: requests to other addresses that the application refused, and entries in the engine's record that show the
 * network was used or asked (net-record.ts says which entries those are). An entry is not a request: one search for a
 * proxy writes dozens. Entries the record names and does not count are said too, whether the step passes or not.
 */
export function networkStep(refused: string[], record: NetRecord | { problem: string }): { step: Step; outbound: number } {
  const step = "Nothing was sent or fetched over the network";
  if ("problem" in record) return { step: { step, result: "fail", reason: `The engine's network record could not be read, so this could not be proved: ${record.problem}` }, outbound: refused.length };
  const outbound = refused.length + record.network.length;
  const refusedWords = `The application refused ${refused.length} ${refused.length === 1 ? "request" : "requests"} to other addresses`;
  const kinds = [...new Set(record.noted)].map(name => { const times = record.noted.filter(one => one === name).length; return times > 1 ? `${name}, ${times} times` : name; });
  const notedWords = kinds.length ? ` Seen and not counted, because nothing is sent when the engine writes them: ${kinds.join("; ")}.` : "";
  if (outbound) {
    const listed = (label: string, list: string[]) => list.length ? ` ${label}${list.length > 10 ? `, the first 10 of ${list.length}` : ""}: ${list.slice(0, 10).join("; ")}.` : "";
    const entries = `${record.network.length} ${record.network.length === 1 ? "entry" : "entries"}`;
    return { step: { step, result: "fail", reason: `${refusedWords}, and the engine's own network record holds ${entries} of the network being used or asked.${listed("Refused", refused)}${listed("In the record", record.network)}${listed("Addresses named there", record.addresses)}${notedWords}` }, outbound };
  }
  return { step: { step, result: "pass", reason: `${refusedWords}, and the engine's own network record (${record.events} entries) holds no request, no search for a proxy, no name looked up and no connection.${notedWords}` }, outbound: 0 };
}

export type About = { name: string; version: string; electron: string; chromium: string; node: string; platform: string; arch: string; system: string; packaged: boolean };
export type Report = {
  check: string; passed: boolean; application: string; version: string; electron: string; chromium: string; node: string;
  platform: string; arch: string; system: string; packaged: boolean; started: string; milliseconds: number; outboundRequests: number; windowShown: boolean;
  folder: string; steps: Step[];
};

/** The report, from everything that was checked. It passes only when every step passed and nothing left the computer. */
export function makeReport(about: About, places: Places, started: number, steps: Step[], outbound: number, windowShown: boolean, now = Date.now()): Report {
  return {
    check: `${about.name} self-check`, passed: steps.length > 0 && steps.every(step => step.result === "pass") && outbound === 0 && !windowShown,
    application: about.name, version: about.version, electron: about.electron, chromium: about.chromium, node: about.node,
    platform: about.platform, arch: about.arch, system: about.system, packaged: about.packaged,
    started: new Date(started).toISOString(), milliseconds: now - started, outboundRequests: outbound, windowShown, folder: places.folder, steps,
  };
}

/**
 * Writes the report whole or not at all: to a file beside it first, then renamed over it. It is written in one go and
 * without waiting, because it is the last thing the application does before it ends.
 */
export function writeReport(places: Places, report: Report) {
  const beside = `${places.report}.tmp`;
  writeFileSync(beside, `${JSON.stringify(report, null, 2)}\n`);
  renameSync(beside, places.report);
}
