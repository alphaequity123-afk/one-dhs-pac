-- One codebase (2026-12-05). 0008 added the check that the source resource is published, but its version of
-- related_resources went back to the 0002 job-family ordering and lost the depth ordering from 0004. This restores
-- the depth ordering and keeps 0008's published-source check. A new file, because 0008 may already be applied.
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
        (case when family is null then 1 else family_depth_rank(r.id, family) end),
        (r.priority = 'starting_point') desc, r.sequence nulls last, r.title) as rnk
    from edges e join resources r on r.id = e.dst join resources source on source.id = e.src
    where r.status = 'published' and source.status = 'published'
  )
  select src, dst, kind, note from ranked where rnk <= per_kind
$$;
