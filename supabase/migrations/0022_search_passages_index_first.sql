-- Faster search_passages: same signature, filters, boosts, weights and result columns as 0009.
--
-- NOT YET RUN AGAINST THE PRODUCTION DATABASE. Written and measured on 2026-12-20 on a local
-- PostgreSQL 16.15 + pgvector 0.6.0 holding this repository's full catalog (9,347 published
-- resources, 61,140 passages) with stand-in vectors. Production is PostgreSQL 18 on Cloud SQL.
-- `npm run db:migrate` (the first step of `npm run deploy:prepare`) applies this file once.
--
-- What changes, and why
-- 1. Meaning search reads its candidates straight from the HNSW index (order by distance, limit 180)
--    before anything is joined, with hnsw.ef_search raised for this function only. In 0009 the
--    passages were joined to the eligible resources first. Where the planner still chose the index
--    it returned at most hnsw.ef_search rows (40 by default), so the "120 candidates" were 40;
--    where it did not, every stored vector was read and sorted.
--    When a tier, collection or block filter is given, the exact filtered search of 0009 is kept,
--    because a filter can leave too few of the nearest 180.
-- 2. Keyword search ranks exactly as before (ts_rank_cd over every matching passage of an eligible
--    resource). The text query is now parsed once instead of once per row, which lets the text
--    index find the matching passages.
-- 3. Ties are broken by passage id, so the same question always returns the same order.
--
-- Measured on the local copy with 100 real questions (docs/PERFORMANCE.md has the table):
--   0009: median 518 ms, 90th percentile 661 ms.  This file: median 373 ms, 90th percentile 519 ms.
--   Meaning-only results: 120 candidates for all 100 questions (0009 returned 40 for all 100).
--   Keyword-only results are the same as 0009 apart from the order of exact ties.
--
-- Tested and NOT adopted, because results changed: scoring every match with the cheaper ts_rank and
-- re-ranking only the best 2,000 with ts_rank_cd ran in about 150 ms, but 8% of the keyword top 8
-- differed, and on a synthetic catalog the best keyword match could be lost. Replacing ts_rank_cd
-- with ts_rank outright found 59 of the 189 library sources the live answers cited in the keyword
-- top 8, against 116 for ts_rank_cd. Ranking by ts_rank_cd is where most of the time still goes.
--
-- After applying, the owner or operator should run once, with a real question vector:
--   explain (analyze, buffers)
--   select * from search_passages('equity | analysis', (select embedding from passages where embedding is not null limit 1), 40);
-- and confirm in the server log or with auto_explain (log_nested_statements) that the plan shows
-- "Index Scan using passages_embedding_idx" returning 180 rows and "Bitmap Index Scan on passages_fts_idx".
-- GET /api/health/index and the `retrieval_db_ms` value in an Ask receipt show the effect from outside.
--
-- To roll back: run supabase/rollback/0022_restore_search_passages_0009.sql (the previous body, unchanged).
CREATE OR REPLACE FUNCTION public.search_passages(keyword_query text, query_embedding vector, match_count integer DEFAULT 40, tier_filter resource_tier[] DEFAULT NULL::resource_tier[], collection_filter text[] DEFAULT NULL::text[], job_family text DEFAULT NULL::text, block_filter text[] DEFAULT NULL::text[], work_area text DEFAULT NULL::text)
 RETURNS TABLE(passage_id bigint, resource_id uuid, score double precision, keyword_rank bigint, semantic_rank bigint)
 LANGUAGE sql
 STABLE
 -- The index returns at most ef_search rows, so it must cover the 180 asked for below.
 SET hnsw.ef_search = '400'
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
  -- Parsed once. No row when there are no keywords, so the keyword branch returns nothing.
  q as materialized (
    select to_tsquery('english', keyword_query) as tsq where keyword_query <> ''
  ),
  kw as (
    select p.id, p.resource_id,
      row_number() over (order by ts_rank_cd(p.fts, (select tsq from q), 1) desc, p.id) as rnk
    from passages p join tagged e on e.id = p.resource_id
    where p.fts @@ (select tsq from q)
    order by rnk limit 120
  ),
  -- No filter: the nearest passages come from the index alone; eligibility is checked afterwards.
  nearest as materialized (
    select p.id, p.resource_id, p.embedding <=> query_embedding as distance
    from passages p
    where query_embedding is not null and p.embedding is not null
      and tier_filter is null and collection_filter is null and block_filter is null
    order by p.embedding <=> query_embedding
    limit 180
  ),
  sem as (
    select s.id, s.resource_id, row_number() over (order by s.distance, s.id) as rnk
    from (
      select n.id, n.resource_id, n.distance
      from nearest n join tagged e on e.id = n.resource_id
      union all
      -- With a filter: the exact search over the filtered resources, as in 0009.
      select p.id, p.resource_id, p.embedding <=> query_embedding
      from passages p join tagged e on e.id = p.resource_id
      where query_embedding is not null and p.embedding is not null
        and not (tier_filter is null and collection_filter is null and block_filter is null)
    ) s
    order by rnk limit 120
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
  order by score desc, passage_id
  limit match_count
$function$;
