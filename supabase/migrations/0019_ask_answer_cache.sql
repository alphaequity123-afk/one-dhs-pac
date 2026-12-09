-- Answers to repeated questions, so a common question is paid for once.
-- Only first-turn questions with no attachment and no on-screen context are
-- stored, and only when the answer came from the library alone; anything
-- drawing on the web or on research is left out because it can go stale.
-- A row is good only while corpus_stamp still matches the library, so
-- publishing or revising a resource retires the answers that preceded it.
create table if not exists ask_answer_cache (
  key text primary key,
  unit text not null,
  question text not null,
  answer text not null,
  citations jsonb not null default '[]'::jsonb,
  related jsonb not null default '[]'::jsonb,
  follow_ups jsonb not null default '[]'::jsonb,
  corpus_stamp timestamptz,
  created_at timestamptz not null default now(),
  hits integer not null default 0,
  last_hit_at timestamptz
);

-- Sweeping the oldest rows, and reporting on what is being reused.
create index if not exists ask_answer_cache_created_at on ask_answer_cache (created_at);
create index if not exists ask_answer_cache_hits on ask_answer_cache (hits desc);
