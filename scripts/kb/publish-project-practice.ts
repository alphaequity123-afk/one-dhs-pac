/** Publish only the three owner-authorized practice aids, preserving any later owner edits. */
import postgres from 'postgres';
import { WORKPLACE_METADATA, writeAuthoredMetadata, validateWorkplaceMetadata } from './workplace-metadata.ts';
import { projectPracticeContent, projectPracticeBody } from '../../lib/workplace/project-practice-body.ts';
import { reindexResource } from '../../lib/kb/reindex.ts';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL required');
const db = postgres(url, { max: 1, prepare: false, onnotice: () => {}, ssl: /localhost|127\.0\.0\.1|host=\/tmp|\.railway\.internal|sslmode=disable/.test(url) ? false : 'require' });
validateWorkplaceMetadata();
const block = 'workplace-project-practice';
const rows = projectPracticeContent.tools.map((tool, index) => ({ tool, slug: `workplace-project-${tool.id}`, id: `00000000-d5d3-4000-8000-${String(index + 1).padStart(12, '0')}`, body: projectPracticeBody(tool) }));
try {
  await db.begin(async tx => {
    // Refuse a partial replacement or collision before writing any content.
    for (const r of rows) {
      const [existing] = await tx`select id, title, summary, body, status from resources where slug=${r.slug} or id=${r.id}::uuid for update`;
      if (existing && (existing.id !== r.id || existing.title !== r.tool.title || existing.summary !== r.tool.purpose || existing.body !== r.body || existing.status !== 'published')) throw new Error(`Review existing owner content before publishing ${r.slug}.`);
    }
    await tx`insert into collections(id,title) values('staff-library','Staff Library') on conflict do nothing`;
    await tx`insert into blocks(id,name,kind,owner,sort) values(${block},'Project questions into everyday practice','reference','Program owner',75) on conflict do nothing`;
    for (const r of rows) {
      await tx`insert into resources(id,slug,legacy_href,kind,title,summary,body,collection_id,tier,audience,source_name,status,published_at,block_id,topic_id,competency_id,skill,priority,alignment,sequence,all_job_families,origin_unit)
        values(${r.id}::uuid,${r.slug},${`/one-dsd/workplace/project-practice#${r.tool.id}`},'job_aid',${r.tool.title},${r.tool.purpose},${r.body},'staff-library','intermediate',${['all-staff']},'Original program practice informed by the listed sources','published',now(),${block},${r.tool.topic_ids[0]},'equity-analysis',${r.tool.topic_ids.join('; ')},'important','practice',${rows.indexOf(r)+1},true,'dsd') on conflict(slug) do nothing`;
      await writeAuthoredMetadata(tx, r.id, WORKPLACE_METADATA.find(m=>m.slug===r.slug)!);
      await tx`insert into resource_job_families(resource_id,job_family_id,depth,written_for) select ${r.id}::uuid,id,'practice',false from job_families on conflict do nothing`;
      await tx`insert into resource_competencies(resource_id,competency_id,rank) values(${r.id}::uuid,'equity-analysis',1),(${r.id}::uuid,'getting-work-done',2) on conflict do nothing`;
    }
    for (const r of rows) for (const other of rows) if (other.id !== r.id) {
      await tx`insert into resource_links(from_id,to_id,kind,note,block_id) values(${r.id}::uuid,${other.id}::uuid,'related','Another practical way to clarify a work question and follow through.',${block}) on conflict do nothing`;
    }
    const orphans = await tx`select * from orphan_resources() where resource_id=any(${rows.map(r=>r.id)}::uuid[])`;
    if (orphans.length) throw new Error('Practice resource classification is incomplete.');
  });
  for (const r of rows) {
    const result = await reindexResource(db, r.id, async texts => {
      const key = process.env.OPENAI_API_KEY;
      if (!key) throw new Error('Embedding key required');
      const response = await fetch('https://api.openai.com/v1/embeddings', { method:'POST', headers:{authorization:`Bearer ${key}`,'content-type':'application/json'}, body:JSON.stringify({model:process.env.EMBEDDING_MODEL || 'text-embedding-3-small',input:texts}), signal:AbortSignal.timeout(90000) });
      if (!response.ok) throw new Error(`Embedding failed: ${response.status}`);
      const data = await response.json() as {data:Array<{index:number;embedding:number[]}>};
      return data.data.sort((a,b)=>a.index-b.index).map(x=>x.embedding);
    });
    console.log(JSON.stringify({slug:r.slug,...result}));
  }
} finally { await db.end(); }
