/**
 * The look the builder adds beside a course: a background for each block. One table of colours feeds the editor's
 * swatches, the style the player is given, and the contrast arithmetic, so they cannot drift apart.
 *
 * The player draws the backgrounds itself when a page gives it the look (`window.COURSE_LOOK`): the builder's
 * preview does, and so do the web copy and the SCORM file the export makes (scripts/courses/export.ts), each with
 * `backgroundCss()` as its style. So a course looks the same in all three.
 *
 * Imports here are relative, so the export script can load this file with Node as it is.
 */
import { z } from "zod";
import { photo } from "../schema.ts";
import { readFiles, type InFile } from "./in-file.ts";

export const BACKGROUNDS = ["white", "blue", "navy"] as const;
export type Background = (typeof BACKGROUNDS)[number];

/** What a page gives the player beside the course: for each lesson that uses one, a background for every block. */
export type Look = { backgrounds: Record<string, Background[]> };

/**
 * The file the builder saves and opens: `{ format, version, id, course, look, media }` (docs/COURSE-BUILDER-REFERENCE.md).
 * Version 1 had no `media`; version 2 holds the photographs, recordings and documents the author added.
 */
export const FILE_FORMAT = "course-builder";
export const FILE_VERSION = 2;

export const BACKGROUND: Record<Background, { name: string; fill: string; ink: string }> = {
  white: { name: "White", fill: "#ffffff", ink: "#243f52" },
  blue: { name: "Light blue", fill: "#D3E5F3", ink: "#243f52" },
  navy: { name: "Navy", fill: "#003865", ink: "#ffffff" },
};

/** The player's own colours (public/equity-toolkit-player/style.css), restored inside a white control on a navy block. */
const PLAYER = "--navy:#003865;--ink:#0a304f;--text:#243f52;--muted:#486277;--blue:#005b90;--tint:#eaf4fa;--lime:#78be20;--green:#3b6812;--line:#cfdee8;--pale:#f3f8fb";

/**
 * The style that draws block backgrounds in the player. A block's section carries `bg-blue` or `bg-navy`.
 * On navy the player's ink colours turn white and its green accent becomes #A2DC51; anything with its own light
 * surface (buttons, fields, notes, feedback, the recording) keeps the player's colours.
 */
export function backgroundCss(): string {
  const lightSurfaces = ":is(button,select,input,.note,.tool-banner,.duo>div,.sort-done,.feedback,.rec,.flashcard,.picture-full)";
  return [
    `.learning-block:is(.bg-blue,.bg-navy){padding:clamp(22px,3.4vw,44px);border-radius:6px}`,
    `.learning-block.kind-image:is(.bg-blue,.bg-navy){padding-inline:0}`,
    `.learning-block.bg-blue{background:${BACKGROUND.blue.fill};--tint:#fff;--pale:#fff;--line:#8fa9bb;--muted:#3d5568}`,
    `.learning-block.bg-blue :is(summary:hover,details[open]>summary){background:#fff}`,
    `.learning-block.bg-navy{background:${BACKGROUND.navy.fill};color:#fff;--navy:#fff;--ink:#fff;--text:#fff;--muted:#dbedf9;--blue:#fff;--green:#A2DC51;--lime:#A2DC51;--line:#6f93ae;--pale:#0d4a7c;--tint:#0d4a7c}`,
    `.learning-block.bg-navy ${lightSurfaces}{${PLAYER};color:var(--text)}`,
    `.learning-block.bg-navy :is(button,select){color:var(--blue)}`,
    `.learning-block.bg-navy .option{color:var(--ink)}`,
    `.learning-block.bg-navy .flashcard{color:var(--navy)}`,
    // A button drawn as a link has no light surface of its own: it takes the navy block's white, pointed at or not.
    // (button.flat outranks the light surfaces above, whose list holds .duo>div.)
    `.learning-block.bg-navy :is(button.flat,button.flat:hover){color:#fff}`,
    `.learning-block.bg-navy :is(.primary,.primary:hover){color:#fff;border-color:#fff}`,
    `.learning-block.bg-navy :focus-visible{outline-color:#A2DC51;box-shadow:none}`,
  ].join("\n");
}

/** Whether a look colours any block. A course without one is drawn, and exported, exactly as before. */
export const hasBackgrounds = (look: Look) => Object.values(look.backgrounds).some(tones => tones.some(tone => tone !== "white"));

const lookSchema = z.object({
  /** Where the builder's first course files kept the cover photograph, before the format had a place for it. */
  cover: photo.optional(),
  backgrounds: z.record(z.string(), z.array(z.enum(BACKGROUNDS))).default({}),
});

export type CourseFileParts = {
  course: Record<string, unknown>;
  look: Look;
  wrapped: boolean;
  lookProblem?: string;
  /** The files the course file holds (version 2), by their name in the course, with their bytes. */
  files: Record<string, InFile>;
  /** What is wrong with those files: one not in the form the builder saves, or of a kind a course cannot hold. */
  filesProblem?: string;
  /** The number of the file's form, when it is later than the one this Course Builder writes: the file is not opened. */
  newer?: number;
  /**
   * Files the course names that the builder knew it did not have when it wrote the file (`absent`): they were not kept
   * in that browser. A file with such a list opens, and the checks name each one so it can be added again.
   */
  absent: string[];
};

/**
 * The course, the look and the files in a file the builder saved (version 1 or 2), or a course on its own
 * (data/courses/*.json), which has neither. The course is not checked here; whoever reads the file checks it against
 * the format, and checks that every file the course names is there (in-file.ts, missingProblem). A cover photograph
 * that an earlier course file kept in the look moves into the course, where the format keeps it now.
 */
export function readCourseFile(value: unknown): CourseFileParts | null {
  const isRecord = (item: unknown): item is Record<string, unknown> => Boolean(item) && typeof item === "object" && !Array.isArray(item);
  if (!isRecord(value)) return null;
  const wrapped = value.format === FILE_FORMAT;
  const course = wrapped ? value.course : value;
  if (!isRecord(course)) return null;
  if (!wrapped) return { course, look: { backgrounds: {} }, wrapped, files: {}, absent: [] };
  // A file written by a later Course Builder may hold parts this one does not know, and would drop: it is named, not read.
  if (typeof value.version === "number" && value.version > FILE_VERSION) return { course, look: { backgrounds: {} }, wrapped, files: {}, absent: [], newer: value.version };
  const { files, problem: filesProblem } = readFiles(value.media);
  const absent = Array.isArray(value.absent) ? value.absent.filter((name): name is string => typeof name === "string") : [];
  const read = { files, absent, ...(filesProblem ? { filesProblem } : {}) };
  const look = lookSchema.safeParse(value.look ?? {});
  if (!look.success) return { course, look: { backgrounds: {} }, wrapped, lookProblem: z.prettifyError(look.error), ...read };
  const withCover = look.data.cover && !("cover" in course) ? { ...course, cover: look.data.cover } : course;
  return { course: withCover, look: { backgrounds: look.data.backgrounds }, wrapped, ...read };
}

/** Where a look does not match its course: a lesson it does not have, or a different number of blocks. */
export function lookProblems(course: { lessons: { id: string; blocks: unknown[] }[] }, look: Look): string[] {
  const problems: string[] = [];
  for (const [id, tones] of Object.entries(look.backgrounds)) {
    const lesson = course.lessons.find(item => item.id === id);
    if (!lesson) problems.push(`Backgrounds are given for a lesson the course does not have: ${id}.`);
    else if (tones.length !== lesson.blocks.length) problems.push(`Lesson ${id} has ${lesson.blocks.length} ${lesson.blocks.length === 1 ? "block" : "blocks"}, and ${tones.length} ${tones.length === 1 ? "background is" : "backgrounds are"} given for it.`);
  }
  return problems;
}

const channel = (value: number) => (value /= 255) <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
/** Relative luminance of a colour written #rrggbb. */
export function luminance(hex: string): number {
  const value = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map(at => channel(parseInt(value.slice(at, at + 2), 16)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** WCAG contrast ratio between two colours written #rrggbb. */
export function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}
