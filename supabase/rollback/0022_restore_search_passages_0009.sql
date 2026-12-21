-- Roll back migration 0022: the search_passages body from 0009_rank_candidate_boosts.sql, unchanged.
-- Run by hand (psql or the database console). It is not applied by scripts/db/migrate.ts.
-- CREATE OR REPLACE also removes the hnsw.ef_search setting that 0022 attached to the function.
CREATE OR REPLACE FUNCTION public.search_passages(keyword_query text, query_embedding vector, match_count integer DEFAULT 40, tier_filter resource_tier[] DEFAULT NULL::resource_tier[], collection_filter text[] DEFAULT NULL::text[], job_family text DEFAULT NULL::text, block_filter text[] DEFAULT NULL::text[], work_area text DEFAULT NULL::text)
 RETURNS TABLE(passage_id bigint, resource_id uuid, score double precision, keyword_rank bigint, semantic_rank bigint)
 LANGUAGE sql
 STABLE
AS $function$
  with eligible as (
    select r.id, coalesce(r.parent_id, r.id) as tag_id
    from resources r
    where r.status = 'published'
      and (tier_filter is null or r.tier = any (tier_filter))
      and (collection_filter is null or r.collection_id = any (collection_filter))
  ),
  tagged as (
    select e.id, e.tag_id
    from eligible e join resources t on t.id = e.tag_id
    where block_filter is null or t.block_id = any (block_filter)
  ),
  kw as (
    select p.id, p.resource_id,
      row_number() over (order by ts_rank_cd(p.fts, to_tsquery('english', keyword_query), 1) desc) as rnk
    from passages p join tagged e on e.id = p.resource_id
    where keyword_query <> '' and p.fts @@ to_tsquery('english', keyword_query)
    order by rnk limit 120
  ),
  sem as (
    select p.id, p.resource_id,
      row_number() over (order by p.embedding <=> query_embedding) as rnk
    from passages p join tagged e on e.id = p.resource_id
    where query_embedding is not null and p.embedding is not null
    order by p.embedding <=> query_embedding limit 120
  )
  select coalesce(kw.id, sem.id) as passage_id,
         coalesce(kw.resource_id, sem.resource_id) as resource_id,
         (coalesce(1.0 / (60 + kw.rnk), 0) + coalesce(1.0 / (60 + sem.rnk), 0)) * family_boost(t.id, t.all_job_families, job_family) * area_boost(t.id, work_area)
         * (case when t.priority = 'starting_point' then 1.05 when t.priority = 'retire_candidate' then 0.9 else 1.0 end) as score,
         kw.rnk as keyword_rank,
         sem.rnk as semantic_rank
  from kw full outer join sem on kw.id = sem.id
  join tagged g on g.id = coalesce(kw.resource_id, sem.resource_id)
  join resources t on t.id = g.tag_id
  order by score desc
  limit match_count
$function$;
