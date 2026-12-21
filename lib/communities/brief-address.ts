// These communities have a published profile rather than a community brief.
const PROFILE_ONLY = new Set(["afghan", "eritrean", "sudanese-south-sudanese", "tibetan"]);

export function communityResourceSlug(id: string): string {
  return PROFILE_ONLY.has(id) ? `cq-${id}-minnesota` : `community-${id}`;
}
