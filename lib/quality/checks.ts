/** Bounded checks over the shared published catalog; source age alone never retires content. */
export const STRUCTURAL_CHECKS = `
with published as (select r.* from resources r left join resources parent on parent.id=r.parent_id
 where r.status='published' and (r.parent_id is null or parent.status='published'))
select r.id,r.slug,r.title,'missing_index' as kind,'The published resource has no searchable passages.' as detail
 from published r where length(trim(r.body))>100 and not exists(select 1 from passages p where p.resource_id=r.id)
union all
select r.id,r.slug,r.title,'missing_embeddings','Some passages cannot participate in meaning-based retrieval.'
 from published r where exists(select 1 from passages p where p.resource_id=r.id and p.embedding is null)
union all
select r.id,r.slug,r.title,'missing_classification','Primary home, topic or audience tags need review.'
 from published r left join resource_catalog_classification c on c.resource_id=coalesce(r.parent_id,r.id)
 where c.primary_home is null or coalesce(cardinality(c.topic_tags),0)=0 or coalesce(cardinality(c.audience_tags),0)=0
order by kind,slug limit 250 offset $1`;

export const EXACT_DUPLICATES = `
with bodies as (select id,slug,title,kind,md5(regexp_replace(lower(body),'\\s+',' ','g')) as digest
 from resources where status='published' and parent_id is null and length(trim(body))>500),
groups as (select digest,kind from bodies group by digest,kind having count(*)>1)
select b.digest,b.kind,json_agg(json_build_object('id',b.id,'slug',b.slug,'title',b.title) order by b.slug) as resources
from bodies b join groups g using(digest,kind) group by b.digest,b.kind order by b.digest limit 30`;

/** First-passage similarity is a screening signal, not proof that entire publications are duplicates. */
export const SEMANTIC_DUPLICATES = `
with sample as (
 select p.id,p.resource_id,p.embedding from passages p join resources r on r.id=p.resource_id
 where p.id>$1 and p.ordinal=0 and p.embedding is not null and r.status='published' and r.parent_id is null
 order by p.id limit 30)
select s.id as cursor,a.id as a_id,a.slug as a_slug,a.title as a_title,b.id as b_id,b.slug as b_slug,b.title as b_title,
 round((1-n.distance)::numeric,4)::float as similarity
from sample s join resources a on a.id=s.resource_id
cross join lateral (select p.resource_id,p.embedding <=> s.embedding as distance from passages p
 where p.embedding is not null and p.ordinal=0 order by p.embedding <=> s.embedding limit 8) n
join resources b on b.id=n.resource_id
where a.id<>b.id and a.kind=b.kind and b.status='published' and b.parent_id is null
 and length(a.body)>500 and length(b.body)>500 and n.distance<0.035
order by s.id,n.distance limit 30`;
