import { createHash } from 'node:crypto';

export type ConsolidationGroup={archiveCanonical?:boolean;replacementSlug?:string;canonicalSlug:string;canonicalLegacyId:string;originalCanonicalBody:string;title:string;summary:string;legacyHref:string;kind:string;mode:string;mergedBodySha256:string;members:Array<{slug:string;legacyId:string;title:string;bodySha256:string}>};
export type ConsolidationResource={slug:string;legacy_id:string;legacy_href:string;title:string;body:string;kind:string;status:string};
export const bodyHash=(body:string)=>createHash('sha256').update(body).digest('hex');

/** All source fragments must match the reviewed snapshot before any record can be retired. */
export function consolidatedBody(group:ConsolidationGroup,byLegacy:Map<string,ConsolidationResource>):string {
  if(!['transcript','module','essay'].includes(group.mode)||group.members.length<2||group.members[0].legacyId!==group.canonicalLegacyId||group.members[0].slug!==group.canonicalSlug)throw new Error('Invalid consolidation identity.');
  const parts:string[]=[];let previousTitle:string|undefined;
  for(const member of group.members){
    let row=byLegacy.get(member.legacyId);
    // A deployment may have loaded the complete canonical reading before the archival transaction.
    if(row&&member.legacyId===group.canonicalLegacyId&&bodyHash(row.body)===group.mergedBodySha256)row={...row,title:member.title,body:group.originalCanonicalBody};
    if(!row||row.slug!==member.slug||row.legacy_href!==group.legacyHref||row.kind!==group.kind||row.title!==member.title||bodyHash(row.body)!==member.bodySha256)throw new Error(`Consolidation source changed: ${member.slug}. Review its current text before archiving.`);
    if(group.mode==='essay'&&row.title!==previousTitle){parts.push(row.title);previousTitle=row.title;}
    parts.push(row.body);
  }
  const body=parts.join(group.mode==='transcript'?' ':'\n\n');
  if(bodyHash(body)!==group.mergedBodySha256)throw new Error(`Consolidation order or wording changed: ${group.canonicalSlug}`);
  return body;
}

/** Preserve original fragment bodies for restoration; only the retained entry receives the complete reading. */
export function applyNoiseConsolidations<T extends ConsolidationResource>(rows:T[],groups:ConsolidationGroup[]):T[]{
  const byLegacy=new Map(rows.map(row=>[row.legacy_id,row]));const updates=new Map<string,T>();const seen=new Set<string>();
  for(const group of groups){
    for(const member of group.members){if(seen.has(member.legacyId))throw new Error('A fragment belongs to multiple consolidations.');seen.add(member.legacyId);}
    const canonical=byLegacy.get(group.canonicalLegacyId);
    const complete=canonical&&(!group.archiveCanonical||canonical.status==='archived')&&bodyHash(canonical.body)===group.mergedBodySha256&&group.members.slice(1).every(m=>byLegacy.get(m.legacyId)?.status==='archived');
    if(complete)continue;
    const body=consolidatedBody(group,byLegacy);
    for(const member of group.members){const row=byLegacy.get(member.legacyId)!;
      updates.set(member.legacyId,member.legacyId===group.canonicalLegacyId?{...row,title:group.title,summary:group.summary,body,...(group.archiveCanonical?{status:'archived'}:{})}:{...row,status:'archived'});
    }
  }
  return rows.map(row=>updates.get(row.legacy_id)??row);
}
