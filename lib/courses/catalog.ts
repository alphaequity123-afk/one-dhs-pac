import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import index from "../../data/courses/index.json";
import redirects from "../../data/courses/redirects.json";
import type { CourseIndexEntry, CourseRedirect, PackCourse, RiseCourse, RiseLesson } from "./types";

/**
 * Courses and lessons from the original One DSD app (zone retirement phase 2 part B, 2026-12-07), on both sites.
 *
 * - 635 courses whose every lesson is already a published resource here redirect to it: /courses/<id> opens
 *   /r/<slug> and /courses/<id>/<lesson> opens the lesson's resource (data/courses/redirects.json).
 * - 73 courses are pages of this application, read from data/courses/packs (47) and data/courses/rise (26, the newer
 *   lesson structure).
 * - 4 Tribal courses open the Tribal referral page, as in the original app.
 * Written by scripts/zone/export-courses.mjs; checked by scripts/zone/check-course-redirects.mjs.
 */
export const COURSE_INDEX: readonly CourseIndexEntry[] = index as CourseIndexEntry[];
export const COURSE_REDIRECTS: Readonly<Record<string, CourseRedirect>> = redirects;
const byId = new Map(COURSE_INDEX.map(entry => [entry.id, entry]));

export const courseHref = (id: string, lessonId?: string) => `/courses/${encodeURIComponent(id)}${lessonId ? `/${encodeURIComponent(lessonId)}` : ""}`;

/** Where a former course or lesson address opens instead of a page here, or undefined. */
export function courseRedirectHref(courseId: string, lessonId?: string): string | undefined {
  const entry = byId.get(courseId);
  if (entry?.status === "tribal-referral") return "/learn/tribal-referral";
  if (entry?.status !== "redirect" || !Object.hasOwn(COURSE_REDIRECTS, courseId)) return undefined;
  const target = COURSE_REDIRECTS[courseId];
  if (!lessonId) return `/r/${target.slug}`;
  // A lesson the course no longer has opens the course, so no former address answers "not found".
  return `/r/${Object.hasOwn(target.lessons, lessonId) ? target.lessons[lessonId] : target.slug}`;
}

/** True when a /courses/<id>/<lesson> address opens a lesson page of this application (not a redirect). */
export function isPortedLesson(href: string): boolean {
  const [, courseId, lessonId] = /^\/courses\/([^/?#]+)\/([^/?#]+)/.exec(href) ?? [];
  return !!lessonId && byId.get(courseId)?.status === "ported" && byId.get(courseId)!.lessons.includes(lessonId);
}

const cache = new Map<string, PackCourse | RiseCourse>();
function read<T extends PackCourse | RiseCourse>(folder: "packs" | "rise", id: string): T {
  const key = `${folder}/${id}`;
  if (!cache.has(key)) cache.set(key, JSON.parse(readFileSync(path.join(process.cwd(), "data/courses", folder, `${id}.json`), "utf8")));
  return cache.get(key) as T;
}

/** A course rendered here: a course pack or a course in the newer lesson structure. Ids come only from the index. */
export function portedCourse(id: string): { kind: "pack"; course: PackCourse } | { kind: "rise"; course: RiseCourse } | undefined {
  const entry = byId.get(id);
  if (entry?.status !== "ported") return undefined;
  return entry.kind === "rise" ? { kind: "rise", course: read<RiseCourse>("rise", entry.id) } : { kind: "pack", course: read<PackCourse>("packs", entry.id) };
}

/** On One DHS, a course written for the Disability Services Division says so. */
export const DSD_LABEL = "From the Disability Services Division";
export function courseUnitLabel(fromDsd: boolean | undefined, unit: "dhs" | "dsd"): string | undefined {
  return fromDsd && unit === "dhs" ? DSD_LABEL : undefined;
}

/** The original's training-credit notice, with the site no longer called a program. */
export const COURSE_CREDIT_NOTICE = "This site does not offer training credits. Optional learning here supports DHS responsibilities under the Equity Policy, including applicable equity-analysis requirements and assigned agency training. Complete required training through the agency's designated process.";

export const riseLessons = (course: RiseCourse): RiseLesson[] => course.sections.flatMap(section => section.lessons);
