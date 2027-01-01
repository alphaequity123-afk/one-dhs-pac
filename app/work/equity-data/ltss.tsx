import {route as serviceRoute} from "@/lib/program/mnchoices";
import {ltssHref,ltssPages,peopleId,reviewsId,staffingId,reviewReport,reviewDirectory,staffingFile,tableGlossary,tableau,reviewFacts,workforceFacts} from "@/lib/program/ltss";
import {topicUrl} from "@/lib/program/aging-survey";
import {employmentId} from "@/lib/program/employment-first";
import Comparison from "./ltss-comparison";
import s from "./ltss.module.css";

const agencyReport="https://www.developtoolmn.org/dhs/hcbs-lead-agency-review/reports-data/index.jsp";
const followUp="https://mn.gov/dhs/assets/FAQ%20updated%208.1.26_tcm1053-562524.pdf#page=7";
const tool="/one-dsd/workplace/project-practice/policy-tools?tool=";
const title=["Who receives long-term services and supports?","How do LTSS outcomes vary?","What happened between assessment and planning?","When did the service actually start?"];
const program=(id:string)=>"/dsd-operations?program="+id+"#program-work";
const books="https://mn.gov/dhs/assets/";

function Live({id,url}:{id:string;url:string}){
 const people=id===peopleId;
 return <section id="live" aria-labelledby="full">
  <h2 id="full">{people?"Full DHS demographic dashboard":"Full DHS performance dashboard"}</h2>
  <p>{people?"Choose Summary to compare a county or Tribal Nation with Minnesota. LTSS Demographics shows age, race and ethnicity, language and service setting. HCBS Demographics shows groups of programs.":"Choose the chart icon beside a question. Select a county or Tribal Nation and a breakdown, then use the data table to read the values. The home icon returns you to all eleven questions."}</p>
  <p><a href={url}>Open the original DHS page ↗</a> · <a href={tableGlossary}>LTSS glossary</a> · <a href="#work">Skip to the service review</a></p>
  <details><summary>How to read the measures and older Excel files</summary>
   {people?<>
    <p>The summary compares January service counts with July population estimates. County totals describe people already receiving services. They leave out people who never applied, were denied or are waiting to start. Population estimates alone cannot tell you how many people qualify.</p>
    <p>Brain Injury, Community Alternative Care and Community Access for Disability Inclusion waivers appear together. The Developmental Disabilities Waiver has a separate view. The Elderly Waiver and Alternative Care appear together. State Plan Home Care has its own view.</p>
    <p>The dashboard combines some racial groups. People identifying as Hispanic appear in that category across races. Keep unknowns visible. A blank is unavailable. Honor small-number suppression.</p>
    <p>The <a href={books+"LTSS%20Program%20Demographics_tcm1053-631765.xlsx"}>DHS program workbook (Excel)</a> uses January 2019 and 2023 on most sheets and 2018 and 2022 on the DD sheet. Check dates separately in the <a href={books+"Overall%20Minnesota%20Population%20Demographics_tcm1053-631767.xlsx"}>population workbook (Excel)</a>.</p>
   </>:<>
    <p>Start with the share receiving HCBS among people receiving LTSS. A different question asks whether people on waivers live at home or in a provider-controlled setting. Look at each measure’s calculation and which people with higher needs are included.</p>
    <p>Other measures cover Consumer Directed Community Supports (CDCS), employment, competitive employment, per-person cost and spending by setting or service. Keep people, dollars and earnings thresholds separate. Check each chart’s notes before comparing years or programs.</p>
    <p>The <a href={books+"LTSS-Performance-Measures_tcm1053-492103.xlsx"}>DHS performance workbook (Excel)</a> ends in 2022. Most sheets begin in 2018. Employment sheets also include 2017. Its measures and time periods differ from the interactive view.</p>
   </>}
   <p>For another accessible format or a breakdown missing from the tables, contact <a href="mailto:dhs.ccareports@state.mn.us">DHS reporting staff</a>.</p>
  </details>
  <div className={s.view}><div className={s.frame} tabIndex={0} role="region" aria-label="Scrollable DHS dashboard">
   <iframe src={tableau(id)} title={people?"DHS interactive LTSS demographics by area":"DHS interactive LTSS performance by lead agency"} referrerPolicy="no-referrer" allowFullScreen/>
  </div></div>
  <p className={s.small}>If Tableau is unavailable, the <a href="#comparison">county examples</a> and the service review still work. Use the original page for a larger view.</p>
 </section>
}

function Context({id}:{id:string}){
 return <section id="work" aria-labelledby="investigate">
  <h2 id="investigate">Where could support break down?</h2>
  <p>A person can have a completed plan, a service authorization and no one available for the first shift. <a href={serviceRoute}>Follow a MnCHOICES request through all five steps</a> to see where someone is still waiting.</p>
  <div className={s.steps}>
   {id!==reviewsId&&<div><h3>Was the plan ready on time?</h3><p>In Round 4, reviewers found a recent support plan on 97% of the relevant reviews. Only 72% met the assessment-to-plan timeline. Look for a missed handoff before assuming a provider shortage.</p><a href={ltssHref(reviewsId)}>Examine HCBS lead agency reviews</a></div>}
   {id!==staffingId&&<div><h3>Was someone available to start?</h3><p>In the voluntary 2025 workforce survey, 30 people reported waiting 10–12 months to start a service because of staffing. That experience warrants a local check. It cannot explain a county’s earlier rate.</p><a href={ltssHref(staffingId)}>Examine workforce delays and missed services</a></div>}
  </div>
  <h3>Check the outcome with people receiving services</h3>
  <p>Ask what setting the person preferred, which provider could start and whether the schedule worked. Offer the person’s preferred language and format. Work directly with Tribal partners on interpretation and use of their data.</p>
  <p>For the next review, have the program lead compare people whose agreed start date passed with those who received the first visit by that date. Keep people still waiting in the denominator. Identify requested postponements, missing dates and uncovered shifts separately. Review safe aggregate breakdowns by program, area and language.</p>
  <p>Agree on one change with the lead agency and provider. Recheck the same measure next month and ask people whether the support is dependable. A higher share receiving HCBS alone cannot answer that question.</p>
  <nav aria-label="Apply the findings">
   <a href={tool+"funnel"}>Trace the service pathway</a><a href={tool+"continuity"}>Plan for interruptions</a><a href={program("waiver-case-management")}>Review case management decisions</a>
  </nav>
 </section>
}

export default function Ltss({id,url,topic,group}:{id:string;url:string;topic?:string;group?:string}){
 const i=ltssPages.indexOf(id),people=id===peopleId;
 return <div className={"shell "+s.page} id={"agency-metric-"+id}>
  <p className="crumbs"><a href="/work">Your work</a> › <a href="/work/equity-data">Equity data and dashboards</a> › LTSS</p>
  <h1 data-ask-evidence="">{title[i]}</h1>
  <Comparison id={id} place={topic} initialGroup={group}>
  {i<2?<><p>{people?"The January snapshots show who used long-term services and supports (LTSS), including home and community-based services (HCBS). Who might still be waiting for support?":"What share of people receiving long-term services and supports (LTSS) used home and community-based services (HCBS)? Compare the same group over time before drawing conclusions about access."}</p>
   <p data-ask-evidence="">These local comparisons and figures in Ask use saved data from {people?"January 2020 and January 2024":"FY 2020 and FY 2024"}. The full dashboard loads from DHS when you open it. Check its dates for newer figures.</p>
   <nav aria-label="On this page"><a href="#live">Go to the full dashboard</a><a href="#work">Investigate a delay</a></nav>
   </>:null}
  </Comparison>
  {i<2?<>
   {people?<details><summary>What can language data tell you?</summary>
    <p>In the statewide January 2024 summary, Somali was recorded for 5,361 recipients, Hmong for 3,814, Karen for 1,303, Spanish for 1,210 and Russian for 1,097. These are selected languages. They do not identify cultural communities or individual interpreter needs.</p>
    <p>The separate NCI-AD comparison for older service recipients found that the share reporting information in their preferred language fell from 81% to 65% between fiscal years 2024 and 2026. Check whether people actually received information they could use. Keep these surveys separate from the LTSS records.</p>
    <p><a href={topicUrl("nci")}>Read the older adult survey findings</a> · <a href={program("clas")}>Apply the CLAS standards</a></p>
   </details>:<details><summary>What if the question is about work or choice of setting?</summary>
    <p>Check the working-age population, earnings definition and reporting period before using <a href={ltssHref(employmentId)}>Employment First</a>. Ask about the hours, pay and kind of job the person wanted.</p>
    <p>A community setting can still be provider-controlled. Compare the at-home measure, the options offered and <a href={program("informed-choice")}>how the person made the choice</a>.</p>
   </details>}
   <Live id={id} url={url}/>
  </>:id===reviewsId?<>
   <p data-ask-evidence="">{reviewFacts}</p>
   <table data-ask-evidence=""><caption>Round 4 · Assessment-to-plan timeline met</caption><thead><tr><th scope="col">Program</th><th scope="col">Share</th></tr></thead>
    <tbody>{[["Alternative Care","77%"],["Elderly Waiver","79%"],["Community Alternative Care","72%"],["Developmental Disabilities","68%"],["Brain Injury","64%"],["Community Access for Disability Inclusion","70%"]].map(([name,v])=><tr key={name}><th scope="row">{name}</th><td>{v}</td></tr>)}</tbody></table>
   <p data-ask-evidence="">These are historical case file findings across reviewed agencies. Item denominators can vary. Use the agency’s own review and its response to understand local practice. A missing record and a missed visit need different follow-up.</p>
   <p><a href={reviewReport}>Round 4 compliance table, page 1 (PDF)</a> · <a href={agencyReport}>Review methods and reports</a> · <a href={reviewDirectory}>Round 5 reports and responses</a></p>
   <p>Remediation corrects an individual file. A corrective action plan addresses a recurring program issue. Check what changed and whether people experienced the improvement.</p>
   <p><a href={followUp}>DHS follow-up guidance, page 7 (PDF)</a> · <a href={url}>How DHS reviews agencies</a> · <a href={program("lead-agency-review")}>Apply a finding to program work</a></p>
  </>:<>
   <p data-ask-evidence="">{workforceFacts}</p>
   <table data-ask-evidence=""><caption>2025 direct care survey · Respondents reporting a staffing delay before starting</caption><thead><tr><th scope="col">Reported wait</th><th scope="col">People</th></tr></thead>
    <tbody>{[["Less than one month",19],["1–3 months",41],["4–6 months",18],["7–9 months",7],["10–12 months",30],["No delay",142],["Unsure",40]].map(([wait,n])=><tr key={wait}><th scope="row">{wait}</th><td>{n}</td></tr>)}</tbody></table>
   <p data-ask-evidence="">People using disability, aging and behavioral health services could respond. Most questions were optional and response counts vary. The figures on the delay slide do not reconcile with the summary count of people answering a shortage question. Use the published counts individually. Avoid calculating a prevalence rate or ranking counties.</p>
   <p><a href={staffingFile+"#page=14"}>Delays starting service, page 14 (PDF)</a> · <a href={staffingFile+"#page=13"}>Time without service, page 13 (PDF)</a> · <a href={staffingFile+"#page=4"}>Survey methods, page 4 (PDF)</a> · <a href={url}>DHS source</a></p>
   <p><a href={program("direct-care-workforce")}>Review direct care workforce decisions</a></p>
  </>}
  {id===ltssPages[1]&&<p>Community placement alone cannot tell us how much control someone has over daily life. <a href="/work/equity-data?source=minnesota-everyday-choices">Explore everyday choices in Minnesota</a>.</p>}
  <Context id={id}/>
 </div>;
}

