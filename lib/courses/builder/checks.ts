/**
 * The checks an author sees while writing: things the course format cannot catch because the course is valid, but a
 * learner would still meet a gap. Each one names the lesson and block so the list can take the author there.
 */
import { lessonIdProblem } from "@/lib/courses/engine/packages";
import { CHART_VALUES, pictureAddress, picturesOf, type Block, type Cover, type Photo, type Picture, type Recording } from "@/lib/courses/schema";
import { conversationProblems } from "./conversation";
import { TITLE_LIMIT } from "@/scripts/courses/package/manifest";
import { carriedParts, forPackages, isStarter, isToAdd, outlineProblems, sayOutline, toCourse, type Draft, type DraftBlock } from "./draft";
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
 * computer, by its name in the course; the names that a kept version of the course still uses; and the names that
 * Undo or Redo can bring back while the page is open (history.ts, historyFiles).
 */
/** `inVersions` is null while the files the kept versions use are not known: then no file is taken to be unused. */
export type CourseFiles = { files: Record<string, { type: string; name: string }>; inVersions?: Set<string> | null; inHistory?: Set<string> };

export type Rule = "file" | "ids" | "outline" | "description" | "transcript" | "download" | "empty" | "headings" | "contrast" | "title" | "table" | "unused" | "tables" | "charts" | "conversations";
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
  contrast: "Contrast on colored backgrounds",
  title: "Length of the course title",
  table: "Parts the builder carries",
  unused: "Files nothing uses",
  tables: "Tables",
  charts: "Charts",
  conversations: "Practice conversations",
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

/** Some learning system catalogs cut a course title after this many characters. */
export const CATALOG_TITLE = 100;

/**
 * Gentle notes on the length of a course title: past 100 characters some catalogs cut it, and past 200 a SCORM
 * package keeps only the first 200 as its name (scripts/courses/package/manifest.ts).
 */
export function titleNotes(title: string): string[] {
  const length = [...title.trim()].length;
  const notes: string[] = [];
  if (length > CATALOG_TITLE) notes.push(`Some learning system catalogs cut titles longer than ${CATALOG_TITLE} characters.`);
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
    case "text": return block.heading ? [block.level ?? 2] : [];
    case "tabs": return [...own, ...block.items.filter(item => item.title).map(() => 3)];
    case "process": return [...own, ...block.steps.filter(item => item.title).map(() => 3)];
    case "scenario": case "conversation": return [...own, 3];
    case "timeline": return [...own, ...block.events.map(() => 3)];
    case "divider": return block.part ? [2] : [];
    case "twoColumn": return [2, 2];
    case "check": case "useAtWork": return [2];
    default: return own;
  }
}

/** "row 2, Cost": where a cell is, by its row and its column's heading. */
const cellName = (columns: string[], row: number, column: number) => `row ${row + 1}, ${columns[column]?.trim() || `column ${column + 1}`}`;
const listed = (items: string[]) => items.length < 3 ? items.join(" and ") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

/** What a learner would miss in a table: empty cells, and a table of one column, which is a list set out as a table. */
export function tableProblems(block: Extract<Block, { kind: "table" }>): string[] {
  const problems: string[] = [];
  const emptyHeadings = block.columns.flatMap((column, c) => column.trim() ? [] : [`column ${c + 1}`]);
  if (emptyHeadings.length) problems.push(`This table has no heading for ${listed(emptyHeadings)}. A heading tells a screen reader what each cell is.`);
  const empty = block.rows.flatMap((row, r) => row.flatMap((cell, c) => cell.trim() ? [] : [cellName(block.columns, r, c)]));
  if (empty.length) problems.push(`This table has ${empty.length === 1 ? "an empty cell" : `${empty.length} empty cells`}: ${listed(empty.slice(0, 6))}${empty.length > 6 ? " and more" : ""}. Write something in each, such as “None” or “Not known”, so no cell reads as missing.`);
  if (block.columns.length === 1) problems.push("This table has one column, so it sets out a list rather than a comparison. A Bulleted list or Text block reads better.");
  return problems;
}

/** What makes a chart hard to read: more than 12 values, values with no label, and units that do not match. */
export function chartProblems(block: Extract<Block, { kind: "barChart" | "lineChart" }>): string[] {
  const problems: string[] = [];
  if (block.values.length > CHART_VALUES) problems.push(`This chart has ${block.values.length} values. A chart reads best with ${CHART_VALUES} or fewer: use a table, or split it into two charts.`);
  const unlabeled = block.values.flatMap((value, v) => value.label.trim() ? [] : [`value ${v + 1}`]);
  if (unlabeled.length) problems.push(`In this chart, ${listed(unlabeled)} ${unlabeled.length === 1 ? "has" : "have"} no label. Each value needs one, to say what it counts.`);
  const units = [...new Set(block.values.map(value => (value.unit ?? block.unit ?? "").trim()))];
  if (units.length > 1) problems.push(`This chart mixes units (${units.map(unit => unit || "no unit").join(", ")}). Bars or points side by side should count the same thing: use one unit, or two charts.`);
  return problems;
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
  // A cover laid out with no photograph shows none, so its photograph is not checked; it is kept for when it is shown
  // again, so a file of the author's that is not there is named, without stopping publishing.
  const cover: Cover | undefined = course.coverLayout === "none" ? undefined : course.cover;
  const hidden = course.coverLayout === "none" ? course.cover : undefined;
  if (hidden && absent(pictureAddress(hidden))) add("file", `${absentMessage(pictureAddress(hidden), "The cover")} The cover shows no photograph now, so this does not stop publishing.`, "Course details");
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
      for (const { picture, path } of picturesOf(block)) {
        const name = path[0] === "photo" ? "This photograph" : path[0] === "events" ? `The picture of event ${Number(path[1]) + 1}` : path[0] === "steps" ? `The portrait in step ${Number(path[1]) + 1}` : "The portrait";
        if ("cast" in picture) continue;
        const address = pictureAddress(picture);
        const waiting = isToAdd(address);
        // A portrait stands beside a name, so its description may be left empty; where there is one, it is checked.
        const portrait = path[0] === "portrait" || path[0] === "steps";
        const alt = (picture as Photo | Picture).alt as string | undefined;
        if (!portrait || alt) {
          const problem = descriptionProblem(alt ?? "", waiting ? [] : namesOf(address, kept));
          if (problem && !(block.kind === "quote")) add("description", `${name} ${problem}`, where, lesson.id, key);
        }
        if (waiting) add("file", path[0] === "photo" ? "No photograph has been chosen for this block yet." : `${name} has no picture chosen yet.`, where, lesson.id, key, stop);
        else if (absent(address)) add("file", absentMessage(address, path[0] === "photo" ? "This block" : name), where, lesson.id, key, stop);
        else if ("base" in picture && known && !known.photos.has(picture.base)) add("file", `${path[0] === "photo" ? "This block" : name} names a photograph that is not in the application: ${picture.base}`, where, lesson.id, key, stop);
      }
      if (block.kind === "table") for (const problem of tableProblems(block)) add("tables", problem, where, lesson.id, key);
      if (block.kind === "barChart" || block.kind === "lineChart") for (const problem of chartProblems(block)) add("charts", problem, where, lesson.id, key);
      if (block.kind === "conversation") for (const problem of conversationProblems(block.steps)) add("conversations", problem.message, where, lesson.id, key);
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

  // The packages check the course as the command line does (draft.ts, forPackages): a part the builder carries that
  // no package can hold stops publishing, and says what to do.
  const packaged = carriedParts(draft).length ? forPackages(draft) : undefined;
  if (packaged && !packaged.ok) add("table", packaged.problem, "Course details", undefined, undefined, stop);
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
  // A cover set to show no photograph keeps its photograph for when it is shown again, so the file is still in use.
  if (course.cover) at(pictureAddress(course.cover), { where: course.coverLayout === "none" ? "Course details: the cover photograph, kept while the cover shows none" : "Course details: the cover" });
  course.lessons.forEach((lesson, l) => {
    const lessonName = `Lesson ${l + 1}, ${lesson.title}`;
    if (lesson.introduction) at(lesson.introduction.src, { where: `${lessonName}: the spoken introduction`, lesson: lesson.id });
    if (lesson.narration) at(lesson.narration.src, { where: `${lessonName}: the main points read aloud`, lesson: lesson.id });
    lesson.blocks.forEach(({ block, key }, b) => {
      const place = { where: `${lessonName}: block ${b + 1}, ${kindEntry(block.kind).name}`, lesson: lesson.id, block: key };
      for (const { picture } of picturesOf(block)) if (!("cast" in picture)) at(pictureAddress(picture), place);
      if (block.kind === "recording") at(block.recording.src, place);
      if (block.kind === "downloads") for (const item of block.items) at(item.href, place);
    });
  });
  return found;
}

/** Files kept with the course that neither the course, nor any kept version of it, nor Undo or Redo can bring back. */
export function unusedFiles(draft: Draft, kept?: CourseFiles): string[] {
  if (!kept || kept.inVersions === null) return [];
  const used = new Set(usedNames(toCourse(draft)));
  return Object.keys(kept.files).filter(name => !used.has(name) && !kept.inVersions?.has(name) && !kept.inHistory?.has(name)).sort();
}

/** The checks that would break a package. Publishing waits until each is put right. */
export const stopping = (list: Check[]) => list.filter(item => item.stops);

/** A sentence for the top of the list. */
export function summary(list: Check[]): string {
  return list.length ? `${list.length} ${list.length === 1 ? "thing" : "things"} to look at before publishing.` : "Nothing to look at. Every check passes.";
}

