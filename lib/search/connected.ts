import {practiceMatches} from "../ask/guidance";
import { decisions,decisionUrl } from "@/lib/program/action";
import { pathways } from "@/lib/ask/pathways";
import {metricEvidence} from "@/lib/program/evidence";
import { agencyEvidence, agency, officeUrl } from "@/lib/program/agency";
import { canonicalHref } from "@/lib/ask/canonical-sources";
import {fieldEvidence,selectedActivity} from "@/lib/ask/staff-index";
const convert=(x:{slug:string,title:string,content:string})=>({id:x.slug,href:canonicalHref(x.slug),title:x.title,excerpt:x.content.slice(0,240)});
type Result={id:string;href:string;title:string;excerpt:string};
const routes:[RegExp,string,string,string][]=[
 [/^(disability in practice|disability (practice )?(courses|training)|disability learning)$/,"Disability in practice","/disability-courses/index.html","Explore 32 decisions with feedback, practice notes and optional narration."],
 [/^(mcd|mn council on disabilit(y|ies)|minnesota council on disabilit(y|ies))$/,"Minnesota Council on Disability","/work/equity-data?view=council","Guides, testimony and disability practice examples."],
 [/^(mdh|minnesota department of health)$/,"Minnesota Department of Health","/work/equity-data?view=health","Public health data and reports."],
 [/^(equity analysis tool(kit)?|dhs equity scan)$/,"Equity Analysis Toolkit","/learn/equity-toolkit","Use the Scan and full analysis with a work decision."],
 [/^(language access|lep|language assistance)$/,"Language access","/access-and-support#language","Find language services and CLAS training."],
 [/^(employee |reasonable |workplace )?accommodations?$/,"Employee accommodations","/access-and-support#equal","Find the equal opportunity and access route."],
 [/^(workplace mediation|conflict resolution)$/,"Conflict resolution","/access-and-support#conflict","Find help for workplace conflict."],
 [/^olmstea?d( plan)?$/,"Minnesota Olmstead Plan","/olmstead","Explore goals, measures and agency responsibilities."],
 [/^(16 )?leadership styles$/,"16 leadership styles","/learn/leadership?full=1#style-courses","Compare the styles and open the courses."],
 [/^(rondo|african american and black minnesotans)$/,"African American and Black Minnesotans","/minnesota-communities/african-american#community-life","Explore the brief and the Rondo community story."],
 [/^hmong( minnesotans)?$/,"Hmong Minnesotans","/minnesota-communities/hmong","Explore the community brief, course and disability conversation."],
 [/^somali( minnesotans)?$/,"Somali Minnesotans","/minnesota-communities/somali","Explore the community brief, course and disability conversation."],
 [/^(program areas and )?work situations$/,"Program areas and work situations","/work/programs","Search the programs and work situations."],
 [/^minnesota ?care$/,"MinnesotaCare","/dsd-operations?program=minnesotacare#program","Look up program context, questions and evidence."],
 [/^mental health grants$/,"Accessible mental health services grants","/dsd-operations?item=accessible-mental-health-services-grants#office","Review funding and program connections."],
 [/^behavioral health grants$/,"School-linked behavioral health grants","/dsd-operations?item=school-linked-behavioral-health-grants#office","Explore grant administration and service connections."],
 [/^(direct (care|support) workforce survey)( 2025)?$/,"Direct support workforce survey 2025","/work/equity-data?source=direct-support-workforce-survey-2025#agency-metric-direct-support-workforce-survey-2025","Experiences of people and families facing shortages, including delays in starting authorized services."],
 [/^mnchoices( assessment completion dashboard)?$/,"MnCHOICES assessment tracking and review","/work/equity-data?source=mnchoices-assessment-tracking-and-review#agency-metric-mnchoices-assessment-tracking-and-review","DHS describes assessment reporting, pending criteria and role-dependent queries available to lead agencies."],
 [/^(ltss demographics by language|ltts dashboard)$/,"LTSS demographic dashboard","/work/equity-data?source=ltss-demographic-dashboard#agency-metric-ltss-demographic-dashboard","People receiving long-term services and supports by county and reported demographic group. Review program, age, race, ethnicity and language definitions in the gloss"],
 [/^(comprehensive )?aging survey$/,"Comprehensive aging survey","/work/equity-data?source=comprehensive-aging-survey#agency-metric-comprehensive-aging-survey","Older Minnesotans’ experiences, service needs and preferences across aging and long-term supports."],
 [/^employment first( data dashboards)?$/,"Employment First data dashboards","/work/equity-data?source=employment-first-data-dashboards#agency-metric-employment-first-data-dashboards","Employment and earnings for FY 2022–2024 by county, Tribal agency, provider, program and age. Compare employer types, monthly income and separate 14(c) subminimum wa"],
 [/^(state demographic center|minnesota population estimates)$/,"Minnesota population estimates, race and ethnicity","/work/equity-data?source=minnesota-population-estimates-race-and-ethnicity#agency-metric-minnesota-population-estimates-race-and-ethnicity","Population estimates, census counts, projections, age, race and ethnicity, disability, and family measures by topic."]
];
const normalized=(q:string)=>q.toLowerCase().replace(/[’']/g,"").replace(/[^a-z0-9]+/g," ").trim();
export function quickWork(q:string):Result[]{
 const key=normalized(q);
 if(key.length<2)return [];
 const exactOffice=agency.find(item=>normalized(item.name)===key&&!pathways.some(program=>normalized(program.name)===key));
 if(exactOffice)return [{id:"agency-"+exactOffice.id,href:officeUrl(exactOffice.id),title:exactOffice.name,excerpt:"View the program purpose, related work and sources."}];
 const guides=practiceMatches(q);
 if(guides.length===1)return guides.map(convert);
 const match=(title:string)=>normalized(title)===key||key.length>=4&&normalized(title).includes(key);
 const cases=decisions.filter(x=>match(x.title)||x.terms.some(t=>normalized(t)===key)).sort((a,b)=>Number(normalized(b.title)===key)-Number(normalized(a.title)===key));
 const programs=pathways.filter(x=>match(x.name)||x.aliases.includes(key)).sort((a,b)=>Number(normalized(b.name)===key)-Number(normalized(a.name)===key));
 const primary=selectedActivity(q);
 const direct=primary.length?primary:fieldEvidence(q).filter(x=>x.pinned);
 const results=[...primary.map(convert),...metricEvidence(q).map(x=>({id:x.slug,href:canonicalHref(x.slug),title:x.title,excerpt:x.content.slice(0,240)})),...programs.map(p=>({id:p.slug,href:canonicalHref(p.slug),title:p.name,excerpt:p.description})),...cases.map(d=>({id:"decision-use-"+d.id,href:decisionUrl(d.id),title:d.title,excerpt:d.doNow})),...agencyEvidence(q).filter(x=>x.pinned).map(x=>({id:x.slug,href:canonicalHref(x.slug),title:x.title,excerpt:x.content.slice(0,240)})),...direct.map(convert)];
 const pages=routes.filter(([pattern])=>pattern.test(key)).map(([,title,href,excerpt])=>({id:href,title,href,excerpt}));
 const used=new Set<string>();return [...pages,...results].filter(v=>!used.has(v.href)&&used.add(v.href)).slice(0,8);
}
