-- Where work happens in DHS: administrations, offices and divisions. A resource with no area applies across the
-- agency. A resource tagged to a division also belongs to the administration above it (resolved in queries).
create table if not exists org_areas (
  id text primary key,
  title text not null,
  kind text not null check (kind in ('administration', 'office', 'division')),
  parent_id text references org_areas(id),
  about text not null default '',
  sort int not null default 0
);
alter table org_areas enable row level security;

create table if not exists resource_areas (
  resource_id uuid not null references resources(id) on delete cascade,
  area_id text not null references org_areas(id) on delete cascade,
  primary key (resource_id, area_id)
);
create index if not exists resource_areas_area_idx on resource_areas (area_id);
alter table resource_areas enable row level security;

-- An area and its parent, so a reader in Aging and Disability Services also sees DSD's own material first.
create or replace function area_family(area text)
returns text[]
language sql stable
as $$
  select array_remove(array[a.id, a.parent_id] || array(select c.id from org_areas c where c.parent_id = a.id), null)
  from org_areas a where a.id = area
$$;

-- Search weight for the reader's area: their area's own material a little ahead; agency-wide material unchanged.
create or replace function area_boost(resource uuid, area text)
returns double precision
language sql stable
as $$
  select case when area is null then 1.0
    when exists (select 1 from resource_areas ra where ra.resource_id = resource and ra.area_id = any (area_family(area))) then 1.10
    else 1.0 end
$$;

drop function if exists search_passages(text, vector, int, resource_tier[], text[], text, text[]);
create or replace function search_passages(
  keyword_query text,
  query_embedding vector(1536),
  match_count int default 40,
  tier_filter resource_tier[] default null,
  collection_filter text[] default null,
  job_family text default null,
  block_filter text[] default null,
  work_area text default null
)
returns table (passage_id bigint, resource_id uuid, score double precision, keyword_rank bigint, semantic_rank bigint)
language sql stable
as $$
  with eligible as (
    select r.id, coalesce(r.parent_id, r.id) as tag_id
    from resources r
    where r.status = 'published'
      and (tier_filter is null or r.tier = any (tier_filter))
      and (collection_filter is null or r.collection_id = any (collection_filter))
  ),
  tagged as (
    select e.id,
      family_boost(t.id, t.all_job_families, job_family) * area_boost(t.id, work_area)
      * (case when t.priority = 'starting_point' then 1.05 when t.priority = 'retire_candidate' then 0.9 else 1.0 end) as boost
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
         (coalesce(1.0 / (60 + kw.rnk), 0) + coalesce(1.0 / (60 + sem.rnk), 0)) * g.boost as score,
         kw.rnk as keyword_rank,
         sem.rnk as semantic_rank
  from kw full outer join sem on kw.id = sem.id
  join tagged g on g.id = coalesce(kw.resource_id, sem.resource_id)
  order by score desc
  limit match_count
$$;
