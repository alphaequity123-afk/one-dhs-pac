import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {applyWorkplaceEditorial} from '../lib/kb/workplace-editorial';
import {applyWorkplaceLessonEditorial} from '../lib/kb/workplace-lesson-editorial';
import {applyWorkplaceCommunicationSummaries} from '../lib/kb/workplace-communication-summaries';
import {applyWorkplacePracticeNotice} from '../lib/kb/workplace-practice-notice';
import {applyWorkplaceFollowupEditorial,normalizeReviewedFollowupBodies,workplaceFollowupEditorialReview as review} from '../lib/kb/workplace-followup-editorial';
const raw=()=>readFileSync(new URL('../data/kb/resources.before-workplace-review.jsonl',import.meta.url),'utf8').trim().split('\n').map(line=>JSON.parse(line));
const prior=(rows:ReturnType<typeof raw>)=>applyWorkplacePracticeNotice(applyWorkplaceCommunicationSummaries(applyWorkplaceLessonEditorial(applyWorkplaceEditorial(rows))));
const pipeline=(rows:ReturnType<typeof raw>)=>applyWorkplaceFollowupEditorial(prior(normalizeReviewedFollowupBodies(rows)));
describe('narrow authored practice wording',()=>{
 it('replays the complete guarded pipeline and preserves everything outside reviewed paragraphs',()=>{
  const before=prior(raw()),after=pipeline(raw());expect(review.edits).toHaveLength(58);expect(pipeline(after)).toEqual(after);
  for(const row of before){
   const updated=after.find(r=>r.slug===row.slug)!;const edit=review.edits.find(e=>e.slug===row.slug);
   if(!edit){expect(updated).toEqual(row);continue;}
   const expected=row.body.split('\n\n').map((p:string,i:number)=>edit.changes.find(c=>c.paragraph_index===i)?.after??p).join('\n\n');
   expect(updated.body).toBe(expected);expect({...updated,body:row.body}).toEqual(row);
   expect(updated.body.split('\n\nSources\n\n')[1]).toBe(row.body.split('\n\nSources\n\n')[1]);
   expect(edit.changes.every(c=>!/[“”"]/.test(c.before))).toBe(true);
  }
  const ids=new Set(JSON.parse(readFileSync(new URL('../data/editorial/protected-recorded-resources.json',import.meta.url),'utf8')).entries.map((e:{legacyId:string})=>e.legacyId));
  expect(after.filter(r=>ids.has(r.legacy_id))).toEqual(before.filter(r=>ids.has(r.legacy_id)));
  expect(after.find(r=>r.slug==='stay-and-exit-interviews--how-you-ask-and-who-asks')!.body).toContain('Explain who may see the notes and any limits on privacy');
 });
 it('does not normalize or overwrite unrecognized owner changes',()=>{
  const rows=pipeline(raw());rows.find(r=>r.slug===review.edits[0].slug)!.body+=' New owner wording';
  expect(normalizeReviewedFollowupBodies(rows).find(r=>r.slug===review.edits[0].slug)!.body).toContain('New owner wording');
  expect(()=>pipeline(rows)).toThrow();expect(()=>applyWorkplaceFollowupEditorial([])).toThrow('Missing');
 });
});

