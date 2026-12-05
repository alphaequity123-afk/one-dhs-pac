/**
 * Load block manifests from data/blocks into the database.
 *   node scripts/kb/load-blocks.ts [--check] [block-id ...]
 * Every manifest is validated first. A block with a problem is rejected whole and the version already loaded stays.
 * After loading, the no-orphan rule is checked in the database. --check validates without writing.
 */
import { fileURLToPath } from "node:url";
import postgres from "postgres";
import { readdirSync, readFileSync } from "node:fs";
import { ManifestSchema, TaxonomySchema, manifestHash, validateManifests, type Manifest } from "../../lib/kb/manifest.ts";

const dir = fileURLToPath(new URL("../../data/blocks/", import.meta.url));
const args = process.argv.slice(2);
const checkOnly = args.includes("--check");
const only = new Set(args.filter(a => !a.startsWith("--")));

const taxonomy = TaxonomySchema.parse(JSON.parse(readFileSync(dir + "_taxonomy.json", "utf8")));
const manifests: Manifest[] = [];
const rejected = new Map<string, string[]>();
for (const file of readdirSync(dir).filter(f => f.endsWith(".json") && !f.startsWith("_")).sort()) {
  const parsed = ManifestSchema.safeParse(JSON.parse(readFileSync(dir + file, "utf8")));
  if (parsed.success) manifests.push(parsed.data);
  else rejected.set(file.replace(/\.json$/, ""), parsed.error.issues.slice(0, 8).map(i => `${i.path.join(".")}: ${i.message}`));
}
for (const [block, problems] of validateManifests(manifests, taxonomy)) rejected.set(block, [...(rejected.get(block) ?? []), ...problems]);
const accepted = manifests.filter(m => !rejected.has(m.id) && (only.size === 0 || only.has(m.id))).sort((a, b) => a.sort - b.sort);
const summary = { blocks: manifests.length, accepted: accepted.length, rejected: Object.fromEntries([...rejected].map(([k, v]) => [k, v.slice(0, 10)])) };
if (checkOnly) { console.log(JSON.stringify(summary, null, 1)); process.exit(rejected.size ? 1 : 0); }

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set.");
const db = postgres(url, { max: 1, prepare: false, onnotice: () => {}, ssl: /localhost|127\.0\.0\.1|host=\/tmp|\.railway\.internal|sslmode=disable/.test(url) ? false : "require" });

for (const t of taxonomy.topics) await db`insert into topics (id, title, outcome_area_id, sort) values (${t.id}, ${t.title}, ${t.outcome_area_id}, ${t.sort})
  on conflict (id) do update set title = excluded.title, outcome_area_id = excluded.outcome_area_id, sort = excluded.sort`;
for (const c of taxonomy.competencies) await db`insert into competencies (id, title, definition, skills, sort) values (${c.id}, ${c.title}, ${c.definition}, ${c.skills}, ${c.sort})
  on conflict (id) do update set title = excluded.title, definition = excluded.definition, skills = excluded.skills, sort = excluded.sort`;
for (const f of taxonomy.job_families) await db`insert into job_families (id, title, sort) values (${f.id}, ${f.title}, ${f.sort})
  on conflict (id) do update set title = excluded.title, sort = excluded.sort`;
await db`insert into collections (id, title) values ('slide-decks', 'Self-directed slide curriculum') on conflict (id) do nothing`;

// Pass 1: blocks and their items. Pass 2: links, once every item has a database ID.
const idOf = new Map<string, string>();
const missing: Array<{ block: string; item: string }> = [];
const loaded: Manifest[] = [];
for (const m of accepted) {
  const hash = manifestHash(m);
  await db.begin(async tx => {
    const [existing] = await tx<Array<{ version: number; manifest_hash: string | null }>>`select version, manifest_hash from blocks where id = ${m.id}`;
    const version = !existing ? 1 : existing.manifest_hash === hash ? existing.version : existing.version + 1;
    await tx`insert into blocks (id, name, kind, version, owner, review_date, sort, manifest_hash, loaded_at)
      values (${m.id}, ${m.name}, ${m.kind}, ${version}, ${m.owner}, ${m.review_date}, ${m.sort}, ${hash}, now())
      on conflict (id) do update set name = excluded.name, kind = excluded.kind, version = excluded.version, owner = excluded.owner,
        review_date = excluded.review_date, sort = excluded.sort, manifest_hash = excluded.manifest_hash, loaded_at = now()`;
    await tx`insert into block_versions (block_id, version, manifest, manifest_hash) values (${m.id}, ${version}, ${tx.json(m)}, ${hash})
      on conflict (block_id, version) do nothing`;
    for (const item of m.items) {
      let [row] = item.legacy_id
        ? await tx<Array<{ id: string }>>`select id from resources where legacy_id = ${item.legacy_id}`
        : await tx<Array<{ id: string }>>`select id from resources where slug = ${item.id}`;
      if (!row && item.kind === "deck") {
        // A slide deck has no text in the knowledge base yet. It is recorded as a draft so it can be classified and connected.
        [row] = await tx<Array<{ id: string }>>`insert into resources (slug, kind, title, collection_id, status) values (${item.id}, 'deck', ${item.title}, 'slide-decks', 'draft') returning id`;
      }
      if (!row) { missing.push({ block: m.id, item: item.id }); continue; }
      idOf.set(item.id, row.id);
      await tx`update resources set block_id = ${m.id}, topic_id = ${item.topic}, competency_id = ${item.competency}, skill = ${item.skill}, priority = ${item.priority},
        alignment = ${item.alignment}, sequence = ${item.sequence}, tier = ${item.level}::resource_tier, all_job_families = ${item.all_job_families} where id = ${row.id}`;
      // Lessons carry their course's level so a level filter finds them.
      await tx`update resources set tier = ${item.level}::resource_tier where parent_id = ${row.id}`;
      await tx`delete from resource_job_families where resource_id = ${row.id}`;
      for (const family of item.job_families) await tx`insert into resource_job_families (resource_id, job_family_id) values (${row.id}, ${family})`;
    }
  });
  loaded.push(m);
}
let links = 0;
const missingLinks: Array<{ from: string; to: string }> = [];
for (const m of loaded) {
  await db.begin(async tx => {
    // Both catalogs use this database. Each manifest owns the outgoing links of its own items.
    const sources = m.items.flatMap(item => idOf.has(item.id) ? [idOf.get(item.id)!] : []);
    if (sources.length) {
      await tx`delete from resource_links where block_id = ${m.id} and from_id = any(${tx.array(sources)}::uuid[])`;
    }
    for (const item of m.items) {
      const from = idOf.get(item.id);
      if (!from) continue;
      for (const link of item.links) {
        let to = idOf.get(link.to);
        if (!to) { const [row] = await tx<Array<{ id: string }>>`select id from resources where slug = ${link.to}`; to = row?.id; }
        if (!to) { missingLinks.push({ from: item.id, to: link.to }); continue; }
        await tx`insert into resource_links (from_id, to_id, kind, note, block_id) values (${from}, ${to}, ${link.kind}, ${link.note ?? null}, ${m.id})
          on conflict (from_id, to_id, kind) do update set note = excluded.note, block_id = excluded.block_id`;
        links++;
      }
    }
  });
}
const orphans = await db<Array<{ slug: string; title: string; problem: string }>>`select slug, title, problem from orphan_resources() order by problem, slug`;
const unblocked = await db<Array<{ kind: string; n: number }>>`select kind, count(*)::int as n from resources where parent_id is null and block_id is null group by kind order by n desc`;
console.log(JSON.stringify({ ...summary, loaded: loaded.length, items: idOf.size, links, missing_from_database: missing.slice(0, 20), missing_count: missing.length,
  orphans: orphans.slice(0, 20), orphan_count: orphans.length, missing_links: missingLinks, not_yet_in_a_block: unblocked }, null, 1));
await db.end();
if (rejected.size || orphans.length || missing.length || missingLinks.length) process.exit(1);
