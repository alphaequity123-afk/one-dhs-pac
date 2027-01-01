import councilExamples from "@/data/program/council-practice.json";
import {browserReview} from "./browser-review";
import {assessmentId,servicePrograms,serviceSteps,serviceLimit,reviewText,completionText} from "./mnchoices";
import {serviceEvidence} from "./mnchoices-evidence";
import {ltssPages,ltssMatch,ltssTerms,ltssUse,ltssFact,counties,countySlug,countyKeys,peopleId,outcomesId,reviewsId,publishedPrograms,reviewReport} from "./ltss";
import sources from "@/data/program/equity-sources.json";
import type {RetrievedPassage} from "@/lib/ask/retrieve";
import {passage} from "@/lib/program/agency";
import {employmentFacts,employmentId} from "./employment-first";
import {surveyId,surveyEvidence,surveyPrograms,topics,overview} from "./aging-survey";
export const evidence=sources.map(r=>r.id===assessmentId?{...r,form:"Dashboard",signal:"Access",metric:"DHS MnCHOICES assessment volume by year and lead agency, initial assessment timing and exclusions.",use:"Trace a request through the first service. Compare waiting, other outcomes and unknowns at each step.",limit:serviceLimit,programs:[...new Set([...r.programs,...servicePrograms])],keywords:[r.keywords,"from request to service assessment completion dashboard interpreter delays language access authorized provider availability first visit",...serviceSteps.map(x=>x.name+" "+x.title)].join(" ")}:ltssPages.includes(r.id)?{...r,use:ltssUse[r.id],keywords:[r.keywords,ltssTerms[r.id],...(r.id===peopleId||r.id===outcomesId?[countyKeys]:[])].join(" "),programs:[...new Set([...r.programs,...publishedPrograms[r.id]])]}:r.id===surveyId?{...r,metric:overview,keywords:[r.keywords,"CAS 2026 older adults report",...topics.map(t=>t.title+" "+t.terms)].join(" "),programs:[...new Set([...r.programs,...surveyPrograms])]}:r);
const surveySource=evidence.find(r=>r.id===surveyId)!;
export const sourcePath=(key:string)=>"/work/equity-data?source="+key+"#agency-metric-"+key;
const tidy=(q:string)=>q.normalize("NFKD").toLowerCase().replace(/['’]/g,"").replace(/[^a-z0-9]+/g," ").trim().replace(/\bltts\b/g,"ltss").replace(/\bmdot\b/g,"mndot");
const rows=evidence.map((r,i)=>({r,i,key:tidy(r.title),lead:tidy(r.title+" "+r.publisher+" "+r.keywords),description:tidy(r.metric+" "+r.use+" "+r.programs.join(" "))}));
const filter=/^(the|or|a|an|of|can|is|i|are|there|data|get|where|use|find|to|on|show|which|what|by|for|from|does|minnesota|minnesotas|state|mn|please|how|have|in|and|my|with|about|that|me|do|should|our|some|us|does|give|we|would|staff|accessing|available|information|report[s]?|site[s]?|dashboard[s]?|metric[s]?|equity|measure[s]?|source[s]?|statistics|rate[s]?|filter[s]?|see|track|need|view|numbers|dataset[s]?|using|using|this|has|website[s]?|link[s]?)$/;
const queries:[RegExp,string][]=[
 [/(census|american community survey|acs).*disability|disability.*(census|american community survey|acs)/,"How the American Community Survey"],
 [/(compare|comparing).*(american community survey|acs)/,"Comparing American Community"],
 [/quickfacts|quick facts|census bureau|census data|american community survey/,"Minnesota QuickFacts"],
 [/\bltss\b.*(performance|outcome)|performance.*\bltss\b/,"LTSS performance dashboard"],
 [/\bltss\b|long term (services|supports)/,"LTSS demographic dashboard"],
 [/\b(retention|turnover)\b/,"Enterprise Retention Dashboard"],
 [/demograph(ic|y).*(center|centre|office)|state demograph/,"Minnesota population estimates"],
 [/disparities dashboard.*(clinic|dhs)|\bdhs disparities dashboard|clinic.*disparit/,"DHS Disparities Dashboard"],
 [/mnchoices/,"MnCHOICES assessment"],
 [/homeless/,"Homelessness Disparities"],
 [/\bmndot\b/,"Transportation performance"],
 [/\bdeed\b/,"Quarterly Employment Demographics data tool"],
 [/\b(dli|labor and industry)\b/,"Workers’ compensation"],
 [/\b(mda|agriculture)\b/,"Food retail access"],
 [/\bmnha\b|\bhealth access\b/,"Minnesota Health Access"],
 [/\bgovernor/,"One Minnesota measurable"],
 [/\b(mmb|one minnesota)\b/,"One Minnesota measurable"],
 [/employment first/,"Employment First data dashboards"],
 [/disparit(?:y|ies) dashboard/,"DHS Disparities Dashboard"],
 [/direct care workforce/,"Direct support workforce"],
 [/workforce.*(shortage|staffing)|direct support/,"Direct support workforce"],
 [/\b(ap|maarc|maltreatment|adult protection)\b/,"Adult maltreatment reporting"],
 [/cultural group/,"Economic status of Minnesotans 2026"],
 [/equity (indicators|dashboard|data|metrics|measures)/,"One Minnesota measurable"]
];
export function metricEvidence(q:string):RetrievedPassage[]{
 const raw=tidy(q), scenario=councilExamples.find(x=>raw.includes(tidy(x.title)));
 const researchMatch:[RegExp,string][]=[
 [/\b(nci idd|everyday choices|daily choices scale)\b/,"minnesota-everyday-choices"],
 [/olmstead.*quality of life|quality of life.*olmstead/,"olmstead-life-survey"],
 [/hcbs quality measure|cms hcbs quality/,"cms-hcbs-quality"],
 [/fair hearings? archive|redacted appeals decisions/,"dhs-fair-hearings-archive"],
 [/\bdhds\b|disability and health data system/,"cdc-dhds"],
 [/\bagid\b|aging data portal/,"acl-aging-data"],
 [/disability attitudes survey|attitudes toward developmental disabilities/,"mn-dd-attitudes"],
 [/connect 700.*(baseline|report|figures)/,"connect-700-baseline"],
 [/office of equity in procurement|state purchasing office/,"state-procurement-office"],
 [/ict accessibility testing|section 508 testing|digital accessibility testing tools/,"ict-accessibility-testing"]
 ];
 const matchId=researchMatch.find(([pattern])=>pattern.test(raw))?.[1];
 const exact=rows.find(a=>a.key===raw)??rows.find(a=>a.r.id===matchId)??(scenario?rows.find(a=>a.r.id===scenario.id):undefined);
 if(!exact&&/\b(?:employment|jobs?|workforce|working)\b/.test(raw)&&/\b(?:disabilities|disability|disabled)\b/.test(raw)&&!/(?:ltss|employment first|waivers?|eligibility|hcbs|programs?|services)/.test(raw))return ["minnesotans-with-disabilities-and-economic-opportunity",employmentId].map(id=>{const {r,i}=rows.find(x=>x.r.id===id)!;return passage(2000+i,"agency-metric-"+id,r.title,r.publisher,id===employmentId?employmentFacts:r.metric+" "+r.limit,r.url)});
 if(exact?.r.id===assessmentId)return [passage(2000+exact.i,"agency-metric-"+assessmentId,exact.r.title,exact.r.publisher,completionText+" "+serviceLimit+" "+reviewText,exact.r.url)];
 if(!exact){const service=serviceEvidence(raw);if(service.length)return service;}
 const ltss=ltssMatch(raw,exact?.r.id);
 if(ltss){
  const dashboard=ltss===peopleId||ltss===outcomesId;
  // A follow-up keeps the prior question as context. The last explicit place wins.
  const locations=dashboard?counties.map(c=>({c,at:(" "+raw.replace(/\bsaint louis\b/g,"st louis")+" ").lastIndexOf(" "+tidy(c.name)+" ")})).filter(r=>r.at>=0):[];
  const place=locations.sort((a,b)=>b.at-a.at)[0]?.c;
  const area=place?.name;
  const order=exact?[ltss]:[ltss,...ltssPages.filter(id=>id!==ltss)];
  return order.map(id=>{
   const {r,i}=rows.find(a=>a.r.id===id)!;
   const view=id===peopleId||id===outcomesId;
   const local=place&&view?place:undefined;
   const key=local?countySlug(id,local,raw):"agency-metric-"+id;
   const note=!place&&view&&/\bcounty\b/.test(raw)?"Choose the county inside the full DHS dashboard for its own figures. ":"";
   const facts=ltssFact(id,raw,local);
   return passage(2000+i,key,r.title+(local?" · "+area+" County":""),r.publisher,
    [note+facts,r.limit,r.use].join(" "),id===reviewsId&&!exact?reviewReport:r.url);
  });
 }
 if(!exact||exact.r.id===surveyId){
  const survey=surveyEvidence(raw,surveySource.url);
  if(survey.length)return survey;
 }
 const intent=/\b(quickfacts|quick facts|census bureau|census data|american community survey|dashboards?|datasets?|data portal|scorecards?|demographic center|demographic office|ltss data|employment demographics|equity data|equity metrics|equity indicators|disparities data|equity measures|disparity data|mnha)\b/.test(raw);
 const employment=/\b14 c\b|\b14c\b|\bemployment first\b|\bsubminimum wage[s]?\b/.test(raw);
 if(!exact&&!intent&&!employment&&!(/\b(metrics?|data|statistics|survey|reports?|sources?)\b/.test(raw)&&queries.slice(0,-1).some(([t])=>t.test(raw))))return [];
 const keys=[...new Set(raw.split(" ").filter(w=>w.length>1&&!filter.test(w)))];
 const boost=employment?"Employment First data dashboards":queries.find(([test])=>test.test(raw))?.[1];
 const rank=rows.map(a=>{
  const match=keys.reduce((s,w)=>s+((" "+a.key+" ").includes(" "+w+" ")?9:(" "+a.lead+" ").includes(" "+w+" ")?5:(" "+a.description+" ").includes(" "+w+" ")?2:0),0);
  const score=exact===a?1000:match+(boost&&a.r.title.startsWith(boost)?50:0)+(raw.includes(a.key)?100:0);
  return {...a,score}
 }).filter(a=>a.score>=5).sort((x,y)=>y.score-x.score);
 return rank.slice(0,exact?1:4).map(({r,i})=>passage(2000+i,"agency-metric-"+r.id,r.title,r.publisher,
  scenario&&r.id===scenario.id?["Practice example.",r.use,r.limit,r.metric].join(" "):r.id===employmentId?employmentFacts:[r.publisher+".",r.metric,r.use,r.limit,browserReview(r.id)?.detail??""].join(" ").trim(),r.url));
}
