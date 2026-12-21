/**
 * How an item on the Community Outreach and Engagement pages finds its published library record. The original
 * application's export gave each item a record whose old address and title identify it; this matches them.
 * Plain function with no imports, so the build script (node, type stripping) and the tests share it.
 */
export type CatalogRecord = { slug: string; legacy_href: string | null; title: string; kind: string; status: string };

/** Item key to record slug, one map per kind of item. */
export type CatalogLinks = {
  policies: Record<string, string>;
  counties: Record<string, string>;
  organizations: Record<string, string>;
  providers: Record<string, string>;
  connections: Record<string, string>;
  sources: Record<string, string>;
};

type Item = { group: keyof CatalogLinks; key: string; href: string; title?: string };

export type CatalogItems = {
  policies: Array<{ id: string }>;
  counties: Array<{ fips: string }>;
  organizations: Array<{ slug: string }>;
  providerCategories: Array<{ id: string; title: string; entries: Array<{ name: string }> }>;
  connections: {
    structure: Array<{ name: string }>;
    leadAgencyTypes: Array<{ type: string }>;
    divisionRoles: Array<{ role: string }>;
    departmentRoles: Array<{ role: string }>;
    referralPaths: Array<{ from: string; to: string }>;
  };
  sourceCategories: Array<{ category: string }>;
};

/** Key for a provider entry: its category and name. */
export const providerKey = (categoryId: string, name: string) => `${categoryId}/${name}`;
/** Key for one item of "How the system connects": its section and name. */
export const connectionKey = (section: string, name: string) => `${section}/${name}`;
export const GLOSSARY_KEY = "glossary/";

function items(data: CatalogItems): Item[] {
  const SYSTEM = "/community-outreach/how-the-system-connects";
  return [
    ...data.policies.map(p => ({ group: "policies" as const, key: p.id, href: `/community-outreach/policies/${p.id}` })),
    ...data.counties.map(c => ({ group: "counties" as const, key: c.fips, href: `/community-outreach/county-agencies#county-${c.fips}` })),
    ...data.organizations.map(o => ({ group: "organizations" as const, key: o.slug, href: `/community-outreach/organizations/${o.slug}` })),
    ...data.providerCategories.flatMap(c => c.entries.map(e => ({ group: "providers" as const, key: providerKey(c.id, e.name), href: `/community-outreach/providers#cat-${c.id}`, title: `${e.name}: ${c.title}` }))),
    ...data.connections.structure.map(s => ({ group: "connections" as const, key: connectionKey("structure", s.name), href: `${SYSTEM}#structure`, title: `${s.name}: role in disability services` })),
    ...data.connections.leadAgencyTypes.map(s => ({ group: "connections" as const, key: connectionKey("lead-agencies", s.type), href: `${SYSTEM}#lead-agencies`, title: `Lead agency type: ${s.type}` })),
    ...data.connections.divisionRoles.map(s => ({ group: "connections" as const, key: connectionKey("division-roles", s.role), href: `${SYSTEM}#division-roles`, title: `Disability Services Division and lead agencies: ${s.role}` })),
    ...data.connections.departmentRoles.map(s => ({ group: "connections" as const, key: connectionKey("department-roles", s.role), href: `${SYSTEM}#department-roles`, title: `Department of Human Services and lead agencies: ${s.role}` })),
    ...data.connections.referralPaths.map(s => ({ group: "connections" as const, key: connectionKey("referrals", `${s.from} to ${s.to}`), href: `${SYSTEM}#referrals`, title: `Referral: ${s.from} to ${s.to}` })),
    { group: "connections" as const, key: GLOSSARY_KEY, href: `${SYSTEM}#glossary` },
    ...data.sourceCategories.map(c => ({ group: "sources" as const, key: c.category, href: `/community-outreach/sources?category=${c.category}` })),
  ];
}

/** Each item's unique published record, and the items that have none. */
export function catalogLinkKeys(records: CatalogRecord[], data: CatalogItems): { links: CatalogLinks; unmatched: string[] } {
  const links: CatalogLinks = { policies: {}, counties: {}, organizations: {}, providers: {}, connections: {}, sources: {} };
  const published = records.filter(r => r.status === "published" && r.legacy_href);
  const used = new Set<string>();
  const unmatched: string[] = [];
  for (const item of items(data)) {
    const matches = published.filter(r => r.legacy_href === item.href && (!item.title || r.title === item.title));
    if (matches.length !== 1) { unmatched.push(`${item.group}:${item.key}`); continue; }
    const slug = matches[0].slug;
    if (used.has(slug)) throw new Error(`Record ${slug} would be linked twice.`);
    used.add(slug);
    links[item.group][item.key] = slug;
  }
  return { links, unmatched };
}
