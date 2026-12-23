/**
 * Courses the original application publishes that the export does not hold, or holds only in an earlier version
 * (data/kb/source/added-pack-courses.json.gz, from scripts/curation/build-added-courses.mjs; one-codebase step 4).
 * Each becomes a course record with one lesson record per lesson, at its old address, so /courses/<id> and
 * /courses/<id>/<lesson> open /r/<slug>. A course the export holds in an earlier version is replaced: its records
 * leave the import, and the course keeps its slug, level, outcome area and audience; a lesson at the same address keeps
 * its slug.
 */
import type { RiseBlock, RiseSource } from "../rise/types.ts";
import { readableImportBody } from "./import-text.ts";
import { slugify } from "./text.ts";

export type AddedPackLesson = { id: string; title: string; summary: string; minutes: number; body: string; readingSha256: string; blocks: RiseBlock[] };
export type AddedPackCourse = {
  courseId: string; source: "pack" | "rise"; title: string; eyebrow: string; summary: string; body: string; scope: string;
  hero: { src: string; alt: string }; sources: RiseSource[]; format: "interactive" | "reading"; lessons: AddedPackLesson[];
};
/** The level and outcome area of an added course the export never held (data/kb/source/added-pack-placement.json). */
export type AddedPackPlacement = Record<string, { level: string; outcome_area_id: string }>;
export type AddedPackSnapshot = { schemaVersion: 1; replaces: string[]; courses: AddedPackCourse[]; videos: Record<string, unknown> };

type Resource = {
  slug: string; legacy_id: string; legacy_href: string; kind: string; title: string; summary: string; body: string; collection_id: string; collection_title: string;
  parent_slug: string | null; position: number; tier: string | null; outcome_area_id: string | null; audience: string[]; source_url: string | null; source_name: string | null;
  status: "published" | "unpublished" | "archived"; links: Array<{ to_slug: string; kind: string }>;
};

const plain = (text: string) => text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const courseHref = (id: string) => `/courses/${id}`;

/** The import with the added courses in it, and the replaced courses' earlier records taken out. */
export function withAddedPackCourses<T extends Resource>(resources: T[], snapshot: AddedPackSnapshot, placement: AddedPackPlacement = {}): Resource[] {
  const replaced = new Set(snapshot.replaces);
  const earlier = new Map(resources.filter(r => r.kind === "course" && replaced.has(r.legacy_href.replace(/^\/courses\//, ""))).map(r => [r.legacy_href.replace(/^\/courses\//, ""), r]));
  const replacedSlugs = new Set([...earlier.values()].map(r => r.slug));
  const kept: Resource[] = resources.filter(r => {
    const id = /^\/courses\/([^/#]+)/.exec(r.legacy_href)?.[1];
    return !(id && replaced.has(id)) && !(r.parent_slug && replacedSlugs.has(r.parent_slug));
  });
  // A replaced course's lessons keep their slugs where the lesson address is the same, so links to them still open.
  const earlierLessonSlug = new Map(resources.filter(r => r.kind === "lesson" && r.parent_slug && replacedSlugs.has(r.parent_slug)).map(r => [r.legacy_href, r.slug]));
  const used = new Set(kept.map(r => r.slug));
  const unique = (base: string) => { let slug = base, n = 2; while (used.has(slug)) slug = `${base}-${n++}`; used.add(slug); return slug; };
  for (const course of snapshot.courses) {
    if (kept.some(r => r.legacy_href === courseHref(course.courseId))) throw new Error(`The export already holds ${course.courseId}; list it in replaces to replace it.`);
    const before = earlier.get(course.courseId);
    const legacyId = `added-pack:${course.courseId}`;
    const slug = before ? before.slug : unique(slugify(course.courseId));
    if (before) used.add(slug);
    const placed = placement[course.courseId];
    const shared = { collection_id: "courses", collection_title: "Courses", tier: before?.tier ?? placed?.level ?? null, outcome_area_id: before?.outcome_area_id ?? placed?.outcome_area_id ?? null,
      audience: before?.audience ?? [], source_url: null, source_name: null, status: "published" as const, links: [] };
    kept.push({ ...shared, slug, legacy_id: legacyId, legacy_href: courseHref(course.courseId), kind: "course", title: course.title,
      summary: plain(course.summary).slice(0, 1200), body: readableImportBody(course.body, [legacyId]), parent_slug: null, position: 0 });
    course.lessons.forEach((lesson, i) => {
      const lessonId = `added-pack:${course.courseId}/${lesson.id}`;
      const href = `${courseHref(course.courseId)}/${lesson.id}`;
      const keptSlug = earlierLessonSlug.get(href);
      if (keptSlug) used.add(keptSlug);
      kept.push({ ...shared, slug: keptSlug ?? unique(`${slug}--${slugify(lesson.title, 50)}`), legacy_id: lessonId, legacy_href: href,
        kind: "lesson", title: lesson.title, summary: plain(lesson.summary).slice(0, 1200), body: readableImportBody(lesson.body, [lessonId]), parent_slug: slug, position: i + 1 });
    });
  }
  return kept;
}
