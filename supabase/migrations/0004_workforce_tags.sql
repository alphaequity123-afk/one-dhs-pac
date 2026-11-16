-- Job family tagging from "DHS workforce and job competencies" (November 13, 2026), section 6.
-- Every top-level resource has one to three of the eleven competencies, and a depth for each of the ten job
-- families: deep (shown first), practice (recommended) or awareness (available). Nothing is hidden by family.
alter table job_families add column if not exists typical_roles text not null default '';
alter table resource_job_families add column if not exists depth text not null default 'practice';
do $$ begin
  alter table resource_job_families add constraint resource_job_families_depth_check check (depth in ('deep', 'practice', 'awareness'));
exception when duplicate_object then null; end $$;
create index if not exists resource_job_families_depth_idx on resource_job_families (job_family_id, depth);

create table if not exists resource_competencies (
  resource_id uuid not null references resources(id) on delete cascade,
  competency_id text not null references competencies(id) on delete cascade,
  rank int not null default 1,
  primary key (resource_id, competency_id)
);
create index if not exists resource_competencies_competency_idx on resource_competencies (competency_id, rank);
alter table resource_competencies enable row level security;

-- Search weight for a resource and a job family: by depth when the resource is tagged for that family.
create or replace function family_boost(resource uuid, all_families boolean, family text)
returns double precision
language sql stable
as $$
  select case
    when family is null then 1.0
    else coalesce(
      (select case j.depth when 'deep' then 1.25 when 'practice' then 1.10 else 1.0 end
         from resource_job_families j where j.resource_id = resource and j.job_family_id = family),
      case when all_families then 1.10 else 1.0 end)
  end
$$;

create or replace function family_depth_rank(resource uuid, family text)
returns int
language sql stable
as $$
  select coalesce((select case j.depth when 'deep' then 0 when 'practice' then 1 else 2 end
                     from resource_job_families j where j.resource_id = resource and j.job_family_id = family), 1)
$$;

-- What Ask and the reading pages follow from a resource, ordered by the reader's job family depth.
create or replace function related_resources(source_ids uuid[], family text default null, per_kind int default 3)
returns table (from_id uuid, resource_id uuid, kind text, note text)
language sql stable
as $$
  with edges as (
    select l.from_id as src, l.to_id as dst, l.kind, l.note from resource_links l where l.from_id = any (source_ids)
    union all
    select l.to_id, l.from_id, l.kind || '_of', l.note from resource_links l where l.to_id = any (source_ids) and l.kind in ('supports', 'next_step')
  ),
  ranked as (
    select e.src, e.dst, e.kind, e.note,
      row_number() over (partition by e.src, e.kind order by
        (case when family is null then 1 else family_depth_rank(r.id, family) end),
        (r.priority = 'starting_point') desc, r.sequence nulls last, r.title) as rnk
    from edges e join resources r on r.id = e.dst
    where r.status = 'published'
  )
  select src, dst, kind, note from ranked where rnk <= per_kind
$$;

-- Hybrid search as before; the job family boost now follows the depth.
create or replace function search_passages(
  keyword_query text,
  query_embedding vector(1536),
  match_count int default 40,
  tier_filter resource_tier[] default null,
  collection_filter text[] default null,
  job_family text default null,
  block_filter text[] default null
)
returns table (passage_id bigint, resource_id uuid, score double precision, keyword_rank bigint, semantic_rank bigint)
language sql stable
as $$
  with eligible as (
    select r.id,
      -- A lesson inherits its course's tags.
      coalesce(r.parent_id, r.id) as tag_id
    from resources r
    where r.status = 'published'
      and (tier_filter is null or r.tier = any (tier_filter))
      and (collection_filter is null or r.collection_id = any (collection_filter))
  ),
  tagged as (
    select e.id,
      family_boost(t.id, t.all_job_families, job_family)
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

-- What a job family sees first for a competency: the knowledge graph's family view.
create or replace function family_resources(family text, competency text default null, max_rows int default 50)
returns table (resource_id uuid, slug text, title text, depth text, competency_id text, rank int)
language sql stable
as $$
  select r.id, r.slug, r.title, j.depth, c.competency_id, c.rank
  from resource_job_families j
  join resources r on r.id = j.resource_id and r.status = 'published' and r.parent_id is null
  join resource_competencies c on c.resource_id = r.id and (competency is null or c.competency_id = competency)
  where j.job_family_id = family and (competency is not null or c.rank = 1)
  order by (case j.depth when 'deep' then 0 when 'practice' then 1 else 2 end), c.rank,
           (r.priority = 'starting_point') desc, r.sequence nulls last, r.title
  limit max_rows
$$;

-- A resource the Disability Services Division wrote for itself is shown as written, labeled as from DSD, and
-- recommended to the job families across DHS whose work it fits.
alter table resources add column if not exists origin_unit text;
