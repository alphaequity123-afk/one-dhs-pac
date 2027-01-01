/**
 * Whether the knowledge base behind Ask and search is completely indexed: counts only. No titles, no text,
 * nothing about people. Plain functions over a query runner, so tests can run them on a test database.
 */
export type Run = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;

export const SLUG = /^[a-z0-9][a-z0-9-]{0,119}$/;
export const MAX_SLUGS = 80;

export type IndexHealth = {
  published_resources: number;
  /** Published resources Ask cannot find at all, because they were never split into passages. */
  published_resources_without_passages: number;
  passages: number;
  /** Passages that keyword search finds but meaning search cannot, because their vector was never made. */
  passages_without_embedding: number;
  published_resources_with_unembedded_passages: number;
  newest_resource_update: string | null;
  /** The knowledge graph: stored links between published resources, and top-level resources with no link and no lesson. */
  graph_edges: number;
  published_top_level_resources: number;
  published_top_level_resources_without_edges: number;
  /** Database changes applied by scripts/db/migrate.ts; the newest name shows which search function is in place. */
  migrations_applied: number;
  newest_migration: string | null;
};

export async function indexHealth(run: Run): Promise<IndexHealth> {
  const [resources] = await run<{ published: number; without_passages: number; top_level: number; newest: Date | string | null }>(`
    select count(*)::int as published,
      count(*) filter (where not exists (select 1 from passages p where p.resource_id = r.id))::int as without_passages,
      count(*) filter (where r.parent_id is null)::int as top_level,
      (select max(updated_at) from resources) as newest
    from resources r where r.status = 'published'`);
  const [passages] = await run<{ total: number; unembedded: number; resources_unembedded: number }>(`
    select count(*)::int as total, count(*) filter (where p.embedding is null)::int as unembedded,
      count(distinct p.resource_id) filter (where p.embedding is null and r.status = 'published')::int as resources_unembedded
    from passages p join resources r on r.id = p.resource_id`);
  const [graph] = await run<{ edges: number; without_edges: number }>(`
    select
      (select count(*)::int from resource_links l join resources a on a.id = l.from_id join resources b on b.id = l.to_id
        where a.status = 'published' and b.status = 'published') as edges,
      (select count(*)::int from resources r where r.status = 'published' and r.parent_id is null
        and r.id not in (
          select l.from_id from resource_links l join resources o on o.id=l.to_id where l.from_id<>l.to_id and o.status='published'
          union all
          select l.to_id from resource_links l join resources o on o.id=l.from_id where l.from_id<>l.to_id and o.status='published'
        )
        and not exists (select 1 from resources c where c.parent_id = r.id and c.status = 'published')) as without_edges`);
  // The migrations table is created by the first deployment; a database without it reports none applied.
  // A query on a missing table aborts a read-only PostgreSQL transaction even if JavaScript catches the error.
  const [table] = await run<{present:boolean}>("select to_regclass('app_migrations') is not null as present").catch(()=>[]);
  const migrations = !table?.present ? [{applied:0,newest:null}] : await run<{ applied: number; newest: string | null }>(`select count(*)::int as applied, max(name) as newest from app_migrations`).catch(() => [{ applied: 0, newest: null }]);
  const newest = resources.newest;
  return {
    published_resources: resources.published,
    published_resources_without_passages: resources.without_passages,
    passages: passages.total,
    passages_without_embedding: passages.unembedded,
    published_resources_with_unembedded_passages: passages.resources_unembedded,
    newest_resource_update: newest ? new Date(newest).toISOString() : null,
    graph_edges: graph.edges,
    published_top_level_resources: resources.top_level,
    published_top_level_resources_without_edges: graph.without_edges,
    migrations_applied: migrations[0].applied,
    newest_migration: migrations[0].newest,
  };
}

/** The slugs asked about, in the order given, each once. Null when the list is not acceptable. */
export function parseSlugs(value: string | null): string[] | null {
  if (value === null || value.trim() === "") return [];
  const slugs = [...new Set(value.split(",").map(s => s.trim()).filter(Boolean))];
  return slugs.length <= MAX_SLUGS && slugs.every(s => SLUG.test(s)) ? slugs : null;
}

export type SlugHealth = { slug: string; found: boolean; published: boolean; passages: number; embedded_passages: number };

/** For named resources (the canonical sources, for example): is each published, and is it indexed for both kinds of search? */
export async function slugHealth(run: Run, slugs: string[]): Promise<SlugHealth[]> {
  if (!slugs.length) return [];
  const rows = await run<{ slug: string; published: boolean; passages: number; embedded: number }>(`
    select r.slug, (r.status = 'published') as published,
      (select count(*)::int from passages p where p.resource_id = r.id) as passages,
      (select count(*)::int from passages p where p.resource_id = r.id and p.embedding is not null) as embedded
    from resources r where r.slug = any($1::text[])`, [slugs]);
  const bySlug = new Map(rows.map(row => [row.slug, row]));
  return slugs.map(slug => {
    const row = bySlug.get(slug);
    return { slug, found: Boolean(row), published: Boolean(row?.published), passages: row?.passages ?? 0, embedded_passages: row?.embedded ?? 0 };
  });
}
