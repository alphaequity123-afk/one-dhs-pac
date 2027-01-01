import {useState} from "react";
import {employmentId,statewide as earnings,number as count,employmentTableau} from "@/lib/program/employment-first";
import {tableau,peopleId,outcomesId,statewide} from "@/lib/program/ltss";
import {annualTiming,assessmentId,liveAssessment} from "@/lib/program/mnchoices";
import views from "@/data/program/live-views.json";
import type sources from "@/data/program/equity-sources.json";
import h from "./hub.module.css";

export const leads=[employmentId,peopleId,outcomesId,assessmentId];
const frames:Record<string,{name:string;src:string}[]>={
 ...views,[employmentId]:[{name:"County and program",src:employmentTableau}],
 [peopleId]:[{name:"Recipients",src:tableau(peopleId)}],
 [outcomesId]:[{name:"Performance measures",src:tableau(outcomesId)}],
 [assessmentId]:[{name:"Assessment completion",src:liveAssessment}]
};
export const practice:Record<string,[string,string,string]>={
 [employmentId]:["Are more people earning money from work?","Follow a group of people who asked for help finding work. Who got a first paycheck? Who is still waiting for a call or a job coach?","For each county, compare how many job seekers got a first paycheck within 90 days. Keep a separate count when the result is unknown."],
 [peopleId]:["Who is receiving long-term services and supports?","Pair recipient counts with local applications. Ask intake staff where people leave the process.","Compare the share of eligible applicants starting services by language and county."],
 [outcomesId]:["Are people getting support in the community?","Ask care coordinators whether the available setting matched each person’s choice. Review results by recipient group.","Recheck the share who could start in their preferred setting and where a provider was unavailable."],
 [assessmentId]:["How quickly are initial assessments completed?","Have intake leads review open referrals alongside completions. Check scheduling and interpreter delays.","Track the number still waiting and the age of the oldest request alongside completion rates."],
 "job-accessibility-by-car":["Whose commute requires a car?","Compare job sites with transit access for the same travel time.","Check how many job offers people could accept without driving."],
 "job-accessibility-by-transit":["Can workers reach the jobs on offer?","Check first and last trips with workers before recommending a placement.","Recheck whether workers can reach both ends of their shifts."],
 "mndot-business-contracting-outcomes":["Who wins work and who receives payment?","Trace bids, awards and dollars paid separately in a comparable procurement.","Check award rates among eligible bidders and time to payment after revising terms."],
 "housing-disparities-dashboard":["Who faces housing barriers?","Compare local housing problems with housing support applications and accessible vacancies.","Check sustained housing after placement by group."],
 "homelessness-disparities-dashboard":["Who may be missing from outreach?","Ask outreach teams to compare referrals with local estimates of homelessness.","Track successful housing placements among referrals and separately review missed contacts."],
 "drug-overdose-dashboards":["Where is prevention support needed?","Compare fatal and nonfatal events with available prevention services.","After changing hours or locations, check whether more people can get support. Review deaths separately."],
 "nonfatal-overdose-dashboard":["What happens after emergency care?","Review the handoff to treatment with local partners.","Check completed connections among referrals, counting unknowns separately."],
 "refugee-health-arrivals-and-screening":["Can families complete a referral after screening?","Review scheduling and interpretation capacity with community partners.","Compare completed referrals by requested language where group sizes allow."],
 "school-immunization-data":["Is a record missing or is care hard to reach?","Ask school partners to separate record requests from appointment needs.","Check resolved records and completed appointments separately."],
 "child-welfare-data-dashboard":["Does support continue after a placement change?","Review service handoffs with placement teams.","Compare service interruptions before and after the handoff changes."],
 "early-hearing-benchmarks":["Where is infant hearing follow-up delayed?","Check the transition from screening to diagnostic care with families.","Compare diagnostic completion and time to intervention for the same birth cohort."],
 "census-minnesota-quickfacts":["Who might an online process miss?","Offer a supported alternative and ask applicants where they ran into trouble.","Compare completion and time to decision by application channel."]
};
export const follow=[
 "Compare the same outcome across groups before and after a change. Count missing outcomes separately.",
 "Tell participants what changed and check whose input still needs a response.",
 "Compare entry, advancement and two-year retention for comparable groups of employees.",
 "Review the next work sample for a change in practice. Course attendance alone cannot show that.",
 "Compare bids, awards and payments by vendor group across similar opportunities.",
 "Test the next step with people using different formats and languages. Check whether they can complete it."
];
type Bar=[string,number,string];
const charts:Record<string,[string,Bar[],string]>={
 [employmentId]:["Minnesotans ages 16–64 with a paid claim in the programs shown. Each bar shows the percentage who earned money from work.",earnings.map(x=>["FY "+x.fy,100*x.working/x.total,count(x.working)+" of "+count(x.total)]),"In the programs shown, 2,524 more people earned money from work in fiscal year 2024 than in 2022. The number of people served grew faster, so the share with earnings slipped from 34.5% to 34.2%."],
 [peopleId]:["Minnesota · Share of long-term services and supports recipients receiving home and community-based services in January",statewide.total.map((n,i)=>["Jan "+(2020+i*4),100*statewide.hcbs[i]/n,count(statewide.hcbs[i])+" of "+count(n)]),"More people received support at home or in their community in January 2024 than in January 2020. These counts leave out people still waiting for help."],
 [outcomesId]:["Minnesota · Share of long-term services and supports recipients served at home or in the community",statewide.rates[0].map((v,i)=>["FY "+(2020+i*4),v,""]),"More people received care at home or in their community as a share of everyone served. Check whether that was true in each county and for each group."],
 [assessmentId]:["County and Tribal Nation initial assessments · Completed within 20 working days among those in the timing chart",annualTiming.map(x=>[String(x.year),100*x.within/(x.within+x.later),count(x.within)+" of "+count(x.within+x.later)]),"In 2025, counties and Tribal Nations completed more initial assessments within 20 working days than in 2024. They also completed more assessments overall, so the percentage finished within that time fell. People still waiting don’t appear here."],
 "census-minnesota-quickfacts":["Minnesota households · Broadband internet subscription, 2020–2024",[["Households",91.6,""]],"Having internet at home doesn’t tell us whether someone can sign in, fill out a form or renew coverage."]
};
export function Figure({r,view}:{r:typeof sources[number];view:string}){
 const [on,toggle]=useState(view==="live"||!charts[r.id]),[index,choose]=useState(0);
 const items=frames[r.id],chart=charts[r.id],item=items?.[index];
 if(!items&&!chart)return null;
 return <div className={h.plot} data-mode={on?"live":"saved"}>
 {!on&&chart&&<p data-ask-evidence="" className={h.insight}>{chart[2]}</p>}
 <div className={h.line}><strong data-ask-evidence={on && item ? item.name : ""}>{on?"Live dashboard":"Saved figures"}</strong>
 {items&&chart&&view==="all"&&<button type="button" onClick={()=>toggle(!on)}>{on?"Show saved figures":"View live dashboard"}</button>}
 {leads.includes(r.id)&&<a href={"/work/equity-data?source="+r.id}>{r.id===employmentId?"Compare counties and programs":r.id===assessmentId?"Follow a request for help":"Compare counties"}</a>}</div>
 {on&&item?<>{items.length>1&&<label>Chart <select value={index} onChange={e=>choose(+e.target.value)}>{items.map((v,i)=><option key={v.src} value={i}>{v.name}</option>)}</select></label>}
 <p data-ask-evidence="">Check which dates the chart covers. <a href={item.src} target="_blank" rel="noreferrer">Open full size ↗</a> · <a href="#after-chart">Skip chart</a></p>
 <iframe key={item.src} title={r.title+" · "+item.name} src={item.src} allowFullScreen referrerPolicy="no-referrer"/>
 <div id="after-chart" tabIndex={-1}>Trouble seeing the chart? <a href={r.url}>Visit the publisher</a></div></>:chart&&<details><summary>{chart[1].length>1?"See the numbers by year":"See the numbers"}</summary><figure data-ask-evidence="">
 <figcaption>{chart[0]}</figcaption>{chart[1].map(([period,value,detail])=><div className={h.bar} key={period}><span>{period}</span>{" "}<span aria-hidden="true"><i style={{width:value+"%"}}/></span><b>{value.toFixed(1)}%</b>{detail&&<>{" "}<span>{detail}</span></>}</div>)}
 </figure></details>}
 </div>
}
