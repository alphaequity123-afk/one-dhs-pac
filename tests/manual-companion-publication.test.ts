import {describe,it,expect} from 'vitest';
import {manualCompanionResources,manualCompanionMetadata,assertManualCompanionReplay} from '../lib/kb/manual-companion-resources';
import {manualPages,reviewedManualPages,manualBody} from '../lib/manual-companion/content';
import {validateWorkplaceMetadata} from '../scripts/kb/workplace-metadata';
describe('reviewed manual companion publication',()=>{
 it('publishes reviewed pages only, with complete current body and official source',()=>{
  const rows=manualCompanionResources();expect(rows).toHaveLength(9);
  expect(new Set(rows.map(r=>r.slug)).size).toBe(9);
  for(const [index,row] of rows.entries()){
   expect(row.links.length).toBeGreaterThan(0);for(const link of row.links)expect(rows.some(other=>other.slug===link.to_slug&&other.slug!==row.slug)).toBe(true);
   expect(row.body).toBe(manualBody(reviewedManualPages[index]));
   expect(row.source_url).toBe(reviewedManualPages[index].sourceUrl);
   expect(row.outcome_area_id).toBe('disability-inclusion');expect(row.kind).toBe('job_aid');expect(row.body).toContain('## Sources');
  }
  for(const p of manualPages.filter(p=>p.status!=='reviewed'))expect(rows.some(r=>r.legacy_id===`manual-companion:${p.id}`)).toBe(false);
 });
 it('preserves controlled full-topic metadata and explicit DSD provenance',()=>{
  const rows=validateWorkplaceMetadata(manualCompanionMetadata());
  expect(rows).toHaveLength(9);
  for(const r of rows){expect(r.home).toBe('equity-practice');expect(r.origin).toBe('dsd');expect(r.topics).toHaveLength(2);expect(r.audience).toContain('policy-program');expect(r.audience).toContain('eligibility-public');}
 });
 it('allows identical replays but protects owner changes and publication state',()=>{
  const row=manualCompanionResources()[0];
  expect(()=>assertManualCompanionReplay(undefined,row)).not.toThrow();
  expect(()=>assertManualCompanionReplay({...row},row)).not.toThrow();
  for(const change of [{body:row.body+' Owner note'},{status:'archived'},{source_url:'https://example.org/changed'},{title:'Owner title'}])expect(()=>assertManualCompanionReplay({...row,...change},row)).toThrow(/Review existing owner content/);
 });
});
