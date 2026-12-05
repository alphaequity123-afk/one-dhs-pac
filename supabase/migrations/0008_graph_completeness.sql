-- Include unclassified resources: excluding them hid an entire new course collection.
-- Drafts/unpublished resources remain visible to owners; archived records are exempt.
create or replace function orphan_resources()
returns table (resource_id uuid, slug text, title text, problem text)
language sql stable
as $$
  with top as (select * from resources where parent_id is null and status <> 'archived')
  select t.id, t.slug, t.title, 'no block' from top t where t.block_id is null
  union all
  select t.id, t.slug, t.title, 'no topic' from top t where t.topic_id is null
  union all
  select t.id, t.slug, t.title, 'no level' from top t where t.tier is null
  union all
  select t.id, t.slug, t.title, 'no competency' from top t
    where t.block_id is distinct from 'miscellaneous' and t.competency_id is null
  union all
  select t.id, t.slug, t.title, 'no job family' from top t
    where not t.all_job_families and not exists (select 1 from resource_job_families j where j.resource_id = t.id)
  union all
  select t.id, t.slug, t.title, 'no connection to another resource' from top t
    where not exists (
      select 1 from resource_links l join resources other
        on other.id = case when l.from_id = t.id then l.to_id else l.from_id end
      where (l.from_id = t.id or l.to_id = t.id) and other.id <> t.id
        and other.status <> 'archived' and (t.status <> 'published' or other.status = 'published')
    ) and not exists (
      select 1 from resources child where child.parent_id = t.id
        and child.status <> 'archived' and (t.status <> 'published' or child.status = 'published')
    )
$$;

-- Neither unpublished source nor destination may participate in reader recommendations.
create or replace function related_resources(source_ids uuid[], family text default null, per_kind int default 3)
returns table (from_id uuid, resource_id uuid, kind text, note text)
language sql stable
as $$
  with edges as (
    select l.from_id as src, l.to_id as dst, l.kind, l.note from resource_links l where l.from_id = any (source_ids)
    union all
    select l.to_id, l.from_id, l.kind || '_of', l.note from resource_links l where l.to_id = any (source_ids) and l.kind in ('supports', 'next_step')
  ),
  ranked as (
    select e.src, e.dst, e.kind, e.note,
      row_number() over (partition by e.src, e.kind order by
        (family is not null and (r.all_job_families or exists (select 1 from resource_job_families j where j.resource_id = r.id and j.job_family_id = family))) desc,
        (r.priority = 'starting_point') desc, r.sequence nulls last, r.title) as rnk
    from edges e join resources r on r.id = e.dst join resources source on source.id = e.src
    where r.status = 'published' and source.status = 'published'
  )
  select src, dst, kind, note from ranked where rnk <= per_kind
$$;

