import {localMatches} from "@/lib/search/local-matches";
import "server-only";
import { revisedSearchHit } from "../dsd-practice/resource-revisions";
import { sql } from "@/lib/db";
import { staffVisible } from "./staff-visibility";
import { aiConfigured, embed } from "@/lib/ask/openai";
import { acronymRecords } from "@/lib/search/acronyms";
import { coursesBeforeLessons, LIBRARY_CANDIDATES, libraryKeywordQuery, pinnedFirst } from "./library-order";

type Hit = { passageId: number; resourceId: string; parentId: string | null; slug: string; title: string; kind: string; tier: string | null; parentTitle: string | null; content: string };

/**
 * Filter before ranking and limiting, so background material cannot crowd out visible results.
 * A search with no word found in any visible passage returns nothing, so the page can say that nothing matched
 * instead of listing unrelated resources. A program acronym places that program's own record first, and a course is
 * listed before its own lessons (lib/kb/library-order.ts). The list is longer than the Library shows, because the page
 * lists a course once with its lessons under it (groupParts).
 */
export async function searchLibrary(question: string, collection?: string, includeReferences = false, semantic = true) {
  const db = sql();
  let vector: number[] | null = null;
  if (semantic && aiConfigured()) {
    try { [vector] = await embed([question], "query"); } catch (error) { console.error("library search: meaning-based search unavailable, using keyword search", error instanceof Error ? error.message : error); }
  }
  const embedding = vector ? `[${vector.join(",")}]` : null;
  const localIds=semantic&&!vector?localMatches(question):[];
  const terms = libraryKeywordQuery(question);
  const pinnedSlugs = acronymRecords(question);
  const pinned = pinnedSlugs.length ? db<Hit[]>`
    select distinct on (r.id) p.id as "passageId", r.id as "resourceId", r.parent_id as "parentId", r.slug, r.title, r.kind, r.tier,
      parent.title as "parentTitle", p.content
    from resources r join passages p on p.resource_id = r.id left join resources parent on parent.id = r.parent_id
    where r.slug = any(${pinnedSlugs}) and r.status = 'published' and (r.parent_id is null or parent.status = 'published')
      and ${staffVisible(db, "r", includeReferences)} and (${collection ?? null}::text is null or r.collection_id = ${collection ?? null})
    order by r.id, p.ordinal`.then(rows => pinnedSlugs.flatMap(slug => rows.filter(row => row.slug === slug)))
    .catch(error => { console.error("library search: program record unavailable", error instanceof Error ? error.message : error); return [] as Hit[]; })
    : Promise.resolve([] as Hit[]);
  const ranked = db<Hit[]>`
    with visible as (
      select r.id from resources r left join resources parent on parent.id = r.parent_id
      where r.status = 'published' and (r.parent_id is null or parent.status = 'published')
        and ${staffVisible(db, "r", includeReferences)} and (${collection ?? null}::text is null or r.collection_id = ${collection ?? null})
    ), keywords as (
      select p.id, row_number() over (order by ts_rank_cd(p.fts, to_tsquery('english', ${terms}), 1) desc, p.id) as rank
      from passages p join visible v on v.id = p.resource_id
      where p.fts @@ to_tsquery('english', ${terms}) order by rank limit 80
    ), semantics as (
      select p.id, row_number() over (order by p.embedding <=> ${embedding}::vector, p.id) as rank
      from passages p join visible v on v.id = p.resource_id
      where ${embedding}::vector is not null and p.embedding is not null
        -- Meaning-based search always has a nearest passage, even for a word that appears nowhere. It adds to and
        -- reorders real matches; when no passage contains any of the words, the search reports no results.
        and exists (select 1 from keywords)
      order by rank limit 80
    ), combined as (
      select * from semantics union all
      select k.id, array_position(${localIds}::bigint[],k.id)::bigint as rank from keywords k where k.id=any(${localIds}::bigint[])
    ), scored as (
      select coalesce(k.id, s.id) as id, coalesce(1.0 / (60 + k.rank), 0) + coalesce(1.0 / (60 + s.rank), 0) as score
      from keywords k full outer join combined s on s.id = k.id
    )
    select "passageId", "resourceId", "parentId", slug, title, kind, tier, "parentTitle", content from (
      select distinct on (r.id) p.id as "passageId", r.id as "resourceId", r.parent_id as "parentId", r.slug, r.title, r.kind, r.tier,
        parent.title as "parentTitle", p.content, s.score
      from scored s join passages p on p.id = s.id join resources r on r.id = p.resource_id
      left join resources parent on parent.id = r.parent_id
      order by r.id, s.score desc, p.ordinal
    ) matches order by score desc, title, "resourceId" limit ${LIBRARY_CANDIDATES}`;
  const [first, rest] = await Promise.all([pinned, ranked]);
  const listed = pinnedFirst(first, rest, LIBRARY_CANDIDATES);
  // A lesson can match more strongly than its own course, or match when the course itself does not. The course is
  // listed just before its first lesson, so the lesson is always shown with the course a person can open and start.
  const missing = [...new Set(listed.flatMap(hit => hit.parentId && !listed.some(other => other.resourceId === hit.parentId) ? [hit.parentId] : []))];
  const courses = missing.length ? await db<Hit[]>`
    select distinct on (r.id) p.id as "passageId", r.id as "resourceId", r.parent_id as "parentId", r.slug, r.title, r.kind, r.tier,
      null::text as "parentTitle", p.content
    from resources r join passages p on p.resource_id = r.id
    where r.id = any(${missing}::uuid[]) and r.status = 'published' and r.parent_id is null
      and ${staffVisible(db, "r", includeReferences)} and (${collection ?? null}::text is null or r.collection_id = ${collection ?? null})
    order by r.id, ts_rank_cd(p.fts, to_tsquery('english', ${terms}), 1) desc, p.ordinal`.catch(error => { console.error("library search: courses unavailable", error instanceof Error ? error.message : error); return [] as Hit[]; }) : [];
  return coursesBeforeLessons([...listed, ...courses]).map(revisedSearchHit);
}
