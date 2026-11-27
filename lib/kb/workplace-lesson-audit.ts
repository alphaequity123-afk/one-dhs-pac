import {applyWorkplaceSurveyRoleEditorial,normalizeReviewedSurveyRoleBodies} from './workplace-survey-role-editorial.ts';
import {applyWorkplaceFollowupEditorial,normalizeReviewedFollowupBodies} from './workplace-followup-editorial.ts';
import {applyWorkplaceLessonEditorial} from './workplace-lesson-editorial.ts';
import {applyWorkplaceCommunicationSummaries} from './workplace-communication-summaries.ts';
import {applyWorkplacePracticeNotice} from './workplace-practice-notice.ts';
export function applyWorkplaceLessonAudit<T extends {slug:string;title:string;summary:string;body:string;kind?:string}>(rows:T[]):T[]{
 return applyWorkplaceSurveyRoleEditorial(applyWorkplaceFollowupEditorial(applyWorkplacePracticeNotice(applyWorkplaceCommunicationSummaries(applyWorkplaceLessonEditorial(normalizeReviewedFollowupBodies(normalizeReviewedSurveyRoleBodies(rows)))))));
}
