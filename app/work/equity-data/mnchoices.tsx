"use client";
import {useState} from "react";
import {annualTiming,assessmentId,completionUrl,heard,heardText,liveAssessment,processGuide,serviceLimit,serviceSteps,serviceUrl,statute,timelines} from "@/lib/program/mnchoices";
import {ltssHref,outcomesId,peopleId,reviewsId,staffingFile,staffingId} from "@/lib/program/ltss";
import ServiceReview from "./service-review";
import s from "./mnchoices.module.css";

function Completions({show}:{show:boolean}){
 const [live,open]=useState(show);
 return <section id="completion" tabIndex={-1} aria-labelledby="timing-title">
  <h2 data-ask-evidence="Saved Minnesota figures" id="timing-title">What the MnCHOICES dashboard counts</h2>
  <p data-ask-evidence="">In the 2024 and 2025 all-agency view, DHS shows <strong>258,482 completed assessments</strong>. Of those, 65,128 were initial assessments, 180,896 were reassessments and 12,458 were other assessments. A person may have more than one assessment.</p>
  <div className={s.scroll} role="region" tabIndex={0} aria-label="Assessment timing by year">
   <table data-ask-evidence=""><caption>County and Tribal Nation initial assessments in the DHS timing chart</caption>
   <thead><tr><th scope="col">Year</th><th scope="col">Within 20 working days</th><th scope="col">Later</th><th scope="col">Included</th><th scope="col">Within 20 days</th></tr></thead>
   <tbody>{annualTiming.map(row=><tr key={row.year}><th scope="row">{row.year}</th><td>{row.within.toLocaleString("en-US")}</td><td>{row.later.toLocaleString("en-US")}</td><td>{(row.within+row.later).toLocaleString("en-US")}</td><td>{(100*row.within/(row.within+row.later)).toFixed(1)}%</td></tr>)}</tbody></table>
  </div>
  <p data-ask-evidence="">The number completed within 20 working days rose, while the share fell by 1.9 percentage points. The two years had different volumes. {serviceLimit}</p>
  <details><summary>What changes the denominator?</summary>
    <p>The volume includes 200,088 county, 57,624 managed care and 770 Tribal Nation assessments. DHS counts assessments completed and entered into the Medicaid Management Information System (MMIS) with approved status. That status describes the assessment record. A service authorization is a separate event.</p>
    <p>For timing, DHS counts working days between referral and activity dates using state holidays. The dashboard excludes managed care organizations, reassessments, other assessment types and certain invalid dates. Across both years the timing chart contains 56,942 records. The reported average is 44 working days for the initial assessments in scope.</p>
    <p>Compare like periods and lead agency types. Keep suppressed values unavailable. You cannot reconstruct a waiting list by subtracting these columns or by comparing an assessment total with a January LTSS snapshot.</p>
  </details>
  <details><summary>Which timeline applies?</summary>
    <p><a href={statute+"#stat.256B.0911.17"}>Minnesota Statutes 256B.0911, subdivision 17</a> addresses beginning an assessment within 20 working days after a request or recommendation and giving a completion estimate. Subdivision 34 describes reporting.</p>
    <p>The <a href={timelines}>DHS assessment manual</a> describes the general timeline for completing an in-person initial assessment within 20 business days, urgent referrals and special circumstances. It also addresses determining the assessment outcome within 60 days of the interview. Use the guidance for the specific program, assessment type and situation. Escalate urgent needs promptly.</p>
    <p>Check the <a href={processGuide}>assessment process</a> for the county, Tribal Nation or managed care organization. Do not infer a compliance finding, an eligibility decision or a deadline for first service from this chart.</p>
  </details>
  <div className={s.actions}>
   <button type="button" aria-expanded={live} aria-controls="assessment-live" onClick={()=>open(!live)}>{live?"Close live dashboard":"Open live dashboard"}</button>
   <a href={completionUrl}>DHS dashboard on Tableau</a><a href="https://mn.gov/dhs/long-term-services-and-supports/status-reports-and-known-gaps/">DHS reporting directory</a>
  </div>
  <div id="assessment-live" hidden={!live}>{live&&<>
   <p data-ask-evidence="">Choose a lead agency and year. Open Data Notes for scope and exclusions. The figures above preserve the 2024–2025 view. Live filters apply only inside the dashboard.</p>
   <p><a href="#interviews">Skip the live dashboard</a></p>
   <div className={s.chart}><div className={s.frame} role="region" aria-label="Scrollable assessment completion dashboard" tabIndex={0}>
    <iframe title="DHS MnCHOICES assessment completion by lead agency and year" src={liveAssessment} referrerPolicy="no-referrer" allowFullScreen/>
   </div></div>
  </>}</div>
 </section>;
}

export default function MnChoices({topic,source}:{topic?:string;source:string}){
 const [stage,set]=useState(Math.max(0,serviceSteps.findIndex(v=>v.id===topic)));
 const step=serviceSteps[stage];
 function show(i:number){
  set(i);
  window.history.replaceState(null,"",serviceUrl(serviceSteps[i].id));
  const section=document.getElementById("stage");
  section?.focus({preventScroll:true});
  section?.scrollIntoView({block:"start"});
 }
 return <div className={"shell "+s.page} id={"agency-metric-"+assessmentId}>
  <p className="crumbs"><a href="/work">Your work</a> › <a href="/work/equity-data">Equity data and dashboards</a> › MnCHOICES</p>
  <h1>MnCHOICES · From request to service</h1>
  <p>A completed assessment can look like progress while someone is still waiting for help. Follow one request, check the evidence and decide which handoff needs attention.</p>
  <nav className={s.links} aria-label="MnCHOICES review"><a href="#stage">Five steps</a><a href="#completion">Assessment dashboard</a><a href="#interviews">Community interviews</a><a href="#compare">Compare waiting and service starts</a></nav>
  <section aria-label="Five steps from a request to a first visit" className={s.story} id="stage" tabIndex={-1}>
   <p className={s.small}>Practice example · Marisol’s story is fictional. Select a step to explore an issue.</p>
   <div className={s.steps} role="group" aria-label="Choose a service step">{serviceSteps.map((st,i)=><button type="button" key={st.id} aria-pressed={i===stage} onClick={()=>show(i)}><span>{i+1}. {st.name}</span></button>)}</div>
   <h2 aria-live="polite" data-ask-evidence={"MnCHOICES · Fictional example · "+step.name}>{step.title}</h2>
   <p data-ask-evidence="">{step.example}</p>
   <p className={s.voice}><strong>Ask the person</strong> “{step.voice}”</p>
   <h3>What to check</h3><p>{step.inspect}</p>
   <h3>Who can act?</h3><p><strong>{step.lead}.</strong> {step.action}</p>
   <p data-ask-evidence=""><strong>Follow up.</strong> {step.measure}</p>
   {stage===1&&<p><a href="#completion">Check the timing chart and its exclusions</a></p>}
   {stage===2&&<p>For county and Tribal Nation cases, the DHS manual describes sending the assessment summary within 60 days of assessment and coordinating the HCBS plan with the person. Confirm the applicable program rules. <a href={ltssHref(reviewsId)}>Compare plan completion and timeliness in case reviews.</a></p>}
   {stage===3&&<p><a href={ltssHref("hcbs-capacity-grants-and-community-partners")}>Look at local capacity efforts.</a> A funded project does not confirm an available shift.</p>}
   {stage===4&&<p data-ask-evidence="">In the voluntary 2025 direct care survey, 30 respondents reported waiting 10–12 months to start. A separate question recorded 28 going without services that long. Do not add those counts. <a href={ltssHref(staffingId)}>Read the workforce evidence and limitations.</a></p>}
   <div className={s.links}><a href={stage===4?staffingFile+"#page=14":step.source}>{step.reference}</a>
    <a href={step.tool}>{step.toolName}</a>
    <a href={"/ask?draft="+encodeURIComponent(step.question)}>Bring this step to Ask</a>
   </div>
   <div className={s.actions}>{stage>0&&<button onClick={()=>show(stage-1)}>Previous step</button>}
    {stage<4?<button onClick={()=>show(stage+1)}>Next · {serviceSteps[stage+1].name}</button>:<a href="#compare">Try the access review</a>}</div>
  </section>
  <Completions show={topic==="completion"}/>
  <section id="interviews" aria-labelledby="heard-title" tabIndex={-1}>
   <h2 id="heard-title">What people said about getting support</h2>
   <p data-ask-evidence="">For the DHS-funded HEARD II study, researchers interviewed 38 staff from 13 lead agencies and conducted ten individual interviews with U.S.-born Black, Hmong, Latinx and Somali Minnesotans. <a href={heard+"#page=5"}>Study design, page 5 (PDF)</a></p>
   <p data-ask-evidence="">{heardText}</p>
   <details><summary>How might an interview change the work?</summary>
    <p><strong>Before intake.</strong> People who rely on informal networks may miss a notice posted only on a website. Ask a community partner and people who never completed a request to test where to begin. Check whether the next contact reaches an intake worker. <a href={heard+"#page=6"}>Information and paperwork, page 6 (PDF)</a></p>
    <p><strong>During assessment.</strong> Explain how separate financial and disability decisions fit together. Arrange qualified interpretation and the person’s preferred format. Check how often appointments move because support was unavailable. <a href={heard+"#page=28"}>Interview findings on interpretation, page 28 (PDF)</a></p>
    <p><strong>After eligibility.</strong> Ask whether a provider can actually meet the person’s goals, schedule and communication needs. Invite people still waiting to review a proposed change and explain what changed as a result. <a href={heard+"#page=7"}>Experiences after eligibility, page 7 (PDF)</a></p>
   </details>
   <p>Discuss differences with people who experienced the process. Language preferences, race, disability and geography are distinct. A community label cannot tell you which support someone wants.</p>
   <div className={s.links}><a href="/access-and-support#language">Language assistance</a><a href="/learn/clas">Learn the CLAS standards</a><a href={ltssHref(peopleId)}>LTSS recipients</a><a href={ltssHref(outcomesId)}>Service outcomes</a></div>
  </section>
  <ServiceReview onStage={show}/>
  <div className={s.links}><a href="/dsd-operations?program=mnchoices#program-work">MnCHOICES program decisions</a><a href="/one-dsd/workplace/project-practice/policy-tools?tool=funnel">HCBS service pathway tool</a><a href={source}>DHS dashboard announcement</a></div>
 </div>;
}

