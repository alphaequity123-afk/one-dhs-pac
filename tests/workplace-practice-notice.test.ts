import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {applyWorkplaceCommunicationSummaries} from '../lib/kb/workplace-communication-summaries';
import {applyWorkplaceEditorial} from '../lib/kb/workplace-editorial';
import {applyWorkplaceLessonEditorial} from '../lib/kb/workplace-lesson-editorial';
import {applyWorkplacePracticeNotice,workplacePracticeNoticeReview as review} from '../lib/kb/workplace-practice-notice';
const source=()=>applyWorkplaceLessonEditorial(applyWorkplaceEditorial(readFileSync(new URL('../data/kb/resources.before-workplace-review.jsonl',import.meta.url),'utf8').trim().split('\n').map(line=>JSON.parse(line))));
describe('shared optional practice guidance',()=>{
 it('consolidates all606 exact repeated guidance blocks without changing other prose',()=>{
  const before=applyWorkplaceCommunicationSummaries(source()),after=applyWorkplacePracticeNotice(before);expect(review.edits).toHaveLength(606);
  expect(applyWorkplacePracticeNotice(after)).toEqual(after);
  expect(applyWorkplaceCommunicationSummaries(after)).toEqual(after);
  const corrected=after.find(r=>r.slug===review.bodyExceptions[0].slug)!;
  expect(corrected.summary).toBe(review.bodyExceptions[0].after);
  expect(corrected.body).toContain(corrected.summary);
  expect(corrected.body).not.toContain(review.bodyExceptions[0].before);
  for(let i=0;i<before.length;i++){
   const a=before[i],b=after[i];
   expect({...b,body:a.body}).toEqual(a);
   const ordinary=(body:string)=>body.split('\n\n').filter(p=>!review.paragraphs.includes(p)&&p!==review.notice);
   const expected=ordinary(a.body).map(p=>review.bodyExceptions.find(e=>e.slug===a.slug&&e.before===p)?.after??p);
   expect(ordinary(b.body)).toEqual(expected);
   if(review.edits.some(e=>e.slug===a.slug))expect(b.body.split(review.notice)).toHaveLength(2);
  }
 });
 it('preserves owner edits by refusing drift and refuses missing lessons',()=>{
  const rows=source();rows.find(r=>r.slug===review.edits[0].slug)!.body+=' Owner change';
  expect(()=>applyWorkplacePracticeNotice(rows)).toThrow('source changed');
  expect(()=>applyWorkplacePracticeNotice([])).toThrow('Missing');
 });
});
