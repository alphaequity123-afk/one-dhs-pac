/**
 * Every value Slide Builder's page sends over the bridge is checked here before the main process acts on it, as
 * Course Builder's are (main/validate.ts, whose checks are used wherever the value is the same kind of thing). The
 * page is the application's own, but it shows course files that came from elsewhere, so nothing it sends is trusted:
 * an id must be an id, a name must be a name the application gives, and nothing may name a place on the disk.
 */
import { ID_PATTERN } from "../../../lib/slides/ids";
import { isSafeName } from "../../main/names";
import { RECORD_LIMIT, Refused } from "../../main/validate";
import { SLIDE_FILE, type SlideFileKind, type SlidePackageKind, type SlideVersionReason } from "../shared/bridge";

export { chunk, flag, how, nothing, token, versionTime } from "../../main/validate";

export const NOT_UNDERSTOOD = "Slide Builder did not understand that request.";
const refuse = (): never => { throw new Refused(NOT_UNDERSTOOD); };
const isObject = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;
const only = (value: Record<string, unknown>, names: string[]) => { for (const name of Object.keys(value)) if (!names.includes(name)) refuse(); };
const KINDS: readonly SlideFileKind[] = ["picture", "audio", "captions", "document"];
const REASONS: readonly SlideVersionReason[] = ["daily", "replace", "restore", "elsewhere"];

/** A slide course's id, as the slide builder gives one (lib/slides/ids.ts): never a name Windows keeps, never a path. */
export const slideId = (value: unknown): string => typeof value === "string" && ID_PATTERN.test(value) ? value : refuse();
/** The word that stands for a kept course's text: a SHA-256. */
export const print = (value: unknown): string => typeof value === "string" && /^[a-f0-9]{64}$/.test(value) ? value : refuse();
/** The number of a published version: 1 and up. */
export const number = (value: unknown): number => typeof value === "number" && Number.isSafeInteger(value) && value >= 1 && value <= 999_999_999 ? value : refuse();
/** Which of a published version's two packages. */
export const packageKind = (value: unknown): SlidePackageKind => value === "web" || value === "scorm12" ? value : refuse();
/** The name a kept file has in its course's folder: the SHA-256 of its bytes and an ending a slide course takes. */
export const fileName = (value: unknown): string => typeof value === "string" && SLIDE_FILE.test(value) ? value : refuse();
/** The kinds of file wanted: none named (every kind), or some of the four, each once. */
export const kinds = (value: unknown): SlideFileKind[] | undefined => {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || !value.length || value.length > KINDS.length || new Set(value).size !== value.length || !value.every(kind => KINDS.includes(kind as SlideFileKind))) return refuse();
  return value as SlideFileKind[];
};
/** The name a file has on the person's computer: a name, never a path, and nothing that is not a letter of one. */
export const uploadName = (value: unknown): string => typeof value === "string" && value.length >= 1 && value.length <= 400 && !/[\\/\u0000-\u001f\u007f]/.test(value) ? value : refuse();
/** A size in bytes. */
export const size = (value: unknown): number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : refuse();
/** How a version is kept: under a name, or for a reason, or neither. */
export function versionHow(value: unknown): { name?: string; reason?: SlideVersionReason } {
  if (value === undefined) return {};
  if (!isObject(value)) return refuse();
  only(value, ["name", "reason"]);
  const { name, reason } = value;
  if (name !== undefined && (typeof name !== "string" || name.length > 200)) refuse();
  if (reason !== undefined && !REASONS.includes(reason as SlideVersionReason)) refuse();
  return { ...(name === undefined ? {} : { name: name as string }), ...(reason === undefined ? {} : { reason: reason as SlideVersionReason }) };
}
/**
 * The name of a file a slide course gives, to offer in the Save window or to write in a published folder: a course
 * file, captions or a package. Only the name is used, never a folder.
 */
export function saveName(value: unknown): string {
  return typeof value === "string" && value.length <= 200 && /^[a-z0-9][a-z0-9-]{0,150}(\.slides\.json|\.slide-course\.zip|\.vtt|-web\.zip|-scorm12\.zip)$/.test(value) && isSafeName(value) ? value : refuse();
}
/** The course a folder under Published is for. */
export function publishing(value: unknown): { id: string; title: string } {
  if (!isObject(value)) return refuse();
  only(value, ["id", "title"]);
  return { id: slideId(value.id), title: typeof value.title === "string" && value.title.length <= 2000 ? value.title : refuse() };
}

/** A course file the application will not keep as it is. Its words say why, plainly, and are safe to show. */
export class Unfit extends Refused {}
/** A course file's text, checked: whose course it is, what a list says of it, and the file itself. */
export type Checked = { id: string; title: string; slug: string; slides: number; file: Record<string, unknown> };
const NOT_A_FILE = "This is not a slide course file, so it was not kept.";

/**
 * A slide course file, from its text. The page has already checked it against the slide format (lib/slides); here it
 * must be text of a size a course can be, a slide course file in its outline, and, where `id` is given, the file of
 * that course and no other. What a list shows (the title, the number of slides) is read from the file here, so the
 * page cannot make a list say anything the course does not.
 */
export function slideFile(value: unknown, id?: string): Checked {
  if (typeof value !== "string") return refuse();
  if (value.length > RECORD_LIMIT) throw new Unfit(`This course is too large to keep: a course's words can come to ${RECORD_LIMIT / 1024 / 1024} MB at most.`);
  let file: unknown;
  try { file = JSON.parse(value); } catch { throw new Unfit(NOT_A_FILE); }
  if (!isObject(file) || file.format !== "slide-course" || typeof file.version !== "number" || !Number.isSafeInteger(file.version) || file.version < 1 || !isObject(file.course)) throw new Unfit(NOT_A_FILE);
  if (Object.keys(file).some(name => !["format", "version", "course"].includes(name))) throw new Unfit(NOT_A_FILE);
  const course = file.course;
  if (typeof course.id !== "string" || !ID_PATTERN.test(course.id) || typeof course.title !== "string" || course.title.length > 2000) throw new Unfit(NOT_A_FILE);
  if (id !== undefined && course.id !== id) throw new Unfit("This file is another course's, so it was not kept as this one.");
  const sections = Array.isArray(course.sections) ? course.sections : [];
  const slides = sections.reduce<number>((sum, section) => sum + (isObject(section) && Array.isArray(section.slides) ? section.slides.length : 0), 0);
  return { id: course.id, title: course.title, slug: typeof course.slug === "string" && /^[a-z0-9-]{1,80}$/.test(course.slug) ? course.slug : "", slides, file };
}
