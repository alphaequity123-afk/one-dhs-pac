import { namedPracticeEvidence } from "../workplace/named-practice-evidence";
import { namedReflectionEvidence } from '../workplace/reflection-retrieval';
import { repairSourceLinks, repairedSourceUrl } from "../kb/external-link-repairs";
import { currentUnit } from "@/lib/unit";
import { WATER_COURSE_SQL } from "@/lib/kb/staff-visibility";
import "server-only";
import { practiceEvidence } from "../dsd-practice/resources";
import { workplaceEvidence } from "../workplace/evidence";
import { revisedEvidence } from "../dsd-practice/resource-revisions";
import { sql } from "@/lib/db";
import { searchKeywordQuery, acronymRecords } from "@/lib/search/acronyms";
import { hcbsEvidence } from "@/lib/hcbs/evidence";
import { embed, aiConfigured } from "./openai";
import { logFailure } from "./log-safe";
import { applySalience, canonicalTerms, fetchCanonicalRows, lookalikeCommunityFilter, matchCanonicalSources, orderCanonical, preferredPassages, slugsToFetch } from "./canonical-evidence";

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
  /** Set on passages read directly from a canonical source the question names or concerns (lib/ask/canonical-sources.ts). */
  canonicalSource?: string;
  /** Kept through Ask's re-ranking, like a canonical source: the program record an acronym names, or HCBS policy-change guidance. */
  pinned?: boolean;
};

export type RetrieveOptions = { semantic?: boolean; keywordMode?: "all" | "any"; limit?: number; tiers?: string[]; collections?: string[]; family?: string | null; area?: string | null };

export function vectorLiteral(values: number[] | null): string | null {
  return values ? `[${values.join(",")}]` : null;
}

type SearchHit = { passage_id: string; resource_id: string; score: number; keyword_rank: string | null; semantic_rank: string | null };
/** Each half of search_passages keeps at most this many candidates, so asking for all of them loses nothing in the fusion. */
const CANDIDATES = 120;

/**
 * Joins the keyword half and the meaning half as search_passages does in one call: a passage's score is the sum of its
 * two halves (each is 1/(60+rank) times the same boosts), and ties go to the lower passage id.
 */
export function fuseHits(keyword: SearchHit[], semantic: SearchHit[], limit: number): SearchHit[] {
  const joined = new Map(keyword.map(hit => [String(hit.passage_id), { ...hit, score: Number(hit.score) }]));
  for (const hit of semantic) {
    const same = joined.get(String(hit.passage_id));
    if (same) { same.score += Number(hit.score); same.semantic_rank = hit.semantic_rank; }
    else joined.set(String(hit.passage_id), { ...hit, score: Number(hit.score) });
  }
  // Compared to twelve places, so that adding two halves never decides between passages the database would call equal.
  const settled = (hit: SearchHit) => Math.round(hit.score * 1e12);
  return [...joined.values()].sort((a, b) => settled(b) - settled(a) || Number(a.passage_id) - Number(b.passage_id)).slice(0, limit);
}

/** Runs the two halves of the search at the same time, so the keyword half does not wait for the question's vector. */
async function fusedSearch(db: ReturnType<typeof sql>, keywords: string, vectorPending: Promise<number[] | null>, options: RetrieveOptions) {
  const half = (words: string | null, vector: number[] | null) => db<SearchHit[]>`
    select passage_id, resource_id, score, keyword_rank, semantic_rank
    from search_passages(${words}::text, ${vectorLiteral(vector)}::vector, ${CANDIDATES},
                         ${options.tiers ?? null}::resource_tier[], ${options.collections ?? null}::text[], ${options.family ?? null}::text, null::text[], ${options.area ?? null}::text)`;
  const [byWords, [byMeaning, vector]] = await Promise.all([
    half(keywords, null),
    vectorPending.then(async found => [found ? await half(null, found) : [], found] as const),
  ]);
  return { hits: fuseHits([...byWords], [...byMeaning], options.limit ?? 40), vector };
}

/** Keyword and meaning search over published passages, fused by reciprocal rank in the database. */
export async function retrieve(question: string, options: RetrieveOptions = {}): Promise<{ passages: RetrievedPassage[]; usedEmbedding: boolean; canonical: string[]; timings: { embedding_ms: number; retrieval_db_ms: number } }> {
  const db = sql();
  if (!options.collections?.length && !options.tiers?.length) {
    const namedStarted = performance.now();
    const named = await namedPracticeEvidence(db, question);
    if (named !== null) return { passages: named, usedEmbedding: false, canonical: named.map(passage => passage.slug), timings: { embedding_ms: 0, retrieval_db_ms: Math.round(performance.now() - namedStarted) } };
  }
  if(!options.collections?.length&&!options.tiers?.length){const namedStarted=performance.now();const named=await namedReflectionEvidence(db,question);if(named.length)return {passages:named,usedEmbedding:false,canonical:['workplace-water-reflection'],timings:{embedding_ms:0,retrieval_db_ms:Math.round(performance.now()-namedStarted)}};}
  // The question's vector is asked for while the keyword search runs: together they took half a second longer in turn.
  const embeddingStarted = performance.now();
  let embeddingMs = 0;
  const vectorPending: Promise<number[] | null> = options.semantic !== false && aiConfigured()
    ? embed([question], "query").then(([vector]) => vector ?? null, error => { logFailure("ask_embedding_failed", error, question); return null; }).finally(() => { embeddingMs = Math.round(performance.now() - embeddingStarted); })
    : Promise.resolve(null);
  const databaseStarted = performance.now();
  // Canonical sources come first (owner, 2026-12-20). A source the question names is read directly by its slug,
  // at the same time as the search, so finding it never depends on how similar its wording is to the question.
  const unfiltered = !options.collections?.length && !options.tiers?.length;
  const matches = unfiltered ? matchCanonicalSources(question) : [];
  const canonicalRows = fetchCanonicalRows(db, slugsToFetch(matches), canonicalTerms(question, matches)).catch(error => { logFailure("ask_canonical_read_failed", error, question); return []; });
  // A program acronym ("CADI", "CDCS", "PCA") brings that program's own policy summary forward, read by its slug
  // (data/search/acronyms.json), so a lesson that only mentions the acronym does not stand in for it.
  const named = new Set(slugsToFetch(matches));
  const preferredSlugs = unfiltered ? acronymRecords(question).filter(slug => !named.has(slug)) : [];
  const preferredRows = preferredSlugs.length ? fetchCanonicalRows(db, preferredSlugs, canonicalTerms(question, matches)).catch(error => { logFailure("ask_acronym_read_failed", error, question); return []; }) : Promise.resolve([]);
  const { hits, vector } = await fusedSearch(db, searchKeywordQuery(question, options.keywordMode === "all" ? "all" : "any"), vectorPending, options);
  const rows = !hits.length ? [] : await db<Array<{
    passage_id: string; resource_id: string; score: number; keyword_rank: string | null; semantic_rank: string | null;
    slug: string; title: string; kind: string; tier: string | null; collection_id: string | null; parent_title: string | null; source_url: string | null; heading: string; content: string; primary_home: string | null; topic_tags: string[] | null; provenance_type: string | null;
  }>>`
    select s.passage_id, s.resource_id, s.score, s.keyword_rank, s.semantic_rank,
           r.slug, r.title, r.kind, r.tier, r.collection_id, parent.title as parent_title, r.source_url, p.heading, p.content, classification.primary_home, classification.topic_tags, classification.provenance_type
    from unnest(${hits.map(hit => hit.passage_id)}::bigint[], ${hits.map(hit => hit.resource_id)}::uuid[], ${hits.map(hit => hit.score)}::float8[], ${hits.map(hit => hit.keyword_rank)}::bigint[], ${hits.map(hit => hit.semantic_rank)}::bigint[])
         as s(passage_id, resource_id, score, keyword_rank, semantic_rank)
    join passages p on p.id = s.passage_id
    join resources r on r.id = s.resource_id
    left join resources parent on parent.id = r.parent_id
    left join resource_catalog_classification classification on classification.resource_id=coalesce(r.parent_id,r.id)
    where r.status = 'published' and (r.parent_id is null or parent.status = 'published')
      and ${db.unsafe(`not (${WATER_COURSE_SQL})`)}
    order by s.score desc, s.passage_id`;
  const found: RetrievedPassage[] = rows.map(row => ({
    passageId: Number(row.passage_id), resourceId: row.resource_id, slug: row.slug, title: row.title, kind: row.kind, tier: row.tier,
    collection: row.collection_id, parentTitle: row.parent_title, sourceUrl: repairedSourceUrl(row.source_url), heading: [row.heading, row.primary_home ? `Primary home: ${row.primary_home}` : "", row.topic_tags?.length ? `Topics: ${row.topic_tags.join(", ")}` : "", row.provenance_type ? `Source type: ${row.provenance_type}` : ""].filter(Boolean).join(" · "), content: repairSourceLinks(row.content),
    score: Number(row.score), keywordRank: row.keyword_rank === null ? null : Number(row.keyword_rank), semanticRank: row.semantic_rank === null ? null : Number(row.semantic_rank),
  })).map(revisedEvidence);
  const canonical = orderCanonical(await canonicalRows, matches, question).map(revisedEvidence);
  // Program guidance built in the application is included when the question calls for it. It leads the search
  // results as before, and follows a canonical source the question names or concerns.
  // HCBS guidance comes first among them, then the program record an acronym names, then the other program guides.
  const hcbs: RetrievedPassage[] = unfiltered ? hcbsEvidence(question) : [];
  const preferred = preferredPassages(await preferredRows, preferredSlugs, canonicalTerms(question, matches)).map(revisedEvidence);
  const local: RetrievedPassage[] = unfiltered ? [...workplaceEvidence(question), ...practiceEvidence(question)] : [];
  // A question about American Indian people is not answered from readings about Indian American people, or the reverse.
  const rightCommunity = lookalikeCommunityFilter(question);
  const ranked = applySalience(rightCommunity ? found.filter(rightCommunity) : found, question, canonical.length > 0);
  return {
    usedEmbedding: Boolean(vector),
    canonical: [...new Set(canonical.map(passage => passage.canonicalSource!))],
    timings: { embedding_ms: embeddingMs, retrieval_db_ms: Math.round(performance.now() - databaseStarted) },
    // The same passage can arrive from the direct read and from search; the first, canonical, copy is kept.
    passages: [...canonical, ...hcbs, ...preferred, ...local, ...ranked].filter((hit, index, all) => all.findIndex(other => other.slug === hit.slug && (other.content === hit.content || (other.passageId > 0 && other.passageId === hit.passageId))) === index).slice(0, options.limit ?? 40),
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
