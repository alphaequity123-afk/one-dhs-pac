import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import postgres from 'postgres';
import { JOB_FAMILY_IDS } from '../../lib/workforce/matrix.ts';
const url = process.env.DATABASE_URL;
if (!url || new URL(url).pathname !== '/pac_integration_20261116') throw new Error('This audit runs only against the isolated integration database.');
const db = postgres(url, { max: 1, prepare: false });
try {
  await db.begin('read only', async tx => {
    const imported = readFileSync(new URL('../../data/kb/resources.jsonl', import.meta.url), 'utf8').trim().split('\n').map(line => JSON.parse(line));
    const actual = await tx`select r.slug, md5(r.body) as hash, exists(select 1 from resource_events e where e.resource_id=r.id and e.action='edited') as owner_edited from resources r`;
    const bySlug = new Map(actual.map(r => [r.slug, r]));
    let ownerEdits = 0;
    for (const item of imported) {
      const row = bySlug.get(item.slug); assert(row, `Missing resource ${item.slug}`);
      if (row.owner_edited) { ownerEdits++; continue; }
      assert.equal(row.hash, createHash('md5').update(item.body).digest('hex'), `Reading differs from import: ${item.slug}`);
    }
    const blockDir = new URL('../../data/blocks/', import.meta.url);
    const expectedItems = readdirSync(blockDir).filter(name => name.endsWith('.json') && !name.startsWith('_'))
      .reduce((n, name) => n + JSON.parse(readFileSync(new URL(name, blockDir), 'utf8')).items.length, 0);
    const families = await tx`select job_family_id, count(*)::int as n from resource_job_families group by job_family_id`;
    for (const family of JOB_FAMILY_IDS) assert.equal(families.find(f => f.job_family_id === family)?.n, expectedItems, `Incomplete family: ${family}`);
    const [area] = await tx`select area_family('adsa') as members`;
    assert(area.members.includes('dsd'), 'DSD must belong to Aging and Disability Services.');
    const orphans = await tx`select * from orphan_resources()`;
    assert.equal(orphans.length, 0, 'Every retained top-level resource must belong to the graph.');
    for (const family of JOB_FAMILY_IDS) {
      const own = await tx`select r.slug, j.depth, j.written_for, family_boost(r.id, false, ${family}) as boost
        from resources r join resource_job_families j on j.resource_id=r.id and j.job_family_id=${family}
        where r.legacy_id in (${`training:cultural-humility:${family}`}, ${`training:psychological-safety:${family}`})`;
      assert.equal(own.length, 2);
      for (const row of own) { assert.equal(row.depth, 'deep'); assert.equal(row.written_for, true); assert(Number(row.boost) > 1.25); }
      const matches = await tx`select r.slug, r.status from search_passages('cultural & humility', null::vector, 80, null::resource_tier[], array['interactive-training'], ${family}, null::text[], 'dsd') s join resources r on r.id=s.resource_id`;
      assert(matches.length > 0, `No search results for ${family}`);
      assert(matches.every(r => r.status === 'published'), 'Unpublished content leaked into retrieval.');
      assert(matches.some(r => r.slug === `training-cultural-humility-${family}`), `Role-specific training absent from retrieval for ${family}`);
    }
    const [counts] = await tx`select (select count(*)::int from resources) as resources, (select count(*)::int from passages) as passages, (select count(*)::int from resource_links) as links`;
    console.log(JSON.stringify({ ...counts, imported_readings_matched: imported.length - ownerEdits, preserved_owner_edits: ownerEdits, families_checked: JOB_FAMILY_IDS.length, isolated_database: true, semantic_search: 'covered separately by audit-semantic-remote.mjs' }));
  });
} finally { await db.end(); }
