-- When an item was sent for review, reviewed and approved, as separate dated steps, so the real wait before each step
-- can be read on the owner's quality page (/manage/quality). Nothing else reads this table: it is not joined to
-- `resources`, so no staff page, search, Ask answer, export or public address can carry these dates.
-- It records steps for an item, never a person: the two roles are fixed role names and there is no column for a name.
-- It does not stop anything from being published.
--
-- Additive only: one new table and its index. No existing table, function or row is changed or locked, so versions of
-- either application that do not know about it keep working. The file name is neutral on purpose, because
-- GET /api/health/index reports the newest migration's name without a sign-in.
create table if not exists editorial_steps (
  id uuid primary key default gen_random_uuid(),
  title text not null check(length(title) between 3 and 200),
  page text unique check(page like '/%' and length(page)<=240),
  asked_on date not null,
  review_role text not null default 'reviewer' check(review_role='reviewer'),
  reviewed_on date,
  needed_changes boolean,
  approval_role text not null default 'approver' check(approval_role='approver'),
  approved_on date,
  check(reviewed_on is null or reviewed_on>=asked_on),
  check((reviewed_on is null)=(needed_changes is null)),
  check(approved_on is null or (reviewed_on is not null and approved_on>=reviewed_on))
);
-- One record for each item: by its page address, or by its title when it has no page yet.
create unique index if not exists editorial_steps_title on editorial_steps(lower(title)) where page is null;
