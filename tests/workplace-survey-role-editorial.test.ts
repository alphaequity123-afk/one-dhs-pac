import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {applyWorkplaceEditorial} from '../lib/kb/workplace-editorial';
import {applyWorkplaceLessonAudit} from '../lib/kb/workplace-lesson-audit';
import {applyWorkplaceSurveyRoleEditorial,normalizeReviewedSurveyRoleBodies,workplaceSurveyRoleReview as review} from '../lib/kb/workplace-survey-role-editorial';
const rows=()=>readFileSync(new URL('../data/kb/resources.before-workplace-review.jsonl',import.meta.url),'utf8').trim().split('\n').map(line=>JSON.parse(line));
const pipeline=(input:ReturnType<typeof rows>)=>applyWorkplaceSurveyRoleEditorial(applyWorkplaceLessonAudit(applyWorkplaceEditorial(normalizeReviewedSurveyRoleBodies(input))));
describe('survey reflection reporting role',()=>{
 it('corrects only three authored prompts and preserves the final pipeline on replay',()=>{
  const before=applyWorkplaceLessonAudit(applyWorkplaceEditorial(rows())),after=pipeline(rows()),edit=review.edits[0];
  expect(pipeline(after)).toEqual(after);
  const changed=after.find(r=>r.slug===edit.slug)!;
  expect(changed.body.split(edit.paragraphAfter)).toHaveLength(4);expect(changed.body).not.toContain(edit.paragraphBefore);
  expect(changed.body).toContain('Elin tells Dara, expressly a supervisor');
  expect(changed.body.replaceAll(edit.paragraphAfter,edit.paragraphBefore)).toBe(edit.before);
  expect(after.filter(r=>r.slug!==edit.slug)).toEqual(before.filter(r=>r.slug!==edit.slug));
 });
 it('refuses later owner edits rather than normalizing them away',()=>{
  const changed=pipeline(rows());changed.find(r=>r.slug===review.edits[0].slug)!.body+=' Later owner revision';
  expect(normalizeReviewedSurveyRoleBodies(changed).find(r=>r.slug===review.edits[0].slug)!.body).toContain('Later owner revision');
  expect(()=>pipeline(changed)).toThrow();
 });
});

