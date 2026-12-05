import { it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import assert from 'node:assert/strict';

// Migration 0017 restores the job-family depth ordering that 0008 dropped, and keeps 0008's published-source check.
it('orders related resources by job-family depth and ignores unpublished sources', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create table resources(id uuid primary key default gen_random_uuid(), slug text unique, title text, status text default 'published',
        priority text, sequence int, all_job_families boolean default false);
      create table resource_links(from_id uuid, to_id uuid, kind text, note text);
      -- A stand-in for 0006's family_depth_rank: lower is deeper for the family.
      create table depth(resource_id uuid, family text, rank int);
      create function family_depth_rank(resource uuid, family text) returns int language sql stable as $$
        select coalesce((select d.rank from depth d where d.resource_id = resource and d.family = family_depth_rank.family), 9) $$;
      insert into resources(slug, title) values ('source','Source'),('a-broad','A broad'),('b-deep','B deep'),('c-mid','C mid');
      insert into resources(slug, title, status) values ('hidden-source','Hidden','archived');
      insert into resource_links select s.id, r.id, 'related', null from resources s, resources r where s.slug in ('source','hidden-source') and r.slug in ('a-broad','b-deep','c-mid');
      insert into depth select id, 'managers', 1 from resources where slug = 'b-deep';
      insert into depth select id, 'managers', 2 from resources where slug = 'c-mid';
    `);
    await db.exec(fs.readFileSync(new URL('../supabase/migrations/0017_related_resources_depth.sql', import.meta.url), 'utf8'));
    const ids = Object.fromEntries((await db.query('select slug, id from resources')).rows.map(r => [r.slug, r.id]));
    const related = async (family) => (await db.query(
      `select r.slug from related_resources($1::uuid[], $2, 2) x join resources r on r.id = x.resource_id`, [[ids.source], family])).rows.map(r => r.slug);
    assert.deepEqual(await related('managers'), ['b-deep', 'c-mid'], 'deepest for the family first');
    assert.deepEqual(await related(null), ['a-broad', 'b-deep'], 'without a family, the usual title order');
    const hidden = (await db.query(`select * from related_resources($1::uuid[], null, 3)`, [[ids['hidden-source']]])).rows;
    assert.equal(hidden.length, 0, 'an unpublished source contributes nothing');
  } finally { await db.close(); }
});
