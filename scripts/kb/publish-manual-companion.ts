/** Publish reviewed companion job aids. Preview by default; --apply writes and indexes. */
import postgres from 'postgres';
import { randomUUID } from 'node:crypto';
import { manualCompanionResources,manualCompanionMetadata,assertManualCompanionReplay,MANUAL_TOPICS,MANUAL_AUDIENCE } from '../../lib/kb/manual-companion-resources.ts';
import { writeAuthoredMetadata,validateWorkplaceMetadata } from './workplace-metadata.ts';
import { reindexResource } from '../../lib/kb/reindex.ts';
const url=process.env.DATABASE_URL;
if(!url)throw Error('DATABASE_URL required');
const db=postgres(url,{max:1,prepare:false,onnotice:()=>{},ssl:/localhost|127\.0\.0\.1|host=\/tmp|\.railway\.internal|sslmode=disable/.test(url)?false:'require'});
const rows=manualCompanionResources(),metadata=validateWorkplaceMetadata(manualCompanionMetadata());
const block='disability-manual-companion';
try{
 if(!process.argv.includes('--apply')){
  const existing=await db`select id,slug,status from resources where slug=any(${rows.map(r=>r.slug)})`;
  console.log(JSON.stringify({mode:'preview',resources:rows.map(r=>({slug:r.slug,title:r.title,source:r.source_url})),existing}));
 }else{
  if(!process.env.OPENAI_API_KEY)throw Error('Embedding key required before publication');
  const ids=new Map<string,string>();
  await db.begin(async tx=>{
   await tx`select pg_advisory_xact_lock(hashtext('publish-manual-companion'))`;
   for(const r of rows){
    const [existing]=await tx`select id,title,summary,body,status,source_url,source_name,kind,legacy_href from resources where slug=${r.slug} for update`;
    assertManualCompanionReplay(existing,r);ids.set(r.slug,existing?.id||randomUUID());
   }
   await tx`insert into collections(id,title) values('manual-practice-companion','Disability Services Practice Companion') on conflict do nothing`;
   await tx`insert into blocks(id,name,kind,owner,sort) values(${block},'Disability Services Practice Companion','reference','Program owner',76) on conflict do nothing`;
   for(const r of rows){
    const id=ids.get(r.slug)!;
    await tx`insert into resources(id,slug,legacy_id,legacy_href,kind,title,summary,body,collection_id,tier,audience,source_name,source_url,status,published_at,block_id,topic_id,competency_id,skill,priority,alignment,sequence,all_job_families,origin_unit)
     values(${id}::uuid,${r.slug},${r.legacy_id},${r.legacy_href},${r.kind},${r.title},${r.summary},${r.body},${r.collection_id},${r.tier},${r.audience},${r.source_name},${r.source_url},'published',now(),${block},${MANUAL_TOPICS[0]},'inclusion-humility',${MANUAL_TOPICS.join('; ')},'important','practice',${r.position},true,'dsd') on conflict(slug) do nothing`;
    await writeAuthoredMetadata(tx,id,metadata.find(m=>m.slug===r.slug)!);
    await tx`insert into resource_job_families(resource_id,job_family_id,depth,written_for) select ${id}::uuid,id,'practice',id=any(${MANUAL_AUDIENCE.filter(x=>x!=='all-staff')}) from job_families on conflict do nothing`;
    await tx`insert into resource_competencies(resource_id,competency_id,rank) values(${id}::uuid,'inclusion-humility',1),(${id}::uuid,'getting-work-done',2) on conflict do nothing`;
   }
   for(const r of rows)for(const link of r.links)await tx`insert into resource_links(from_id,to_id,kind) values(${ids.get(r.slug)!}::uuid,${ids.get(link.to_slug)!}::uuid,${link.kind}) on conflict do nothing`;
  });
  for(const r of rows){
   const result=await reindexResource(db,ids.get(r.slug)!,async texts=>{
    const response=await fetch('https://api.openai.com/v1/embeddings',{method:'POST',headers:{authorization:`Bearer ${process.env.OPENAI_API_KEY}`,'content-type':'application/json'},body:JSON.stringify({model:process.env.EMBEDDING_MODEL||'text-embedding-3-small',input:texts}),signal:AbortSignal.timeout(90000)});
    if(!response.ok)throw Error(`Embedding failed: ${response.status}`);
    const data=await response.json() as {data:Array<{index:number;embedding:number[]}>};
    return data.data.sort((a,b)=>a.index-b.index).map(x=>x.embedding);
   });
   console.log(JSON.stringify({slug:r.slug,...result}));
  }
 }
}finally{await db.end();}
