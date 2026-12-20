/**
 * Whether a catalog page is shown in the Rise view, and with what. Pure: given the prepared course file
 * (scripts/kb/build-rise.ts) and what the database published, it decides without reading anything itself.
 *
 * The rule that protects an owner's edits: a lesson is shown from its blocks only while the published text is
 * exactly the text those blocks were checked against (same SHA-256). After any edit, and for any lesson whose
 * reviewed wording differs from its pack, the page keeps the reading view.
 */
import { createHash } from "node:crypto";
import type { RiseBlock, RiseSource } from "./types.ts";
import type { CourseFormat } from "./classify.ts";
import { withoutGates } from "./from-pack.ts";

export type RiseCourseFile = {
  schemaVersion: 1; courseId: string; slug: string | null; title: string; format: CourseFormat; sources: RiseSource[];
  lessons: Array<{ id: string; slug: string | null; title: string; summary: string; minutes: number; bodySha256: string | null; reason?: string; blocks: RiseBlock[] }>;
};
export type RiseNavLesson = { id: string; title: string; href: string; minutes: number; tracked: boolean; summary?: string; interactiveHref?: string };
export type RiseNavCourse = { slug: string; title: string; href: string; lessons: RiseNavLesson[] };
export type PublishedLesson = { slug: string; title: string; summary?: string; legacy_href: string | null; body_sha256?: string | null };
export type RiseLessonData = { nav: RiseNavCourse; lessonId: string; blocks: RiseBlock[]; sources: RiseSource[]; format: CourseFormat };

export const bodySha256 = (body: string) => createHash("sha256").update(body).digest("hex");
/** The course id in an older course address, for a course page (`/courses/<id>`) or a lesson page (`/courses/<id>/<lesson>`). */
export function courseIdOf(legacyHref: string | null | undefined): { courseId: string; lessonId?: string } | null {
  const match = (legacyHref ?? "").match(/^\/courses\/([a-z0-9][a-z0-9-]{0,159})(?:\/([a-z0-9][a-z0-9-]{0,159}))?$/);
  return match ? { courseId: match[1], ...(match[2] ? { lessonId: match[2] } : {}) } : null;
}
const title = (text: string) => { const trimmed = text.trim(); return trimmed ? trimmed[0].toUpperCase() + trimmed.slice(1) : trimmed; };

/** The course's lesson list as published: only lessons the database lists, in its order, each linked to its own page. */
export function riseNav(file: RiseCourseFile, course: { slug: string; title: string }, published: PublishedLesson[], query = ""): RiseNavCourse {
  const byId = new Map(file.lessons.map(lesson => [lesson.id, lesson]));
  const lessons: RiseNavLesson[] = [];
  for (const row of published) {
    const id = courseIdOf(row.legacy_href);
    const lesson = id?.courseId === file.courseId && id.lessonId ? byId.get(id.lessonId) : undefined;
    if (!lesson) continue;
    // Followed only while the published text is the text the blocks were checked against.
    const tracked = !!lesson.bodySha256 && (row.body_sha256 == null || row.body_sha256 === lesson.bodySha256);
    lessons.push({ id: lesson.id, title: title(row.title), href: `/r/${row.slug}${query}`, minutes: lesson.minutes, tracked,
      ...(row.summary ? { summary: row.summary } : {}), ...(!tracked && row.legacy_href ? { interactiveHref: row.legacy_href } : {}) });
  }
  return { slug: course.slug, title: course.title, href: `/r/${course.slug}${query}`, lessons };
}

/** The cover of a course in the Rise view, when at least one of its lessons opens there. */
export function riseCourseData(file: RiseCourseFile | null, course: { slug: string; title: string; legacy_href: string | null }, published: PublishedLesson[], query = ""): RiseNavCourse | null {
  const id = courseIdOf(course.legacy_href);
  if (!file || !id || id.lessonId || id.courseId !== file.courseId) return null;
  const nav = riseNav(file, course, published, query);
  return nav.lessons.some(lesson => lesson.tracked) ? nav : null;
}

/** A lesson in the Rise view, or null to keep the reading view. */
export function riseLessonData(file: RiseCourseFile | null, lesson: { slug: string; body: string; legacy_href: string | null; parent_slug: string | null; parent_title: string | null }, published: PublishedLesson[], query = ""): RiseLessonData | null {
  const id = courseIdOf(lesson.legacy_href);
  if (!file || !id?.lessonId || id.courseId !== file.courseId || !lesson.parent_slug) return null;
  const entry = file.lessons.find(item => item.id === id.lessonId);
  if (!entry?.bodySha256 || entry.bodySha256 !== bodySha256(lesson.body)) return null;
  const nav = riseNav(file, { slug: lesson.parent_slug, title: lesson.parent_title ?? file.title }, published, query);
  if (!nav.lessons.some(item => item.id === entry.id)) return null;
  // This page is the published text, whatever the list query knew about it.
  nav.lessons = nav.lessons.map(item => item.id === entry.id ? { id: item.id, title: item.title, href: item.href, minutes: item.minutes, tracked: true, ...(item.summary ? { summary: item.summary } : {}) } : item);
  return { nav, lessonId: entry.id, blocks: file.format === "reading" ? withoutGates(entry.blocks) : entry.blocks, sources: file.sources, format: file.format };
}
