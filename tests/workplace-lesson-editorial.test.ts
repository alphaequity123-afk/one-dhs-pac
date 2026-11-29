import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {applyWorkplaceEditorial} from '../lib/kb/workplace-editorial';
import {applyWorkplaceLessonEditorial, workplaceLessonEditorialReview as review} from '../lib/kb/workplace-lesson-editorial';
const source=()=>applyWorkplaceEditorial(readFileSync(new URL('../data/kb/resources.before-workplace-review.jsonl',import.meta.url),'utf8').trim().split('\n').map(line=>JSON.parse(line)));
describe('reviewed voluntary lesson guidance',()=>{
 it('applies 21 exact revisions idempotently and leaves other resources unchanged',()=>{
  const before=source(),after=applyWorkplaceLessonEditorial(before),slugs=new Set(review.edits.map(e=>e.slug));
  expect(review.edits).toHaveLength(21);
  expect(applyWorkplaceLessonEditorial(after)).toEqual(after);
  expect(applyWorkplaceEditorial(after)).toEqual(after);
  expect(after.filter(r=>!slugs.has(r.slug))).toEqual(before.filter(r=>!slugs.has(r.slug)));
  for(const edit of review.edits){
   expect(edit.after.body).not.toContain('saved one-minute commitment');
   expect(edit.after.body.split('\n\nSources\n\n')[1]).toBe(edit.before.body.split('\n\nSources\n\n')[1]);
   const assessment=(s:string)=>s.split('\n\n').filter(p=>/^(Option |Correct response:|Feedback for|Response to this choice)/.test(p));
   expect(assessment(edit.after.body)).toEqual(assessment(edit.before.body));
  }
 });
 it('stops on later owner edits and missing sources',()=>{
  const rows=source();rows.find(r=>r.slug===review.edits[0].slug)!.body='Owner revision';
  expect(()=>applyWorkplaceLessonEditorial(rows)).toThrow('changed');
  expect(()=>applyWorkplaceLessonEditorial([])).toThrow('Missing');
 });
});
