import "server-only";
import { sql } from "@/lib/db";
import type { FamilyDepth } from "./matrix";

export type FamilyResource = { slug: string; title: string; summary: string; depth: FamilyDepth; competency_id: string; origin_unit: string | null };

/**
 * A job family's view of the knowledge graph: for each competency, the resources whose main competency it is,
 * deep for this family first. `perCompetency` keeps each list short.
 */
export async function familyResources(family: string, perCompetency = 6): Promise<FamilyResource[]> {
  return sql()<FamilyResource[]>`
    select slug, title, summary, depth, competency_id, origin_unit from (
      select r.slug, r.title, left(coalesce(r.summary, ''), 240) as summary, j.depth, c.competency_id, r.origin_unit,
        row_number() over (partition by c.competency_id order by
          (case j.depth when 'deep' then 0 when 'practice' then 1 else 2 end),
          (r.priority = 'starting_point') desc, r.sequence nulls last, r.title) as n
      from resource_job_families j
      join resources r on r.id = j.resource_id and r.status = 'published' and r.parent_id is null
      join resource_competencies c on c.resource_id = r.id and c.rank = 1
      where j.job_family_id = ${family} and j.depth <> 'awareness'
    ) x where n <= ${perCompetency}`;
}

export type CrossFamilyResource = { slug: string; title: string; family: string; origin_unit: string | null };

/**
 * Work from other job families that is still useful here: resources written deep for another family and at least
 * practice for this one. It invites people across the lines between families and areas.
 */
export async function crossFamilyResources(family: string, max = 8): Promise<CrossFamilyResource[]> {
  return sql()<CrossFamilyResource[]>`
    select slug, title, family, origin_unit from (
      select distinct on (o.job_family_id) r.slug, r.title, o.job_family_id as family, r.origin_unit, r.priority, r.sequence
      from resource_job_families o
      join resource_job_families mine on mine.resource_id = o.resource_id and mine.job_family_id = ${family} and mine.depth = 'practice'
      join resources r on r.id = o.resource_id and r.status = 'published' and r.parent_id is null
      where o.job_family_id <> ${family} and o.depth = 'deep'
      order by o.job_family_id, (r.priority = 'starting_point') desc, r.sequence nulls last, r.title
    ) x order by family limit ${max}`;
}
