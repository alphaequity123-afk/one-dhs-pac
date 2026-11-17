/** Earlier division-domain bookmarks, distinct from agency administration/office IDs. */
export const LEGACY_DOMAIN_AREAS: Readonly<Record<string, string>> = {
  "access-language": "accessibility_language_access",
  "community-engagement": "community_engagement_co_design",
  "culture-trust": "culture_trust_repair",
  "leadership-systems": "leadership_systems_change",
  measurement: "data_research_quality_measurement",
  "policy-program-service": "policy_program_service_design",
  workforce: "workforce_equity",
};

export function legacyDomainDestination(id: string, params: Record<string, string | string[] | undefined> = {}): string | undefined {
  if (!Object.hasOwn(LEGACY_DOMAIN_AREAS, id)) return undefined;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) value.forEach(item => query.append(key, item));
    else if (value !== undefined) query.set(key, value);
  }
  return `/areas/work/${LEGACY_DOMAIN_AREAS[id]}${query.size ? `?${query}` : ""}`;
}
