-- Each reading can be read at three depths. Brief and Working are shorter versions written from the
-- full text and checked against it; Full is the reading itself. A shorter version belongs to one exact
-- wording of the reading (source_sha256), so an edited reading falls back to its summary until redrafted.
create table if not exists resource_depths (
  slug text primary key,
  source_sha256 text not null,
  brief text not null,
  working text not null default '',
  model text,
  loaded_at timestamptz not null default now()
);
