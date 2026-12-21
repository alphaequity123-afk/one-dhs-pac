import links from "@/data/community-outreach/catalog-links.json";
import { connectionKey, GLOSSARY_KEY, providerKey, type CatalogLinks } from "./catalog-keys";

/**
 * The published library record (/r/<slug>) for each item on the Community Outreach and Engagement pages. Built by
 * scripts/community-outreach/catalog-links.ts from the import file. Items with no record return undefined.
 */
const LINKS = links as CatalogLinks;

const href = (slug: string | undefined) => slug ? `/r/${encodeURIComponent(slug)}` : undefined;

export const policyRecordHref = (id: string) => href(LINKS.policies[id]);
export const countyRecordHref = (fips: string) => href(LINKS.counties[fips]);
export const organizationRecordHref = (slug: string) => href(LINKS.organizations[slug]);
export const providerRecordHref = (categoryId: string, name: string) => href(LINKS.providers[providerKey(categoryId, name)]);
export const connectionRecordHref = (section: string, name: string) => href(LINKS.connections[connectionKey(section, name)]);
export const glossaryRecordHref = () => href(LINKS.connections[GLOSSARY_KEY]);
export const sourcesRecordHref = (category: string) => href(LINKS.sources[category]);

/**
 * Where a policy summary opens: its library record, or, for the few summaries not yet in the library, the original
 * address (still answered by the original application until those summaries are imported).
 */
export const policyHref = (id: string) => policyRecordHref(id) ?? `/community-outreach/policies/${encodeURIComponent(id)}`;

export function catalogLinkCounts(): Record<keyof CatalogLinks, number> {
  return Object.fromEntries(Object.entries(LINKS).map(([group, map]) => [group, Object.keys(map).length])) as Record<keyof CatalogLinks, number>;
}
