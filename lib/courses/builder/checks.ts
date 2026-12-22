/**
 * The checks an author sees while writing: things the course format cannot catch because the course is valid, but a
 * learner would still meet a gap. Each one names the lesson and block so the list can take the author there.
 */
import { lessonIdProblem } from "@/lib/courses/engine/packages";
import { pictureAddress, type Block, type Cover, type Recording } from "@/lib/courses/schema";
import { TITLE_LIMIT } from "@/scripts/courses/package/manifest";
import { carriedParts, isStarter, isToAdd, outlineProblems, sayOutline, toCourse, type Draft, type DraftBlock } from "./draft";
import { inFileName, isInFile, usedNames } from "./in-file";
import { kindEntry } from "./kinds";
import { BACKGROUND } from "./look";

/** The pictures, recordings and documents the application already serves (lib/courses/builder/media.ts). */
export type Media = {
  photos: { base: string; width: number; height: number }[];
  recordings: { src: string; seconds: number }[];
  portraits: number[];
  downloads: string[];
};

/** Text in the drawn lesson that does not stand out enough from its background, as measured in the player. */
export type ContrastFinding = { block: number; text: string; ratio: number; needs: number };

/**
 * What the checks know of the files kept with the course (store.ts): each one's type and its name on the author's
 * computer, by its name in the course; and the names that a kept version of the course still uses.
 */
export type CourseFiles = { files: Record<string, { type: string; name: string }>; inVersions?: Set<string> };

export type Rule = "file" | "ids" | "outline" | "description" | "transcript" | "download" | "empty" | "headings" | "contrast" | "title" | "table" | "unused";
export type Check = {
  id: string; rule: Rule; message: string; where: string; lesson?: string; block?: string;
  /** Something that would break a package: publishing waits until it is put right. */
  stops?: boolean;
  /** The file a check is about, by its name in the course: Go to opens it in Files. */
  file?: string;
};

export const RULE_NAME: Record<Rule, string> = {
  file: "Files still to add",
  ids: "Lesson ids",
  outline: "Sections and their lessons",
  description: "Photograph descriptions",
  transcript: "Transcripts",
  download: "Names of documents",
  empty: "Blocks with starter words",
  headings: "Heading order",
  contrast: "Contrast on coloured backgrounds",
  title: "Length of the course title",
  table: "Parts the builder carries",
  unused: "Files nothing uses",
};

/**
 * The ways a file's name can be typed into a description or title: its name in the course or on the site, and its name
 * on the author's computer, each with and without its ending. A name with spaces and no ending reads as words, not as
 * a file name, so it is left out ("Planning sheet" from "Planning sheet.docx").
 */
function namesOf(address: string, kept?: CourseFiles): string[] {
  const own = address.split("/").pop() ?? "";
  const original = isInFile(address) ? kept?.files[inFileName(address)]?.name : undefined;
  return [own, ...(original ? [original] : [])].flatMap(name => {
    const stem = name.replace(/\.[A-Za-z0-9]{2,4}$/, "");
    return [name, ...(/\s/.test(stem) ? [] : [stem])];
  }).map(name => name.trim().toLowerCase()).filter(Boolean);
}
const isFileName = (text: string, names: string[]) => names.includes(text.trim().toLowerCase());

/** What is wrong with a photograph's description, in words, or nothing. */
export function descriptionProblem(alt: string, names: string[] = []): string {
  const words = alt.trim();
  if (isStarter(words) || !words) return "needs a description of what it shows, for people who cannot see it.";
  if (/^(image|picture|photo)\s+of\b/i.test(words)) return "has a description that starts by saying it is a picture. A screen reader says that already: start with what it shows.";
  if (isFileName(words, names)) return "has its file name as its description. Say what the photograph shows, for people who cannot see it.";
  if ([...words].length < 12) return "has a short description. Say what it shows, for people who cannot see it.";
  return "";
}

/** "3-minute", "45-second": the length of a recording, as a word before "recording". */
const lengthWord = (seconds: number) => seconds < 60 ? `${seconds}-second` : `${Math.round(seconds / 60)}-minute`;

/** Some learning system catalogues cut a course title after this many characters. */
export const CATALOGUE_TITLE = 100;

/**
 * Gentle notes on the length of a course title: past 100 characters some catalogues cut it, and past 200 a SCORM
 * package keeps only the first 200 as its name (scripts/courses/package/manifest.ts).
 */
export function titleNotes(title: string): string[] {
  const length = [...title.trim()].length;
  const notes: string[] = [];
  if (length > CATALOGUE_TITLE) notes.push(`Some learning system catalogues cut titles longer than ${CATALOGUE_TITLE} characters.`);
  if (length > TITLE_LIMIT) notes.push(`A SCORM package keeps the first ${TITLE_LIMIT} characters of the title as the course’s name in a learning system.`);
  return notes;
}

function hasStarter(value: unknown, skip: (key: string) => boolean): boolean {
  if (typeof value === "string") return isStarter(value);
  if (Array.isArray(value)) return value.some(item => hasStarter(item, skip));
  if (value && typeof value === "object") return Object.entries(value).some(([key, item]) => !skip(key) && hasStarter(item, skip));
  return false;
}

/** The heading levels the player draws for a block, in order: 2 for a block's heading, 3 for a heading inside it. */
export function headingLevels(block: Block): number[] {
  const own = "heading" in block && block.heading ? [2] : [];
  switch (block.kind) {
    case "tabs": return [...own, ...block.items.filter(item => item.title).map(() => 3)];
    case "process": return [...own, ...block.steps.filter(item => item.title).map(() => 3)];
    case "scenario": return [...own, 3];
    case "twoColumn": return [2, 2];
    case "check": case "useAtWork": return [2];
    default: return own;
  }
}

/**
 * Every check, in the order of the course. `media` is what the application serves, `measured` the contrast found in
 * the preview, and `kept` the files kept with the course; without `kept`, files the course keeps inside itself are
 * not checked.
 */
export function checks(draft: Draft, media?: Media, measured: Record<string, ContrastFinding[]> = {}, kept?: CourseFiles): Check[] {
  const found: Check[] = [];
  const course = draft.course;
  const known = media && { photos: new Set(media.photos.map(p => p.base)), recordings: new Set(media.recordings.map(r => r.src)), downloads: new Set(media.downloads) };
  const add = (rule: Rule, message: string, where: string, lesson?: string, block?: string, more: Pick<Check, "stops" | "file"> = {}) =>
    found.push({ id: `${rule}:${lesson ?? "course"}:${block ?? ""}:${found.length}`, rule, message, where, lesson, block, ...more });
  const stop = { stops: true };
  /** A file kept inside the course that is not there: it was removed, or the course came without it. */
  const absent = (address: string) => isInFile(address) && kept !== undefined && !(inFileName(address) in kept.files);
  const absentMessage = (address: string, what: string) => `${what} names “${inFileName(address)}”, which is not kept with this course. Add the file again.`;

  if ([course.shortTitle, course.summary, ...course.description, ...course.outcomes, ...course.sources.flatMap(source => [source.title, source.note])].some(isStarter)) add("empty", "The course details still have starter words.", "Course details");
  const titleNote = titleNotes(course.title).at(-1);
  if (titleNote) add("title", `The course title has ${[...course.title.trim()].length} characters. ${titleNote}`, "Course details");
  const ids = lessonIdProblem(course);
  if (ids) add("ids", ids, "Lessons", undefined, undefined, stop);
  // A course opened with sections out of step with its lessons is named here, and left as it is for the author to put right.
  for (const problem of outlineProblems(course)) add("outline", sayOutline(problem), "Lessons");
  // A cover laid out with no photograph shows none, so its photograph is not checked.
  const cover: Cover | undefined = course.coverLayout === "none" ? undefined : course.cover;
  if (cover) {
    const address = pictureAddress(cover);
    const problem = descriptionProblem(cover.alt, namesOf(address, kept));
    if (problem) add("description", `The cover photograph ${problem}`, "Course details");
    if (absent(address)) add("file", absentMessage(address, "The cover"), "Course details", undefined, undefined, stop);
    else if ("base" in cover && known && !known.photos.has(cover.base)) add("file", "The cover photograph's file is not in the application yet.", "Course details", undefined, undefined, stop);
  }

  const recording = (item: Recording, name: string, where: string, lesson: string, block?: string) => {
    if (item.transcript.some(isStarter)) add("transcript", `${name} has no transcript yet. Write the exact words spoken.`, where, lesson, block);
    else if (!isToAdd(item.src) && item.transcript.join(" ").split(/\s+/).filter(Boolean).length < item.seconds / 2) {
      add("transcript", `The transcript looks short for a ${lengthWord(item.seconds)} recording. Check that it has every word spoken.`, where, lesson, block);
    }
    if (isToAdd(item.src)) add("file", `${name} has no recording yet. One has to be added before the course is published.`, where, lesson, block, stop);
    else if (absent(item.src)) add("file", absentMessage(item.src, name), where, lesson, block, stop);
    else if (!isInFile(item.src) && known && !known.recordings.has(item.src)) add("file", `${name} names a recording that is not in the application: ${item.src}`, where, lesson, block, stop);
  };

  course.lessons.forEach((lesson, l) => {
    const lessonName = `Lesson ${l + 1}, ${lesson.title}`;
    if (lesson.introduction) recording(lesson.introduction, "The spoken introduction", lessonName, lesson.id);
    if (lesson.narration) recording(lesson.narration, "The main points read aloud", lessonName, lesson.id);
    let mainHeadingSeen = false;
    lesson.blocks.forEach((entry: DraftBlock, b) => {
      const { block, key } = entry;
      const where = `${lessonName}: block ${b + 1}, ${kindEntry(block.kind).name}`;
      if (block.kind === "image") {
        const address = pictureAddress(block.photo);
        const waiting = isToAdd(address);
        const problem = descriptionProblem(block.photo.alt, waiting ? [] : namesOf(address, kept));
        if (problem) add("description", `This photograph ${problem}`, where, lesson.id, key);
        if (waiting) add("file", "No photograph has been chosen for this block yet.", where, lesson.id, key, stop);
        else if (absent(address)) add("file", absentMessage(address, "This block"), where, lesson.id, key, stop);
        else if ("base" in block.photo && known && !known.photos.has(block.photo.base)) add("file", `This block names a photograph that is not in the application: ${block.photo.base}`, where, lesson.id, key, stop);
      }
      if (block.kind === "recording") recording(block.recording, "This recording", where, lesson.id, key);
      if (block.kind === "downloads") for (const item of block.items) {
        if (isToAdd(item.href)) add("file", `“${item.title}” has no file yet.`, where, lesson.id, key, stop);
        else if (absent(item.href)) add("file", absentMessage(item.href, `“${item.title}”`), where, lesson.id, key, stop);
        else if (!isInFile(item.href) && known && !known.downloads.has(item.href)) add("file", `“${item.title}” names a file that is not in the application: ${item.href}`, where, lesson.id, key, stop);
        if (!isToAdd(item.href) && isFileName(item.title, namesOf(item.href, kept))) add("download", `The name shown for “${item.title}” is its file name. Write the name a person would look for.`, where, lesson.id, key);
      }
      if (hasStarter(block, name => name === "alt" || name === "transcript")) add("empty", "This block still has its starter words. Replace them or delete the block.", where, lesson.id, key);
      const levels = headingLevels(block);
      if (levels[0] === 3 && !mainHeadingSeen) add("headings", "A smaller heading comes before any main heading in this lesson, so the outline a screen reader reads skips a level. Give this block a heading.", where, lesson.id, key);
      if (levels.includes(2)) mainHeadingSeen = true;
    });
    for (const finding of measured[lesson.id] ?? []) {
      const entry = lesson.blocks[finding.block];
      if (!entry || entry.background === "white") continue;
      add("contrast", `On the ${BACKGROUND[entry.background].name.toLowerCase()} background, “${finding.text}” has a contrast of ${finding.ratio.toFixed(1)} to 1 and needs ${finding.needs} to 1. Choose another background for this block.`,
        `${lessonName}: block ${finding.block + 1}, ${kindEntry(entry.block.kind).name}`, lesson.id, entry.key);
    }
  });

  if (draft.openedOrder && draft.openedOrder.join("\n") !== course.lessons.map(l => l.id).join("\n")) {
    add("table", `This course carries parts the builder does not edit (${carriedParts(draft).join(", ")}), and one of them ties steps of the analysis tool to lesson numbers. Lessons were added, removed or reordered, so that table needs a look before publishing.`, "Course details");
  }
  for (const name of unusedFiles(draft, kept)) add("unused", `“${kept!.files[name].name}” is kept with this course, and nothing in the course uses it. Remove unused files, in Files, takes it away.`, "Files", undefined, undefined, { file: name });
  return found;
}

/** Where a file is used in the course: the place, as the checks name it, and the lesson and block to go to. */
export type Place = { where: string; lesson?: string; block?: string };

/** Every place each address is used in the course, by address. */
export function placesOf(draft: Draft): Map<string, Place[]> {
  const found = new Map<string, Place[]>();
  const at = (address: string, place: Place) => found.set(address, [...(found.get(address) ?? []), place]);
  const course = draft.course;
  if (course.cover && course.coverLayout !== "none") at(pictureAddress(course.cover), { where: "Course details: the cover" });
  course.lessons.forEach((lesson, l) => {
    const lessonName = `Lesson ${l + 1}, ${lesson.title}`;
    if (lesson.introduction) at(lesson.introduction.src, { where: `${lessonName}: the spoken introduction`, lesson: lesson.id });
    if (lesson.narration) at(lesson.narration.src, { where: `${lessonName}: the main points read aloud`, lesson: lesson.id });
    lesson.blocks.forEach(({ block, key }, b) => {
      const place = { where: `${lessonName}: block ${b + 1}, ${kindEntry(block.kind).name}`, lesson: lesson.id, block: key };
      if (block.kind === "image") at(pictureAddress(block.photo), place);
      if (block.kind === "recording") at(block.recording.src, place);
      if (block.kind === "downloads") for (const item of block.items) at(item.href, place);
    });
  });
  return found;
}

/** Files kept with the course that neither the course nor any kept version of it uses. */
export function unusedFiles(draft: Draft, kept?: CourseFiles): string[] {
  if (!kept) return [];
  const used = new Set(usedNames(toCourse(draft)));
  return Object.keys(kept.files).filter(name => !used.has(name) && !kept.inVersions?.has(name)).sort();
}

/** The checks that would break a package. Publishing waits until each is put right. */
export const stopping = (list: Check[]) => list.filter(item => item.stops);

/** A sentence for the top of the list. */
export function summary(list: Check[]): string {
  return list.length ? `${list.length} ${list.length === 1 ? "thing" : "things"} to look at before publishing.` : "Nothing to look at. Every check passes.";
}

