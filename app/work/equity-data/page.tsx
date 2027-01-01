import {PageBand} from "@/components/page-band";
import SourceReview from "./source-review";
import MnChoices from "./mnchoices";
import {assessmentId} from "@/lib/program/mnchoices";
import Ltss from "./ltss";
import {ltssPages} from "@/lib/program/ltss";
import AgingSurvey from "./aging-survey";
import {surveyId} from "@/lib/program/aging-survey";
import {pathways} from "@/lib/ask/pathways";
import {evidence} from "@/lib/program/evidence";
import {employmentId} from "@/lib/program/employment-first";
import EmploymentFirst from "./employment-first";
import Results from "./results";
import s from "./evidence.module.css";
type Props={searchParams:Promise<{view?:string;source?:string;topic?:string;group?:string;program?:string;access?:string;q?:string}>};
export async function generateMetadata({searchParams}:Props){
 const p=await searchParams;
 if(p.source===assessmentId && p.access!=="limited")return {title:"MnCHOICES · From request to service"};
 if(p.source && ltssPages.includes(p.source) && p.access!=="limited")return {title:evidence.find(r=>r.id===p.source)?.title};
 if(p.source===surveyId && p.access!=="limited")return {title:"Comprehensive Aging Survey"};
 return {title:p.access==="limited"?"Browser results for 28 sources":p.source===employmentId?"Employment First dashboards":"Equity data and dashboards"};
}
export default async function Page({searchParams}:Props){
 const p=await searchParams;
 if(p.access==="limited")return <SourceReview/>;
 if(p.source===assessmentId){
  const record=evidence.find(r=>r.id===assessmentId);
  if(record)return <MnChoices topic={p.topic} source={record.url}/>;
 }
 const ltss=evidence.find(r=>r.id===p.source && ltssPages.includes(r.id));
 if(ltss)return <Ltss id={ltss.id} url={ltss.url} topic={p.topic} group={p.group}/>;
 if(p.source===surveyId){
  const report=evidence.find(r=>r.id===surveyId);
  if(report)return <AgingSurvey source={report.url} topic={p.topic} query={p.q}/>;
 }
 if(p.source===employmentId){
  const dashboard=evidence.find(r=>r.id===employmentId);
  const guide=evidence.find(r=>r.id==="employment-first-dashboard-guide");
  if(dashboard && guide)return <EmploymentFirst source={dashboard.url} guide={guide.url}/>;
 }
 const sections=[["all","All sources"],["live","Live dashboards"],["saved","Saved comparisons"],["archive","Archive"],["population","Census and demographics"],["health","Department of Health"],["council","Council on Disability"]];
 const view=!p.source&&sections.some(([key])=>p.view===key)?p.view!:"all";
 const choices=pathways.filter(x=>evidence.some(r=>r.programs.includes(x.id))).map(x=>({id:x.id,name:x.name})).sort((a,b)=>a.name.localeCompare(b.name));
 const source=evidence.find(x=>x.id===p.source)?.id||"";
 const program=choices.find(x=>x.id===p.program)?.id||"";
 return <div className={"shell "+s.page+" "+s.library}>
  <PageBand title="Data and dashboards" lead="See who’s getting support, who may be waiting and what your team can do next."/>
  
  <details className={s.browse}><summary>{view==="all"?"Browse by topic or type":sections.find(([k])=>k===view)?.[1]}</summary>  <nav aria-label="Data sections" className={s.sections}>{sections.map(([id,name])=><a key={id} aria-current={view===id?"page":undefined} href={id==="all"?"/work/equity-data":"/work/equity-data?view="+id}>{name}</a>)}</nav></details>
  {view==="live"?<p>Check the dates on each chart. If you switch to a saved comparison, choose your county and group again.</p>:view==="saved"?<p>These figures cover the dates shown. For updates, open the live dashboard.</p>:view==="archive"?<section><h2>Historical LTSS workbooks</h2><p><a href="https://mn.gov/dhs/assets/LTSS%20Program%20Demographics_tcm1053-631765.xlsx">Program demographics (Excel)</a> · Most sheets compare January 2019 and 2023. The DD sheet covers 2018 and 2022.</p><p><a href="https://mn.gov/dhs/assets/LTSS-Performance-Measures_tcm1053-492103.xlsx">Performance measures (Excel)</a> · Ends in 2022. For recent values, open the live dashboards.</p><p>Historical decisions and reports below describe the period shown. Check current requirements separately.</p></section>:view==="health"?<p>Use survey estimates alongside claims and county indicators. A person who could not get care may never appear in a claims file.</p>:view==="council"?<p>Explore the Minnesota Council on Disability’s policy work, accounts from community members and practical guidance. Follow the links to apply them to a program decision.</p>:null}

  <Results key={JSON.stringify([view,source,program,p.q])} view={view} rows={evidence} choices={choices} source={source} program={program} query={typeof p.q==="string"?p.q.slice(0,140):""}/>
  <p><a href="/work/equity-data?access=limited">Browser results for 28 sources</a></p>
  <p className="crumbs"><a href="/work">Your work</a> · <a href="/work/programs">Program areas and work situations</a></p>
 </div>
}

