import "server-only";
import { databaseConfigured, sql } from "@/lib/db";
import briefs from "@/data/blocks/ref-community-briefs.json";

type PublishedBrief = { slug: string; title: string; legacy_href: string | null };
export type CalendarCommunity = { id: string; title: string; href: string; calendarHref: string };
const known = new Set(briefs.items.map(item => item.id.replace(/^community-/, "")));

/** A calendar association is a path to context, not a claim that everyone observes the date. */
export function communityContextLinks(ids: string[], published: PublishedBrief[]): CalendarCommunity[] {
  return [...new Set(ids)].flatMap(id => {
    if (!known.has(id)) return [];
    const brief = published.find(row => row.slug === `community-${id}` && row.legacy_href === `/minnesota-communities/${id}`);
    return brief ? [{ id, title: brief.title, href: `/r/${brief.slug}`, calendarHref: `/minnesota-communities/calendar?community=${encodeURIComponent(id)}` }] : [];
  });
}

/** Query once for the page, and never offer an unpublished brief as cultural context. */
export async function publishedCalendarCommunities(ids: string[]): Promise<CalendarCommunity[]> {
  const selected = [...new Set(ids)].filter(id => known.has(id));
  if (!selected.length || !databaseConfigured()) return [];
  try {
    const rows = await sql()<PublishedBrief[]>`
      select slug, title, legacy_href from resources
      where status = 'published' and parent_id is null
        and slug = any(${selected.map(id => `community-${id}`)}::text[])`;
    return communityContextLinks(selected, rows);
  } catch {
    // Observance dates and their sources remain useful if the resource store is unavailable.
    return [];
  }
}
