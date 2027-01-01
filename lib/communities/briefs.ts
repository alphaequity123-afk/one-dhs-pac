import "server-only";
import { databaseConfigured, sql } from "@/lib/db";
import briefs from "@/data/blocks/ref-community-briefs.json";

export type CommunityEntry = { id: string; title: string };

/** Shown first on the Minnesota Communities page, as in the original One DSD app. */
export const FEATURED_COMMUNITY_IDS = ["african-american", "latino", "hmong", "somali", "karen", "oromo", "vietnamese", "khmer", "lao", "american", "minnesota"];
/** For these, the page defers to the offices responsible for Tribal relations and consultation. */
export const NATIVE_DEFERENCE_COMMUNITY_IDS = ["native-american", "tribal-nations", "alaska-native"];

export const COMMUNITY_ENTRIES: CommunityEntry[] = briefs.items.map(item => ({ id: item.id.replace(/^community-/, ""), title: item.title }));

const activeIds = new Set(COMMUNITY_ENTRIES.map(item => item.id));
export const communityId = (value: string) => activeIds.has(value) ? value : null;

/**
 * The community briefs that are published in the resource store (each is /r/community-<id>). With no resource store
 * configured (a local build), every known brief is listed; its page then says the resource is unavailable.
 */
export async function publishedCommunities(): Promise<CommunityEntry[]> {
  if (!databaseConfigured()) return COMMUNITY_ENTRIES;
  try {
    const rows = await sql()<{ slug: string; title: string }[]>`
      select slug, title from resources
      where status = 'published' and parent_id is null and kind = 'community_brief' and slug like 'community-%'`;
    return rows.filter(row => communityId(row.slug.slice("community-".length))).map(row => ({ id: row.slug.replace(/^community-/, ""), title: row.title })).sort((a, b) => a.title.localeCompare(b.title));
  } catch {
    return COMMUNITY_ENTRIES;
  }
}
