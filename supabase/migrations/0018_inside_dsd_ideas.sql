create table if not exists inside_dsd_ideas (
 id bigint generated always as identity primary key,
 idea text not null check (char_length(idea) between 10 and 3000),
 status text not null default 'new' check (status in ('new','reviewed','in_progress','closed')),
 created_at timestamptz not null default now(), reviewed_at timestamptz
);
create table if not exists inside_dsd_updates (
 id bigint generated always as identity primary key,
 title text not null check (char_length(title) between 3 and 120),
 summary text not null check (char_length(summary) between 10 and 2000),
 published_at timestamptz not null default now(), published_by text not null
);
