/** Rebuild inferred origin while preserving editorial ownership. Never infer from summary mentions. */
export const ORIGIN_RECONCILIATION_SQL = String.raw`
update resources r set origin_unit = coalesce(m.origin_unit,case
 when r.collection_id in ('disability-services-policies','program-foundation','equity-director-toolkit')
   or r.title ~* '(\mDSD\M|Disability Services Division)' then 'dsd' else null end)
from (select r0.id,m0.origin_unit from resources r0 left join resource_authored_metadata m0 on m0.resource_id=r0.id) m
where r.id=m.id and r.parent_id is null;
update resources c set origin_unit=coalesce((select m.origin_unit from resource_authored_metadata m where m.resource_id=c.id),p.origin_unit)
from resources p where c.parent_id=p.id;
`;
export const GENERATED_AREAS_DELETE_SQL = "delete from resource_areas where mapping_source='generated'";
