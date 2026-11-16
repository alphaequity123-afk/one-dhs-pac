import { COMPETENCY_IDS, JOB_FAMILY_IDS } from "./matrix.ts";
import { AREA_IDS } from "./areas.ts";

export type WorkforceTag = { competencies: string[]; written_for: string[] };

/** Reject incomplete or unknown identities before a loader changes published recommendations. */
export function workforceProblems(itemIds: string[], tags: Record<string, WorkforceTag>, areas: Record<string, string[]>) {
  const problems: string[] = [];
  for (const id of itemIds) {
    const tag = tags[id];
    if (!tag || !Array.isArray(tag.competencies) || !tag.competencies.length) {
      problems.push(`${id}: missing competencies`); continue;
    }
    if (tag.competencies.length > 3 || new Set(tag.competencies).size !== tag.competencies.length)
      problems.push(`${id}: expected one to three distinct competencies`);
    for (const competency of tag.competencies)
      if (!(COMPETENCY_IDS as string[]).includes(competency)) problems.push(`${id}: unknown competency ${competency}`);
    if (!Array.isArray(tag.written_for)) problems.push(`${id}: missing written_for array`);
    else for (const family of tag.written_for)
      if (!(JOB_FAMILY_IDS as string[]).includes(family)) problems.push(`${id}: unknown job family ${family}`);
    if (!Object.hasOwn(areas, id) || !Array.isArray(areas[id])) problems.push(`${id}: area review missing (use an empty array for agency-wide material)`);
    else for (const area of areas[id])
      if (!(AREA_IDS as string[]).includes(area)) problems.push(`${id}: unknown area ${area}`);
  }
  return problems;
}
