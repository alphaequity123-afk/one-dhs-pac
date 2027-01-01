import { undated } from "../source-dates";
import { groupForBrowsing, groupMatches, practiceSlugs } from "./focus";
import { groupedCourseSlugs } from "./course-organization";
import "server-only";
import { staffVisible } from "../kb/staff-visibility";
import { sql } from "@/lib/db";
export type LearningCourse = { slug: string; title: string; summary: string; tier: string | null; audience: string[]; outcome_area_id: string | null; written_for: boolean };
export type CourseFilters = { q?: string; tier?: string; outcome?: string; family?: string; page?: number };
export const COURSE_PAGE_SIZE = 24;
const excluded = [...groupedCourseSlugs, ...practiceSlugs];

// Counts and results use the same published, top-level course population, including trainings.
// Family changes relevance, not access.
export async function learningCatalog(filters: CourseFilters) {
  const db = sql();
  const predicate = db`r.status = 'published' and r.parent_id is null and r.kind = 'course' and not (r.slug = any(${excluded}::text[])) and ${staffVisible(db)}
    and (${filters.tier || null}::text is null or r.tier::text = ${filters.tier || null})
    and (${filters.outcome || null}::text is null or r.outcome_area_id = ${filters.outcome || null})
    and (${filters.q || null}::text is null or r.slug = any(${groupMatches(filters.q || "")}::text[]) or concat_ws(' ', r.title, r.summary) ilike ${"%" + (filters.q || "").replace(/[\\%_]/g, "\\$&") + "%"})`;
  // Group before paging so a collection is never split between two result pages.
  if (!filters.q && !filters.tier && !filters.outcome && !filters.family) {
    const all = await db<LearningCourse[]>`select r.slug, r.title, r.summary, r.tier, r.audience, r.outcome_area_id,
      false as written_for from resources r where ${predicate}`;
    const {rows, groups} = groupForBrowsing(all);
    const total = rows.length, pages = Math.max(1, Math.ceil(total / COURSE_PAGE_SIZE));
    const page = Math.min(Math.max(1, filters.page || 1), pages);
    return {courses:rows.slice((page-1)*COURSE_PAGE_SIZE, page*COURSE_PAGE_SIZE).map(undated), total, pages, page, groups};
  }
  const [count] = await db<{ total: number }[]>`select count(*)::int as total from resources r where ${predicate}`;
  const pages = Math.max(1, Math.ceil(count.total / COURSE_PAGE_SIZE));
  const page = Math.min(Math.max(1, filters.page || 1), pages);
  const courses = await db<LearningCourse[]>`select r.slug, r.title, r.summary, r.tier, r.audience, r.outcome_area_id,
    coalesce(j.written_for, false) as written_for from resources r
    left join resource_job_families j on j.resource_id = r.id and j.job_family_id = ${filters.family || null}
    where ${predicate}
    order by coalesce(j.written_for, false) desc,
      case when ${filters.family || null}::text is null then 1 else family_depth_rank(r.id, ${filters.family || null}::text) end,
      r.title, r.slug limit ${COURSE_PAGE_SIZE} offset ${(page - 1) * COURSE_PAGE_SIZE}`;
  return { courses: courses.map(undated), total: count.total, pages, page, groups:0 };
}
export async function pathwayCourses(slugs: string[]) {
  if (!slugs.length) return [];
  return sql()<LearningCourse[]>`select slug, title, summary, tier, audience, outcome_area_id, false as written_for
    from resources r where slug = any(${slugs}) and ${staffVisible(sql())} and status = 'published' and parent_id is null and kind = 'course'`.then(rows => rows.map(undated));
}
export async function learningCounts() {
  return sql()<{ outcome_area_id: string; count: number }[]>`select outcome_area_id, count(*)::int as count
    from resources r where ${staffVisible(sql())} and status = 'published' and parent_id is null and kind = 'course' and not (r.slug = any(${excluded}::text[])) group by outcome_area_id`;
}
