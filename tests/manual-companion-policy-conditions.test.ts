import { describe, expect, it } from 'vitest';
import catalog from '../data/manual-companion/catalog.json';
describe('manual companion person-centered policy conditions',()=>{
 it('keeps the representative-signature exception in the explanation, action and answer',()=>{
  const page=catalog.pages.find(p=>p.id==='sp')!;
  for(const text of [page.plain,page.steps?.[5],page.check?.[2][1]]) {
   expect(text).toMatch(/representative.*signs on.*behalf/i);
   expect(text).toMatch(/signature.*not required|not required.*signature/i);
  }
 });
 it('limits the sharing reminder to supports identified by the person',()=>{
  const page=catalog.pages.find(p=>p.id==='move')!;
  expect(page.mistakes?.[1]).toContain('supports the person has identified');
  expect(page.steps?.[2]).toContain('supports they identify');
 });
});
