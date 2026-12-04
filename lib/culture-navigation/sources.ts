import "server-only";
import { sql } from "@/lib/db";
import { retrieve, type RetrievedPassage } from "@/lib/ask/retrieve";
import { retrievalQuery, type GenerateRequest, type GenerateSource } from "./generate";

const BRIEF_KINDS = new Set(["community_brief", "community_section"]);
const MAX_SOURCES = 8, MAX_CHARACTERS = 1600;

/**
 * The passages a generated situation may rest on: the application's own knowledge base, found with the same
 * search Ask uses. A requested community brief is read directly so its passages are always present.
 */
export async function generationSources(request: GenerateRequest, family: string | null): Promise<GenerateSource[]> {
  const found: Array<Pick<RetrievedPassage, "slug" | "title" | "parentTitle" | "kind" | "heading" | "content">> = [];
  const slug = request.briefHref?.match(/^\/r\/([a-z0-9][a-z0-9-]{0,199})$/)?.[1];
  if (slug) {
    const rows = await sql()<Array<{ slug: string; title: string; kind: string; parent_title: string | null; heading: string; content: string }>>`
      select r.slug, r.title, r.kind, parent.title as parent_title, p.heading, p.content
      from resources r join passages p on p.resource_id = r.id left join resources parent on parent.id = r.parent_id
      where r.slug = ${slug} and r.status = 'published' and r.kind in ('community_brief', 'community_section') and (r.parent_id is null or parent.status = 'published')
      order by p.ordinal limit 3`;
    for (const row of rows) found.push({ slug: row.slug, title: row.title, parentTitle: row.parent_title, kind: row.kind, heading: row.heading, content: row.content });
  }
  const searched = await retrieve(retrievalQuery(request), { limit: 16, family });
  // Program-owned passages only: anything without a page in this application cannot be linked or checked by the reader.
  for (const passage of searched.passages) if (passage.passageId > 0 && passage.slug && passage.content.trim().length > 200) found.push(passage);
  const seen = new Map<string, number>();
  const chosen = found.filter(passage => { const count = seen.get(passage.slug) ?? 0; seen.set(passage.slug, count + 1); return count < (slug === passage.slug ? 3 : 2); }).slice(0, MAX_SOURCES);
  return chosen.map((passage, i) => ({
    n: i + 1, href: `/r/${passage.slug}`, brief: BRIEF_KINDS.has(passage.kind),
    title: passage.parentTitle && BRIEF_KINDS.has(passage.kind) ? `${passage.parentTitle}: ${passage.title}` : passage.title,
    text: passage.content.replace(/\s+/g, " ").trim().slice(0, MAX_CHARACTERS),
  }));
}
