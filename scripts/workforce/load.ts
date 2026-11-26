/**
 * Load the job family tags into the database: the eleven competencies, the eleven job families with their typical
 * roles, each resource's competencies, and its depth for every family (computed from the brief's matrix).
 *   node scripts/workforce/load.ts
 * Runs after scripts/kb/load-blocks.ts, which links block items to resources. Reads data/workforce/tags.json.
 */
import { fileURLToPath } from "node:url";
import "./check.ts";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import postgres from "postgres";
import { COMPETENCIES, JOB_FAMILIES, familyDepths, type CompetencyId, type JobFamilyId } from "../../lib/workforce/matrix.ts";
import { AREAS, type AreaId } from "../../lib/workforce/areas.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const tagsPath = `${root}data/workforce/tags.json`;
if (!existsSync(tagsPath)) { console.log("no data/workforce/tags.json; job family tags not loaded"); process.exit(0); }
const tags = (JSON.parse(readFileSync(tagsPath, "utf8")) as { items: Record<string, { competencies: CompetencyId[]; written_for: JobFamilyId[] }> }).items;

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set.");
const db = postgres(url, { max: 1, prepare: false, onnotice: () => {}, ssl: /localhost|127\.0\.0\.1|host=\/tmp|\.railway\.internal|sslmode=disable/.test(url) ? false : "require" });

// Competency sort follows the old seven so their pages keep their place; the six new ones follow.
for (const [i, c] of COMPETENCIES.entries()) await db`insert into competencies (id, title, definition, skills, sort) values (${c.id}, ${c.title}, ${c.definition}, ${[...c.skills]}, ${i})
  on conflict (id) do update set title = excluded.title, definition = excluded.definition, skills = excluded.skills, sort = excluded.sort`;
for (const [i, f] of JOB_FAMILIES.entries()) await db`insert into job_families (id, title, typical_roles, sort) values (${f.id}, ${f.title}, ${f.typical_roles}, ${i})
  on conflict (id) do update set title = excluded.title, typical_roles = excluded.typical_roles, sort = excluded.sort`;

// Block item id -> resource id, the same match load-blocks uses.
const items = readdirSync(`${root}data/blocks`).filter(f => f.endsWith(".json") && !f.startsWith("_"))
  .flatMap(f => (JSON.parse(readFileSync(`${root}data/blocks/${f}`, "utf8")) as { items: Array<{ id: string; legacy_id?: string; kind: string; level: string }> }).items);
const rows = await db<Array<{ id: string; slug: string; legacy_id: string | null }>>`select id, slug, legacy_id from resources where parent_id is null`;
const bySlug = new Map(rows.map(r => [r.slug, r.id]));
const byLegacy = new Map(rows.filter(r => r.legacy_id).map(r => [r.legacy_id!, r.id]));

/** A directory listing or calendar entry: reference material with no learning level. */
const isLookup = (item: { kind: string; level: string }) => item.kind === "reference" && item.level === "reference";
const compRows: Array<[string, string, number]> = [];
const famRows: Array<[string, string, string, boolean]> = [];
const primary: Array<[string, string]> = [];
let unmatched = 0, untagged = 0;
for (const item of items) {
  const id = (item.legacy_id && byLegacy.get(item.legacy_id)) || bySlug.get(item.id);
  if (!id) { unmatched++; continue; }
  const tag = tags[item.id];
  if (!tag?.competencies?.length) { untagged++; continue; }
  tag.competencies.forEach((c, i) => compRows.push([id, c, i + 1]));
  primary.push([id, tag.competencies[0]]);
  for (const [family, depth] of Object.entries(familyDepths(tag.competencies, tag.written_for, { lookup: isLookup(item) }))) famRows.push([id, family, depth, tag.written_for.includes(family as JobFamilyId)]);
}

if (unmatched || untagged) throw new Error(`Workforce import incomplete: ${unmatched} resources missing from the database, ${untagged} resources without tags. Load the complete knowledge base before applying mappings.`);
const ids = primary.map(p => p[0]);
await db.begin(async tx => {
  await tx`delete from resource_competencies where resource_id = any(${ids}::uuid[])`;
  await tx`delete from resource_job_families where resource_id = any(${ids}::uuid[])`;
  for (let i = 0; i < compRows.length; i += 2000) {
    const part = compRows.slice(i, i + 2000);
    await tx`insert into resource_competencies (resource_id, competency_id, rank)
      select * from unnest(${part.map(r => r[0])}::uuid[], ${part.map(r => r[1])}::text[], ${part.map(r => r[2])}::int[])`;
  }
  for (let i = 0; i < famRows.length; i += 3000) {
    const part = famRows.slice(i, i + 3000);
    await tx`insert into resource_job_families (resource_id, job_family_id, depth, written_for)
      select * from unnest(${part.map(r => r[0])}::uuid[], ${part.map(r => r[1])}::text[], ${part.map(r => r[2])}::text[], ${tx.array(part.map(r => r[3]), 16)}::boolean[])`;
  }
  // Every tagged resource now has an explicit depth for every family, so "all families" no longer applies.
  await tx`update resources r set competency_id = p.competency, all_job_families = false
    from unnest(${primary.map(p => p[0])}::uuid[], ${primary.map(p => p[1])}::text[]) as p(id, competency) where r.id = p.id`;
});
// MMB's Leading with DEAI is held aside until the owner has reviewed it (2026-11-15): its old label is not used.
await db`update resources set competency_id = null where competency_id = 'leading-with-deai'`;
// From DSD: in a division collection, or naming the division in its title. (A summary that only mentions DSD,
// such as a community page, does not make a resource the division's own.)
const DSD_TITLE = "(\\mDSD\\M|Disability Services Division)";
await db`update resources set origin_unit = null where origin_unit = 'dsd'`;
const [{ dsd }] = await db<Array<{ dsd: number }>>`with marked as (
    update resources set origin_unit = 'dsd'
    where parent_id is null and (
      collection_id in ('disability-services-policies', 'program-foundation', 'equity-director-toolkit')
      or title ~* ${DSD_TITLE})
    returning 1)
  select count(*)::int as dsd from marked`;
await db`update resources c set origin_unit = p.origin_unit from resources p where c.parent_id = p.id`;
// Administrations, offices and divisions, and which resources are specifically about each.
const orderedAreas = [...AREAS.filter(a => !a.parent), ...AREAS.filter(a => a.parent)];
for (const [i, a] of orderedAreas.entries())
  await db`insert into org_areas (id, title, kind, parent_id, about, sort) values (${a.id}, ${a.title}, ${a.kind}, ${a.parent}, ${a.about}, ${i})
    on conflict (id) do update set title = excluded.title, kind = excluded.kind, parent_id = excluded.parent_id, about = excluded.about, sort = excluded.sort`;
const areasPath = `${root}data/workforce/areas.json`;
let areaRows = 0;
if (existsSync(areasPath)) {
  const areaTags = (JSON.parse(readFileSync(areasPath, "utf8")) as { items: Record<string, AreaId[]> }).items;
  const pairs: Array<[string, string]> = [];
  for (const item of items) {
    const id = (item.legacy_id && byLegacy.get(item.legacy_id)) || bySlug.get(item.id);
    if (!id) continue;
    for (const area of areaTags[item.id] ?? []) pairs.push([id, area]);
  }
  await db.begin(async tx => {
    await tx`delete from resource_areas`;
    for (let i = 0; i < pairs.length; i += 3000) {
      const part = pairs.slice(i, i + 3000);
      await tx`insert into resource_areas (resource_id, area_id) select * from unnest(${part.map(p => p[0])}::uuid[], ${part.map(p => p[1])}::text[]) on conflict do nothing`;
    }
  });
  areaRows = pairs.length;
}
const [counts] = await db<Array<{ deep: number; practice: number; awareness: number }>>`
  select count(*) filter (where depth = 'deep')::int as deep, count(*) filter (where depth = 'practice')::int as practice,
         count(*) filter (where depth = 'awareness')::int as awareness from resource_job_families`;
console.log(JSON.stringify({ tagged: primary.length, from_dsd: dsd, area_rows: areaRows, unmatched, untagged, competency_rows: compRows.length, family_rows: famRows.length, depths: counts }));
await db.end();
