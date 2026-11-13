-- Blocks, classification tags and the knowledge graph.
-- A block is a self-contained collection with a manifest. Tags and links are what Ask uses to rank and to expand an answer.
-- No resource may sit alone: orphan_resources() lists anything that breaks the rule, and the block loader refuses to finish while it returns rows.

create table if not exists blocks (
  id text primary key,
  name text not null,
  description text not null default '',
  kind text not null default 'courses',
  version int not null default 1,
  owner text,
  review_date date,
  sort int not null default 0,
  manifest_hash text,
  loaded_at timestamptz not null default now()
);

-- Every load of a block is kept, so any version can be restored.
create table if not exists block_versions (
  block_id text not null references blocks(id) on delete cascade,
  version int not null,
  manifest jsonb not null,
  manifest_hash text not null,
  loaded_by text,
  loaded_at timestamptz not null default now(),
  primary key (block_id, version)
);

create table if not exists topics (
  id text primary key,
  title text not null,
  outcome_area_id text references outcome_areas(id),
  sort int not null default 0
);

-- Minnesota Management and Budget leader competencies, its Leading with DEAI topics, and class specification job knowledge.
create table if not exists competencies (
  id text primary key,
  title text not null,
  definition text not null default '',
  skills text[] not null default '{}',
  sort int not null default 0
);

create table if not exists job_families (
  id text primary key,
  title text not null,
  typical_roles text not null default '',
  sort int not null default 0
);

alter table resources add column if not exists block_id text references blocks(id);
alter table resources add column if not exists topic_id text references topics(id);
alter table resources add column if not exists competency_id text references competencies(id);
alter table resources add column if not exists skill text;
alter table resources add column if not exists priority text;
alter table resources add column if not exists alignment text;
alter table resources add column if not exists sequence int;
alter table resources add column if not exists all_job_families boolean not null default false;
create index if not exists resources_block_idx on resources (block_id, sequence);
create index if not exists resources_topic_idx on resources (topic_id);
create index if not exists resources_competency_idx on resources (competency_id);

do $$ begin
  alter table resources add constraint resources_priority_check
    check (priority is null or priority in ('starting_point', 'important', 'enrichment', 'reference', 'retire_candidate'));
exception when duplicate_object then null; end $$;

create table if not exists resource_job_families (
  resource_id uuid not null references resources(id) on delete cascade,
  job_family_id text not null references job_families(id) on delete cascade,
  primary key (resource_id, job_family_id)
);
create index if not exists resource_job_families_family_idx on resource_job_families (job_family_id);

-- Graph edges between resources. Parent and child, block, topic, competency, level and job family are columns or tables above.
alter table resource_links add column if not exists note text;
alter table resource_links add column if not exists block_id text references blocks(id) on delete cascade;
create index if not exists resource_links_to_idx on resource_links (to_id, kind);

-- The no-orphan rule. A top-level resource must have a block, a topic, a level, a competency (unless it is in the
-- Miscellaneous block), and at least one connection to another resource: a link in either direction, or lessons under it.
create or replace function orphan_resources()
returns table (resource_id uuid, slug text, title text, problem text)
language sql stable
as $$
  with top as (select * from resources r where r.parent_id is null and r.status <> 'archived' and r.block_id is not null)
  select t.id, t.slug, t.title, 'no topic' from top t where t.topic_id is null
  union all
  select t.id, t.slug, t.title, 'no level' from top t where t.tier is null
  union all
  select t.id, t.slug, t.title, 'no competency' from top t where t.competency_id is null and t.block_id <> 'miscellaneous'
  union all
  select t.id, t.slug, t.title, 'no job family' from top t
    where not t.all_job_families and not exists (select 1 from resource_job_families j where j.resource_id = t.id)
  union all
  select t.id, t.slug, t.title, 'no connection to another resource' from top t
    where not exists (select 1 from resource_links l where l.from_id = t.id or l.to_id = t.id)
$$;

-- What Ask follows from a passage's resource: role variants, next steps, supporting material, citations.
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
        (family is not null and (r.all_job_families or exists (select 1 from resource_job_families j where j.resource_id = r.id and j.job_family_id = family))) desc,
        (r.priority = 'starting_point') desc, r.sequence nulls last, r.title) as rnk
    from edges e join resources r on r.id = e.dst
    where r.status = 'published'
  )
  select src, dst, kind, note from ranked where rnk <= per_kind
$$;

-- Hybrid search as before, with two additions: an optional block filter, and a boost for the person's job family
-- and for recommended starting points. Nothing is hidden by role. Role only changes the order.
drop function if exists search_passages(text, vector, int, resource_tier[], text[]);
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
      (case when job_family is not null and (t.all_job_families or exists (
          select 1 from resource_job_families j where j.resource_id = t.id and j.job_family_id = job_family)) then 1.15 else 1.0 end)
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

alter table blocks enable row level security;
alter table block_versions enable row level security;
alter table topics enable row level security;
alter table competencies enable row level security;
alter table job_families enable row level security;
alter table resource_job_families enable row level security;
