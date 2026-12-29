/**
 * Courses written in this repository in the Rise format (docs/RISE-COURSE-FORMAT.md, "Courses written in this
 * repository"). Each is one JSON file in data/kb/source/authored-courses: a cover, and lessons made of the block kinds
 * the catalog already draws. They join the catalog the same way as the courses in added-pack-courses.json.gz
 * (lib/kb/added-pack-courses.ts): a course record and one lesson record per lesson at `/courses/<id>`, shown at
 * `/r/<slug>`, with each lesson's reading made from the very blocks it is shown with.
 * To add a course: add its JSON file and one import line below, then place it in a block (data/blocks) and give it
 * its workforce tags (data/workforce).
 */
import { createHash } from "node:crypto";
import { z } from "zod";
import whatBringsUsHere from "../../data/kb/source/authored-courses/what-brings-us-here.json" with { type: "json" };
import { courseFormat } from "../rise/classify.ts";
import { sanitizeHtml } from "../rise/html.ts";
import { blockStrings } from "../rise/text.ts";
import type { RiseBlock } from "../rise/types.ts";
import type { AddedPackCourse } from "./added-pack-courses.ts";

const id = z.string().regex(/^[a-z0-9][a-z0-9-]{0,159}$/);
const words = z.string().min(1);
const source = z.object({ title: words, href: z.string().regex(/^(?:\/(?!\/)|https:\/\/)\S+$/), note: words }).strict();
const block = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("html"), heading: words.optional(), html: words }).strict(),
  z.object({ kind: z.literal("statement"), text: words }).strict(),
  z.object({ kind: z.literal("quote"), text: words, who: z.string() }).strict(),
  z.object({ kind: z.literal("numbered"), heading: z.string(), items: z.array(words).min(1) }).strict(),
  z.object({ kind: z.literal("list"), heading: z.string(), items: z.array(words).min(1), intro: words.optional() }).strict(),
  z.object({ kind: z.literal("accordion"), heading: z.string(), items: z.array(z.object({ title: words, body: words }).strict()).min(1) }).strict(),
  z.object({ kind: z.literal("tabs"), heading: z.string(), items: z.array(z.object({ label: words, body: words }).strict()).min(2) }).strict(),
  z.object({ kind: z.literal("flashcards"), heading: z.string(), cards: z.array(z.object({ front: words, back: words }).strict()).min(1) }).strict(),
  z.object({ kind: z.literal("check"), heading: words, question: words, options: z.array(z.object({ text: words, correct: z.literal(true).optional() }).strict()).min(2), right: words, wrong: words }).strict(),
  z.object({ kind: z.literal("sorting"), heading: z.string(), intro: z.string(), categories: z.array(words).min(2), items: z.array(z.object({ text: words, category: z.number().int().nonnegative() }).strict()).min(1), done: words }).strict(),
  z.object({ kind: z.literal("scenario"), title: words, setup: words, question: words, options: z.array(z.object({ text: words, feedback: words, best: z.literal(true).optional() }).strict()).min(2) }).strict(),
  z.object({ kind: z.literal("continue") }).strict(),
]);
const lesson = z.object({ id, title: words, summary: words, minutes: z.number().int().positive(), blocks: z.array(block).min(1) }).strict();
/** One lesson in the Rise format. A course shown outside the catalog is held to the same shape (lib/program/walkthrough.ts). */
export const AuthoredLessonSchema = lesson;
export type AuthoredLesson = z.infer<typeof AuthoredLessonSchema>;
export const AuthoredCourseSchema = z.object({
  schemaVersion: z.literal(1),
  courseId: id,
  title: words,
  eyebrow: z.string(),
  summary: words,
  description: z.array(words).min(1),
  cover: z.object({ src: z.string().regex(/^\/images\/\S+$/), alt: words }).strict(),
  outcomes: z.array(words).min(1),
  sources: z.array(source),
  sections: z.array(z.object({ title: z.string(), lessons: z.array(lesson).min(1) }).strict()).min(1),
}).strict();
export type AuthoredCourse = z.infer<typeof AuthoredCourseSchema>;

/** What a course file must hold beyond its shape. Returns every problem found; an empty list means the course can load. */
export function authoredCourseProblems(course: AuthoredCourse): string[] {
  return authoredLessonProblems(course.sections.flatMap(section => section.lessons));
}

/** The same checks for any list of lessons in the Rise format. */
export function authoredLessonProblems(lessons: AuthoredLesson[]): string[] {
  const problems: string[] = [];
  const seen = new Set<string>(), titles = new Set<string>();
  for (const item of lessons) {
    if (seen.has(item.id)) problems.push(`Two lessons share the id ${item.id}.`);
    if (titles.has(item.title)) problems.push(`Two lessons share the title "${item.title}"; their addresses would collide.`);
    seen.add(item.id); titles.add(item.title);
    item.blocks.forEach((b, i) => {
      const where = `${item.id}, block ${i + 1}`;
      for (const text of blockStrings(b as RiseBlock)) if (sanitizeHtml(text) !== text) problems.push(`${where}: markup outside the allow-list (lib/rise/html.ts).`);
      if (b.kind === "check" && b.options.filter(option => option.correct).length !== 1) problems.push(`${where}: a check needs exactly one marked answer.`);
      if (b.kind === "scenario" && !b.options.some(option => option.best)) problems.push(`${where}: a practice situation needs at least one recommended response.`);
      if (b.kind === "sorting" && b.items.some(entry => entry.category >= b.categories.length)) problems.push(`${where}: a sorting item names a category that is not listed.`);
      if (b.kind === "continue" && (i === 0 || i === item.blocks.length - 1 || item.blocks[i - 1].kind === "continue")) problems.push(`${where}: a continue gate stands between two parts, never first, last or doubled.`);
    });
  }
  return problems;
}

const sha = (text: string) => createHash("sha256").update(text).digest("hex");
/** Plain-text reading, joined as scripts/curation/course-reading.mjs joins it. */
const joinReading = (values: unknown[]): string => (values.flat(Infinity) as unknown[]).filter((v): v is string => typeof v === "string" && v.trim() !== "").join("\n\n");
const sourceReading = (sources: AuthoredCourse["sources"]) => sources.map(s => joinReading([s.title, s.note, `(${s.href})`]));

/** An authored course in the form the import and the Rise builder already read (scripts/kb/build-import.ts, build-rise.ts). */
export function authoredPackCourse(input: unknown): AddedPackCourse {
  const course = AuthoredCourseSchema.parse(input);
  const problems = authoredCourseProblems(course);
  if (problems.length) throw new Error(`${course.courseId} cannot load:\n${problems.join("\n")}`);
  // A course whose references are pages of this application links them inside its lessons and lists no sources.
  const sourcesReading = course.sources.length ? ["Sources", sourceReading(course.sources)] : [];
  const lessons = course.sections.flatMap(section => section.lessons).map(item => {
    const blocks = item.blocks as RiseBlock[];
    // The summary opens the reading, as a course pack's does, so the page and the lesson list can show it.
    const body = joinReading([item.summary, blocks.flatMap(blockStrings), sourcesReading]);
    return { id: item.id, title: item.title, summary: item.summary, minutes: item.minutes, body, readingSha256: sha(body), blocks };
  });
  const body = joinReading([course.summary, course.description, "What you will be able to do", course.outcomes, "Lessons", lessons.map(item => item.title), sourcesReading]);
  return { courseId: course.courseId, source: "rise", title: course.title, eyebrow: course.eyebrow, summary: course.summary, body, scope: course.description.join(" "),
    hero: course.cover, sources: course.sources, format: courseFormat(lessons.map(item => item.blocks)), lessons };
}

export const AUTHORED_COURSE_FILES: unknown[] = [whatBringsUsHere];
export const authoredPackCourses = (): AddedPackCourse[] => AUTHORED_COURSE_FILES.map(authoredPackCourse);
