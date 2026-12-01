import { namedPracticeEvidence } from "../workplace/named-practice-evidence";
import { discoverySearchText } from "../discovery/catalog";
import { namedReflectionEvidence } from '../workplace/reflection-retrieval';
import { repairSourceLinks, repairedSourceUrl } from "../kb/external-link-repairs";
import { currentUnit } from "@/lib/unit";
import "server-only";
import { practiceEvidence } from "../dsd-practice/resources";
import { workplaceEvidence } from "../workplace/evidence";
import { revisedEvidence } from "../dsd-practice/resource-revisions";
import { sql } from "@/lib/db";
import type postgres from "postgres";
import { NEAREST_POOL, fastSearch } from "./fast-search";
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

export type RetrieveOptions = { limit?: number; tiers?: string[]; collections?: string[]; family?: string | null; area?: string | null };

export function vectorLiteral(values: number[] | null): string | null {
  return values ? `[${values.join(",")}]` : null;
}

/** Keyword and meaning search over published passages, fused by reciprocal rank in the database. */
export async function retrieve(question: string, options: RetrieveOptions = {}): Promise<{ passages: RetrievedPassage[]; usedEmbedding: boolean; timings: { embedding_ms: number; retrieval_db_ms: number } }> {
  const db = sql();
  if (!options.collections?.length && !options.tiers?.length) {
    const namedStarted = performance.now();
    const named = await namedPracticeEvidence(db, question);
    if (named !== null) return { passages: named, usedEmbedding: false, timings: { embedding_ms: 0, retrieval_db_ms: Math.round(performance.now() - namedStarted) } };
  }
  if(!options.collections?.length&&!options.tiers?.length){const namedStarted=performance.now();const named=await namedReflectionEvidence(db,question);if(named.length)return {passages:named,usedEmbedding:false,timings:{embedding_ms:0,retrieval_db_ms:Math.round(performance.now()-namedStarted)}};}
  const embeddingStarted = performance.now();
  let vector: number[] | null = null;
  if (aiConfigured()) {
    try { [vector] = await embed([question], "query"); } catch (error) { console.error("question embedding failed; keyword search only", error); }
  }
  const embeddingMs = Math.round(performance.now() - embeddingStarted);
  const databaseStarted = performance.now();
  const filtered = Boolean(options.tiers?.length || options.collections?.length);
  const run = (q: postgres.Sql) => q<Array<{
    passage_id: string; resource_id: string; score: number; keyword_rank: string | null; semantic_rank: string | null;
    slug: string; title: string; kind: string; tier: string | null; collection_id: string | null; parent_title: string | null; source_url: string | null; heading: string; content: string; primary_home: string | null; topic_tags: string[] | null; provenance_type: string | null;
  }>>`
    select s.passage_id, s.resource_id, s.score, s.keyword_rank, s.semantic_rank,
           r.slug, r.title, r.kind, r.tier, r.collection_id, parent.title as parent_title, r.source_url, p.heading, p.content, classification.primary_home, classification.topic_tags, classification.provenance_type
    from ${filtered
      ? q`search_passages(${keywordQuery(discoverySearchText(question))}, ${vectorLiteral(vector)}::vector, ${options.limit ?? 40}, ${options.tiers ?? null}::resource_tier[], ${options.collections ?? null}::text[], ${options.family ?? null}::text, null::text[], ${options.area ?? null}::text)`
      : q`(${fastSearch(q, keywordQuery(discoverySearchText(question)), vectorLiteral(vector), options.limit ?? 40, options.family ?? null, options.area ?? null)})`} s
    join passages p on p.id = s.passage_id
    join resources r on r.id = s.resource_id
    left join resources parent on parent.id = r.parent_id
    left join resource_catalog_classification classification on classification.resource_id=coalesce(r.parent_id,r.id)
    where r.status = 'published' and (r.parent_id is null or parent.status = 'published')
    order by s.score desc`; // owner 2026-12-01: Ask reaches every published resource, The Water We Swim In included
  // The vector index returns at most hnsw.ef_search rows, so it is raised for this search only.
  const rows = filtered ? await run(db) : await db.begin(async tx => { await tx.unsafe(`set local hnsw.ef_search = ${NEAREST_POOL}`); return run(tx as unknown as postgres.Sql); }) as Awaited<ReturnType<typeof run>>;
  return {
    usedEmbedding: Boolean(vector),
    timings: { embedding_ms: embeddingMs, retrieval_db_ms: Math.round(performance.now() - databaseStarted) },
    passages: [...(!options.collections?.length && !options.tiers?.length ? [...workplaceEvidence(question), ...practiceEvidence(question)] : []), ...rows.map(row => ({
      passageId: Number(row.passage_id), resourceId: row.resource_id, slug: row.slug, title: row.title, kind: row.kind, tier: row.tier,
      collection: row.collection_id, parentTitle: row.parent_title, sourceUrl: repairedSourceUrl(row.source_url), heading: [row.heading, row.primary_home ? `Primary home: ${row.primary_home}` : "", row.topic_tags?.length ? `Topics: ${row.topic_tags.join(", ")}` : "", row.provenance_type ? `Source type: ${row.provenance_type}` : ""].filter(Boolean).join(" Â· "), content: repairSourceLinks(row.content),
      score: Number(row.score), keywordRank: row.keyword_rank === null ? null : Number(row.keyword_rank), semanticRank: row.semantic_rank === null ? null : Number(row.semantic_rank),
    })).map(revisedEvidence)].filter((hit,index,all)=>all.findIndex(other=>other.slug===hit.slug&&other.content===hit.content)===index).slice(0, options.limit ?? 40),
  };
}

export type RelatedResource = { slug: string; title: string; kind: string };

/** Resources connected in the knowledge graph to the ones an answer cites, ordered for the reader's job family. */
export async function relatedFor(resourceIds: string[], family: string | null, exclude: string[] = [], max = 4): Promise<RelatedResource[]> {
  if (!resourceIds.length) return [];
  // Deep for the reader's family first, then practice, then awareness; each resource once.
  return sql()<RelatedResource[]>`
    select slug, title, kind from (
      select distinct on (r.slug) r.slug, r.title, g.kind,
        (case when ${family}::text is null then 1 else family_depth_rank(r.id, ${family}::text) end) as ord
      -- A lesson's connections are its course's, so cited lessons are traced to their course first.
      from related_resources((select array_agg(distinct coalesce(s.parent_id, s.id)) from resources s where s.id = any(${resourceIds}::uuid[]) and s.status = 'published'), ${family}::text, 3) g
      join resources r on r.id = g.resource_id
      where r.status = 'published' and r.parent_id is null and not (r.slug = any(${exclude}::text[]))
      order by r.slug, ord
    ) x order by ord, title limit ${max}`;
}

export type GraphNode = {
  resourceId: string; slug: string; title: string; competencies: string[]; deepFor: string[]; fromDsd: boolean; areas: string[];
  connected: Array<{ title: string; kind: string; deepFor: string[]; fromDsd: boolean; areas: string[] }>;
};

/**
 * The knowledge graph around the resources an answer draws on: what each teaches, which job families it serves
 * first, whether it comes from DSD, and what it connects to. Ask reasons over this to point the reader to adjacent
 * work across job families, divisions and administrations.
 */
export async function graphContext(resourceIds: string[], family: string | null): Promise<GraphNode[]> {
  if (!resourceIds.length) return [];
  const rows = await sql()<Array<{ resource_id: string; slug: string; title: string; competencies: string[] | null; deep_for: string[] | null; origin_unit: string | null; areas: string[] | null;
    connected: Array<{ title: string; kind: string; deep_for: string[] | null; origin_unit: string | null; areas: string[] | null }> | null }>>`
    with tops as (select distinct coalesce(s.parent_id, s.id) as id from resources s where s.id = any(${resourceIds}::uuid[]) and s.status = 'published')
    select r.id as resource_id, r.slug, r.title, r.origin_unit,
      (select array_agg(c.competency_id order by c.rank) from resource_competencies c where c.resource_id = r.id) as competencies,
      (select array_agg(j.job_family_id) from resource_job_families j where j.resource_id = r.id and j.depth = 'deep') as deep_for,
      (select array_agg(ra.area_id) from resource_areas ra where ra.resource_id = r.id) as areas,
      (select json_agg(json_build_object('title', n.title, 'kind', g.kind, 'origin_unit', n.origin_unit,
                 'deep_for', (select array_agg(j.job_family_id) from resource_job_families j where j.resource_id = n.id and j.depth = 'deep'),
                 'areas', (select array_agg(ra.area_id) from resource_areas ra where ra.resource_id = n.id)))
         from related_resources(array[r.id], ${family}::text, 2) g join resources n on n.id = g.resource_id and n.status = 'published') as connected
    from tops t join resources r on r.id = t.id where r.status = 'published'`;
  return rows.map(row => ({
    resourceId: row.resource_id, slug: row.slug, title: row.title, competencies: row.competencies ?? [], deepFor: row.deep_for ?? [], fromDsd: row.origin_unit === "dsd", areas: row.areas ?? [],
    connected: (row.connected ?? []).slice(0, 4).map(n => ({ title: n.title, kind: n.kind, deepFor: n.deep_for ?? [], fromDsd: n.origin_unit === "dsd", areas: n.areas ?? [] })),
  }));
}
