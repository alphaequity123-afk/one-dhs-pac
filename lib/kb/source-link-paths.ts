export type LegacyLinkResource = { legacy_href: string | null; slug: string; status: string };

/** /c/ is a verified alias in the original application's published course resolver. */
export function canonicalLegacyPath(path: string): string | undefined {
  if (!/^\/[a-zA-Z0-9][^\s<>"\\]*$/.test(path) || path.includes("..")) return undefined;
  return path.startsWith("/c/") ? `/courses/${path.slice(3)}` : path;
}

/** Read visible root-relative source paths without treating external URL path segments as local links. */
export function extractLegacyPaths(text: string): string[] {
  const paths = new Set<string>();
  for (const match of text.matchAll(/(?:^|[\s(])((?:\/[a-zA-Z0-9])[^\s<>"()]*)(?=$|[\s)])/g)) {
    const path = match[1].replace(/[.,;:!?]+$/, "");
    if (canonicalLegacyPath(path)) paths.add(path);
  }
  return [...paths];
}

/** Resolve only a unique published resource whose stored legacy href exactly matches the known path. */
export function resolvePublishedLegacyLinks(paths: string[], resources: LegacyLinkResource[]): Record<string, string> {
  const links: Record<string, string> = {};
  for (const path of paths) {
    const canonical = canonicalLegacyPath(path);
    if (!canonical) continue;
    const matches = resources.filter(resource => resource.status === "published" && (resource.legacy_href === canonical || canonical === `/r/${encodeURIComponent(resource.slug)}`));
    if (matches.length === 1) links[path] = `/r/${encodeURIComponent(matches[0].slug)}`;
  }
  return links;
}
