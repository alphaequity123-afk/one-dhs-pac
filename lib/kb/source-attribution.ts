import type { ImportResource } from "../../scripts/kb/build-import.ts";

type Repair = { path: Array<string | number>; before: string; after: string; review?: { status?: string } };
type ReviewedCourse = { courseId: string; review?: { status?: string }; referenceRepairs?: Repair[] };

/**
 * A course page's "Original source" line comes from its imported source record, which the field review does not edit.
 * When an accepted review repaired the course's first source title or link, carry that exact repair to the page,
 * but only where the page still shows the exact reviewed original. Anything else is left untouched.
 */
export function syncCourseSourceAttribution(resources: ImportResource[], courses: ReviewedCourse[]): { resources: ImportResource[]; updated: string[] } {
  const updated: string[] = [];
  const byHref = new Map<string, { name?: Repair; url?: Repair }>();
  for (const course of courses) {
    if (course.review?.status !== "accepted") continue;
    const first = (course.referenceRepairs ?? []).filter(r => r.path[0] === "sources" && r.path[1] === 0 && r.review?.status === "accepted");
    const name = first.find(r => r.path[2] === "title");
    const url = first.find(r => r.path[2] === "href");
    if (name || url) byHref.set(`/courses/${course.courseId}`, { name, url });
  }
  const out = resources.map(resource => {
    const repair = byHref.get(resource.legacy_href);
    if (!repair || resource.kind !== "course") return resource;
    const next = { ...resource };
    if (repair.name && next.source_name === repair.name.before) next.source_name = repair.name.after;
    if (repair.url && next.source_url === repair.url.before) next.source_url = repair.url.after;
    if (next.source_name !== resource.source_name || next.source_url !== resource.source_url) updated.push(resource.slug);
    return next;
  });
  return { resources: out, updated };
}
