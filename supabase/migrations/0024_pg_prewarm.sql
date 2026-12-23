-- Lets lib/ask/warm-library.ts read the library's search indexes into memory when someone opens Ask, so the first
-- question after a quiet spell does not wait for thousands of scattered disk reads. pg_prewarm comes with PostgreSQL;
-- it changes no data. Where the database does not allow it, this file does nothing and a slower read is used instead.
-- To undo: drop extension if exists pg_prewarm;
do $$
begin
  create extension if not exists pg_prewarm;
exception when others then
  raise notice 'pg_prewarm is not available here: %', sqlerrm;
end
$$;
