-- Preserve the distinction between material relevant to a family and a version written for that family.
alter table resource_job_families add column if not exists written_for boolean not null default false;

create or replace function family_boost(resource uuid, all_families boolean, family text)
returns double precision language sql stable as $$
  select case when family is null then 1.0 else coalesce(
    (select case when j.written_for then 1.40 when j.depth = 'deep' then 1.25 when j.depth = 'practice' then 1.10 else 1.0 end
       from resource_job_families j where j.resource_id = resource and j.job_family_id = family),
    case when all_families then 1.10 else 1.0 end) end
$$;

create or replace function family_depth_rank(resource uuid, family text)
returns int language sql stable as $$
  select coalesce((select case when j.written_for then -1 when j.depth = 'deep' then 0 when j.depth = 'practice' then 1 else 2 end
    from resource_job_families j where j.resource_id = resource and j.job_family_id = family), 1)
$$;
