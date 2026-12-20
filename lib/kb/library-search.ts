import "server-only";
import { revisedSearchHit } from "../dsd-practice/resource-revisions";
import { sql } from "@/lib/db";
import { keywordQuery } from "./text";
import { staffVisible } from "./staff-visibility";
import { aiConfigured, embed } from "@/lib/ask/openai";

/**
 * Filter before ranking and limiting, so background material cannot crowd out visible results.
 * A search with no word found in any visible passage returns nothing, so the page can say that nothing matched
 * instead of listing unrelated resources.
 */
export async function searchLibrary(question: string, collection?: string, includeReferences = false, semantic = true) {
  const db = sql();
  let vector: number[] | null = null;
  if (semantic && aiConfigured()) {
    try { [vector] = await embed([question], "query"); } catch (error) { console.error("library search: meaning-based search unavailable, using keyword search", error instanceof Error ? error.message : error); }
  }
  const embedding = vector ? `[${vector.join(",")}]` : null;
  return db<Array<{ passageId: number; resourceId: string; slug: string; title: string; kind: string; tier: string | null; parentTitle: string | null; content: string }>>`
    with visible as (
      select r.id from resources r left join resources parent on parent.id = r.parent_id
      where r.status = 'published' and (r.parent_id is null or parent.status = 'published')
        and ${staffVisible(db, "r", includeReferences)} and (${collection ?? null}::text is null or r.collection_id = ${collection ?? null})
    ), keywords as (
      select p.id, row_number() over (order by ts_rank_cd(p.fts, to_tsquery('english', ${keywordQuery(question)}), 1) desc, p.id) as rank
      from passages p join visible v on v.id = p.resource_id
      where p.fts @@ to_tsquery('english', ${keywordQuery(question)}) order by rank limit 80
    ), semantics as (
      select p.id, row_number() over (order by p.embedding <=> ${embedding}::vector, p.id) as rank
      from passages p join visible v on v.id = p.resource_id
      where ${embedding}::vector is not null and p.embedding is not null
        -- Meaning-based search always has a nearest passage, even for a word that appears nowhere. It adds to and
        -- reorders real matches; when no passage contains any of the words, the search reports no results.
        and exists (select 1 from keywords)
      order by rank limit 80
    ), scored as (
      select coalesce(k.id, s.id) as id, coalesce(1.0 / (60 + k.rank), 0) + coalesce(1.0 / (60 + s.rank), 0) as score
      from keywords k full outer join semantics s on s.id = k.id
    )
    select * from (
      select distinct on (r.id) p.id as "passageId", r.id as "resourceId", r.slug, r.title, r.kind, r.tier,
        parent.title as "parentTitle", p.content, s.score
      from scored s join passages p on p.id = s.id join resources r on r.id = p.resource_id
      left join resources parent on parent.id = r.parent_id
      order by r.id, s.score desc, p.ordinal
    ) matches order by score desc, title, "resourceId" limit 20`.then(rows=>rows.map(revisedSearchHit));
}
