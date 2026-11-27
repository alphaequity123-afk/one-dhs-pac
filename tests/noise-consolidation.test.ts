import { describe,it,expect } from 'vitest';
import { applyNoiseConsolidations,bodyHash,consolidatedBody,type ConsolidationGroup } from '../lib/kb/noise-consolidation';
import { consolidatedSlug } from '../lib/kb/consolidated-slugs';
import policy from '../data/editorial/noise-consolidations.json';
import protectedRecordings from '../data/editorial/protected-recorded-resources.json';
const a={slug:'first',legacy_id:'source-1',legacy_href:'/course',kind:'public_media_transcript',title:'Discussion',body:'Ask what the person',status:'published'};
const b={...a,slug:'second',legacy_id:'source-2',body:'needs before choosing a response.'};
const group:ConsolidationGroup={canonicalSlug:a.slug,canonicalLegacyId:a.legacy_id,originalCanonicalBody:a.body,title:a.title,summary:'Choose a response informed by the person.',legacyHref:a.legacy_href,kind:a.kind,mode:'transcript',mergedBodySha256:bodyHash(a.body+' '+b.body),members:[a,b].map(r=>({slug:r.slug,legacyId:r.legacy_id,title:r.title,bodySha256:bodyHash(r.body)}))};
describe('approved noise consolidation',()=>{
  it('archives all superseded course identities while retaining the complete source and original fragments',()=>{
    const retired={...group,archiveCanonical:true,replacementSlug:'workplace-water-reflection'};
    const result=applyNoiseConsolidations([a,b],[retired]);
    expect(result.every(r=>r.status==='archived')).toBe(true);
    expect(result[0].body).toBe(a.body+' '+b.body);expect(result[1].body).toBe(b.body);
    expect(applyNoiseConsolidations(result,[retired])).toEqual(result);
  });
  it('preserves exact wording and order while retiring only the surplus identity',()=>{
    const other={...a,slug:'unrelated',legacy_id:'other',body:'Useful short checklist.'};
    const result=applyNoiseConsolidations([a,b,other],[group]);
    expect(result[0].body).toBe('Ask what the person needs before choosing a response.');
    expect(result[0].status).toBe('published');expect(result[1]).toEqual({...b,status:'archived'});expect(result[2]).toBe(other);expect(a.body).toBe('Ask what the person');
  });
  it('fails closed on changed, missing or reordered fragments',()=>{
    expect(()=>applyNoiseConsolidations([a,{...b,body:'A changed statement.'}],[group])).toThrow('source changed');
    expect(()=>applyNoiseConsolidations([a],[group])).toThrow('source changed');
    expect(()=>applyNoiseConsolidations([a,b],[{...group,members:[...group.members].reverse()}])).toThrow('identity');
    expect(()=>applyNoiseConsolidations([a,b],[group,group])).toThrow('multiple');
  });
  it('supports idempotence and a canonical reading loaded before archival',()=>{
    const result=applyNoiseConsolidations([a,b],[group]);expect(applyNoiseConsolidations(result,[group])).toEqual(result);
    expect(consolidatedBody(group,new Map([[a.legacy_id,result[0]],[b.legacy_id,b]]))).toBe(result[0].body);
  });
  it('keeps the reviewed archival scope and every protected transcript source binding',()=>{
    expect(policy.groups.filter(g=>'archiveCanonical' in g && g.archiveCanonical)).toHaveLength(7);expect(policy.groups).toHaveLength(13);expect(policy.groups.reduce((n,g)=>n+g.members.length-1,0)).toBe(191);
    const members=policy.groups.flatMap(g=>g.members);expect(new Set(members.map(m=>m.legacyId)).size).toBe(204);
    const protectedMembers=members.filter(m=>protectedRecordings.entries.some(b=>b.legacyId===m.legacyId));expect(protectedMembers).toHaveLength(61);
    for(const member of protectedMembers)expect(member.bodySha256).toBe(protectedRecordings.entries.find(b=>b.legacyId===member.legacyId)!.bodySha256);
    for(const g of policy.groups){const replacement='replacementSlug' in g?g.replacementSlug:undefined;expect(consolidatedSlug(g.canonicalSlug)).toBe(replacement);for(const m of g.members.slice(1))expect(consolidatedSlug(m.slug)).toBe(replacement||g.canonicalSlug);}
    expect(consolidatedSlug('unrelated-job-aid')).toBeUndefined();
  });
});
