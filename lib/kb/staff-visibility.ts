import { unitId } from "@/lib/unit";
import type postgres from "postgres";

/** Discovery policy only. Published status and source access stay intact.
 * Owner decision 2026-11-26: archive the former course and essay; expose only the new practical Workplace reflection.
 * Owner decision 2026-12-05: One DSD shows the full catalog, the same as One DHS. The former One DSD rule that kept
 * disability-services program, policy, waiver and HCBS background out of staff discovery no longer applies; both
 * applications hide only the archived Water We Swim In packaging.
 * Ask applies the same rule (lib/ask/retrieve.ts). */
/** Ask passages: the resource or its parent course. */
export const WATER_COURSE_SQL = "(coalesce(parent.title, r.title) ~* 'Water We Swim In' and r.slug <> 'workplace-water-reflection')";
/** Collections that hold program background rather than learning. Kept for grouping; no longer hidden. */
export const BACKGROUND_COLLECTIONS = ["disability-services-policies", "program-foundation", "equity-data", "community-outreach"];
// `includeReferences` is kept so existing callers compile; both settings now give the same full catalog.
export function staffVisible(db: postgres.Sql, alias = "r", _includeReferences = false) {
  if (!/^[a-z_]+$/.test(alias)) throw new Error("Invalid resource alias");
  return db.unsafe(`${unitId()==="dsd" ? alias+".title !~* 'podcast transcript' and " : ""}not exists (select 1 from resources staff_source
    where staff_source.id = coalesce(${alias}.parent_id, ${alias}.id) and (staff_source.title ~* 'Water We Swim In' and staff_source.slug <> 'workplace-water-reflection'))`);
}
