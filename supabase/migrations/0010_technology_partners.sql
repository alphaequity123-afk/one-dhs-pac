-- Owner-approved eleventh family. Priorities do not restrict access or establish authority.
insert into job_families(id,title,typical_roles,sort) values
('technology-partners','Technology partners','MNIT and other technology partners: software engineering, product, design, accessibility, infrastructure, security and technical support. Partner status does not establish DHS employment or decision authority.',10)
on conflict(id) do update set title=excluded.title,typical_roles=excluded.typical_roles,sort=excluded.sort;
with priorities(competency_id,depth) as (values
 ('leading-self','practice'),('leading-others','practice'),('leading-organization','awareness'),('leading-outside','practice'),('getting-work-done','deep'),('inclusion-humility','deep'),('equity-analysis','practice'),('digital-access','deep'),('disability-inclusion','practice'),('language-access','practice'),('tribes-community','practice')),
 ranked as (
 select c.resource_id,
 case when bool_or(c.rank=1 and p.depth='deep') then 'deep'
 when bool_or(p.depth in ('deep','practice')) then 'practice' else 'awareness' end as depth
 from resource_competencies c join priorities p using(competency_id) group by c.resource_id)
insert into resource_job_families(resource_id,job_family_id,depth,written_for)
select r.resource_id,'technology-partners',case when x.kind='reference' and r.depth='deep' then 'practice' else r.depth end,false
from ranked r join resources x on x.id=r.resource_id
on conflict(resource_id,job_family_id) do update set depth=excluded.depth;
