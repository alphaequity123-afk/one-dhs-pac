/** Owner-approved, evidence-checked consolidation. Defaults to a read-only plan; --apply commits after embeddings are ready. */
import postgres from 'postgres';
import { readFileSync } from 'node:fs';
import { bodyHash, consolidatedBody, type ConsolidationGroup, type ConsolidationResource } from '../../lib/kb/noise-consolidation.ts';
import { chunkResource } from '../../lib/kb/chunk.ts';

const policy=JSON.parse(readFileSync(new URL('../../data/editorial/noise-consolidations.json',import.meta.url),'utf8')) as {groups:ConsolidationGroup[]};
const url=process.env.DATABASE_URL;if(!url)throw new Error('DATABASE_URL is required.');
const db=postgres(url,{max:1,prepare:false,onnotice:()=>{},ssl:/localhost|127\.0\.0\.1|host=\/tmp|\.railway\.internal|sslmode=disable/.test(url)?false:'require'});
type Row=ConsolidationResource&{id:string;summary:string;parent_id:string|null};
const legacyIds=policy.groups.flatMap(g=>g.members.map(m=>m.legacyId));
try {
  const rows=await db<Row[]>`select id,slug,legacy_id,legacy_href,title,summary,body,kind,status,parent_id from resources where legacy_id=any(${legacyIds}::text[])`;
  if(rows.length!==legacyIds.length)throw new Error('The reviewed resource set is incomplete.');
  const byLegacy=new Map(rows.map(r=>[r.legacy_id,r]));
  const alreadyApplied=policy.groups.every(g=>(!g.archiveCanonical||byLegacy.get(g.canonicalLegacyId)!.status==='archived')&&bodyHash(byLegacy.get(g.canonicalLegacyId)!.body)===g.mergedBodySha256&&g.members.slice(1).every(m=>byLegacy.get(m.legacyId)?.status==='archived'));
  if(alreadyApplied){console.log(JSON.stringify({alreadyApplied:true,canonicalResources:policy.groups.filter(g=>!g.archiveCanonical).length,archivedRecords:legacyIds.length-policy.groups.filter(g=>!g.archiveCanonical).length}));}
  else {
    const plans=policy.groups.map(g=>{const canonical=byLegacy.get(g.canonicalLegacyId)!;const body=consolidatedBody(g,byLegacy);
      if(g.members.some(m=>byLegacy.get(m.legacyId)?.status!=='published'||byLegacy.get(m.legacyId)?.parent_id))throw new Error('A reviewed resource changed publication or parent status.');
      return {group:g,canonical,body,members:g.members.map(m=>byLegacy.get(m.legacyId)!),passages:g.archiveCanonical?[]:chunkResource({title:g.title,body:[g.summary,body].filter(Boolean).join('\n\n')})};});
    for(const slug of new Set(policy.groups.map(g=>g.replacementSlug).filter(Boolean))){const [replacement]=await db`select r.id from resources r where r.slug=${slug!} and r.status='published' and exists(select 1 from passages p where p.resource_id=r.id and p.embedding is not null)`;if(!replacement)throw new Error('The published, indexed replacement must be ready before archival.');}
    const archivedIds=plans.flatMap(p=>p.members.slice(p.group.archiveCanonical?0:1).map(r=>r.id));
    const [children]=await db<Array<{count:number}>>`select count(*)::int as count from resources where parent_id=any(${archivedIds}::uuid[]) and status='published'`;
    if(children.count)throw new Error('An archival candidate has published children; review before proceeding.');
    const summary={canonicalResources:plans.filter(p=>!p.group.archiveCanonical).length,archivedCompleteSources:plans.filter(p=>p.group.archiveCanonical).length,archivedRecords:archivedIds.length,preservedSourceFragments:rows.length,completePassages:plans.reduce((n,p)=>n+p.passages.length,0)};
    if(!process.argv.includes('--apply'))console.log(JSON.stringify({dryRun:true,...summary}));
    else {
      const key=process.env.OPENAI_API_KEY;if(!key)throw new Error('Embeddings must be ready before archiving; OPENAI_API_KEY is required.');
      const all=plans.flatMap(p=>p.passages);const vectors:number[][]=[];
      for(let offset=0;offset<all.length;offset+=64){const batch=all.slice(offset,offset+64);let response:Response|undefined;
        for(let attempt=0;attempt<4;attempt++){
          response=await fetch('https://api.openai.com/v1/embeddings',{method:'POST',headers:{authorization:`Bearer ${key}`,'content-type':'application/json'},body:JSON.stringify({model:process.env.EMBEDDING_MODEL||'text-embedding-3-small',input:batch.map(p=>`${p.heading}\n${p.content}`)}),signal:AbortSignal.timeout(90000)});
          if(response.ok)break;const status=response.status;await response.body?.cancel();if(attempt===3||status!==429&&status<500)throw new Error(`Embedding preparation failed (${status}); no archival was applied.`);await new Promise(resolve=>setTimeout(resolve,2000*(attempt+1)));
        }
        const data=await response!.json() as {data:Array<{index:number;embedding:number[]}>};const sorted=data.data?.sort((a,b)=>a.index-b.index);
        if(!sorted||sorted.length!==batch.length||sorted.some((item,i)=>item.index!==i||item.embedding.length!==1536||item.embedding.some(n=>!Number.isFinite(n))))throw new Error('Invalid prepared embeddings; no archival was applied.');
        vectors.push(...sorted.map(x=>x.embedding));
      }
      await db.begin(async tx=>{
        await tx`set local lock_timeout='5s'`;await tx`set local statement_timeout='60s'`;
        const locked=await tx<Row[]>`select id,slug,legacy_id,legacy_href,title,summary,body,kind,status,parent_id from resources where legacy_id=any(${legacyIds}::text[]) for update`;
        if(locked.length!==rows.length||locked.some(r=>{const old=byLegacy.get(r.legacy_id);return !old||r.body!==old.body||r.title!==old.title||r.summary!==old.summary||r.status!==old.status||r.parent_id!==old.parent_id;}))throw new Error('A resource changed while embeddings were prepared. No archival was applied.');
        await tx`insert into resource_revisions ${tx(locked.map(r=>({resource_id:r.id,title:r.title,summary:r.summary,body:r.body,changed_by:'Program owner via authorized implementation',note:'Snapshot before owner-approved noise consolidation and archival.'})),'resource_id','title','summary','body','changed_by','note')}`;
        let vectorIndex=0;
        for(const plan of plans){const id=plan.canonical.id;const ids=plan.members.map(r=>r.id);
          await tx`update resources set title=${plan.group.title},summary=${plan.group.summary},body=${plan.body},updated_at=now() where id=${id}`;
          await tx`insert into resource_events(resource_id,action,actor,note) values(${id},'edited','Program owner via authorized implementation','Consolidated complete source fragments in their original order; recordings and unique wording preserved.')`;
          await tx`delete from passages where resource_id=${id}`;
          for(const p of plan.passages)await tx`insert into passages(resource_id,ordinal,heading,content,content_hash,token_estimate,embedding) values(${id},${p.ordinal},${p.heading},${p.content},${p.contentHash},${p.tokenEstimate},${JSON.stringify(vectors[vectorIndex++])}::vector)`;
          await tx`insert into resource_links(from_id,to_id,kind) select ${id}::uuid,to_id,kind from resource_links where from_id=any(${ids}::uuid[]) and not(to_id=any(${ids}::uuid[])) on conflict do nothing`;
          await tx`insert into resource_links(from_id,to_id,kind) select from_id,${id}::uuid,kind from resource_links where to_id=any(${ids}::uuid[]) and not(from_id=any(${ids}::uuid[])) on conflict do nothing`;
          await tx`insert into resource_job_families(resource_id,job_family_id) select ${id}::uuid,job_family_id from resource_job_families where resource_id=any(${ids}::uuid[]) on conflict do nothing`;
          await tx`insert into resource_competencies(resource_id,competency_id) select ${id}::uuid,competency_id from resource_competencies where resource_id=any(${ids}::uuid[]) on conflict do nothing`;
          await tx`insert into resource_areas(resource_id,area_id) select ${id}::uuid,area_id from resource_areas where resource_id=any(${ids}::uuid[]) on conflict do nothing`;
          for(const row of plan.members.slice(plan.group.archiveCanonical?0:1)){
            await tx`update resources set status='archived',archived_at=now(),updated_at=now() where id=${row.id}`;
            await tx`insert into resource_events(resource_id,action,actor,note) values(${row.id},'archived','Program owner via authorized implementation',${`${plan.group.archiveCanonical?'Archived superseded course packaging; complete source retained. Replacement':'Archived surplus transcript fragment; original text retained. Complete transcript'}: /r/${plan.group.replacementSlug||plan.group.canonicalSlug}.`})`;
          }
        }
        await tx`insert into quality_decisions(action,actor,note,evidence) values('noise_archival_applied','Program owner via authorized implementation','Owner authorized judgment-based archival. Complete canonical readings and embeddings prepared before archival; original records and revisions retained.',${tx.json(summary)})`;
      });
      console.log(JSON.stringify({applied:true,...summary,embeddedPassages:vectors.length}));
    }
  }
} finally {await db.end();}
