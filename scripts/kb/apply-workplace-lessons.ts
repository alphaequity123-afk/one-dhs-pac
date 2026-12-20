import survey from '../../data/editorial/workplace-survey-role-revisions.json' with {type:'json'};
import followup from '../../data/editorial/workplace-followup-editorial-revisions.json' with {type:'json'};
/** Exact reviewed lesson corrections. Preview by default; originals retained before any update. */
import postgres from 'postgres';
import {applyWorkplaceLessonAudit} from '../../lib/kb/workplace-lesson-audit.ts';
import lesson from '../../data/editorial/workplace-lesson-editorial-revisions.json' with {type:'json'};
import notice from '../../data/editorial/workplace-practice-notice-revisions.json' with {type:'json'};
import communication from '../../data/editorial/workplace-communication-summary-revisions.json' with {type:'json'};
import {reindexResource,refreshPassageText,type Embedder} from '../../lib/kb/reindex.ts';
const url=process.env.DATABASE_URL;if(!url)throw Error('DATABASE_URL required');
const db=postgres(url,{max:4,prepare:false,onnotice:()=>{},ssl:/localhost|127\.0\.0\.1|host=\/tmp|\.railway\.internal|sslmode=disable/.test(url)?false:'require'});
type Row={id:string;slug:string;kind:string;title:string;summary:string;body:string;status:string;parent_id:string|null};
const slugs=[...new Set([...lesson.edits,...notice.edits,...communication.edits,...followup.edits,...survey.edits].map(e=>e.slug))];
const changed=(a:Row,b:Row)=>a.title!==b.title||a.summary!==b.summary||a.body!==b.body;
const embed:Embedder=async texts=>{
 const key=process.env.OPENAI_API_KEY;if(!key)throw Error('Embedding key required');
 for(let attempt=0;attempt<5;attempt++){
 const response=await fetch('https://api.openai.com/v1/embeddings',{method:'POST',headers:{authorization:`Bearer ${key}`,'content-type':'application/json'},body:JSON.stringify({model:process.env.EMBEDDING_MODEL||'text-embedding-3-small',input:texts}),signal:AbortSignal.timeout(90000)});
 if(response.ok){const d=await response.json() as {data:Array<{index:number;embedding:number[]}>};const rows=d.data.sort((a,b)=>a.index-b.index);if(rows.length!==texts.length||rows.some((r,i)=>r.index!==i||r.embedding.length!==1536||r.embedding.some(n=>!Number.isFinite(n))))throw Error('Invalid embedding result');return rows.map(r=>r.embedding);}
 if(attempt===4||(response.status!==429&&response.status<500))throw Error(`Embedding request failed (${response.status}); retry this script to finish indexing.`);
 await new Promise(r=>setTimeout(r,2000*(attempt+1)));
 }throw Error('Embedding retry failed');
};
try{
 const before=await db<Row[]>`select id,slug,kind,title,summary,body,status,parent_id from resources where slug=any(${slugs})`;
 const planned=applyWorkplaceLessonAudit(before),bySlug=new Map(before.map(r=>[r.slug,r]));
 if(before.length!==slugs.length||before.some(r=>r.status!=='published'))throw Error('Reviewed lesson publication changed; no updates applied.');
 const updates=planned.filter(r=>changed(bySlug.get(r.slug)!,r));
 console.log(JSON.stringify({mode:process.argv.includes('--apply')?'apply':'preview',reviewed:before.length,changed:updates.length}));
 if(process.argv.includes('--apply')){
 if(!process.env.OPENAI_API_KEY)throw Error('Embedding key required before applying');
 await db.begin(async tx=>{
  await tx`set local lock_timeout='5s'`;
  const locked=await tx<Row[]>`select id,slug,kind,title,summary,body,status,parent_id from resources where slug=any(${slugs}) for update`;
  if(locked.length!==before.length||locked.some(r=>{const old=bySlug.get(r.slug);return !old||changed(old,r)||old.status!==r.status||old.kind!==r.kind||old.parent_id!==r.parent_id;}))throw Error('Owner content changed; retry after review.');
  for(const r of updates){const old=bySlug.get(r.slug)!;
   await tx`insert into resource_revisions(resource_id,title,summary,body,changed_by,note) values(${r.id},${old.title},${old.summary},${old.body},'Program owner via authorized resource audit','Original lesson retained before reviewed clarity and repeated-guidance corrections.')`;
   await tx`update resources set title=${r.title},summary=${r.summary},body=${r.body},updated_at=now() where id=${r.id}`;
   await tx`insert into resource_events(resource_id,action,actor,note) values(${r.id},'edited','Program owner via authorized resource audit','Exact reviewed lesson corrections; sources and assessment content retained.')`;
   // Commit current keyword passages with the reading; only unchanged vectors survive.
   await refreshPassageText(tx,r.id);
  }
 });
 const queue=[...planned];let done=0,embedded=0;
 await Promise.all(Array.from({length:3},async()=>{for(let row=queue.shift();row;row=queue.shift()){const result=await reindexResource(db,row.id,embed,{allowEmbeddingRetry:true});embedded+=result.embedded;if(++done%50===0)console.log(JSON.stringify({indexed:done,total:planned.length}));}}));
 const [missing]=await db`select count(*)::int as count from passages where resource_id=any(${planned.map(r=>r.id)}::uuid[]) and embedding is null`;
 if(missing.count)throw Error(`${missing.count} passage embeddings remain pending; rerun to finish indexing.`);
 console.log(JSON.stringify({applied:true,changed:updates.length,indexed:done,embedded,missingEmbeddings:missing.count}));
 }
}finally{await db.end();}
