import "server-only";
import { databaseConfigured, sql } from "@/lib/db";

export type LibraryLink = { id: string; title: string; href: string };

/**
 * The original One DSD app linked its library items as /library/<id>. Here each item is a published resource at
 * /r/<slug>, found by its original id. Only published items are offered; with no resource store, none are.
 */
export async function publishedLibraryLinks(ids: string[]): Promise<LibraryLink[]> {
  const wanted = [...new Set(ids)].filter(id => /^[a-z0-9-]+$/.test(id));
  if (!wanted.length || !databaseConfigured()) return [];
  try {
    const rows = await sql()<{ slug: string; title: string; legacy_id: string }[]>`
      select slug, title, legacy_id from resources
      where status = 'published' and legacy_id = any(${wanted}::text[])`;
    return rows.map(row => ({ id: row.legacy_id, title: row.title, href: `/r/${row.slug}` }));
  } catch {
    return [];
  }
}
