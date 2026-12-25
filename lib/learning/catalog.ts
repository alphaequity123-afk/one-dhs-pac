import "server-only";
import { staffVisible } from "../kb/staff-visibility";
import { sql } from "@/lib/db";
import { roleVersionSlugs } from "./role-versions";
export type LearningCourse = { slug: string; title: string; summary: string; tier: string | null; audience: string[]; outcome_area_id: string | null; written_for: boolean };
export type CourseFilters = { q?: string; tier?: string; outcome?: string; family?: string; page?: number };
export const COURSE_PAGE_SIZE = 24;

// Counts and results use the same published, top-level course population, including trainings.
// Family changes relevance, not access.
// Three trainings are written once for all staff and again for ten job families. The full list shows each training once,
// and its page offers every version (lib/learning/role-versions.ts). Choosing a role, a level or a word lists the
// versions themselves, so a version written for someone's own work is never hidden from a search for it.
export async function learningCatalog(filters: CourseFilters) {
  const db = sql();
  const predicate = db`r.status = 'published' and r.parent_id is null and r.kind = 'course' and ${staffVisible(db)}
    and (${filters.tier || null}::text is null or r.tier::text = ${filters.tier || null})
    and (${filters.outcome || null}::text is null or r.outcome_area_id = ${filters.outcome || null})
    and (${filters.q || null}::text is null or concat_ws(' ', r.title, r.summary) ilike ${"%" + (filters.q || "").replace(/[\\%_]/g, "\\$&") + "%"})
    and not (r.slug = any(${filters.q || filters.tier || filters.family ? [] : roleVersionSlugs()}::text[]))`;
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
  return { courses, total: count.total, pages, page };
}
export async function pathwayCourses(slugs: string[]) {
  if (!slugs.length) return [];
  return sql()<LearningCourse[]>`select slug, title, summary, tier, audience, outcome_area_id, false as written_for
    from resources r where slug = any(${slugs}) and ${staffVisible(sql())} and status = 'published' and parent_id is null and kind = 'course'`;
}
export async function learningCounts() {
  return sql()<{ outcome_area_id: string; count: number }[]>`select outcome_area_id, count(*)::int as count
    from resources r where ${staffVisible(sql())} and status = 'published' and parent_id is null and kind = 'course'
    and not (r.slug = any(${roleVersionSlugs()}::text[])) group by outcome_area_id`;
}
