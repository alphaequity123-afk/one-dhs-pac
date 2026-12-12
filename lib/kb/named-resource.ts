import { sql } from "../db";
import { staffVisible } from "./staff-visibility";

export function requestedResourceTitle(question: string) {
  const title = /^(?:open|take me to|where can i find|where is|show me)\s+(.{3,180}?)\s*[?.!]*$/i.exec(question.trim())?.[1];
  return title?.replace(/^["“](.+)["”]$/, "$1").trim();
}

/** A single exact, visible title can be cited directly. Ambiguity stays with the usual retrieval path. */
export async function namedResource(title: string) {
  const db = sql();
  const rows = await db<{slug: string; title: string; parent_title: string | null}[]>`
    select r.slug, r.title, parent.title as parent_title from resources r
    left join resources parent on parent.id = r.parent_id
    where r.status = 'published' and (parent.id is null or parent.status = 'published')
      and lower(r.title) = lower(${title}) and ${staffVisible(db)}
    order by r.slug limit 2`;
  return rows.length === 1 ? rows[0] : null;
}
