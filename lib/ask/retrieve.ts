import "server-only";
import { sql } from "@/lib/db";
import { keywordQuery } from "@/lib/kb/text";
import { embed, aiConfigured } from "./openai";

export type RetrievedPassage = {
  passageId: number;
  resourceId: string;
  slug: string;
  title: string;
  kind: string;
  tier: string | null;
  collection: string | null;
  parentTitle: string | null;
  sourceUrl: string | null;
  heading: string;
  content: string;
  score: number;
  keywordRank: number | null;
  semanticRank: number | null;
};

export type RetrieveOptions = { limit?: number; tiers?: string[]; collections?: string[] };

export function vectorLiteral(values: number[] | null): string | null {
  return values ? `[${values.join(",")}]` : null;
}

/** Keyword and meaning search over published passages, fused by reciprocal rank in the database. */
export async function retrieve(question: string, options: RetrieveOptions = {}): Promise<{ passages: RetrievedPassage[]; usedEmbedding: boolean }> {
  const db = sql();
  let vector: number[] | null = null;
  if (aiConfigured()) {
    try { [vector] = await embed([question]); } catch (error) { console.error("question embedding failed; keyword search only", error); }
  }
  const rows = await db<Array<{
    passage_id: string; resource_id: string; score: number; keyword_rank: string | null; semantic_rank: string | null;
    slug: string; title: string; kind: string; tier: string | null; collection_id: string | null; parent_title: string | null; source_url: string | null; heading: string; content: string;
  }>>`
    select s.passage_id, s.resource_id, s.score, s.keyword_rank, s.semantic_rank,
           r.slug, r.title, r.kind, r.tier, r.collection_id, parent.title as parent_title, r.source_url, p.heading, p.content
    from search_passages(${keywordQuery(question)}, ${vectorLiteral(vector)}::vector, ${options.limit ?? 40},
                         ${options.tiers ?? null}::resource_tier[], ${options.collections ?? null}::text[]) s
    join passages p on p.id = s.passage_id
    join resources r on r.id = s.resource_id
    left join resources parent on parent.id = r.parent_id
    order by s.score desc`;
  return {
    usedEmbedding: Boolean(vector),
    passages: rows.map(row => ({
      passageId: Number(row.passage_id), resourceId: row.resource_id, slug: row.slug, title: row.title, kind: row.kind, tier: row.tier,
      collection: row.collection_id, parentTitle: row.parent_title, sourceUrl: row.source_url, heading: row.heading, content: row.content,
      score: Number(row.score), keywordRank: row.keyword_rank === null ? null : Number(row.keyword_rank), semanticRank: row.semantic_rank === null ? null : Number(row.semantic_rank),
    })),
  };
}
