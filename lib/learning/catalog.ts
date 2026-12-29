import pathways from "./dsd-pathways.json";
import review from "./dsd-review.json";
import { unitId } from "@/lib/unit";
const hidden = () => unitId()==="dsd" ? [...review,...pathways].map(x=>x.slug) : [];
import "server-only";
import { staffVisible } from "../kb/staff-visibility";
import { sql } from "@/lib/db";
export type LearningCourse = { slug: string; title: string; summary: string; tier: string | null; audience: string[]; outcome_area_id: string | null; written_for: boolean };
export type CourseFilters = { q?: string; tier?: string; outcome?: string; family?: string; page?: number };
export const COURSE_PAGE_SIZE = 24;

// Counts and results use the same published, top-level course population, including trainings.
// Family changes relevance, not access.
export async function learningCatalog(filters: CourseFilters) {
  const db = sql();
  const predicate = db`r.status = 'published' and r.parent_id is null and r.kind = 'course' and not (r.slug = any(${hidden()}::text[])) and ${staffVisible(db)}
    and (${filters.tier || null}::text is null or r.tier::text = ${filters.tier || null})
    and (${filters.outcome || null}::text is null or r.outcome_area_id = ${filters.outcome || null})
    and (${filters.q || null}::text is null or concat_ws(' ', r.title, r.summary) ilike ${"%" + (filters.q || "").replace(/[\\%_]/g, "\\$&") + "%"})`;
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
    from resources r where ${staffVisible(sql())} and status = 'published' and parent_id is null and kind = 'course' and not (r.slug = any(${hidden()}::text[])) group by outcome_area_id`;
}
