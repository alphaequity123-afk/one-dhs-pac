import { repairResourceSources } from "./external-link-repairs";
import { consolidatedSlug } from "./consolidated-slugs";
import "server-only";
import { reviseResource, revisedSummary } from "../dsd-practice/resource-revisions";
import { practiceResource } from "../dsd-practice/resources";
import { workplaceResource } from "../workplace/evidence";
import { staffVisible } from "./staff-visibility";
import { undated } from "@/lib/source-dates";
import { sql } from "@/lib/db";
import { embed, aiConfigured } from "@/lib/ask/openai";
import { reindexResource, refreshPassageText } from "./reindex";

export type ResourceStatus = "draft" | "published" | "unpublished" | "archived";
export type ResourceRow = {
  id: string; slug: string; kind: string; title: string; summary: string; body: string; collection_id: string | null; collection_title: string | null;
  parent_id: string | null; parent_slug: string | null; parent_title: string | null; tier: string | null; topic_id?: string | null; outcome_area_id: string | null; outcome_title: string | null;
  audience: string[]; source_url: string | null; source_name: string | null; status: ResourceStatus; updated_at: Date; legacy_id: string | null; legacy_href: string | null; origin_unit: string | null;
};

const SELECT = (db: ReturnType<typeof sql>) => db`
  select r.id, r.slug, r.kind, r.title, r.summary, r.body, r.collection_id, c.title as collection_title, r.parent_id, parent.slug as parent_slug, parent.title as parent_title,
         coalesce(r.topic_id, parent.topic_id) as topic_id, r.tier, r.outcome_area_id, o.title as outcome_title, r.audience, r.source_url, r.source_name, r.status, r.updated_at, r.legacy_id, r.legacy_href, r.origin_unit
  from resources r
  left join collections c on c.id = r.collection_id
  left join outcome_areas o on o.id = r.outcome_area_id
  left join resources parent on parent.id = r.parent_id`;

/** What a Library or Manage listing shows. It leaves out the resource body, which listings never display. */
export type ResourceListRow = Omit<ResourceRow, "body">;
const LIST_SELECT = (db: ReturnType<typeof sql>) => db`
  select r.id, r.slug, r.kind, r.title, r.summary, r.collection_id, c.title as collection_title, r.parent_id, parent.slug as parent_slug, parent.title as parent_title,
         r.tier, r.outcome_area_id, o.title as outcome_title, r.audience, r.source_url, r.source_name, r.status, r.updated_at, r.legacy_id, r.legacy_href, r.origin_unit
  from resources r
  left join collections c on c.id = r.collection_id
  left join outcome_areas o on o.id = r.outcome_area_id
  left join resources parent on parent.id = r.parent_id`;

export async function getPublishedResource(slug: string): Promise<ResourceRow | undefined> {
  const local = practiceResource(slug) ?? workplaceResource(slug); if (local) return repairResourceSources(local);
  const db = sql();
  let [row] = await db<ResourceRow[]>`${SELECT(db)} where r.slug = ${slug} and r.status = 'published' and (r.parent_id is null or parent.status = 'published')`;
  const canonical=consolidatedSlug(slug);
  if(!row&&canonical)[row]=await db<ResourceRow[]>`${SELECT(db)} where r.slug = ${canonical} and r.status = 'published' and (r.parent_id is null or parent.status = 'published')`;
  return row ? repairResourceSources(reviseResource(row)) : row;
}

export async function getResourceById(id: string): Promise<ResourceRow | undefined> {
  const db = sql();
  const [row] = await db<ResourceRow[]>`${SELECT(db)} where r.id = ${id}`;
  return row;
}

export async function publishedChildren(parentId: string) {
  if(parentId.startsWith("00000000-d5d3-4000-8000-") || parentId.startsWith("00000000-d5d0-4000-8000-")) return [];
  return sql()<Array<{ slug: string; title: string; summary: string; legacy_href: string | null; kind: string }>>`
    select slug, title, summary, legacy_href, kind from resources where parent_id = ${parentId} and status = 'published' order by position, title`.then(rows => rows.map(revisedSummary));
}

/** A course's lessons with the SHA-256 of each lesson's text, so a page can tell which still read as imported without loading them. */
export async function publishedChildrenWithHash(parentId: string) {
  if(parentId.startsWith("00000000-d5d3-4000-8000-") || parentId.startsWith("00000000-d5d0-4000-8000-")) return [];
  return sql()<Array<{ slug: string; title: string; summary: string; legacy_href: string | null; kind: string; body_sha256: string }>>`
    select slug, title, summary, legacy_href, kind, encode(sha256(convert_to(body, 'UTF8')), 'hex') as body_sha256 from resources where parent_id = ${parentId} and status = 'published' order by position, title`.then(rows => rows.map(revisedSummary));
}

/** A brief's parts with their full text, for a downloaded copy that prints each part in full. */
export async function publishedChildrenWithText(parentId: string) {
  if(parentId.startsWith("00000000-d5d3-4000-8000-") || parentId.startsWith("00000000-d5d0-4000-8000-")) return [];
  return sql()<Array<{ slug: string; title: string; summary: string; body: string; legacy_href: string | null; kind: string }>>`
    select slug, title, summary, body, legacy_href, kind from resources where parent_id = ${parentId} and status = 'published' order by position, title`.then(rows => rows.map(revisedSummary));
}

export async function browse(filters: { staffFacing?: boolean; includeReferences?: boolean; tier?: string; outcome?: string; collection?: string; q?: string; status?: ResourceStatus | "any"; topLevelOnly?: boolean; limit?: number; offset?: number }) {
  const db = sql();
  const status = filters.status ?? "published";
  return db<Array<ResourceListRow & { children: number }>>`
    ${LIST_SELECT(db)}
    where (${status} = 'any' or r.status = ${status === "any" ? "published" : status}::resource_status)
      and (${filters.tier ?? null}::resource_tier is null or r.tier = ${filters.tier ?? null}::resource_tier)
      and (${filters.outcome ?? null}::text is null or r.outcome_area_id = ${filters.outcome ?? null})
      and (${filters.collection ?? null}::text is null or r.collection_id = ${filters.collection ?? null})
      and (${filters.q ?? null}::text is null or r.title ilike ${"%" + (filters.q ?? "") + "%"})
      and (${filters.topLevelOnly ?? true} = false or r.parent_id is null)
      and ${filters.staffFacing ? staffVisible(db, "r", filters.includeReferences) : db`true`}
    order by r.title, r.id
    limit ${filters.limit ?? 100} offset ${filters.offset ?? 0}`.then(rows => rows.map(undated));
}

export async function catalogCounts() {
  return sql()<Array<{ outcome_area_id: string | null; outcome_title: string | null; tier: string | null; count: number }>>`
    select r.outcome_area_id, o.title as outcome_title, r.tier, count(*)::int as count
    from resources r left join outcome_areas o on o.id = r.outcome_area_id
    where r.status = 'published' and r.parent_id is null and r.tier is not null and (r.title !~* 'Water We Swim In' or r.slug = 'workplace-water-reflection')
    group by 1, 2, 3 order by min(o.sort), 3`;
}

export async function outcomeAreas() {
  return sql()<Array<{ id: string; title: string; description: string }>>`select id, title, description from outcome_areas order by sort`;
}

/** What breaks if this resource is archived: published children and resources that link to it. */
export async function dependents(id: string) {
  return sql()<Array<{ slug: string; title: string; relation: string }>>`
    select slug, title, 'part of it' as relation from resources where parent_id = ${id} and status = 'published'
    union all
    select r.slug, r.title, 'links to it (' || l.kind || ')' from resource_links l join resources r on r.id = l.from_id where l.to_id = ${id} and r.status = 'published'`;
}

const TRANSITIONS: Record<string, { to: ResourceStatus; from: ResourceStatus[]; event: string }> = {
  publish: { to: "published", from: ["draft", "unpublished"], event: "published" },
  unpublish: { to: "unpublished", from: ["published"], event: "unpublished" },
  archive: { to: "archived", from: ["draft", "published", "unpublished"], event: "archived" },
  restore: { to: "unpublished", from: ["archived"], event: "restored" },
};

/**
 * Status changes apply to the resource and its children together, so a course and its lessons leave (or return to)
 * search and Ask at the same moment. Search reads status at query time, so nothing needs rebuilding.
 */
export async function changeStatus(id: string, action: keyof typeof TRANSITIONS, actor: string, note?: string) {
  const rule = TRANSITIONS[action];
  if (!rule) throw new Error("Unknown action.");
  return sql().begin(async tx => {
    const [current] = await tx<Array<{ status: ResourceStatus }>>`select status from resources where id = ${id} for update`;
    if (!current) throw new Error("Resource not found.");
    if (!rule.from.includes(current.status)) throw new Error(`Cannot ${action} a resource that is ${current.status}.`);
    const affected = await tx<Array<{ id: string }>>`
      with recursive tree as (select id from resources where id = ${id} union all select r.id from resources r join tree t on r.parent_id = t.id)
      update resources set status = ${rule.to}::resource_status,
        published_at = case when ${rule.to} = 'published' then now() else published_at end,
        archived_at = case when ${rule.to} = 'archived' then now() when ${action} = 'restore' then null else archived_at end
      where id in (select id from tree) and (id = ${id} or status = any(${rule.from}::resource_status[]))
      returning id`;
    for (const row of affected) await tx`insert into resource_events (resource_id, action, actor, note) values (${row.id}, ${rule.event}, ${actor}, ${note ?? null})`;
    return { changed: affected.length };
  });
}

export async function editResource(id: string, fields: { title: string; summary: string; body: string; tier: string | null; outcome_area_id: string | null; source_url: string | null }, actor: string, note?: string) {
  const db = sql();
  const prepared = await db.begin(async tx => {
    const [before] = await tx<Array<{ title: string; summary: string; body: string }>>`select title, summary, body from resources where id = ${id} for update`;
    if (!before) throw new Error("Resource not found.");
    await tx`insert into resource_revisions (resource_id, title, summary, body, changed_by, note) values (${id}, ${before.title}, ${before.summary}, ${before.body}, ${actor}, ${note ?? null})`;
    await tx`update resources set title = ${fields.title}, summary = ${fields.summary}, body = ${fields.body}, tier = ${fields.tier}::resource_tier,
      outcome_area_id = ${fields.outcome_area_id}, source_url = ${fields.source_url} where id = ${id}`;
    await tx`insert into resource_events (resource_id, action, actor, note) values (${id}, 'edited', ${actor}, ${note ?? null})`;
    const children = before.title !== fields.title ? await tx<Array<{ id: string }>>`select id from resources where parent_id = ${id} order by id` : [];
    const affected = [{ id }, ...children];
    let passages = 0;
    for (const resource of affected) passages += await refreshPassageText(tx, resource.id);
    return { affected, passages };
  });
  // New wording is searchable as soon as it is saved; the meaning index follows when embeddings are available.
  const result = { passages: prepared.passages, embedded: 0, embeddingPending: false };
  for (const resource of prepared.affected) {
    try {
      const indexed = await reindexResource(db, resource.id, aiConfigured() ? embed : undefined, { allowEmbeddingRetry: true });
      result.embedded += indexed.embedded;
      result.embeddingPending ||= Boolean(indexed.embeddingPending);
    } catch {
      // The edit and current keyword passages are already committed. Do not tell
      // the owner the save failed, or leave old text searchable, if a follow-up fails.
      result.embeddingPending = true;
    }
  }
  return result;
}

export async function recentEvents(id: string) {
  return sql()<Array<{ action: string; actor: string | null; note: string | null; created_at: Date }>>`
    select action, actor, note, created_at from resource_events where resource_id = ${id} order by created_at desc limit 20`;
}
