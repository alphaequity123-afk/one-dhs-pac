"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { currentOwner } from "@/lib/auth";
import { sql } from "@/lib/db";
import { validDecision } from "@/lib/quality/model";
import { runQualityChecks } from "@/lib/quality/service";
import { parseEvaluation } from "@/lib/quality/evaluation-import";
import { itemPage, stepDate } from "@/lib/quality/editorial-steps";
import { chicagoToday } from "@/lib/communities/calendar-grid";

async function owner() {const actor=await currentOwner();if(!actor)redirect('/manage/login');return actor;}
function refresh(message:string):never {revalidatePath('/manage/quality');redirect(`/manage/quality?message=${encodeURIComponent(message)}`);}
export async function runChecks() {
  await owner();let message='';
  try {const result=await runQualityChecks('owner',true);message=result.ran?'Quality checks completed. Review the evidence below.':result.reason??'A check is already running.';}
  catch {message='The check did not complete. Your resources were not changed. Review the run history and try again.';}
  refresh(message);
}
export async function setAutomation(form:FormData) {
  const actor=await owner();const enabled=form.get('enabled')==='true';const db=sql();
  await db.begin(async tx=>{await tx`update quality_settings set enabled=${enabled},updated_by=${actor},updated_at=now(),next_run_at=case when ${enabled} then now() else next_run_at end where id=true`;
    await tx`insert into quality_decisions(action,actor,note) values(${enabled?'checks_resumed':'checks_paused'},${actor},${enabled?'Automatic quality checks enabled.':'Future automatic quality checks paused; an already running inspection may finish.'})`;});
  refresh(enabled?'Automatic checks are enabled.':'Future checks are paused. An inspection already running may finish.');
}
export async function decideFinding(form:FormData) {
  const actor=await owner();const id=String(form.get('id')??'');const state=String(form.get('state')??'');const note=String(form.get('note')??'').trim();const expected=String(form.get('evidenceHash')??'');
  if(!/^[a-f0-9-]{36}$/.test(id)||!validDecision(state,note))refresh('Choose a decision and add a note of at least 12 characters explaining the evidence.');
  const db=sql();const changed=await db.begin(async tx=>{
    const [row]=await tx`select evidence,evidence_hash from quality_findings where id=${id} for update`;
    if(!row || row.evidence_hash!==expected)return false;
    await tx`update quality_findings set state=${state},decided_at=now(),decided_by=${actor},decision_note=${note} where id=${id}`;
    await tx`insert into quality_decisions(finding_id,action,actor,note,evidence) values(${id},${state},${actor},${note},${db.json(row.evidence)})`;
    return true;
  });
  refresh(changed?(state==='accepted'?'Accepted for work. No content or publication status has been changed.':'Decision recorded with its evidence.'): 'The evidence changed while you were reviewing it. Refresh and review the latest finding.');
}
export async function recordOwnerReview(form:FormData) {
  const actor=await owner();const scope=String(form.get('scope')??'');const note=String(form.get('note')??'').trim();
  if(!['dsd','dhs','both'].includes(scope)||note.length<30||note.length>3000)refresh('Describe the completed review, its scope, findings and follow-up in at least 30 characters.');
  await sql()`insert into quality_owner_reviews(scope,actor,note) values(${scope},${actor},${note})`;
  refresh('Your completed review was recorded. The next quarterly review is due in three months.');
}
export async function reviewEvaluation(form:FormData) {
  const actor=await owner();const id=String(form.get('id')??'');const state=String(form.get('state')??'');const note=String(form.get('note')??'').trim();
  if(!/^[a-f0-9-]{36}$/.test(id)||!['approved','rejected'].includes(state)||note.length<30||note.length>3000)refresh('Choose a decision and explain your factual, equity, accessibility and usability review.');
  const db=sql();await db.begin(async tx=>{
    const [row]=await tx`update quality_evaluations set review_state=${state},reviewed_by=${actor},review_note=${note},reviewed_at=now() where id=${id} and review_state='pending' returning id,summary`;
    if(row)await tx`insert into quality_decisions(action,actor,note,evidence) values(${`evaluation_${state}`},${actor},${note},${db.json({evaluationId:id,summary:row.summary})})`;
  });
  refresh('Evaluation decision recorded. Candidate code is not deployed by this action.');
}
export async function importEvaluation(form:FormData) {
  const actor=await owner();const file=form.get('report');let message='';
  try {
    if(!(file instanceof File)||file.size>900000||file.size<2)throw new Error('Choose a complete evaluation JSON file smaller than 900 KB.');
    const report=parseEvaluation(JSON.parse(await file.text()));const db=sql();
    await db.begin(async tx=>{
      const [row]=await tx`insert into quality_evaluations(baseline,candidate,suite_version,synthetic_only,summary,results) values(${report.baseline},${report.candidate},${report.suiteVersion},true,${db.json(report.summary)},${db.json(report.results)}) returning id`;
      await tx`insert into quality_decisions(action,actor,note,evidence) values('evaluation_imported',${actor},'Imported the fixed synthetic benchmark; recalculated comparisons rather than trusting supplied scores.',${db.json({evaluationId:row.id})})`;
    });
    message='Synthetic evaluation imported. Review the actual answers before deciding whether the evidence supports a release.';
  }catch(error){message=error instanceof Error&&error.message.length<200?error.message:'The report did not match the complete synthetic benchmark. No evaluation was imported.';}
  refresh(message);
}

// Review and approval are two separate steps, each with its own date (lib/quality/editorial-steps.ts). Neither one changes
// or blocks publication, and neither stores who did it.
const RECORD_ID=/^[a-f0-9-]{36}$/;
async function saveStep(write:()=>Promise<ArrayLike<unknown>>,saved:string,unchanged:string):Promise<string> {
  try {return (await write()).length?saved:unchanged;}
  catch(error){console.error('editorial step not saved:',error instanceof Error?error.message:error);return 'The date was not saved because the record could not be reached. If this section says it is not set up yet, it needs the next database update first.';}
}
export async function askForReview(form:FormData) {
  await owner();const title=String(form.get('title')??'').trim().replace(/\s+/g,' ');const address=String(form.get('page')??'').trim();
  const page=address?itemPage(address):null;const asked=stepDate(form.get('date'),chicagoToday());
  if(title.length<3||title.length>200)refresh('Enter the title of the item, from 3 to 200 characters.');
  if(address&&!page)refresh('That page address was not recognized. Use an address in the application, such as /learn, or leave it empty.');
  if(!asked)refresh('Choose the date the review was asked for. It cannot be in the future.');
  refresh(await saveStep(()=>sql()`insert into editorial_steps(title,page,asked_on) values(${title},${page},${asked}::text::date) on conflict do nothing returning id`,
    'The request for review is recorded.','This item already has a record. Find it below by its title or page address.'));
}
export async function recordReview(form:FormData) {
  await owner();const id=String(form.get('id')??'');const changes=String(form.get('changes')??'');const reviewed=stepDate(form.get('date'),chicagoToday());
  if(!RECORD_ID.test(id)||!['yes','no'].includes(changes)||!reviewed)refresh('Choose the date of the review and whether the item needed changes.');
  refresh(await saveStep(()=>sql()`update editorial_steps set reviewed_on=${reviewed}::text::date,needed_changes=${changes}::text='yes' where id=${id} and reviewed_on is null and asked_on<=${reviewed}::text::date returning id`,
    'The review is recorded. Approval is a separate step.','Nothing was changed. The review may already be recorded, or its date is earlier than the date it was asked for.'));
}
export async function recordApproval(form:FormData) {
  await owner();const id=String(form.get('id')??'');const approved=stepDate(form.get('date'),chicagoToday());
  if(!RECORD_ID.test(id)||!approved)refresh('Choose the date of the approval. It cannot be in the future.');
  refresh(await saveStep(()=>sql()`update editorial_steps set approved_on=${approved}::text::date where id=${id} and approved_on is null and reviewed_on<=${approved}::text::date returning id`,
    'The approval is recorded. Nothing was published or changed by this.','Nothing was changed. The approval may already be recorded, or its date is earlier than the review.'));
}
/** Corrects a mistake by taking back the latest step only, so the dates always stay in order. */
export async function takeBackStep(form:FormData) {
  await owner();const id=String(form.get('id')??'');const step=String(form.get('step')??'');
  if(!RECORD_ID.test(id)||!['request','review','approval'].includes(step))refresh('Choose the step to take back.');
  const db=sql();
  refresh(await saveStep(()=>step==='approval'?db`update editorial_steps set approved_on=null where id=${id} and approved_on is not null returning id`
    :step==='review'?db`update editorial_steps set reviewed_on=null,needed_changes=null where id=${id} and reviewed_on is not null and approved_on is null returning id`
    :db`delete from editorial_steps where id=${id} and reviewed_on is null returning id`,
    'The step was taken back. You can record it again with the right date.','Nothing was changed. This item has moved on since you opened the page.'));
}
