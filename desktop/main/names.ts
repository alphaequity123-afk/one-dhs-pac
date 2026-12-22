/**
 * Names of files and folders that are safe on Windows, where Course Builder keeps courses, and equally on macOS and
 * Linux. Windows refuses some names outright (CON, NUL, COM1 and others, with or without an ending), some characters
 * (< > : " / \ | ? *), and a name that ends in a dot or a space; it treats "Intro" and "intro" as one name; and many
 * programs still stop at a path of 260 characters.
 */
/** Names Windows keeps for devices. "con.txt" is refused as well as "con". */
const RESERVED = /^(con|prn|aux|nul|com[0-9\u00b9\u00b2\u00b3]|lpt[0-9\u00b9\u00b2\u00b3])$/i;
const FORBIDDEN = /[<>:"/\\|?*\u0000-\u001f\u007f]/g;

/** A course's id, as the builder gives one (lib/courses/builder/store.ts, fileId). */
export const COURSE_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;

/** True when Windows keeps this name for a device, whatever its ending. */
export const isReserved = (name: string) => RESERVED.test(name.split(".")[0].trim());

/** True when a name can be one file or folder on Windows as it is. */
export function isSafeName(name: string): boolean {
  if (!name || name.length > 255 || name === "." || name === "..") return false;
  FORBIDDEN.lastIndex = 0;
  return !FORBIDDEN.test(name) && !/[. ]$/.test(name) && !/^ /.test(name) && !isReserved(name);
}

/**
 * A name a person reads, made from any words (a course's title): forbidden characters become spaces, the name is cut
 * to `max` characters without splitting a letter, dots and spaces are taken off its end, and a name Windows keeps for a
 * device gets a line in front of it.
 */
export function safeName(words: string, max = 60, fallback = "Course"): string {
  let name = [...words.normalize("NFC").replace(FORBIDDEN, " ").replace(/\s+/g, " ").trim()].slice(0, max).join("");
  name = name.replace(/[. ]+$/, "").replace(/^[. ]+/, "");
  if (!name) name = fallback;
  return isReserved(name) ? `_${name}` : name;
}

/**
 * The folder of a course, from its id. An id is small letters, numbers and hyphens, so it is a safe name already,
 * unless it is one Windows keeps for a device ("con", "aux"): that one gets a line in front, which no id starts with.
 */
export function courseFolderName(id: string): string {
  if (!COURSE_ID.test(id)) throw new Error("That is not the id of a course.");
  return isReserved(id) ? `_${id}` : id;
}
/** The id a course folder is for, or nothing when the folder is not a course's. */
export function courseIdOf(folder: string): string | undefined {
  const id = folder.startsWith("_") ? folder.slice(1) : folder;
  return COURSE_ID.test(id) && courseFolderName(id) === folder ? id : undefined;
}

/** Names compared as Windows compares them: without regard to capitals. */
export const sameName = (a: string, b: string) => a.normalize("NFC").toLowerCase() === b.normalize("NFC").toLowerCase();

/** A name not yet taken among `taken`, whatever their capitals: "Intro", then "Intro (2)", "Intro (3)". */
export function freeName(wanted: string, taken: string[]): string {
  let name = wanted;
  for (let n = 2; taken.some(other => sameName(other, name)); n++) name = `${wanted} (${n})`;
  return name;
}

/** The longest path many Windows programs open. Every file Course Builder leaves on the disk stays within it. */
export const PATH_LIMIT = 259;
/**
 * The longest file a course can leave under the courses folder, counted from that folder: Courses, the longest id
 * (64), "about", the longest name of a file an author added (80 and its ending), and ".json".
 */
export const LONGEST_INSIDE = "/Courses/".length + 64 + "/about/".length + 85 + ".json".length;
/** The longest a courses folder's own path can be, so every file kept inside it stays within PATH_LIMIT. */
export const ROOT_LIMIT = PATH_LIMIT - LONGEST_INSIDE;
/** The longest name Publish gives a file: a course file's name (80 and ".course.json", or "-scorm12.zip", the same length). */
export const LONGEST_PUBLISHED = 80 + "-scorm12.zip".length;
/** The longest a folder chosen for publishing can be: the published files' names are added to it. */
export const PUBLISH_LIMIT = PATH_LIMIT - 1 - LONGEST_PUBLISHED;

/** Why a folder cannot hold what is asked of it, because its path is too long; empty when it can. */
export function tooLong(folder: string, limit: number): string {
  return folder.length <= limit ? "" : `The path of that folder is ${folder.length} letters long, and some programs on Windows cannot open files in a path that long. Choose a folder nearer the top, or one with a shorter name.`;
}
