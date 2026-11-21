import { it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { KNOWLEDGE_HEALTH_SQL, RESOURCE_INDEX_SQL, KNOWLEDGE_GRAPH_SQL } from '../lib/kb/health.ts';
import { refreshPassageText } from '../lib/kb/reindex.ts';
it('validates graph health and transactional indexing against isolated Postgres', async () => {
const db=new PGlite();
try {
await db.exec(`
create table resources(id uuid primary key default gen_random_uuid(), slug text unique, title text default 'Fixture',
 kind text default 'course', status text default 'published', parent_id uuid, block_id text, topic_id text, tier text,
 competency_id text, all_job_families boolean default false, priority text, sequence int, collection_id text, legacy_id text, legacy_href text, source_url text, updated_at timestamptz default now());
create table passages(resource_id uuid, content text, embedding text);
create table resource_links(from_id uuid, to_id uuid, kind text, note text);
create table resource_competencies(resource_id uuid, competency_id text, rank int);
create table resource_job_families(resource_id uuid, job_family_id text, depth text, written_for boolean);
insert into resources(slug) values ('unclassified');
`);
await db.exec(fs.readFileSync(new URL('../supabase/migrations/0008_graph_completeness.sql',import.meta.url),'utf8'));
let issues=(await db.query(KNOWLEDGE_HEALTH_SQL)).rows;
assert.deepEqual(issues.map(x=>x.problem).sort(),['missing passages','no block','no competency','no job family','no level','no published connection','no topic'].sort());
assert.equal((await db.query('select * from orphan_resources()')).rows.length,6);
await db.exec(`
update resources set block_id='learning', topic_id='feedback', tier='advanced', competency_id='leading-others', all_job_families=true;
insert into resource_competencies select id, 'leading-others', 1 from resources;
insert into passages select id, 'Current content', null from resources;
insert into resource_links select id,id,'related',null from resources;
`);
issues=(await db.query(KNOWLEDGE_HEALTH_SQL)).rows;
assert.deepEqual(issues.map(x=>x.problem).sort(),['missing embeddings','no published connection'].sort());
assert.equal((await db.query('select * from orphan_resources()')).rows.length,1,'Self links must not satisfy connectivity');
await db.exec(`
insert into resources(slug,status,parent_id) select 'child','unpublished',id from resources where slug='unclassified';
`);
assert.equal((await db.query('select * from orphan_resources()')).rows.length,1,'Unpublished children must not satisfy published connectivity');
await db.exec(`
update resources set status='published' where slug='child';
insert into passages select id,'Child content','fake-vector' from resources where slug='child';
update passages set embedding='fake-vector';
delete from resource_links;
`);
assert.equal((await db.query(KNOWLEDGE_HEALTH_SQL)).rows.length,0);
assert.equal((await db.query('select * from orphan_resources()')).rows.length,0,'Published children satisfy the documented rule');
const index=(await db.query(RESOURCE_INDEX_SQL)).rows;
assert.equal(index.length,2);
assert.deepEqual(index.find(x=>x.slug==='child').competencies,['leading-others'],'Children inherit parent competency in export');
const edges=(await db.query(KNOWLEDGE_GRAPH_SQL)).rows;
assert.deepEqual(edges,[{source:'unclassified',target:'child',kind:'contains',note:null}]);
await db.exec(`update resources set status='unpublished' where slug='unclassified'`);
assert((await db.query(KNOWLEDGE_HEALTH_SQL)).rows.some(x=>x.problem==='unpublished parent'));
assert.equal((await db.query(KNOWLEDGE_GRAPH_SQL)).rows.length,0,'Graph export must exclude unpublished nodes');
await db.exec(`insert into resource_links select a.id,b.id,'related',null from resources a cross join resources b where a.slug='unclassified' and b.slug='child'`);
assert.equal((await db.query("select * from related_resources(array[(select id from resources where slug='unclassified')])")).rows.length,0,'Unpublished sources must not produce recommendations');
await db.exec(`
alter table resources add column summary text default '', add column body text default '';
alter table passages add column ordinal int default 0, add column heading text, add column content_hash text, add column token_estimate int;
create unique index passage_ordinal on passages(resource_id,ordinal);
update resources set body='The current wording must replace the old searchable text.' where slug='unclassified';
`);
const id=(await db.query("select id from resources where slug='unclassified'")).rows[0].id;
const adapter=connection=>async(parts,...values)=>(await connection.query(parts.reduce((s,p,i)=>s+(i?`$${i}`:'')+p,''),values)).rows;
await db.transaction(async tx=>{await refreshPassageText(adapter(tx),id);});
let stored=(await db.query('select * from passages where resource_id=$1',[id])).rows[0];
assert(stored.content.includes('current wording'));
assert.equal(stored.embedding,null,'Changed wording clears stale vectors');
await db.query("update passages set embedding='existing-vector' where resource_id=$1",[id]);
await db.transaction(async tx=>{await refreshPassageText(adapter(tx),id);});
stored=(await db.query('select * from passages where resource_id=$1',[id])).rows[0];
assert.equal(stored.embedding,'existing-vector','Unchanged wording preserves the vector');
await assert.rejects(db.transaction(async tx=>{
 await tx.query("update resources set body='This attempted edit must roll back.' where id=$1",[id]);
 await refreshPassageText(adapter(tx),id);
 throw Error('injected failure before commit');
}),/injected failure/);
assert((await db.query('select body from resources where id=$1',[id])).rows[0].body.includes('current wording'));
assert((await db.query('select content from passages where resource_id=$1',[id])).rows[0].content.includes('current wording'));
console.log('PASS: unclassified records, missing passages, missing vectors, self links, unpublished links, child inheritance, parent visibility, graph export, migration SQL.');
console.log('PASS: transactional passage replacement, vector invalidation/preservation, rollback of wording and index together.');
}finally{await db.close();}

}, 30000);
