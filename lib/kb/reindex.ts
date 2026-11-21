/** Rebuild one resource's passages. Used by the import script and by an owner's edit. No server-only import, so scripts can use it. */
import type postgres from "postgres";
import { chunkResource } from "./chunk.ts";

export type Embedder = (texts: string[]) => Promise<number[][]>;

/** Called inside the owner's edit transaction: wording and keyword index commit together. */
export async function refreshPassageText(tx: postgres.TransactionSql, resourceId: string): Promise<number> {
  const [resource] = await tx<Array<{ title: string; summary: string; body: string; parent_title: string | null }>>`
    select r.title, r.summary, r.body, parent.title as parent_title from resources r
    left join resources parent on parent.id = r.parent_id where r.id = ${resourceId} for update of r`;
  if (!resource) throw new Error('Resource not found.');
  const body = [resource.summary && !resource.body.startsWith(resource.summary) ? resource.summary : '', resource.body].filter(Boolean).join('\n\n');
  const passages = chunkResource({ title: resource.title, context: resource.parent_title ?? undefined, body });
  await tx`delete from passages where resource_id = ${resourceId} and ordinal >= ${passages.length}`;
  for (const p of passages) await tx`
    insert into passages (resource_id, ordinal, heading, content, content_hash, token_estimate, embedding)
    values (${resourceId}, ${p.ordinal}, ${p.heading}, ${p.content}, ${p.contentHash}, ${p.tokenEstimate}, null)
    on conflict (resource_id, ordinal) do update set heading = excluded.heading, content = excluded.content,
      content_hash = excluded.content_hash, token_estimate = excluded.token_estimate,
      embedding = case when passages.content_hash = excluded.content_hash then passages.embedding else null end`;
  return passages.length;
}

export async function reindexResource(db: postgres.Sql, resourceId: string, embedder?: Embedder, options: { allowEmbeddingRetry?: boolean } = {}): Promise<{ passages: number; embedded: number; embeddingPending?: boolean }> {
  const [resource] = await db<Array<{ title: string; summary: string; body: string; parent_title: string | null }>>`
    select r.title, r.summary, r.body, parent.title as parent_title from resources r left join resources parent on parent.id = r.parent_id where r.id = ${resourceId}`;
  if (!resource) throw new Error(`Resource ${resourceId} not found.`);
  const body = [resource.summary && !resource.body.startsWith(resource.summary) ? resource.summary : "", resource.body].filter(Boolean).join("\n\n");
  const passages = chunkResource({ title: resource.title, context: resource.parent_title ?? undefined, body });
  const existing = await db<Array<{ ordinal: number; content_hash: string; has_embedding: boolean }>>`
    select ordinal, content_hash, embedding is not null as has_embedding from passages where resource_id = ${resourceId}`;
  const known = new Map(existing.map(row => [row.ordinal, row]));
  const changed = passages.filter(p => known.get(p.ordinal)?.content_hash !== p.contentHash || !known.get(p.ordinal)?.has_embedding);
  // Commit current wording before contacting the embedding provider. An outage must
  // never leave old passages searchable after the owner has saved a correction.
  await db.begin(async tx => {
    const [current] = await tx<Array<{ title: string; summary: string; body: string; parent_title: string | null }>>`
      select r.title, r.summary, r.body, parent.title as parent_title from resources r
      left join resources parent on parent.id = r.parent_id where r.id = ${resourceId} for update of r`;
    if (!current || current.title !== resource.title || current.summary !== resource.summary || current.body !== resource.body || current.parent_title !== resource.parent_title) {
      throw new Error("The resource changed while its index was being prepared. Retry indexing the current version.");
    }
    await tx`delete from passages where resource_id = ${resourceId} and ordinal >= ${passages.length}`;
    for (const p of passages) {
      const unchanged = known.get(p.ordinal)?.content_hash === p.contentHash;
      if (unchanged) continue;
      await tx`
        insert into passages (resource_id, ordinal, heading, content, content_hash, token_estimate, embedding)
        values (${resourceId}, ${p.ordinal}, ${p.heading}, ${p.content}, ${p.contentHash}, ${p.tokenEstimate}, null)
        on conflict (resource_id, ordinal) do update set heading = excluded.heading, content = excluded.content, content_hash = excluded.content_hash,
          token_estimate = excluded.token_estimate, embedding = coalesce(excluded.embedding, case when passages.content_hash = excluded.content_hash then passages.embedding end)`;
    }
  });
  let embedded = 0;
  if (embedder) for (let i = 0; i < changed.length; i += 64) {
    const batch = changed.slice(i, i + 64);
    let vectors: number[][];
    try {
      vectors = await embedder(batch.map(p => `${p.heading}\n${p.content}`));
      if (vectors.length !== batch.length || vectors.some(v => v.length !== 1536 || v.some(n => !Number.isFinite(n)))) {
        throw new Error("Invalid passage embedding response.");
      }
    } catch (error) {
      if (!options.allowEmbeddingRetry) throw error;
      return { passages: passages.length, embedded, embeddingPending: true };
    }
    await db.begin(async tx => {
      for (let j = 0; j < batch.length; j++) {
        const p = batch[j];
        // A later edit may have replaced this passage while the request ran.
        const updated = await tx`update passages set embedding = ${`[${vectors[j].join(",")}]`}::vector
          where resource_id = ${resourceId} and ordinal = ${p.ordinal} and content_hash = ${p.contentHash} returning id`;
        embedded += updated.length;
      }
    });
  }
  return { passages: passages.length, embedded, ...(changed.length > embedded ? { embeddingPending: true } : {}) };
}
