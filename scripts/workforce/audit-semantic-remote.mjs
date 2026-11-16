/** Verify the new search function with a bounded sample of existing embeddings; no model requests or production writes. */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const postgres = createRequire(`${process.cwd()}/package.json`)('postgres');
const sourceUrl = new URL(process.env.DATABASE_URL), targetUrl = new URL(sourceUrl);
targetUrl.pathname = '/pac_integration_20261116';
if (sourceUrl.pathname === targetUrl.pathname) throw new Error('Source and integration database must differ.');
const source = postgres(sourceUrl.href, { max: 1, prepare: false }), target = postgres(targetUrl.href, { max: 1, prepare: false });
try {
  const [identity] = await target`select current_database() as name`;
  assert.equal(identity.name, 'pac_integration_20261116');
  const samples = await source.begin('read only', tx => tx`select p.id, p.resource_id, p.embedding::text as embedding from passages p join resources r on r.id=p.resource_id where r.status='published' and p.embedding is not null order by p.id limit 256`);
  assert.equal(samples.length, 256);
  for (let i=0; i<samples.length; i+=32) await target`update passages p set embedding=s.embedding from jsonb_populate_recordset(null::passages, ${target.json(samples.slice(i,i+32))}) s where p.id=s.id and p.resource_id=s.resource_id`;
  const families = await target`select id from job_families`;
  for (const family of families) {
    const rows = await target`select s.*, r.status from search_passages('', ${samples[0].embedding}::vector, 20, null::resource_tier[], null::text[], ${family.id}, null::text[], 'dsd') s join resources r on r.id=s.resource_id`;
    assert(rows.length > 0 && rows.every(r => r.semantic_rank !== null && r.keyword_rank === null && r.status === 'published'));
    assert(rows.some(r => r.resource_id === samples[0].resource_id), `Exact vector match absent for ${family.id}`);
  }
  console.log(JSON.stringify({ semantic_sample: samples.length, families_checked: families.length, exact_vector_match: true, production_writes: 0, model_requests: 0 }));
} finally { await source.end(); await target.end(); }
