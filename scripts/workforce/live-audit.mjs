import postgres from 'postgres';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { JOB_FAMILY_IDS } from '../../lib/workforce/matrix.ts';
let input = ''; for await (const chunk of process.stdin) input += chunk;
const vars = JSON.parse(input); input = '';
const db = postgres({ host: vars.RAILWAY_TCP_PROXY_DOMAIN, port: Number(vars.RAILWAY_TCP_PROXY_PORT), database: vars.PGDATABASE, username: vars.PGUSER, password: vars.PGPASSWORD, max: 1, prepare: false, connect_timeout: 15, onnotice: () => {} });
try {
  await db.begin('read only', async tx => {
    if (process.argv.includes('--all-family-paths')) {
      const counts = await tx`select mine.job_family_id as family, count(distinct other.job_family_id)::int as other_families
        from resource_job_families mine
        join resource_job_families other on other.resource_id=mine.resource_id and other.job_family_id<>mine.job_family_id and other.depth='deep'
        join resources r on r.id=mine.resource_id and r.status='published' and r.parent_id is null
        where mine.depth in ('practice','deep') group by mine.job_family_id`;
      const ids = JOB_FAMILY_IDS;
      for (const id of ids) assert.equal(counts.find(c=>c.family===id)?.other_families,ids.length-1,`Missing cross-family path for ${id}`);
      console.log(JSON.stringify({allFamilyPathsVerified:true,families:ids.length,counts}));
    }
    if (process.argv.includes('--match-import')) {
      const expected = readFileSync('data/kb/resources.jsonl', 'utf8').trim().split('\n').map(line => JSON.parse(line));
      const rows = await tx`select r.slug, r.title, r.summary, r.status, md5(r.body) as hash,
        exists(select 1 from resource_events e where e.resource_id=r.id and e.action='edited') as owner_edited from resources r`;
      const actual = new Map(rows.map(row => [row.slug, row]));
      let preservedOwnerEdits = 0;
      const verified = [];
      for (const item of expected) {
        const row = actual.get(item.slug);
        assert.ok(row, `Missing resource: ${item.slug}`);
        if (row.owner_edited) { preservedOwnerEdits++; continue; }
        assert.equal(row.hash, createHash('md5').update(item.body).digest('hex'), `Published import differs: ${item.slug}`);
        assert.equal(row.title,item.title,`Title differs: ${item.slug}`);
        assert.equal(row.summary,item.summary,`Summary differs: ${item.slug}`);
        if (row.status === 'published') verified.push({slug:item.slug,readingSha256:createHash('sha256').update(JSON.stringify([item.title,item.summary,item.body])).digest('hex')});
      }
      console.log(JSON.stringify({ importedReadingsMatched: expected.length - preservedOwnerEdits, preservedOwnerEdits, readOnly: true }));
      if (process.argv.includes('--write-receipt')) {
        const deployment = process.argv[process.argv.indexOf('--deployment')+1];
        assert.match(deployment??'',/^[0-9a-f-]{36}$/,'Supply the verified live deployment ID.');
        writeFileSync('data/editorial/live-publication-verification.json.gz',gzipSync(JSON.stringify({
          schemaVersion:1,verifiedAt:new Date().toISOString(),origin:'https://web-production-50d04b26.up.railway.app',deployment,
          method:'Read-only production comparison of title, summary, body hash and published status against the prepared import. Editorial acceptance is tracked separately.',
          entries:verified,
        }),{level:9}));
        console.log(JSON.stringify({publicationReceiptWritten:true,resources:verified.length}));
      }
    }
    console.log(JSON.stringify({ migrations: await tx`select name from app_migrations order by name`,
      resources: await tx`select status, count(*)::int as count from resources group by status`,
      ownerEdits: await tx`select count(distinct resource_id)::int as count from resource_events where action = 'edited'`,
      graph: await tx`select count(*)::int as edges from resource_links`,
      indexed: await tx`select count(*)::int as passages, count(embedding)::int as embedded from passages`,
      crossFamilySample: await tx`select distinct on (o.job_family_id) o.job_family_id as family, r.slug, o.written_for
        from resource_job_families o
        join resource_job_families mine on mine.resource_id = o.resource_id and mine.job_family_id = 'executive' and mine.depth = 'practice'
        join resources r on r.id = o.resource_id and r.status = 'published' and r.parent_id is null
        where o.job_family_id <> 'executive' and o.depth = 'deep'
        order by o.job_family_id, o.written_for desc, (r.priority = 'starting_point') desc, r.sequence nulls last, r.title`,
    }));
  });
} finally { await db.end(); }
