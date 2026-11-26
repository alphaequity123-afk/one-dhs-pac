/** Publish the owner-approved replacement without reloading unrelated catalog entries. */
import postgres from 'postgres';
import { waterReflectionResource } from '../../lib/workplace/water-reflection.ts';
import { reindexResource } from '../../lib/kb/reindex.ts';
const url=process.env.DATABASE_URL;if(!url)throw new Error('DATABASE_URL required');
const db=postgres(url,{max:1,prepare:false,onnotice:()=>{},ssl:/localhost|127\.0\.0\.1|host=\/tmp|\.railway\.internal|sslmode=disable/.test(url)?false:'require'});
const r=waterReflectionResource();
try {
  await db`insert into collections(id,title) values(${r.collection_id},${r.collection_title}) on conflict do nothing`;
  await db`insert into resources(slug,legacy_id,legacy_href,kind,title,summary,body,collection_id,tier,outcome_area_id,audience,source_name,status,published_at) values(${r.slug},${r.legacy_id},${r.legacy_href},${r.kind},${r.title},${r.summary},${r.body},${r.collection_id},${r.tier}::resource_tier,${r.outcome_area_id},${r.audience},${r.source_name},'published',now()) on conflict(slug) do nothing`;
  const [row]=await db`select id,body,status from resources where slug=${r.slug}`;
  if(row.body!==r.body||row.status!=='published')throw new Error('Replacement has changed; review owner edits before proceeding.');
  const result=await reindexResource(db,row.id,async texts=>{
    const key=process.env.OPENAI_API_KEY;if(!key)throw new Error('Embedding key required');
    const response=await fetch('https://api.openai.com/v1/embeddings',{method:'POST',headers:{authorization:`Bearer ${key}`,'content-type':'application/json'},body:JSON.stringify({model:process.env.EMBEDDING_MODEL||'text-embedding-3-small',input:texts}),signal:AbortSignal.timeout(90000)});
    if(!response.ok)throw new Error(`Embedding failed: ${response.status}`);
    const data=await response.json() as {data:Array<{index:number;embedding:number[]}>};return data.data.sort((a,b)=>a.index-b.index).map(x=>x.embedding);
  });
  await db`insert into resource_job_families(resource_id,job_family_id,depth,written_for) select ${row.id}::uuid,id,'practice',false from job_families on conflict do nothing`;
  console.log(JSON.stringify({slug:r.slug,...result}));
} finally {await db.end();}
