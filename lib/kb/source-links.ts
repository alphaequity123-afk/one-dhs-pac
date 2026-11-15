import "server-only";
import { sql } from "@/lib/db";
import { canonicalLegacyPath, extractLegacyPaths, resolvePublishedLegacyLinks, type LegacyLinkResource } from "./source-link-paths";

/** Map visible source paths to current published resources; unmatched paths remain inert text. */
export async function publishedSourceLinks(text: string): Promise<Record<string, string>> {
  const paths = extractLegacyPaths(text);
  const canonical = [...new Set(paths.map(canonicalLegacyPath).filter((path): path is string => Boolean(path)))];
  if (!canonical.length) return {};
  const resources = await sql()<LegacyLinkResource[]>`
    select legacy_href, slug, status from resources
    where legacy_href = any(${canonical}::text[]) and status = 'published'`;
  return resolvePublishedLegacyLinks(paths, resources);
}
