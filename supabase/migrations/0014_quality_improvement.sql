-- Shared quality evidence, never an employee assessment or automatic publication system.
create table if not exists quality_settings (
  id boolean primary key default true check(id),
  enabled boolean not null default true,
  lease_until timestamptz,
  lease_token uuid,
  next_run_at timestamptz not null default now(),
  semantic_cursor bigint not null default 0,
  structural_cursor integer not null default 0,
  updated_by text,
  updated_at timestamptz not null default now()
);
insert into quality_settings(id) values(true) on conflict do nothing;

create table if not exists quality_runs (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  status text not null check(status in ('running','completed','failed')),
  trigger text not null,
  summary jsonb not null default '{}'
);
create index if not exists quality_runs_recent on quality_runs(started_at desc);

create table if not exists quality_findings (
  id uuid primary key default gen_random_uuid(),
  fingerprint text not null unique,
  kind text not null,
  priority smallint not null check(priority between 1 and 3),
  resource_id uuid references resources(id) on delete set null,
  title text not null,
  recommendation text not null,
  evidence jsonb not null default '{}',
  evidence_hash text not null,
  state text not null default 'open' check(state in ('open','accepted','resolved','dismissed')),
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  decided_at timestamptz,
  decided_by text,
  decision_note text
);
create index if not exists quality_findings_queue on quality_findings(priority,last_seen desc) where state in ('open','accepted');
create index if not exists quality_findings_resource on quality_findings(resource_id);

create table if not exists quality_decisions (
  id bigserial primary key,
  finding_id uuid references quality_findings(id) on delete restrict,
  action text not null,
  actor text not null,
  note text not null,
  evidence jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists quality_sources (
  url text primary key,
  active boolean not null default true,
  resource_id uuid references resources(id) on delete set null,
  checked_at timestamptz,
  next_check_at timestamptz not null default now(),
  classification text,
  status_code integer,
  final_url text,
  fingerprint text,
  consecutive_missing integer not null default 0,
  details jsonb not null default '{}'
);
create index if not exists quality_sources_due on quality_sources(next_check_at) where active;

-- Aggregate submitted categories only. No questions, answers, attachments, names, IPs or user IDs.
create table if not exists quality_feedback (
  day date not null default current_date,
  unit text not null check(unit in ('dsd','dhs')),
  context text not null check(context in ('resource','ask','page')),
  target text not null check(length(target) between 1 and 240),
  category text not null check(category in ('helpful','unclear','outdated','missing','accessibility')),
  submissions integer not null default 1 check(submissions>0),
  primary key(day,unit,context,target,category)
);

create table if not exists quality_evaluations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  baseline text not null,
  candidate text not null,
  suite_version text not null,
  synthetic_only boolean not null check(synthetic_only),
  summary jsonb not null,
  results jsonb not null,
  review_state text not null default 'pending' check(review_state in ('pending','approved','rejected')),
  reviewed_by text,
  review_note text,
  reviewed_at timestamptz
);
create index if not exists quality_evaluations_recent on quality_evaluations(created_at desc);

create table if not exists quality_owner_reviews (
  id uuid primary key default gen_random_uuid(),
  scope text not null check(scope in ('dsd','dhs','both')),
  actor text not null,
  note text not null,
  completed_at timestamptz not null default now(),
  next_review_due date not null default (current_date+interval '3 months')::date
);
