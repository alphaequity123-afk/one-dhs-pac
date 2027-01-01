import "server-only";
import { staffVisible } from "../kb/staff-visibility";
import { sql } from "@/lib/db";
import { undated } from "@/lib/source-dates";
import type { FamilyDepth } from "./matrix";

/** A short summary for a list. A source's date is taken out before the text is shortened, so none is cut in half. */
const listed = <T extends { summary: string }>(row: T): T => { const shown = undated(row); return { ...shown, summary: shown.summary.slice(0, 240) }; };

export type FamilyResource = { slug: string; title: string; summary: string; depth: FamilyDepth; competency_id: string; origin_unit: string | null };

/**
 * A job family's view of the knowledge graph: for each competency, the resources whose main competency it is,
 * deep for this family first. `perCompetency` keeps each list short.
 */
export async function familyResources(family: string, perCompetency = 6): Promise<FamilyResource[]> {
  return sql()<FamilyResource[]>`
    select slug, title, summary, depth, competency_id, origin_unit from (
      select r.slug, r.title, left(coalesce(r.summary, ''), 400) as summary, j.depth, c.competency_id, r.origin_unit,
        row_number() over (partition by c.competency_id order by
          j.written_for desc, family_depth_rank(r.id, ${family}),
          (r.priority = 'starting_point') desc, r.sequence nulls last, r.title) as n
      from resource_job_families j
      join resources r on r.id = j.resource_id and r.status = 'published' and r.parent_id is null
      join resource_competencies c on c.resource_id = r.id and c.rank = 1
      where ${staffVisible(sql())} and j.job_family_id = ${family} and j.depth <> 'awareness'
    ) x where n <= ${perCompetency}`.then(rows => rows.map(listed));
}

export type CrossFamilyResource = { slug: string; title: string; family: string; origin_unit: string | null };

/**
 * Work from other job families that is still useful here: resources written deep for another family and at least
 * practice for this one. It invites people across the lines between families and areas.
 */
export async function crossFamilyResources(family: string): Promise<CrossFamilyResource[]> {
  return sql()<CrossFamilyResource[]>`
    select slug, title, family, origin_unit from (
      select distinct on (o.job_family_id) r.slug, r.title, o.job_family_id as family, r.origin_unit, r.priority, r.sequence
      from resource_job_families o
      join resource_job_families mine on mine.resource_id = o.resource_id and mine.job_family_id = ${family} and mine.depth in ('practice', 'deep')
      join resources r on r.id = o.resource_id and r.status = 'published' and r.parent_id is null
      where ${staffVisible(sql())} and o.job_family_id <> ${family} and o.depth = 'deep'
      order by o.job_family_id, o.written_for desc, (r.priority = 'starting_point') desc, r.sequence nulls last, r.title
    ) x order by family`.then(rows => rows.map(undated));
}

/** The most resources an area page lists. */
export const AREA_RESOURCE_LIMIT = 60;

export type AreaResource = { slug: string; title: string; summary: string; origin_unit: string | null; area_id: string };

/**
 * What concerns an administration, office or division: the resources specifically about it (a division's own
 * material shows under its administration too), the reader's job family deepest first.
 */
export async function areaResources(area: string, family: string | null, max = AREA_RESOURCE_LIMIT): Promise<AreaResource[]> {
  return sql()<AreaResource[]>`
    select r.slug, r.title, left(coalesce(r.summary, ''), 400) as summary, r.origin_unit, min(ra.area_id) as area_id
    from resource_areas ra
    join resources r on r.id = ra.resource_id and r.status = 'published' and r.parent_id is null
    where ${staffVisible(sql())} and (ra.area_id = ${area} or ra.area_id in (select c.id from org_areas c where c.parent_id = ${area}))
    group by r.id, r.slug, r.title, r.summary, r.origin_unit, r.priority, r.sequence
    order by (case when ${family}::text is null then 1 else family_depth_rank(r.id, ${family}::text) end),
             (r.priority = 'starting_point') desc, r.sequence nulls last, r.title
    limit ${max}`.then(rows => rows.map(listed));
}

/**
 * How many resources each area's page lists, for the list of areas. It counts exactly what areaResources shows:
 * published, top-level, staff-visible resources of the area and its divisions, each once, up to the page's limit.
 * (It used to count every mapping row, including archived and retired resources, so the numbers ran high.)
 */
export async function areaCounts(max = AREA_RESOURCE_LIMIT): Promise<Map<string, number>> {
  const rows = await sql()<Array<{ area_id: string; n: number }>>`
    select a.id as area_id, count(distinct r.id)::int as n
    from org_areas a
    join resource_areas ra on ra.area_id = a.id or ra.area_id in (select c.id from org_areas c where c.parent_id = a.id)
    join resources r on r.id = ra.resource_id and r.status = 'published' and r.parent_id is null
    where ${staffVisible(sql())}
    group by a.id`;
  return new Map(rows.map(r => [r.area_id, Math.min(r.n, max)]));
}

export type AreaCollection = { id: string; title: string; count: number };

/** Collections for an area's door: the listed ones, or those most of whose resources belong to the area. */
export async function areaCollections(area: string, listed: string[]): Promise<AreaCollection[]> {
  if (listed.length) return sql()<AreaCollection[]>`
    select c.id, case when c.id = 'curricula-water-we-swim-in-self-directed' then 'Practice for the Moments That Matter' else c.title end as title, count(r.id)::int as count from collections c
    join resources r on r.collection_id = c.id and r.status = 'published' and r.parent_id is null and (r.title !~* 'Water We Swim In' or r.slug = 'workplace-water-reflection')
    where c.id = any(${listed}) group by c.id, c.title`;
  return sql()<AreaCollection[]>`
    with mine as (select distinct ra.resource_id from resource_areas ra
      where ra.area_id = ${area} or ra.area_id in (select o.id from org_areas o where o.parent_id = ${area}))
    select c.id, case when c.id = 'curricula-water-we-swim-in-self-directed' then 'Practice for the Moments That Matter' else c.title end as title, count(m.resource_id)::int as count from collections c
    join resources r on r.collection_id = c.id and r.status = 'published' and r.parent_id is null and (r.title !~* 'Water We Swim In' or r.slug = 'workplace-water-reflection')
    left join mine m on m.resource_id = r.id
    group by c.id, c.title having count(m.resource_id) >= 3 and count(m.resource_id) * 2 >= count(r.id)
    order by count(m.resource_id) desc limit 8`;
}
