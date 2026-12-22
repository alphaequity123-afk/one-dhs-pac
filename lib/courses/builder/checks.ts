/**
 * The checks an author sees while writing: things the course format cannot catch because the course is valid, but a
 * learner would still meet a gap. Each one names the lesson and block so the list can take the author there.
 */
import type { Block, Recording } from "@/lib/courses/schema";
import { TITLE_LIMIT } from "@/scripts/courses/package/manifest";
import { carriedParts, isStarter, isToAdd, type Draft, type DraftBlock } from "./draft";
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

export type Rule = "description" | "transcript" | "file" | "empty" | "headings" | "contrast" | "title" | "table";
export type Check = { id: string; rule: Rule; message: string; where: string; lesson?: string; block?: string };

export const RULE_NAME: Record<Rule, string> = {
  description: "Photograph descriptions",
  transcript: "Transcripts",
  file: "Files still to add",
  empty: "Blocks with starter words",
  headings: "Heading order",
  contrast: "Contrast on coloured backgrounds",
  title: "Length of the course title",
  table: "Parts the builder carries",
};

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

export function checks(draft: Draft, media?: Media, measured: Record<string, ContrastFinding[]> = {}): Check[] {
  const found: Check[] = [];
  const course = draft.course;
  const known = media && { photos: new Set(media.photos.map(p => p.base)), recordings: new Set(media.recordings.map(r => r.src)), downloads: new Set(media.downloads) };
  const add = (rule: Rule, message: string, where: string, lesson?: string, block?: string) =>
    found.push({ id: `${rule}:${lesson ?? "course"}:${block ?? ""}:${found.length}`, rule, message, where, lesson, block });

  if ([course.shortTitle, course.summary, ...course.description, ...course.outcomes, ...course.sources.flatMap(source => [source.title, source.note])].some(isStarter)) add("empty", "The course details still have starter words.", "Course details");
  const titleNote = titleNotes(course.title).at(-1);
  if (titleNote) add("title", `The course title has ${[...course.title.trim()].length} characters. ${titleNote}`, "Course details");
  // A cover laid out with no photograph shows none, so its photograph is not checked.
  const cover = course.coverLayout === "none" ? undefined : course.cover;
  if (cover && (isStarter(cover.alt) || cover.alt.trim().length < 12)) add("description", "The cover photograph needs a description of what it shows.", "Course details");
  if (cover && "base" in cover && known && !known.photos.has(cover.base)) add("file", "The cover photograph's file is not in the application yet.", "Course details");

  const recording = (item: Recording, name: string, where: string, lesson: string, block?: string) => {
    if (item.transcript.some(isStarter)) add("transcript", `${name} has no transcript yet. Write the exact words spoken.`, where, lesson, block);
    if (isToAdd(item.src)) add("file", `${name} has no recording yet. One has to be added before the course is published.`, where, lesson, block);
    else if (known && !known.recordings.has(item.src)) add("file", `${name} names a recording that is not in the application: ${item.src}`, where, lesson, block);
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
        if (isStarter(block.photo.alt) || block.photo.alt.trim().length < 12) add("description", "This photograph needs a description of what it shows, for people who cannot see it.", where, lesson.id, key);
        if (isToAdd(block.photo.base)) add("file", "No photograph has been chosen for this block yet.", where, lesson.id, key);
        else if (known && !known.photos.has(block.photo.base)) add("file", `This block names a photograph that is not in the application: ${block.photo.base}`, where, lesson.id, key);
      }
      if (block.kind === "recording") recording(block.recording, "This recording", where, lesson.id, key);
      if (block.kind === "downloads") for (const item of block.items) {
        if (isToAdd(item.href)) add("file", `“${item.title}” has no file yet.`, where, lesson.id, key);
        else if (known && !known.downloads.has(item.href)) add("file", `“${item.title}” names a file that is not in the application: ${item.href}`, where, lesson.id, key);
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
  return found;
}

/** A sentence for the top of the list. */
export function summary(list: Check[]): string {
  return list.length ? `${list.length} ${list.length === 1 ? "thing" : "things"} to look at before publishing.` : "Nothing to look at. Every check passes.";
}

