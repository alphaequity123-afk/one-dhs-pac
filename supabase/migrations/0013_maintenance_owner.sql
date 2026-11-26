-- Owner direction, November 26, 2026: Gary Banks maintains both applications.
-- Assign responsibility without fabricating a completed review date.
alter table resources alter column owner set default 'Gary Banks';
update resources set owner = 'Gary Banks' where owner is null or btrim(owner) = '';
comment on column resources.owner is 'Application resource maintenance owner; assignment is not evidence of a completed content review.';
