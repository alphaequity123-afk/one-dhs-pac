import { researchCompanionResources } from "../../lib/kb/research-companion-resources.ts";
import {normalizeReviewedSurveyRoleBodies} from '../../lib/kb/workplace-survey-role-editorial.ts';
import {normalizeReviewedFollowupBodies} from '../../lib/kb/workplace-followup-editorial.ts';
import { applyWorkplaceEditorial } from "../../lib/kb/workplace-editorial.ts";
import { applyWorkplaceLessonAudit } from '../../lib/kb/workplace-lesson-audit.ts';
import { manualCompanionResources } from '../../lib/kb/manual-companion-resources.ts';
/**
 * Load data/kb/resources.jsonl into the database, then split every resource into passages.
 *   node scripts/kb/load.ts [--embed|--no-embed]   (with OPENAI_API_KEY set, the meaning index is built automatically)
 * Safe to run again: resources are matched by slug, and unchanged passages keep their embeddings.
 */
import postgres from "postgres";
import { readFileSync } from "node:fs";
import { reindexResource, type Embedder } from "../../lib/kb/reindex.ts";
import type { ImportResource } from "./build-import.ts";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set.");
const db = postgres(url, { max: 4, prepare: false, onnotice: () => {}, ssl: /localhost|127\.0\.0\.1|host=\/tmp|\.railway\.internal|sslmode=disable/.test(url) ? false : "require" });
// Embeddings are built whenever a key is available (only new or changed passages are sent), so the deploy's
// pre-step keeps the meaning index current. --embed makes the key required; --no-embed skips it.
const withEmbeddings = process.argv.includes("--embed")
  || (Boolean(process.env.OPENAI_API_KEY) && !process.argv.includes("--no-embed"));
const embedder: Embedder | undefined = withEmbeddings ? async texts => {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("OPENAI_API_KEY is required for --embed.");
  for (let attempt = 1; ; attempt++) {
    const response = await fetch("https://api.openai.com/v1/embeddings", { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ model: process.env.EMBEDDING_MODEL || "text-embedding-3-small", input: texts }) });
    if (response.ok) return ((await response.json()) as { data: Array<{ index: number; embedding: number[] }> }).data.sort((a, b) => a.index - b.index).map(r => r.embedding);
    if (attempt >= 5 || (response.status !== 429 && response.status < 500)) throw new Error(`Embedding failed: ${response.status} ${await response.text()}`);
    await new Promise(r => setTimeout(r, 2000 * attempt));
  }
} : undefined;

const imported: ImportResource[] = readFileSync(new URL("../../data/kb/resources.jsonl", import.meta.url), "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l));
const rows: ImportResource[] = applyWorkplaceLessonAudit(applyWorkplaceEditorial(normalizeReviewedFollowupBodies(normalizeReviewedSurveyRoleBodies([...imported,...researchCompanionResources().filter(r=>!imported.some(old=>old.slug===r.slug)),...manualCompanionResources().filter(r=>!imported.some(old=>old.slug===r.slug))]))));
const collections = new Map(rows.map(r => [r.collection_id, r.collection_title]));
for (const [id, title] of collections) await db`insert into collections (id, title) values (${id}, ${title}) on conflict (id) do update set title = excluded.title`;

const idBySlug = new Map<string, string>();
const priorRows = await db<Array<{ id: string; slug: string; title: string; summary: string; body: string; parent_id: string | null; has_passages: boolean }>>`
  select r.id, r.slug, r.title, r.summary, r.body, r.parent_id,
    exists(select 1 from passages p where p.resource_id = r.id) as has_passages from resources r`;
const priorBySlug = new Map(priorRows.map(r => [r.slug, r]));
const changedIds = new Set<string>();
const preservedOwnerEdits: string[] = [];
let done = 0;
for (const r of rows) {
  // Owner retired this collection; do not recreate it on a fresh import.
  if (r.collection_id === "equity-director-toolkit" || r.slug === "ref-equity-director-toolkit" || r.legacy_href?.startsWith("/equity-review/director-toolkit")) continue;
  const parentId = r.parent_slug ? idBySlug.get(r.parent_slug) ?? null : null;
  const [row] = await db<Array<{ id: string }>>`
    insert into resources (slug, legacy_id, legacy_href, kind, title, summary, body, collection_id, parent_id, position, tier, outcome_area_id, audience, source_url, source_name, status, published_at)
    values (${r.slug}, ${r.legacy_id}, ${r.legacy_href}, ${r.kind}, ${r.title}, ${r.summary}, ${r.body}, ${r.collection_id}, ${parentId}, ${r.position}, ${r.tier}::resource_tier,
            ${r.outcome_area_id}, ${r.audience}, ${r.source_url}, ${r.source_name}, ${r.status}::resource_status, ${r.status === "published" ? new Date() : null})
    on conflict (slug) do update set legacy_href = excluded.legacy_href, kind = excluded.kind, title = excluded.title, summary = excluded.summary, body = excluded.body,
      collection_id = excluded.collection_id, parent_id = excluded.parent_id, position = excluded.position, tier = excluded.tier, outcome_area_id = excluded.outcome_area_id,
      audience = excluded.audience, source_url = excluded.source_url, source_name = excluded.source_name
    where not exists (select 1 from resource_events e where e.resource_id = resources.id and e.action = 'edited')
    returning id`;
  const prior = priorBySlug.get(r.slug);
  if (!row) {
    // An owner edit wins over imported content. Keep its identity for navigation and links.
    const saved = prior ?? (await db<Array<{ id: string }>>`select id from resources where slug = ${r.slug}`)[0];
    if (!saved) throw new Error(`Could not preserve edited resource ${r.slug}.`);
    idBySlug.set(r.slug, saved.id);
    preservedOwnerEdits.push(r.slug);
    if (!prior?.has_passages) changedIds.add(saved.id);
  } else {
    idBySlug.set(r.slug, row.id);
    if (!prior || !prior.has_passages || prior.title !== r.title || prior.summary !== r.summary || prior.body !== r.body || prior.parent_id !== parentId) changedIds.add(row.id);
  }
  if (++done % 1000 === 0) console.log(`resources ${done}/${rows.length}`);
}
for (const r of rows) for (const link of r.links) {
  const to = idBySlug.get(link.to_slug);
  if (to) await db`insert into resource_links (from_id, to_id, kind) values (${idBySlug.get(r.slug)!}, ${to}, ${link.kind}) on conflict do nothing`;
}
let passages = 0, embedded = 0; done = 0;
// A changed parent title is part of its children's indexed context.
for (const r of rows) if (r.parent_slug && changedIds.has(idBySlug.get(r.parent_slug)!)) {
  // Reindex reads the saved database body, so owner wording stays intact while its parent context updates.
  changedIds.add(idBySlug.get(r.slug)!);
}
const queue = [...changedIds];
await Promise.all(Array.from({ length: withEmbeddings ? 3 : 4 }, async () => {
  for (let id = queue.shift(); id; id = queue.shift()) {
    const result = await reindexResource(db, id, embedder);
    passages += result.passages; embedded += result.embedded;
    if (++done % 1000 === 0) console.log(`passages for ${done}/${idBySlug.size} resources`);
  }
}));
console.log(JSON.stringify({ resources: rows.length, reindexed: changedIds.size, preservedOwnerEdits, passages, embedded }));
await db.end();
