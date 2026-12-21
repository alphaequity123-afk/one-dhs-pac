import data from "@/data/support/right-person.json";

/**
 * Find the right person (/support/right-person), moved from the original application (repo B
 * lib/product/{start,work-areas,support-routing,support-directory}.ts and components/right-person-client.tsx).
 * The wording is the published wording of the original page; data/support/right-person.json holds it.
 */
export type RightPersonData = typeof data;
export const RIGHT_PERSON: RightPersonData = data;

export type Eligibility = "not_checked" | "self_attested_dsd" | "not_dsd";
export type Destination = RightPersonData["destinations"][number];
export type Source = RightPersonData["sources"][number];
export type RouteDecision = {
  dsd: boolean;
  heading: string;
  body: string;
  guidance: string;
  area: { id: string; label: string };
  destinations: (Destination & { links: Source[] })[];
};

/** The people and offices for an area, the one closest to the reader's role first. */
export function routeSupport(input: { role: string; area: string; urgency: string; eligibility: Eligibility; dsdView: boolean }): RouteDecision | null {
  const area = RIGHT_PERSON.areas.find(item => item.id === input.area);
  const urgency = RIGHT_PERSON.urgencies.find(item => item.id === input.urgency);
  if (!area || !urgency || !RIGHT_PERSON.roles.some(role => role.id === input.role)) return null;
  const ids = [...area.destinations];
  const preferred = (RIGHT_PERSON.rolePreference as Record<string, string | undefined>)[input.role];
  if (preferred && ids.includes(preferred)) { ids.splice(ids.indexOf(preferred), 1); ids.unshift(preferred); }
  const dsd = input.dsdView && input.eligibility === "self_attested_dsd";
  const copy = RIGHT_PERSON.copy;
  return {
    dsd,
    heading: dsd ? copy.dsdDecisionLabel : copy.oneDhsDecisionLabel,
    body: dsd ? copy.dsdDecisionBody : copy.oneDhsDecisionBody,
    guidance: urgency.guidance,
    area: { id: area.id, label: area.label },
    destinations: ids.map(id => {
      const destination = RIGHT_PERSON.destinations.find(item => item.id === id)!;
      return { ...destination, links: destination.sources.flatMap(source => RIGHT_PERSON.sources.filter(item => item.id === source)) };
    }),
  };
}
