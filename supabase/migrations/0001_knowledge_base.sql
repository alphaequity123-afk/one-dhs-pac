-- One DHS People, Access and Culture: knowledge base built for Ask.
-- Every resource is split into passages at import. Ask searches passages, never whole documents.
-- A passage is searchable only while its resource is published, so Unpublish and Archive take effect at once.

create extension if not exists vector;
create extension if not exists pg_trgm;

do $$ begin
  create type resource_status as enum ('draft', 'published', 'unpublished', 'archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type resource_tier as enum ('foundational', 'intermediate', 'advanced', 'reference');
exception when duplicate_object then null; end $$;

-- The logic model: each learning resource serves one outcome area.
create table if not exists outcome_areas (
  id text primary key,
  title text not null,
  description text not null default '',
  sort int not null default 0
);

create table if not exists collections (
  id text primary key,
  title text not null,
  description text not null default '',
  sort int not null default 0
);

create table if not exists resources (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  legacy_id text unique,
  legacy_href text,
  kind text not null,
  title text not null,
  summary text not null default '',
  body text not null default '',
  collection_id text references collections(id),
  parent_id uuid references resources(id) on delete set null,
  position int not null default 0,
  tier resource_tier,
  outcome_area_id text references outcome_areas(id),
  audience text[] not null default '{}',
  source_url text,
  source_name text,
  status resource_status not null default 'draft',
  owner text,
  review_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  archived_at timestamptz
);
create index if not exists resources_status_idx on resources (status);
create index if not exists resources_parent_idx on resources (parent_id, position);
create index if not exists resources_browse_idx on resources (collection_id, tier, outcome_area_id);
create index if not exists resources_title_trgm on resources using gin (title gin_trgm_ops);

-- Every edit keeps the prior wording.
create table if not exists resource_revisions (
  id bigserial primary key,
  resource_id uuid not null references resources(id) on delete cascade,
  title text not null,
  summary text not null,
  body text not null,
  changed_by text,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists resource_events (
  id bigserial primary key,
  resource_id uuid not null references resources(id) on delete cascade,
  action text not null check (action in ('created', 'edited', 'published', 'unpublished', 'archived', 'restored', 'reindexed')),
  actor text,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists resource_events_resource_idx on resource_events (resource_id, created_at desc);

-- Explicit relationships beyond parent and child: related reading, cites, practice link.
create table if not exists resource_links (
  from_id uuid not null references resources(id) on delete cascade,
  to_id uuid not null references resources(id) on delete cascade,
  kind text not null,
  primary key (from_id, to_id, kind)
);

create table if not exists passages (
  id bigserial primary key,
  resource_id uuid not null references resources(id) on delete cascade,
  ordinal int not null,
  heading text not null default '',
  content text not null,
  content_hash text not null,
  token_estimate int not null default 0,
  fts tsvector generated always as (
    setweight(to_tsvector('english', coalesce(heading, '')), 'A') ||
    setweight(to_tsvector('english', content), 'B')
  ) stored,
  embedding vector(1536),
  unique (resource_id, ordinal)
);
create index if not exists passages_fts_idx on passages using gin (fts);
create index if not exists passages_embedding_idx on passages using hnsw (embedding vector_cosine_ops);
create index if not exists passages_resource_idx on passages (resource_id);

create table if not exists ask_log (
  id bigserial primary key,
  question text not null,
  answer text,
  citations jsonb not null default '[]',
  retrieved jsonb not null default '[]',
  timings jsonb not null default '{}',
  outcome text not null,
  created_at timestamptz not null default now()
);

-- Hybrid retrieval: keyword rank and meaning rank, fused by reciprocal rank.
-- keyword_query is an OR tsquery built by the app, so a long question still matches partial passages.
create or replace function search_passages(
  keyword_query text,
  query_embedding vector(1536),
  match_count int default 40,
  tier_filter resource_tier[] default null,
  collection_filter text[] default null
)
returns table (passage_id bigint, resource_id uuid, score double precision, keyword_rank bigint, semantic_rank bigint)
language sql stable
as $$
  with eligible as (
    select r.id from resources r
    where r.status = 'published'
      and (tier_filter is null or r.tier = any (tier_filter))
      and (collection_filter is null or r.collection_id = any (collection_filter))
  ),
  kw as (
    select p.id, p.resource_id,
      row_number() over (order by ts_rank_cd(p.fts, to_tsquery('english', keyword_query), 1) desc) as rnk
    from passages p join eligible e on e.id = p.resource_id
    where keyword_query <> '' and p.fts @@ to_tsquery('english', keyword_query)
    order by rnk limit 120
  ),
  sem as (
    select p.id, p.resource_id,
      row_number() over (order by p.embedding <=> query_embedding) as rnk
    from passages p join eligible e on e.id = p.resource_id
    where query_embedding is not null and p.embedding is not null
    order by p.embedding <=> query_embedding limit 120
  )
  select coalesce(kw.id, sem.id) as passage_id,
         coalesce(kw.resource_id, sem.resource_id) as resource_id,
         coalesce(1.0 / (60 + kw.rnk), 0) + coalesce(1.0 / (60 + sem.rnk), 0) as score,
         kw.rnk as keyword_rank,
         sem.rnk as semantic_rank
  from kw full outer join sem on kw.id = sem.id
  order by score desc
  limit match_count
$$;

create or replace function touch_resource() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;
drop trigger if exists resources_touch on resources;
create trigger resources_touch before update on resources for each row execute function touch_resource();

-- The app connects with the service connection string. No table is exposed through the public API.
alter table outcome_areas enable row level security;
alter table collections enable row level security;
alter table resources enable row level security;
alter table resource_revisions enable row level security;
alter table resource_events enable row level security;
alter table resource_links enable row level security;
alter table passages enable row level security;
alter table ask_log enable row level security;

insert into outcome_areas (id, title, description, sort) values
  ('shared-understanding', 'Shared understanding of equity, policy and key terms', 'The DHS equity policy, why it matters, and a common language.', 1),
  ('disability-inclusion', 'Disability inclusion and rights', 'Disability history, rights, person-centered practice, accommodation.', 2),
  ('intercultural', 'Intercultural competence and community knowledge', 'Culture, intercultural development, and Minnesota communities.', 3),
  ('language-access', 'Language access and accessible communication', 'Plain language, interpreters, translation and accessible documents.', 4),
  ('team-culture', 'Inclusive team culture and belonging', 'Trust, belonging, respectful workplace and healthy conflict on teams.', 5),
  ('workforce', 'Equitable workforce practices', 'Hiring, onboarding, development, performance and retention.', 6),
  ('policy-data', 'Equity in policy, programs, budget and data', 'Equity analysis of policy, programs, budgets, contracts and data.', 7),
  ('leading-change', 'Leading equity and systems change', 'Leading, coaching, accountability and systems change.', 8),
  ('partnership', 'Community partnership and engagement', 'Agencies, providers, community organizations and engagement.', 9)
on conflict (id) do update set title = excluded.title, description = excluded.description, sort = excluded.sort;
