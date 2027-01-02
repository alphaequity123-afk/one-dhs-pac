import { undated } from "@/lib/source-dates";
import {localMatches} from "@/lib/search/local-matches";
import {practiceMatches} from "./guidance";
import {metricEvidence,evidence} from "@/lib/program/evidence";
import { agencyEvidence, questionEvidence } from "@/lib/program/agency";
import { roleActions } from "@/lib/program/action";
import { decisionEvidence, workRequest } from "@/lib/program/action";
import { selectedActivity, localKnowledge, readStaffNames, staffNames } from "./staff-index";
import { operationsEvidence } from "@/lib/olmstead/knowledge";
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

export type RetrieveOptions = { localOnly?: boolean; semantic?: boolean; keywordMode?: "all" | "any"; limit?: number; tiers?: string[]; collections?: string[]; family?: string | null; area?: string | null };

export function vectorLiteral(values: number[] | null): string | null {
  return values ? `[${values.join(",")}]` : null;
}

/** Keyword and meaning search over published passages, fused by reciprocal rank in the database. */
export async function retrieve(question: string, options: RetrieveOptions = {}): Promise<{ passages: RetrievedPassage[]; usedEmbedding: boolean; canonical: string[]; timings: { embedding_ms: number; retrieval_db_ms: number } }> {
  const db = sql();
  if (!options.collections?.length && !options.tiers?.length) {
    const namedStarted = performance.now();
    // An exact directory title takes precedence over a lesson that uses the same terms.
    const title=question.trim().toLowerCase();
    if(evidence.some(r=>r.title.toLowerCase()===title)){
      const exact=metricEvidence(question);
      if(exact.length)return {passages:exact,usedEmbedding:false,canonical:[],timings:{embedding_ms:0,retrieval_db_ms:Math.round(performance.now()-namedStarted)}};
    }
    // A published reading named by its address or policy title takes precedence
    // over a dashboard triggered by words inside the title (e.g. subminimum wages).
    if (/\/r\/|\b(?:statutes?|policy)\b/.test(title)) {
      const slugs = staffNames(question);
      if (slugs.length === 1) {
        const passages = await readStaffNames(db, slugs).catch(() => []);
        if (passages.length) return { passages, usedEmbedding: false, canonical: slugs, timings: { embedding_ms: 0, retrieval_db_ms: Math.round(performance.now() - namedStarted) } };
      }
    }
    const request=workRequest(question,options.family);
    if(request?.primary.length){
      // The program's own published readings are better evidence than a keyword search for the stock prompt.
      const references=await readStaffNames(db,request.program.resources).catch(()=>[]);
      const work=operationsEvidence(request.program.work.title).filter(p=>p.slug==="mn-work-"+request.program.work.id);
      return {passages:[...request.primary,...work,...references],usedEmbedding:false,canonical:[],timings:{embedding_ms:0,retrieval_db_ms:Math.round(performance.now()-namedStarted)}};
    }
    const acronymOnly=/^[a-z]+$/i.test(question.trim()) && acronymRecords(question).length>0;
    const course=acronymOnly?[]:selectedActivity(question);
    if(course.length)return {passages:course,usedEmbedding:false,canonical:[],timings:{embedding_ms:0,retrieval_db_ms:Math.round(performance.now()-namedStarted)}};
    const namedSource=matchCanonicalSources(question).length>0;
    const matched=namedSource||acronymOnly?[]:practiceMatches(question);
    if(matched.length===1)return {passages:matched,usedEmbedding:false,canonical:[],timings:{embedding_ms:0,retrieval_db_ms:Math.round(performance.now()-namedStarted)}};
    const metrics=namedSource || acronymOnly ? [] : metricEvidence(question);
    if(metrics.length)return {passages:metrics,usedEmbedding:false,canonical:[],timings:{embedding_ms:0,retrieval_db_ms:Math.round(performance.now()-namedStarted)}};
    const named = await namedPracticeEvidence(db, question);
    if (named !== null) return { passages: named, usedEmbedding: false, canonical: named.map(passage => passage.slug), timings: { embedding_ms: 0, retrieval_db_ms: Math.round(performance.now() - namedStarted) } };
  }
  if(!options.collections?.length&&!options.tiers?.length){const namedStarted=performance.now();const named=await namedReflectionEvidence(db,question);if(named.length)return {passages:named,usedEmbedding:false,canonical:['workplace-water-reflection'],timings:{embedding_ms:0,retrieval_db_ms:Math.round(performance.now()-namedStarted)}};}
  const embeddingStarted = performance.now();
  let vector: number[] | null = null;
  if (options.semantic !== false && aiConfigured()) {
    try { [vector] = await embed([question], "query"); } catch (error) { logFailure("ask_embedding_failed", error, question); }
  }
  const localIds=!vector&&(options.semantic!==false||options.localOnly)?localMatches(question):[];
  const embeddingMs = Math.round(performance.now() - embeddingStarted);
  const databaseStarted = performance.now();
  // Canonical sources come first (owner, 2026-12-20). A source the question names is read directly by its slug,
  // at the same time as the search, so finding it never depends on how similar its wording is to the question.
  const unfiltered = !options.collections?.length && !options.tiers?.length;
  const action = unfiltered ? decisionEvidence(question,options.family) : [];
  const specific = unfiltered ? staffNames(question) : [];
  const selected = specific.length ? await readStaffNames(db,specific).catch(()=>[]) : [];
  const additional = unfiltered ? localKnowledge(question) : [];
  const org = unfiltered ? [...questionEvidence(question, options.family&&Object.hasOwn(roleActions,options.family)?roleActions[options.family]:""), ...agencyEvidence(question)] : [];
  const protectPolicy=/\b(eligib\w*|qualif\w*|statut\w*|policy requirements?|rules?|legal advice|fees? owed|appeal period|can i get|allowed)\b/i.test(question);
  const asksOffice=!protectPolicy&&/\b(who|fund accountant|administer\w*|department|leadership|division|responsib\w*|oversees|history|start year|established|how long|launched|position|started|grant manager|reporting line)\b/i.test(question);
  const operational = unfiltered ? operationsEvidence(question) : [];
  const matches = unfiltered ? matchCanonicalSources(question) : [];
  const canonicalRows = fetchCanonicalRows(db, slugsToFetch(matches), canonicalTerms(question, matches)).catch(error => { logFailure("ask_canonical_read_failed", error, question); return []; });
  // A program acronym ("CADI", "CDCS", "PCA") brings that program's own policy summary forward, read by its slug
  // (data/search/acronyms.json), so a lesson that only mentions the acronym does not stand in for it.
  const named = new Set(slugsToFetch(matches));
  const preferredSlugs = unfiltered ? acronymRecords(question).filter(slug => !named.has(slug)) : [];
  const preferredRows = preferredSlugs.length ? fetchCanonicalRows(db, preferredSlugs, canonicalTerms(question, matches)).catch(error => { logFailure("ask_acronym_read_failed", error, question); return []; }) : Promise.resolve([]);
  const rows = await db<Array<{
    passage_id: string; resource_id: string; score: number; keyword_rank: string | null; semantic_rank: string | null;
    slug: string; title: string; kind: string; tier: string | null; collection_id: string | null; parent_title: string | null; source_url: string | null; heading: string; content: string; primary_home: string | null; topic_tags: string[] | null; provenance_type: string | null;
  }>>`
    select s.passage_id, s.resource_id, s.score, s.keyword_rank, s.semantic_rank,
           r.slug, r.title, r.kind, r.tier, r.collection_id, parent.title as parent_title, r.source_url, p.heading, p.content, classification.primary_home, classification.topic_tags, classification.provenance_type
    from search_passages(${searchKeywordQuery(question, options.keywordMode === "all" ? "all" : "any")}, ${vectorLiteral(vector)}::vector, ${options.limit ?? 40},
                         ${options.tiers ?? null}::resource_tier[], ${options.collections ?? null}::text[], ${options.family ?? null}::text, null::text[], ${options.area ?? null}::text) s
    join passages p on p.id = s.passage_id
    join resources r on r.id = s.resource_id
    left join resources parent on parent.id = r.parent_id
    left join resource_catalog_classification classification on classification.resource_id=coalesce(r.parent_id,r.id)
    where r.status = 'published' and (r.parent_id is null or parent.status = 'published')
      and r.title !~* 'podcast transcript'
      and ${db.unsafe(`not (${WATER_COURSE_SQL})`)}
    order by s.score desc`;
  // Rank only results that have already passed publication, role, collection and area checks.
  if(localIds.length){
   for(const row of rows){
    const pos=localIds.indexOf(Number(row.passage_id));
    if(pos>=0){row.semantic_rank=String(pos+1);row.score=Number(row.score)+0.45/(61+pos)}
   }
   rows.sort((a,b)=>b.score-a.score);
  }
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
  const related = rightCommunity ? additional.filter(rightCommunity) : additional;
  const direct = related.filter(p=>p.pinned);
  const supporting = related.filter(p=>!p.pinned);
  const focus = /\b(?:course|chapter|disabilit(?:y|ies)|narrat\w*|contributions|community connections|introduction|interpreter|language assistance|one dsd team)\b/i.test(question);
  const targeted = direct.filter(p=>p.kind==="application_reading"&&focus&&["Community course","Disability conversation","Brief introduction","Community connections","Application page"].includes(p.collection||"")&&
    (p.collection!=="Application page"||/Language assistance|One DSD Team/i.test(p.title)));
  const programs = direct.filter(p=>p.slug.startsWith("pathway-"));
  const ranked = applySalience(rightCommunity ? found.filter(rightCommunity) : found, question, canonical.length > 0);
  return {
    usedEmbedding: Boolean(vector)||localIds.length>0,
    canonical: [...new Set(canonical.map(passage => passage.canonicalSource!))],
    timings: { embedding_ms: embeddingMs, retrieval_db_ms: Math.round(performance.now() - databaseStarted) },
    // The same passage can arrive from the direct read and from search; the first, canonical, copy is kept.
    passages: [...(/^[a-z]+$/i.test(question.trim()) && preferredSlugs.length ? [...hcbs,...preferred] : []), ...selected, ...org.filter(x=>x.pinned&&(asksOffice||x.slug.startsWith("program-work-")||x.slug.startsWith("agency-moved-")||x.title.toLowerCase()===question.trim().toLowerCase())), ...action, ...programs.filter(p=>p.slug==="pathway-indian-elder-desk"), ...targeted, ...canonical, ...hcbs, ...preferred, ...operational.slice(0,1).filter(p=>!p.slug.startsWith('mn-index-')), ...org.filter(x=>x.pinned), ...programs, ...operational.slice(0,1).filter(p=>p.slug.startsWith('mn-index-')), ...local, ...direct, ...operational.slice(1), ...ranked.slice(0,4), ...supporting, ...org, ...ranked.slice(4)].filter((hit, index, all) => all.findIndex(other => other.slug === hit.slug && (other.content === hit.content || (other.passageId > 0 && other.passageId === hit.passageId))) === index).slice(0, options.limit ?? 40),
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
    ) x order by ord, title limit ${max}`.then(rows => rows.map(undated));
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
