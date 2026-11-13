/** Rebuild one resource's passages. Used by the import script and by an owner's edit. No server-only import, so scripts can use it. */
import type postgres from "postgres";
import { chunkResource } from "./chunk.ts";

export type Embedder = (texts: string[]) => Promise<number[][]>;

export async function reindexResource(db: postgres.Sql, resourceId: string, embedder?: Embedder): Promise<{ passages: number; embedded: number }> {
  const [resource] = await db<Array<{ title: string; summary: string; body: string; parent_title: string | null }>>`
    select r.title, r.summary, r.body, parent.title as parent_title from resources r left join resources parent on parent.id = r.parent_id where r.id = ${resourceId}`;
  if (!resource) throw new Error(`Resource ${resourceId} not found.`);
  const body = [resource.summary && !resource.body.startsWith(resource.summary) ? resource.summary : "", resource.body].filter(Boolean).join("\n\n");
  const passages = chunkResource({ title: resource.title, context: resource.parent_title ?? undefined, body });
  const existing = await db<Array<{ ordinal: number; content_hash: string; has_embedding: boolean }>>`
    select ordinal, content_hash, embedding is not null as has_embedding from passages where resource_id = ${resourceId}`;
  const known = new Map(existing.map(row => [row.ordinal, row]));
  const changed = passages.filter(p => known.get(p.ordinal)?.content_hash !== p.contentHash || !known.get(p.ordinal)?.has_embedding);
  let vectors: number[][] = [];
  if (embedder && changed.length) {
    for (let i = 0; i < changed.length; i += 64) vectors.push(...await embedder(changed.slice(i, i + 64).map(p => `${p.heading}\n${p.content}`)));
  }
  const vectorFor = new Map(changed.map((p, i) => [p.ordinal, vectors[i]]));
  await db.begin(async tx => {
    await tx`delete from passages where resource_id = ${resourceId} and ordinal >= ${passages.length}`;
    for (const p of passages) {
      const vector = vectorFor.get(p.ordinal);
      const unchanged = known.get(p.ordinal)?.content_hash === p.contentHash;
      if (unchanged && !vector) continue;
      await tx`
        insert into passages (resource_id, ordinal, heading, content, content_hash, token_estimate, embedding)
        values (${resourceId}, ${p.ordinal}, ${p.heading}, ${p.content}, ${p.contentHash}, ${p.tokenEstimate}, ${vector ? `[${vector.join(",")}]` : null}::vector)
        on conflict (resource_id, ordinal) do update set heading = excluded.heading, content = excluded.content, content_hash = excluded.content_hash,
          token_estimate = excluded.token_estimate, embedding = coalesce(excluded.embedding, case when passages.content_hash = excluded.content_hash then passages.embedding end)`;
    }
  });
  return { passages: passages.length, embedded: vectors.length };
}
