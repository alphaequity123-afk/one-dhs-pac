import pages from "@/data/program/aging-survey-pages.json";
import {passage} from "./agency";
import type {RetrievedPassage} from "@/lib/ask/retrieve";

export const surveyId="comprehensive-aging-survey";
export const reportFile="/comprehensive-aging-survey-2026.pdf";
export const overview="Vital Research analyzed 5,921 responses from Minnesotans age 60 and older in May–July 2026. Of 5,018 people answering the priorities question, 49% selected affordable, accessible housing, 48% health and mental health care, and 30% help finding services. These are survey responses, not service enrollment counts.";
export const method="Respondents could participate in English or Spanish by mail, online or phone. The sample covered 11 economic development regions, grouped into six aging regions. Most comparisons are descriptive. Question totals vary. The report tests only selected differences and its broad group labels cannot establish an individual’s experience.";
export type Finding={id:string;title:string;start:number;end:number;terms:string;finding:string;limit:string;action:string;follow:string;programs:string[]};
export const topics:Finding[]=[
 {id:"health",title:"Health and health care access",start:18,end:23,terms:"dental affordability primary specialty health telehealth falls prevention memory",
 finding:"85% rated their health good or better. Primary care was accessible to 96% of respondents answering that question, yet 20% disagreed that they could get affordable dental care. In the oldest group, 43% reported falling in the past year and 78% had a plan to get help after a fall.",
 limit:"A usual source of primary care tells little about the cost or availability of a dental visit. The fall comparison by age was statistically significant.",
 action:"Ask a care coordinator to trace a dental referral through finding an accepting provider, getting a cost estimate and attending the visit.",
 follow:"Compare completed visits with referrals by area. Keep unaffordable care separate from a lack of openings.",programs:["managed-care","medical-assistance","home-care"]},
 {id:"daily",title:"Daily living and mobility",start:23,end:27,terms:"daily needs ADL IADL housework laundry mobility walking climbing stairs personal assistance",
 finding:"About one in three respondents reported difficulty with mobility or housework. Among people getting help with everyday tasks, 18% needed more. Receiving help increased from 8% at ages 60–74 to 38% at age 85 and older.",
 limit:"The regional differences in needing more help in Figure 7 did not reach statistical significance. Receiving some help does not establish that it is enough.",
 action:"During a support review, ask which task still goes undone, at what time and with what consequence. Check the plan against the help that arrived.",
 follow:"Record whether the person could complete the chosen task on the days they needed help.",programs:["mnchoices","home-care","elderly-waiver","cfss"]},
 {id:"care",title:"Caring for others",start:27,end:32,terms:"caregiver caregiving respite informal caregivers family caregiver burden supports transportation homemaker",
 finding:"26% of 5,689 respondents were helping someone else. Many described stronger relationships. Among caregivers, 34% reported an effect on health, 30% cut back or stopped paid work or volunteering, and 26% experienced financial strain. In the service questions, 13% said respite would help now.",
 limit:"Need for help now, previous use and possible future interest are separate questions. Caregiving experience varies even within a household.",
 action:"Ask the person and the caregiver separately what support each wants. Test whether a respite provider can cover the actual shift, including travel.",
 follow:"Compare requested breaks with breaks that took place. Find out what happened to requests left unfilled.",programs:["alternative-care","elderly-waiver","intervention-respite-redesign","direct-care-workforce"]},
 {id:"connection",title:"Social connection and participation",start:32,end:35,terms:"loneliness isolated isolation social contact participation friends neighbors",
 finding:"87% were satisfied with the amount of contact they had. In a different question, 40% of 5,682 respondents described loneliness at least sometimes. Among those answering about reasons, 44% cited a lack of friends or family.",
 limit:"Satisfaction with the amount of contact and loneliness measure different experiences. The report does not identify who gave both answers.",
 action:"Ask what relationship or activity the person wants time for. Check whether transportation and support hours allow it.",
 follow:"Ask whether the person was able to return as often as they wanted and what changed for them.",programs:["person-centered-practices","day-services","olmstead-plan"]},
 {id:"housing",title:"Housing and community",start:36,end:42,terms:"housing home modifications aging in place affordable accessible moving maintenance belonging repairs",
 finding:"Among respondents identifying resources to stay home, 78% cited maintenance or repairs and 72% yardwork or snow removal. Among 2,393 answering about barriers to moving, 65% cited the price of other housing and 33% the cost of the move itself.",
 limit:"The questions included possible future needs. A person can want to stay and still need a viable option to move.",
 action:"Review the options somebody actually received. Separate the cost of rent from deposits, moving help and the cost of adapting an entrance.",
 follow:"Check which housing options stayed available after those costs were known and whether the person could choose where to live.",programs:["housing-access-services","relocation-service-coordination","essential-community-supports","olmstead-plan"]},
 {id:"transport",title:"Transportation",start:42,end:45,terms:"transportation rides trips bus driving weekend travel mobility",
 finding:"8% of 5,615 respondents missed a trip in the previous month for lack of transportation. The figure was 7% at ages 60–74, 9% at 75–84 and 20% at 85 and older. Evening and weekend availability came up in three regions. Cost led in the metro region.",
 limit:"This question covered trips people could not make. A count of completed medical rides cannot show missed social trips.",
 action:"Trace the outward and return legs of a trip to a grocery store or gathering. Ask what happens after evening service ends.",
 follow:"Compare requested trips with completed round trips by time and purpose, including requests a provider could not accept.",programs:["alternative-care","elderly-waiver","county-tribal-relations","olmstead-plan"]},
 {id:"services",title:"Finding and receiving services",start:45,end:51,terms:"services supports navigation where to call access help waitlists waiting providers paperwork referrals language barriers unmet needs",
 finding:"40% of 5,552 respondents did not know or were unsure where to call for support. Among 2,431 service users answering about goals, services met all needs for 63%, some for 30% and none for 7%. Cost, eligibility and waiting lists were common barriers.",
 limit:"The 93% with at least some needs met excludes people who never reached a service. There were too few responses to compare the needs-met question by race and ethnicity.",
 action:"Start with a request for help at home. Follow it through first contact, referral, eligibility, provider acceptance and first visit. Ask where the person had to start over.",
 follow:"Track first visits and unresolved requests separately. Ask again which needs the service actually met.",programs:["long-term-care-consultation","elderly-waiver","alternative-care","essential-community-supports","disability-hub-mn","lead-agency-review"]},
 {id:"technology",title:"Technology and internet access",start:51,end:54,terms:"internet online digital broadband connectivity technology access devices",
 finding:"97% of respondents answering about home internet reported access. Among 684 respondents with limited access, 70% identified the cost of internet service. Among respondents age 85 and older in the limited-access age comparison, 39% said they did not know how to connect.",
 limit:"Access at home does not establish that someone can upload a document, afford a device or finish an online renewal.",
 action:"Walk through the same renewal by phone, on paper and online. Check whether each route supplies an accessible receipt.",
 follow:"Compare successful submissions and repeat requests for documents by route.",programs:["health-care-renewals","application-help","public-communications","civil-rights-ada"]},
 {id:"basic",title:"Basic needs and financial worries",start:54,end:58,terms:"basic needs nutrition healthy food meals hunger prescriptions worries health coverage medication financial",
 finding:"32% reported going without social connection at least sometimes. For healthy food, 79% said they rarely or never went without. Among 4,778 respondents answering about worries, 55% worried about coverage cuts and 46% about paying for future care.",
 limit:"A worry about future coverage does not document a change to benefits. The basic-needs questions have different response counts.",
 action:"For a meal referral, distinguish a missed delivery from a meal that arrived but could not be used. Ask what would make the meal work.",
 follow:"Check the next delivery and ask whether the person had food they could use on days without delivery.",programs:["senior-nutrition","medical-assistance","essential-community-supports"]},
 {id:"planning",title:"Work, retirement and long-term care planning",start:59,end:63,terms:"retirement employment care plans solo long term planning family caregiver financial arrangements paying job age discrimination",
 finding:"Of 797 people looking for paid work or more work, 48% cited age discrimination. Of 5,071 responding about support if sick or disabled, 12% said nobody was available and 22% were unsure. Among 4,858 considering loss of independence, 37% chose staying home and 24% were unsure.",
 limit:"The support questions excluded people already in assisted living or a nursing facility. The report also separates current payment sources from expectations about future payment.",
 action:"Ask who has agreed to help, which tasks they can do and what should happen if that arrangement changes. Offer a chance to discuss options privately.",
 follow:"Check whether the person has an acceptable backup and understands how to revisit the choice.",programs:["long-term-care-consultation","informed-choice","employment-services","nursing-facilities"]},
 {id:"safety",title:"Rights, safety and emergency preparedness",start:63,end:65,terms:"emergency preparedness reporting mistreatment safety rights discrimination disability discomfort legal",
 finding:"45% did not know or were unsure whom to tell about mistreatment. About half reported having an emergency plan. Table 10 reports disability-related discomfort seeking care or social services at 10% overall and 34% among Latino respondents, 25% among Native American respondents and 21% among Black respondents.",
 limit:"These are reported experiences. The survey cannot establish the cause of a difference or the number of confirmed incidents. The table uses broad groups and different response counts.",
 action:"Review whether a person can raise a concern privately, in a preferred language and format, without depending on the person they are concerned about.",
 follow:"Test whether the route works with assistive technology and whether the person learns what happens next.",programs:["adult-protection","civil-rights-ada","clas","deaf-hard-of-hearing-services"]},
 {id:"priorities",title:"Everyday experiences and state priorities",start:65,end:67,terms:"ageism listening scams training priorities housing community safety race ethnicity state table 11",
 finding:"About three in ten believed age sometimes or often affected how seriously a health professional listened. Among 5,018 who selected state priorities, accessible and affordable housing led at 49%, followed by access to health and mental health services at 48% and help navigating services at 30%.",
 limit:"Table 11 compares 4,890 responses by reported race and ethnicity. That differs from the statewide question total. Multiple priorities could be selected.",
 action:"Bring the priorities to a local planning session. Invite people missing from the original survey to identify what belongs first in their area.",
 follow:"Show which proposal changed, why another did not, and when people can review progress.",programs:["strategy-performance","community-relations-ceclc","adult-mental-health","housing-access-services","indian-elder-desk"]},
 {id:"maarc",title:"Reports of suspected maltreatment",start:68,end:68,terms:"MAARC suspected maltreatment abuse financial exploitation neglect adult protection",
 finding:"The Minnesota Adult Abuse Reporting Center recorded 54,636 reports concerning adults age 60 and older in the first year and 56,554 in the second, from May 2024 through April 2026. Self-neglect and caregiver neglect together accounted for 56% of reports. Financial exploitation accounted for 24%.",
 limit:"These are administrative reports of suspected harm. Counts do not represent distinct people, substantiated cases or prevalence. Reporting access may affect volume.",
 action:"Examine the steps between a report, acceptance for investigation and an offer of support. Keep each decision and its denominator visible.",
 follow:"Compare offers of support with actual connections to help. Examine differences in reporting access before explaining changes in volume.",programs:["adult-protection","maltreatment-investigations","county-tribal-relations"]},
 {id:"nci",title:"NCI-AD service experience and preferred language",start:69,end:70,terms:"NCI AD NCI-AD preferred language language access interpreter paid caregivers transportation case managers 2024 2026 Elderly Waiver Alternative Care Medicaid",
 finding:"Among respondents 65 and older in Elderly Waiver, Alternative Care or State Plan Home Care, information in the preferred language fell from 81% to 65% between state fiscal years 2024 and 2026. Always having transportation for nonmedical trips fell from 73% to 63%. Access to medical rides held at 91%.",
 limit:"These are National Core Indicators – Aging and Disabilities results for service recipients. They are separate from the statewide survey of adults 60 and older. The comparisons do not establish why responses changed.",
 action:"Trace a service-options explanation from the language preference recorded at intake to the information actually received. Ask the person whether the explanation let them choose.",
 follow:"Compare requested and received languages, unresolved gaps and time to a usable explanation. Report missing preferences separately.",programs:["elderly-waiver","alternative-care","home-care","clas","public-communications","waiver-case-management"]}
];
export const surveyPrograms=[...new Set(topics.flatMap(t=>t.programs))];
export const surveyUrl="/work/equity-data?source="+surveyId;
export const topicUrl=(id:string)=>surveyUrl+"&topic="+id+"#cas-"+id;
export const pageCount=pages.length;
export const pageText=(n:number)=>pages[n-1]??"";
const norm=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const tokens=(q:string)=>[...new Set(norm(q).split(" ").filter(w=>w.length>2&&!/^(the|and|with|any|are|how|this|that|for|have|their|who|did|what|which|would|show|report|survey|people|older|adults|aging|minnesota|minnesotans|comprehensive|cas|from|about|what|full|does|says|find|into|why|should|our|some|can|2026|between|about|was|they|where|tell|please)$/.test(w)))];
const words=pages.map(p=>" "+norm(p)+" ");
export function matchingPages(query:string){
 const keys=tokens(query);
 if(!keys.length)return [];
 return words.map((p,i)=>({n:i+1,score:keys.filter(t=>p.includes(" "+t+" ")).length}))
   .filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.n-b.n);
}
export function surveyEvidence(raw:string,url:string):RetrievedPassage[]{
 const named=/\b(aging survey|ageing survey|cas 2026|2026 cas|survey of older (minnesotans|adults))\b/.test(raw);
 const nci=/\bnci ad\b/.test(raw);
 const older=/\b(older adults|older minnesotans|seniors|aging|elders)\b/.test(raw);
 if(!named&&!nci&&!(older&&/\b(survey|findings|reported|statistics|data|priorities|loneliness|rides|caregivers|transportation|barriers|unmet needs|ageism|maarc|maltreatment|preferred language)\b/.test(raw)))return [];
 if(!named&&/\b(eligibility|eligible|qualify|apply for|rules?|requirements?|deadline|statute|appeal)\b/.test(raw))return [];
 const query=tokens(raw), pg=Number(raw.match(/\bpage (\d+)\b/)?.[1]);
 const selected=topics.map((t,i)=>{
  const title=norm(t.title),terms=norm(t.terms);
  const score=query.reduce((n,w)=>n+(title.includes(w)?5:terms.includes(w)?3: norm(t.finding).includes(w)?1:0),0)
    +(nci&&t.id==="nci"?40:0)+(/preferred language|language access/.test(raw)&&t.id==="nci"?30:0);
  return {t,i,score};
 }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score);
 const results:RetrievedPassage[]=[];
 if(!pg&&!/\b(methods?|sample|design|how many (respondents|participants|people took part)|who (responded|was surveyed|participated))\b/.test(raw)){
  for(const {t,i} of selected.slice(0,2)) results.push(passage(3100+i,"agency-aging-topic-"+t.id,"Comprehensive Aging Survey · "+t.title,"Pages "+t.start+"–"+t.end,t.finding+" "+t.limit+" Suggested follow-up. "+t.action+" "+t.follow,url+"#page="+t.start));
 }
 const hits=pg?[{n:pg,score:1}]:matchingPages(raw).filter(x=>x.n>=7&&x.score>=Math.min(query.length,2)).slice(0,2);
 if(!pg&&!results.length)results.push(passage(3099,"agency-metric-"+surveyId,"Comprehensive aging survey","Survey scope and priorities",overview+" "+method,url));
 for(const {n} of hits){
  if(!pageText(n))continue;
  results.push(passage(3200+n,"agency-aging-page-"+n,"Comprehensive Aging Survey · page "+n,"Report text",pageText(n)+" See the original PDF for chart labels, tables and footnotes.",url+"#page="+n));
 }
 return results;
}

