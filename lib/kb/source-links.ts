import "server-only";
import { sql } from "@/lib/db";
import { canonicalLegacyPath, extractLegacyPaths, resolvePublishedLegacyLinks, type LegacyLinkResource } from "./source-link-paths";

/** Map visible source paths to current published resources; unmatched paths remain inert text. */
export async function publishedSourceLinks(text: string): Promise<Record<string, string>> {
  const paths = extractLegacyPaths(text);
  const canonical = [...new Set(paths.map(canonicalLegacyPath).filter((path): path is string => Boolean(path)))];
  if (!canonical.length) return {};
  const slugs = canonical.flatMap(path => /^\/r\/[a-z0-9-]+$/.test(path) ? [path.slice(3)] : []);
  const resources = await sql()<LegacyLinkResource[]>`
    select r.legacy_href, r.slug, r.status from resources r
    left join resources parent on parent.id=r.parent_id
    where (r.legacy_href = any(${canonical}::text[]) or r.slug=any(${slugs}::text[]))
      and r.status = 'published' and (r.parent_id is null or parent.status='published')`;
  return resolvePublishedLegacyLinks(paths, resources);
}
