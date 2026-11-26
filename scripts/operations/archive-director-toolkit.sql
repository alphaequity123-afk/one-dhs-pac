-- Owner request, November 26, 2026: remove the Equity Director Toolkit.
-- Preserve content and history; use the application's archive state and event trail.
BEGIN;
SET LOCAL statement_timeout = '30s';
SET LOCAL lock_timeout = '5s';
WITH RECURSIVE targets AS (
  SELECT id FROM resources
  WHERE collection_id = 'equity-director-toolkit'
     OR slug = 'ref-equity-director-toolkit'
     OR legacy_href LIKE '/equity-review/director-toolkit%'
  UNION
  SELECT r.id FROM resources r JOIN targets t ON r.parent_id = t.id
), changed AS (
  UPDATE resources SET status = 'archived', archived_at = now()
  WHERE id IN (SELECT id FROM targets) AND status IN ('draft','published','unpublished')
  RETURNING id
), events AS (
  INSERT INTO resource_events(resource_id,action,actor,note)
  SELECT id,'archived','owner-request:2026-11-26','Owner requested removal of the Equity Director Toolkit, including its sections and templates.' FROM changed
  RETURNING resource_id
)
SELECT count(*) AS archived_resources FROM events;
COMMIT;
