import type postgres from "postgres";
import { currentUnit } from "../unit";

/** Discovery policy only. Published status and source access stay intact.
 * Owner decision 2026-11-26: archive the former course and essay; expose only the new practical Workplace reflection.
 * Ask applies the same rule (lib/ask/retrieve.ts). */
/** Ask passages: the resource or its parent course. */
export const WATER_COURSE_SQL = "(coalesce(parent.title, r.title) ~* 'Water We Swim In' and r.slug <> 'workplace-water-reflection')";
export const BACKGROUND_COLLECTIONS = ["disability-services-policies", "program-foundation", "equity-data", "community-outreach"];
export function staffVisible(db: postgres.Sql, alias = "r", includeReferences = false) {
  if (!/^[a-z_]+$/.test(alias)) throw new Error("Invalid resource alias");
  if (includeReferences || currentUnit().id !== "dsd") return db.unsafe(`not exists (select 1 from resources staff_source
    where staff_source.id = coalesce(${alias}.parent_id, ${alias}.id) and (staff_source.title ~* 'Water We Swim In' and staff_source.slug <> 'workplace-water-reflection'))`);
  // A lesson inherits its parent's classification. Do not hide general disability-inclusion learning.
  return db.unsafe(`not exists (
    select 1 from resources staff_source
    where staff_source.id = coalesce(${alias}.parent_id, ${alias}.id)
      and ((staff_source.collection_id is distinct from 'manual-practice-companion' and (staff_source.collection_id in ('disability-services-policies','program-foundation','equity-data','community-outreach')
        or staff_source.block_id = 'disability-services'
        or staff_source.title ~* '\\mDSD\\M|Disability Services Division|\\m(waiver|HCBS|MnCHOICES|EIDBI|CFSS|DWRS)\\M'
        or staff_source.slug = 'dc-l31-understanding-disparities-in-disability-services'))
        or (staff_source.title ~* 'Water We Swim In' and staff_source.slug <> 'workplace-water-reflection'))
  )`);
}
