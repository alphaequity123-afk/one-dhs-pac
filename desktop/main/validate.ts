/**
 * Every value the page sends over the bridge is checked here before the main process acts on it. The page is the
 * application's own, but it shows course files that came from elsewhere, so nothing it sends is trusted: an id must be
 * an id, a name must be a name the builder gives, a size must be within what a course can hold, and nothing may name a
 * place on the disk.
 */
import { FILE_TYPES, fitsName } from "../../lib/courses/builder/in-file";
import { CHUNK } from "../shared/bridge";
import { COURSE_ID, isSafeName } from "./names";

/** A request the main process will not act on. Its words are safe to show; they never hold a path. */
export class Refused extends Error { constructor(message = "Course Builder did not understand that request.") { super(message); this.name = "Refused"; } }
const refuse = (): never => { throw new Refused(); };

const isObject = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;
const str = (value: unknown, max: number): string => typeof value === "string" && value.length <= max ? value : refuse();
const count = (value: unknown): number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : refuse();
const only = (value: Record<string, unknown>, names: string[]) => { for (const name of Object.keys(value)) if (!names.includes(name)) refuse(); };

/** The most a course's words can come to as JSON. The Toolkit course is under one megabyte. */
export const RECORD_LIMIT = 64 * 1024 * 1024;
/** The most one file an author adds can be here. The builder itself stops at 20 MB; a course file may bring more. */
export const OWN_FILE_LIMIT = 128 * 1024 * 1024;
/** The most one saved or published file can come to. */
export const WRITE_LIMIT = 4 * 1024 * 1024 * 1024;
const REASONS = ["restore", "replace", "daily", "elsewhere"];

export const courseId = (value: unknown): string => typeof value === "string" && COURSE_ID.test(value) ? value : refuse();
export const versionTime = (value: unknown): number => count(value);
export const token = (value: unknown): string => typeof value === "string" && /^[a-f0-9]{32}$/.test(value) ? value : refuse();
export const how = (value: unknown): "move" | "use" => value === "move" || value === "use" ? value : refuse();
export const flag = (value: unknown): boolean => typeof value === "boolean" ? value : refuse();
export const nothing = (value: unknown): undefined => value === undefined ? undefined : refuse();
/** Where another copy of a course was found, and its name: a plain .json file name, never a path. */
export const copyWhere = (value: unknown): "course" | "versions" => value === "course" || value === "versions" ? value : refuse();
export const copyName = (value: unknown): string => typeof value === "string" && value.length <= 200 && /\.json$/i.test(value) && isSafeName(value) ? value : refuse();
/** A course put aside as text: the words of a course file, no larger than a course's words can be. */
export const asideText = (value: unknown): string => str(value, RECORD_LIMIT);

/** The name of a file an author added, as the builder gives one, with a type a course can hold. */
export function ownFile(name: unknown, type: unknown): { file: string; type: string } {
  if (typeof name !== "string" || typeof type !== "string" || !FILE_TYPES[type] || !fitsName(name, type) || !isSafeName(name)) refuse();
  return { file: name as string, type: type as string };
}
/** The name alone, where the type is not sent: an ending a course can hold. */
export function ownName(name: unknown): string {
  const ending = typeof name === "string" ? name.split(".").pop() : "";
  const type = Object.keys(FILE_TYPES).find(key => FILE_TYPES[key].ending === ending);
  return type ? ownFile(name, type).file : refuse();
}

function courseFile(value: unknown): Record<string, unknown> {
  if (!isObject(value) || !isObject(value.course)) refuse();
  return value as Record<string, unknown>;
}
const order = (value: unknown): string[] | undefined => value === undefined ? undefined : Array.isArray(value) && value.length <= 1000 && value.every(item => typeof item === "string" && item.length <= 200) ? value as string[] : refuse();
const sized = <T>(value: T): T => { if (JSON.stringify(value).length > RECORD_LIMIT) refuse(); return value; };

/** A course as the builder keeps it (CourseRecord). */
export function record(value: unknown) {
  if (!isObject(value)) return refuse();
  only(value, ["id", "file", "openedOrder", "title", "lessons", "blocks", "changed", "fingerprint", "downloaded"]);
  const out = {
    id: courseId(value.id), file: courseFile(value.file), ...(order(value.openedOrder) ? { openedOrder: value.openedOrder as string[] } : {}),
    title: str(value.title, 2000), lessons: count(value.lessons), blocks: count(value.blocks), changed: count(value.changed), fingerprint: str(value.fingerprint, 200),
    ...(value.downloaded === undefined ? {} : { downloaded: str(value.downloaded, 200) }),
  };
  return sized(out);
}
/** A kept version of a course (VersionRecord). */
export function version(value: unknown) {
  if (!isObject(value)) return refuse();
  only(value, ["course", "time", "name", "reason", "file", "openedOrder", "title", "lessons", "blocks"]);
  const out = {
    course: courseId(value.course), time: versionTime(value.time),
    ...(value.name === undefined ? {} : { name: str(value.name, 500) }),
    ...(value.reason === undefined ? {} : { reason: REASONS.includes(value.reason as string) ? value.reason as string : refuse() }),
    file: courseFile(value.file), ...(order(value.openedOrder) ? { openedOrder: value.openedOrder as string[] } : {}),
    title: str(value.title, 2000), lessons: count(value.lessons), blocks: count(value.blocks),
  };
  return sized(out);
}
/** What is kept about a file an author added. */
export function about(value: unknown) {
  if (!isObject(value)) return refuse();
  only(value, ["course", "file", "type", "name", "print"]);
  const { file, type } = ownFile(value.file, value.type);
  return { course: courseId(value.course), file, type, name: str(value.name, 400), print: /^[a-f0-9]{8,128}$/.test(str(value.print, 128)) ? value.print as string : refuse() };
}
/** Bytes, up to a limit. */
export function bytes(value: unknown, limit: number): Uint8Array {
  return value instanceof Uint8Array && value.byteLength <= limit ? value : refuse();
}
export const chunk = (value: unknown) => bytes(value, CHUNK);

/** A name to offer in the Save window: a course file. Only the name is used, never a folder. */
export function saveName(value: unknown): string {
  const name = str(value, 200);
  return /^[a-z0-9][a-z0-9-]{0,150}\.course\.json$/.test(name) && isSafeName(name) ? name : refuse();
}
/** The name of one of the three files Publish writes. */
export function publishedName(value: unknown): string {
  const name = str(value, 200);
  return /^[a-z0-9][a-z0-9-]{0,150}(-web\.zip|-scorm12\.zip|\.course\.json)$/.test(name) && isSafeName(name) ? name : refuse();
}
/** The course a folder under Published is for. */
export function publishing(value: unknown): { id: string; title: string } {
  if (!isObject(value)) return refuse();
  only(value, ["id", "title"]);
  return { id: courseId(value.id), title: str(value.title, 2000) };
}
