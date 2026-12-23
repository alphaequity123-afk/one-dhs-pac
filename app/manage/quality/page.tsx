import Link from "next/link";
import { redirect } from "next/navigation";
import { currentOwner } from "@/lib/auth";
import { sql, databaseConfigured } from "@/lib/db";
import { Unavailable } from "@/components/unavailable";
import { decideFinding, importEvaluation, recordOwnerReview, reviewEvaluation, runChecks, setAutomation } from "./actions";
import { FEEDBACK_CATEGORIES } from "@/lib/quality/model";
import { SMALLEST_SHOWN } from "@/lib/quality/tallies";
import { ensurePageCountTables } from "@/lib/quality/page-count-tables";
import { flushVisits } from "@/lib/quality/visit-buffer";
import { readEditorialSteps } from "@/lib/quality/editorial-steps";
import { EditorialStepsPanel } from "./editorial-steps-panel";
import { withoutOwnerName } from "@/lib/owner-name";
import { tagTitle, totalsByGoal } from "@/lib/program/goal-map";

export const dynamic='force-dynamic';
export const maxDuration=300;
export const metadata={title:'Quality and improvement'};
const date=(value:Date|string|null)=>value?new Date(value).toISOString().slice(0,16).replace('T',' ')+' UTC':'Not yet recorded';

export default async function QualityPage({searchParams}:{searchParams:Promise<{state?:string;message?:string}>}) {
  if(!await currentOwner())redirect('/manage/login');
  if(!databaseConfigured())return <Unavailable what="Quality review" />;
  const params=await searchParams;const state=['open','accepted','resolved','dismissed'].includes(params.state??'')?params.state!:'open';const db=sql();
  const [settings,findings,counts,runs,feedback,sources,evaluations,reviews,history,sourceReview]=await Promise.all([
    db`select enabled,lease_until,next_run_at from quality_settings where id=true`,
    db`select f.*,r.slug,r.title as resource_title from quality_findings f left join resources r on r.id=f.resource_id where f.state=${state} order by f.priority,f.last_seen desc limit 100`,
    db`select state,count(*)::int as count from quality_findings group by state`,
    db`select * from quality_runs order by started_at desc limit 8`,
    db`select unit,context,target,category,sum(submissions)::int as submissions from quality_feedback where day>=current_date-30 group by 1,2,3,4 order by sum(submissions) desc limit 30`,
    db`select classification,count(*)::int as count from quality_sources where active group by classification order by classification`,
    db`select * from quality_evaluations order by created_at desc limit 5`,
    db`select * from quality_owner_reviews order by completed_at desc limit 5`,
    db`select action,actor,note,created_at from quality_decisions order by created_at desc limit 12`,
    db`select url,classification,status_code,checked_at,details from quality_sources where active and classification in ('blocked','unverified','transient','missing') order by checked_at desc limit 48`,
  ]);
  // Page visit totals (owner decision, 2026-12-21). Pending counts are written first so the report is current.
  await flushVisits().catch(()=>0);
  const countsReady=await Promise.resolve().then(()=>ensurePageCountTables(db)).then(()=>true,()=>false);
  const [monthly,pages,everyPage]=countsReady?await Promise.all([
    db<Array<{unit:string;month:string;visits:number}>>`select unit,to_char(month,'YYYY-MM') as month,sum(visits)::int as visits from page_visits where month>=(date_trunc('month',current_date)-interval '11 months')::date group by 1,2 order by 2 desc,1`,
    db<Array<{unit:string;target:string;this_month:number;last_month:number}>>`select unit,target,coalesce(sum(visits) filter(where month=date_trunc('month',current_date)::date),0)::int as this_month,coalesce(sum(visits) filter(where month=(date_trunc('month',current_date)-interval '1 month')::date),0)::int as last_month from page_visits where month>=(date_trunc('month',current_date)-interval '1 month')::date group by 1,2 having sum(visits)>=${SMALLEST_SHOWN} order by 3 desc,4 desc limit 40`,
    // Every page's total for the "By goal" rollup. Only goal totals are shown, never a page, and any total under 10 is hidden.
    db<Array<{unit:string;target:string;this_month:number;last_month:number}>>`select unit,target,coalesce(sum(visits) filter(where month=date_trunc('month',current_date)::date),0)::int as this_month,coalesce(sum(visits) filter(where month=(date_trunc('month',current_date)-interval '1 month')::date),0)::int as last_month from page_visits where month>=(date_trunc('month',current_date)-interval '1 month')::date group by 1,2`,
  ]).catch(()=>[[],[],[]] as const):[[],[],[]];
  const helpful=await db<Array<{unit:string;context:string;target:string;category:string;submissions:number}>>`select unit,context,target,category,sum(submissions)::int as submissions from quality_feedback where day>=current_date-30 and category='helpful' group by 1,2,3,4`.catch(()=>[]);
  const byGoal=totalsByGoal(everyPage,helpful);
  const editorialSteps=await readEditorialSteps(db);
  const shown=(n:number)=>n>=SMALLEST_SHOWN?n.toLocaleString('en-US'):'Fewer than 10';
  const enabled=settings[0]?.enabled===true;
  return <div className="shell">
    <p className="crumbs"><Link href="/manage">Manage resources</Link> › Quality and improvement</p>
    <h1>Quality and improvement</h1>
    <p>Review evidence from both applications, choose useful improvements, and record what changed. The program owner maintains content and leads the quarterly review.</p>
    {params.message?<p role="status">{params.message.slice(0,500)}</p>:null}
    <section aria-labelledby="quality-checks"><h2 id="quality-checks">Automatic checks</h2>
      <p>{enabled?'Enabled':'Paused'}. Checks inspect catalog health, possible overlap and a small batch of publisher sources. They prepare findings without changing published content. These checks make no paid service calls.</p>
      {process.env.QUALITY_AUTOMATION==='off'?<p>Background scheduling is disabled in the deployment configuration. Owner-triggered checks remain available.</p>:null}
      <p className="meta">Next eligible run: {date(settings[0]?.next_run_at??null)}. Source checks rotate through the registered sources; an untested source has not been verified. Inspecting content does not establish accessibility conformance or community endorsement.</p>
      <form action={setAutomation}><input type="hidden" name="enabled" value={String(!enabled)} /><button className="button secondary">{enabled?'Pause future checks':'Resume checks'}</button></form>
      <form action={runChecks} style={{marginTop:'.7rem'}}><button className="button" disabled={!enabled}>Run checks now</button><span className="meta"> Allow up to three minutes. Existing inspections are not duplicated.</span></form>
      <ul>{sources.map((row,i)=><li key={i}>{row.classification??'Not yet checked'}: {row.count}</li>)}</ul>
      <p className="meta">Available means the check received readable content or a supported document response. It does not certify that the source supports every claim in an application resource.</p>
      <details><summary>Sources needing a separate review</summary><ul>{sourceReview.map(row=><li key={row.url} style={{overflowWrap:'anywhere',marginBottom:'.8rem'}}><a href={row.url} rel="noreferrer">{row.url}</a><br/>{row.classification}{row.status_code?` (HTTP ${row.status_code})`:''} · {date(row.checked_at)}{row.details.note?<p>{row.details.note}</p>:null}</li>)}</ul>{!sourceReview.length?<p>No checked sources in this review list yet.</p>:null}</details>
    </section>
    <section aria-labelledby="quality-queue"><h2 id="quality-queue">Improvement queue</h2>
      <p>Acceptance records work to do. It does not publish, merge or remove a resource. When resolving a finding, describe what was changed and how it was verified.</p>
      <nav aria-label="Finding status">{['open','accepted','resolved','dismissed'].map(value=><Link className="tool" key={value} href={`/manage/quality?state=${value}`} aria-current={value===state?'page':undefined} style={{marginRight:'.6rem'}}>{value[0].toUpperCase()+value.slice(1)} ({counts.find(row=>row.state===value)?.count??0})</Link>)}</nav>
      {!findings.length?<p>No {state} findings recorded. This does not certify that all resources have been checked.</p>:null}
      {findings.map(row=><details key={row.id} style={{margin:'1rem 0',border:'1px solid #b9c7d1',padding:'1rem'}}>
        <summary>{row.title} — priority {row.priority}</summary>
        <p>{row.recommendation}</p>
        {row.slug?<p><Link href={`/r/${row.slug}`}>Open resource</Link> · <Link href={`/manage/${row.resource_id}`}>Review or edit resource</Link></p>:null}
        <p className="meta">First observed: {date(row.first_seen)}. Last observed: {date(row.last_seen)}.</p>
        <pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}} aria-label="Finding evidence">{JSON.stringify(row.evidence,null,2)}</pre>
        {row.decision_note?<p>Last decision: {row.decision_note}</p>:null}
        <form action={decideFinding}>
          <input type="hidden" name="id" value={row.id}/><input type="hidden" name="evidenceHash" value={row.evidence_hash}/>
          <label htmlFor={`state-${row.id}`}>Decision</label><select id={`state-${row.id}`} name="state"><option value="accepted">Accept for work</option><option value="resolved">Mark resolved after verification</option><option value="dismissed">Dismiss with a reason</option></select>
          <label htmlFor={`note-${row.id}`}>Reason, changes and verification</label><textarea id={`note-${row.id}`} name="note" required minLength={12} maxLength={2000} rows={3}/>
          <button className="button secondary">Record decision</button>
        </form>
      </details>)}
      {findings.length===100?<p>Showing the 100 highest-priority findings for this status.</p>:null}
    </section>
    <EditorialStepsPanel record={editorialSteps}/>
    <section aria-labelledby="quality-feedback"><h2 id="quality-feedback">Staff feedback</h2>
      <p>Voluntary category submissions from the last 30 days. Counts represent submissions, not unique people or employee performance. Questions, answers, attachments and names are not collected with feedback.</p>
      {!feedback.length?<p>No feedback has been submitted yet.</p>:<div style={{overflowX:'auto'}}><table className="grid-table"><caption>Submitted feedback categories</caption><thead><tr><th scope="col">Application and page</th><th scope="col">Feedback</th><th scope="col">Submissions</th></tr></thead><tbody>{feedback.map((row,i)=><tr key={i}><td>{row.unit.toUpperCase()} · {row.target}</td><td>{FEEDBACK_CATEGORIES[row.category as keyof typeof FEEDBACK_CATEGORIES]}</td><td>{row.submissions}</td></tr>)}</tbody></table></div>}
    </section>
    <section aria-labelledby="page-counts"><h2 id="page-counts">Page visits</h2>
      <p>How often each page is opened, counted by month, so you can see which courses and resources staff turn to. These are totals for pages, never people: no name, address, device, search word or visit time is kept, and any count under 10 is not shown.</p>
      {!countsReady?<p role="status">Page counts are not set up in the database yet, so none are shown.</p>:null}
      <h3>Visits by month</h3>
      {!monthly.length?<p>No page visits have been counted yet.</p>:<div style={{overflowX:'auto'}}><table className="grid-table"><caption>Page visits in each application by month</caption><thead><tr><th scope="col">Month</th><th scope="col">Application</th><th scope="col">Visits</th></tr></thead><tbody>{monthly.map((row,i)=><tr key={i}><td>{row.month}</td><td>{row.unit==='dsd'?'One DSD':'One DHS'}</td><td>{shown(row.visits)}</td></tr>)}</tbody></table></div>}
      <h3>Most visited pages</h3>
      {!pages.length?<p>No page has reached 10 visits yet this month or last month.</p>:<div style={{overflowX:'auto'}}><table className="grid-table"><caption>Pages with the most visits this month and last month</caption><thead><tr><th scope="col">Application and page</th><th scope="col">This month</th><th scope="col">Last month</th></tr></thead><tbody>{pages.map((row,i)=><tr key={i}><td>{row.unit.toUpperCase()} · <a href={row.target}>{row.target}</a></td><td>{shown(row.this_month)}</td><td>{shown(row.last_month)}</td></tr>)}</tbody></table></div>}
    </section>
    <section aria-labelledby="by-goal"><h2 id="by-goal">By goal</h2>
      <p>Page visits and helpful feedback grouped by the six goals, using the program’s goal map (data/program/goal-map.json). This is for you only: staff never see goal labels on content. The same rules apply as for page visits: totals for pages, never people, and any total under 10 is shown as “Fewer than 10”. A page tied to more than one goal counts toward each, so the rows do not add up to the overall total. These totals show what the application offers and how it is used, not whether a goal has been met.</p>
      <div style={{overflowX:'auto'}}><table className="grid-table"><caption>Page visits and helpful feedback by goal</caption><thead><tr><th scope="col">Goal</th><th scope="col">Visits this month</th><th scope="col">Visits last month</th><th scope="col">“Helped me take a useful next step”, last 30 days</th></tr></thead><tbody>{byGoal.map(row=><tr key={row.tag}><td>{row.tag==='unmapped'?'Pages not yet in the goal map':tagTitle(row.tag)}</td><td>{shown(row.thisMonth)}</td><td>{shown(row.lastMonth)}</td><td>{shown(row.helpful)}</td></tr>)}</tbody></table></div>
    </section>
    <section aria-labelledby="quality-evaluations"><h2 id="quality-evaluations">Candidate Ask evaluations</h2>
      <p>Compare a candidate with the current application on synthetic questions across all eleven job families. Automated structure and response-time checks need a separate review of factual support, usefulness, cultural responsiveness, access and honest participation claims.</p>
      <form action={importEvaluation}><label htmlFor="evaluation-report">Import a completed synthetic evaluation report</label><input id="evaluation-report" type="file" name="report" accept="application/json,.json" required style={{maxWidth:'100%'}}/><p className="meta">Only the fixed synthetic benchmark is accepted. Comparisons are recalculated from the recorded answers and timings.</p><button className="button secondary">Import for review</button></form>
      {!evaluations.length?<p>No paired evaluations recorded yet.</p>:evaluations.map(row=><details key={row.id}><summary>{date(row.created_at)} — {row.review_state}</summary><p>Current: {row.baseline}<br/>Candidate: {row.candidate}</p><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(row.summary,null,2)}</pre><details><summary>Questions and answers</summary><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(row.results,null,2)}</pre></details>
        {row.review_state==='pending'?<form action={reviewEvaluation}><input type="hidden" name="id" value={row.id}/><label htmlFor={`evaluation-${row.id}`}>Review decision</label><select id={`evaluation-${row.id}`} name="state"><option value="approved">Approve evidence for a release decision</option><option value="rejected">Request further improvement</option></select><label htmlFor={`evaluation-note-${row.id}`}>Factual, equity, accessibility and usability review</label><textarea id={`evaluation-note-${row.id}`} name="note" minLength={30} maxLength={3000} required rows={3}/><button className="button secondary">Record evaluation review</button></form>:<p>{row.review_note}</p>}
      </details>)}
    </section>
    <section aria-labelledby="quarterly-review"><h2 id="quarterly-review">Quarterly owner review</h2>
      <p>Record a review only after completing it. Automatic checks and content age do not establish that a resource is stale or that an owner review has taken place.</p>
      <form action={recordOwnerReview}><label htmlFor="review-scope">Completed review scope</label><select id="review-scope" name="scope"><option value="both">Both applications</option><option value="dsd">One DSD</option><option value="dhs">One DHS</option></select><label htmlFor="review-note">What you reviewed, found, changed and still need to address</label><textarea id="review-note" name="note" required minLength={30} maxLength={3000} rows={4}/><button className="button secondary">Record completed review</button></form>
      <ul>{reviews.map(row=><li key={row.id}>{row.scope}: completed {date(row.completed_at)}; next review due {String(row.next_review_due).slice(0,10)}. {row.note}</li>)}</ul>
    </section>
    <details><summary>Recent inspection runs</summary><ul>{runs.map(row=><li key={row.id}>{date(row.started_at)}: {row.status}<pre style={{whiteSpace:'pre-wrap'}}>{JSON.stringify(row.summary,null,2)}</pre></li>)}</ul></details>
    <details><summary>Recent owner decisions</summary><ul>{history.map((row,i)=><li key={i}>{date(row.created_at)} · {withoutOwnerName(row.actor)}: {row.action}. {withoutOwnerName(row.note??"")}</li>)}</ul></details>
  </div>;
}
