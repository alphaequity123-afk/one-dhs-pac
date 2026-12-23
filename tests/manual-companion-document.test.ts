import {describe,it,expect} from 'vitest';
import {manualDocument} from '../lib/manual-companion/document';
import {manualBody,reviewedManualPages,manualCatalog} from '../lib/manual-companion/content';
describe('manual companion publication',()=>{
 it('provides nine sourced job aids and keeps queued topics out of downloads',()=>{
  expect(reviewedManualPages).toHaveLength(9);
  for(const p of reviewedManualPages){const doc=manualDocument(p.id)!;expect(doc.sources?.[0].href).toBe(p.sourceUrl);expect(manualBody(p)).toContain(p.sourceUrl);expect(doc.sections.some(s=>s.heading==='Equity and access questions')).toBe(true);}
  expect(manualDocument('appeals')).toBeNull();expect(manualDocument('../cm')).toBeNull();
 });
 it('does not preload unverified limits or present draft equity ratings as confirmed findings',()=>{
  expect(manualCatalog.limits).toEqual([]);
  for(const p of reviewedManualPages)for(const rating of Object.values(p.equity??{}))expect(rating[0]).toBe('Needs review');
  expect(manualCatalog).not.toHaveProperty('checkedOn');
 });
});
