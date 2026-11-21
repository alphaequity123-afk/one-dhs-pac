/** Read-only checks, deliberately independent of orphan_resources() and its deployed version. */
export const KNOWLEDGE_HEALTH_SQL = `
with published as (select * from resources where status = 'published'),
top as (select * from published where parent_id is null)
select r.slug, 'missing passages' as problem from published r
  where not exists (select 1 from passages p where p.resource_id = r.id)
union all
select r.slug, 'missing embeddings' from published r
  where exists (select 1 from passages p where p.resource_id = r.id and p.embedding is null)
union all
select r.slug, 'empty passage' from published r
  where exists (select 1 from passages p where p.resource_id = r.id and trim(p.content) = '')
union all
select r.slug, 'unpublished parent' from published r join resources parent on parent.id = r.parent_id
  where parent.status <> 'published'
union all
select slug, 'no block' from top where block_id is null
union all
select slug, 'no topic' from top where topic_id is null
union all
select slug, 'no level' from top where tier is null
union all
select r.slug, 'no competency' from top r where r.block_id is distinct from 'miscellaneous'
  and (r.competency_id is null or not exists (select 1 from resource_competencies c where c.resource_id = r.id))
union all
select r.slug, 'no job family' from top r where not r.all_job_families
  and not exists (select 1 from resource_job_families j where j.resource_id = r.id)
union all
select r.slug, 'no published connection' from top r
  where not exists (select 1 from resource_links l join published other
    on other.id = case when l.from_id = r.id then l.to_id else l.from_id end
    where (l.from_id = r.id or l.to_id = r.id) and other.id <> r.id)
  and not exists (select 1 from published child where child.parent_id = r.id)
order by slug, problem`;

export const RESOURCE_INDEX_SQL = `
select r.id, r.slug, r.title, r.kind, r.collection_id, r.parent_id, r.legacy_id, r.legacy_href,
  r.source_url, coalesce(r.block_id, parent.block_id) as block_id,
  coalesce(r.topic_id, parent.topic_id) as topic_id, r.tier, r.updated_at,
  case when r.parent_id is null then r.all_job_families else parent.all_job_families end as all_job_families,
  coalesce((select json_agg(c.competency_id order by c.rank) from resource_competencies c
    where c.resource_id = coalesce(r.parent_id, r.id)), '[]') as competencies,
  coalesce((select json_agg(json_build_object('family', j.job_family_id, 'depth', j.depth, 'written_for', j.written_for)
    order by j.job_family_id) from resource_job_families j where j.resource_id = coalesce(r.parent_id, r.id)), '[]') as job_families,
  (select count(*)::int from passages p where p.resource_id = r.id) as passage_count,
  (select count(*)::int from passages p where p.resource_id = r.id and p.embedding is null) as missing_embeddings
from resources r left join resources parent on parent.id = r.parent_id where r.status = 'published' order by r.slug`;

export const KNOWLEDGE_GRAPH_SQL = `
select a.slug as source, b.slug as target, l.kind, l.note
from resource_links l join resources a on a.id = l.from_id join resources b on b.id = l.to_id
where a.status = 'published' and b.status = 'published'
union all
select parent.slug, child.slug, 'contains', null
from resources child join resources parent on parent.id = child.parent_id
where child.status = 'published' and parent.status = 'published'
order by source, kind, target`;
