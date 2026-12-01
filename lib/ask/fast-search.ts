import type postgres from "postgres";

/**
 * The library search, fast (owner, 2026-12-01). Measured on the live database: the stored search function compared
 * the question with all 60,000 passages one by one (1.3 of its 1.9 seconds). This runs the same search (same
 * 120-candidate pools, same rank fusion, same boosts) but takes the nearest passages from the vector index.
 * Used when no tier or collection filter is asked for; filtered searches keep the stored function.
 */
export const NEAREST_POOL = 300;

export function fastSearch(q: postgres.Sql, keywords: string, vector: string | null, limit: number, family: string | null, area: string | null) {
  return q`
    with tagged as (
      select r.id, coalesce(r.parent_id, r.id) as tag_id from resources r where r.status = 'published'
    ),
    kw as (
      select p.id, p.resource_id,
        row_number() over (order by ts_rank_cd(p.fts, to_tsquery('english', ${keywords}), 1) desc) as rnk
      from passages p join tagged e on e.id = p.resource_id
      where ${keywords} <> '' and p.fts @@ to_tsquery('english', ${keywords})
      order by rnk limit 120
    ),
    nearest as materialized (
      select p.id, p.resource_id, p.embedding <=> ${vector}::vector as distance
      from passages p
      where ${vector}::vector is not null and p.embedding is not null
      order by p.embedding <=> ${vector}::vector limit ${NEAREST_POOL}
    ),
    sem as (
      select n.id, n.resource_id, row_number() over (order by n.distance) as rnk
      from nearest n join tagged e on e.id = n.resource_id
      order by n.distance limit 120
    )
    select coalesce(kw.id, sem.id) as passage_id,
           coalesce(kw.resource_id, sem.resource_id) as resource_id,
           (coalesce(1.0 / (60 + kw.rnk), 0) + coalesce(1.0 / (60 + sem.rnk), 0)) * family_boost(t.id, t.all_job_families, ${family}::text) * area_boost(t.id, ${area}::text)
           * (case when t.priority = 'starting_point' then 1.05 when t.priority = 'retire_candidate' then 0.9 else 1.0 end) as score,
           kw.rnk as keyword_rank, sem.rnk as semantic_rank
    from kw full outer join sem on kw.id = sem.id
    join tagged g on g.id = coalesce(kw.resource_id, sem.resource_id)
    join resources t on t.id = g.tag_id
    order by score desc
    limit ${limit}`;
}
