import type postgres from "postgres";
import { currentUnit } from "../unit";

/** Discovery policy only. Published status, source access and Ask's knowledge stay intact. */
export const BACKGROUND_COLLECTIONS = ["disability-services-policies", "program-foundation", "equity-data", "community-outreach"];
export function staffVisible(db: postgres.Sql, alias = "r") {
  if (!/^[a-z_]+$/.test(alias)) throw new Error("Invalid resource alias");
  if (currentUnit().id !== "dsd") return db`true`;
  // A lesson inherits its parent's classification. Do not hide general disability-inclusion learning.
  return db.unsafe(`not exists (
    select 1 from resources staff_source
    where staff_source.id = coalesce(${alias}.parent_id, ${alias}.id)
      and (staff_source.collection_id in ('disability-services-policies','program-foundation','equity-data','community-outreach')
        or staff_source.block_id = 'disability-services'
        or staff_source.title ~* '\\mDSD\\M|Disability Services Division|\\m(waiver|HCBS|MnCHOICES|EIDBI|CFSS|DWRS)\\M'
        or staff_source.slug = 'dc-l31-understanding-disparities-in-disability-services')
  )`);
}
