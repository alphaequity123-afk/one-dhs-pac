import {describe, it, expect} from 'vitest';
import {calendar,emptyRecord,restore,packet} from '../lib/guided/output';
import {tasks} from '../lib/guided/catalog';
import {templates} from '../lib/guided/templates';
describe('saved work and calendars',()=>{
 for(const task of Object.keys(tasks)){
  it('keeps notes only in the work and in the intended export for '+task,()=>{
    const row=emptyRecord(task,'review',true);
    const ids=templates[task].fields.map(f=>f.id);
    row.plan={authority:'team lead',barrier:'private barrier'};
    row.follow={date:'2026-12-31',owner:'reviewer',measure:'test note'};
    row.fields={[ids[0]]:'test note',bad:'ignored'};row.revision='my edit';
    const loaded=restore(JSON.stringify(row),task,ids);
    expect(loaded).toMatchObject({stage:'review',leader:true,plan:row.plan,follow:row.follow,fields:{[ids[0]]:'test note'},revision:row.revision});
    expect(Object.keys(loaded.fields)).toEqual([ids[0]]);
    expect(packet(loaded,loaded.revision!)).toContain('my edit');
    const ics=calendar(row.follow.date,task,'https://one-dsd-essentials-review-production.up.railway.app');
    expect(ics).not.toMatch(/reviewer|private barrier|team lead|test note|my edit|ATTENDEE|ORGANIZER/);
    expect(ics.replace(/\r\n /g,'')).toContain('/pathways/'+task+'/review');
    expect(ics).toContain('DTEND;VALUE=DATE:20270101');
    expect(ics.split('\r\n').every(line=>line.length<=75)).toBe(true);
    expect(()=>restore(JSON.stringify(row),'other',ids)).toThrow();
    expect(()=>restore(JSON.stringify({...row,stage:'bad'}),task,ids)).toThrow();
  })
 }
 it('checks the day and rejects unknown tasks',()=>{
    expect(()=>calendar('2026-02-29','meeting','https://example.test')).toThrow();
    expect(()=>calendar('2026-12-07','constructor','https://example.test')).toThrow();
    expect(calendar('2028-02-29','meeting','https://example.test')).toContain('DTEND;VALUE=DATE:20280301');
 })
})

import { cases, noticePracticeTips } from "../lib/guided/cases";
describe("Notice practice feedback", () => {
  it("highlights a mailing deadline that could be misunderstood", () => {
    const tips = noticePracticeTips("Sign the renewal form and mail it by May 10 in the return envelope. Call the number above if you need help.");
    expect(tips).toEqual([expect.stringContaining("arrive by May 10")]);
  });
  it("offers concrete prompts for a vague response", () => {
    expect(noticePracticeTips("Send your paperwork.")).toHaveLength(4);
  });
  it("leaves blank work and the complete sample free of warnings", () => {
    expect(noticePracticeTips("")).toEqual([]);
    expect(noticePracticeTips(cases.notice.compare)).toEqual([]);
  });
});
