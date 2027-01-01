// The snapshot and annual measures have different denominators. Keep the source values separate.
export const peopleId="ltss-demographic-dashboard";
export const outcomesId="ltss-performance-dashboard-by-lead-agency";
export const reviewsId="hcbs-lead-agency-review-findings";
export const staffingId="direct-support-workforce-survey-2025";
export const ltssPages=[peopleId,outcomesId,reviewsId,staffingId];
export const ltssLabels=["Who receives support","Service outcomes","Lead agency reviews","Workforce and delays"];
export const ltssHref=(id:string,place="",group=0)=>"/work/equity-data?source="+id+(place?"&topic="+place:"")+(group?"&group="+group:"");
export const reviewReport="https://www.developtoolmn.org/dhs/assets/rd4-final-compliance-dashboard_tcm1053-499603.pdf#page=1";
export const reviewDirectory="https://developtoolmn.org/dhs/hcbs-lead-agency-review/reports-data/round-five-reports/index.jsp";
export const staffingFile="/direct-care-workforce-survey-2025.pdf";
export const tableGlossary="https://mn.gov/dhs/partners-and-providers/news-initiatives-reports-workgroups/long-term-services-and-supports/public-planning-performance-reporting/performance-reports-glossary/index.jsp";
export const tableau=(id:string)=>"https://public.tableau.com/views/"+(id===peopleId?"LTSSDemographicDashboards":"LTSSPerformanceMeasures")+"/HomePage?:embed=y&:showVizHome=no&:host_url=https%3A%2F%2Fpublic.tableau.com%2F&:embed_code_version=3&:tabs=no&:toolbar=yes&:animate_transition=yes&:display_static_image=no&:display_spinner=no&:display_overlay=yes&:display_count=yes&:language=en-US"+(id===peopleId?"&publish=yes":"")+"&:loadOrderID=0";
type Pair=[number,number];
export type Place={key:string;name:string;total:Pair;hcbs:Pair;rates:[Pair,Pair,Pair,Pair];report?:string;plan?:string;question:string};
export const groups=["All LTSS recipients","Older adults","People with developmental disabilities","People with other disabilities"];
// DHS Tableau, Summary (January), and first performance measure > Overall > data table (fiscal year).
// In each pair, 2020 comes first and 2024 second. Rates are percentage values, not fractions.
export const statewide:Place={key:"minnesota",name:"Minnesota",total:[124309,135724],hcbs:[110305,124320],rates:[[88.12,90.86],[75,79.53],[95.71,97.21],[95.42,96.36]],question:"Did people have a choice of setting and a provider who could deliver the hours they needed?"};
export const counties:Place[]=[
 {key:"clay",name:"Clay",total:[1435,1487],hcbs:[1293,1343],rates:[[88.44,89.89],[72.81,73.65],[97.90,98.11],[95.33,96.16]],question:"The share for older adults changed less than the overall share. How often did the first available provider meet the person’s schedule and transportation needs?"},
 {key:"hennepin",name:"Hennepin",total:[32408,35965],hcbs:[29256,33434],rates:[[90.02,92.59],[80.44,84.34],[94.18,95.98],[95.24,96.76]],report:"DHS-8488Z-ENG",plan:"DHS-8489Z-ENG",question:"The overall share was above the state figure in FY 2024. The share for people with developmental disabilities was below it. Which options did people want, and which could start when needed?"},
 {key:"olmsted",name:"Olmsted",total:[2521,2622],hcbs:[2247,2418],rates:[[86.86,90.95],[72.71,78.22],[97.26,99.68],[93.67,95.94]],report:"DHS-8488AX-ENG",question:"The overall share was close to the state figure in FY 2024. If a person had a provider, could they also get a backup when a shift went uncovered?"},
 {key:"ramsey",name:"Ramsey",total:[17980,19847],hcbs:[16486,18649],rates:[[91.93,93.66],[83.72,88.05],[92.23,95.12],[97.04,96.83]],question:"The overall share rose while the share for people with disabilities other than developmental disabilities edged down. How did the group size and the mix of available services change?"},
 {key:"st-louis",name:"St. Louis",total:[5115,5104],hcbs:[4382,4540],rates:[[84.20,88.21],[71.30,75.76],[97.21,98.36],[92.37,94.79]],report:"DHS-8488BN-ENG",plan:"DHS-8489BN-ENG",question:"January LTSS counts fell slightly while HCBS counts rose. Did people outside population centers have the same range of providers and start dates?"}
];
export const findPlace=(key?:string)=>counties.find(c=>c.key===key);
export const count=(n:number)=>n.toLocaleString("en-US");
export const reviewFacts="DHS reviewed 6,851 case files in Round 4 (April 2019 to August 2023). A support plan was completed in the last year on 97% of the relevant reviews. The timeline from assessment to plan was met on 72%. Check the applicable timeline, then verify the first delivered service separately.";
export const workforceFacts="In the voluntary 2025 DHS direct care workforce survey, 30 respondents reported waiting 10–12 months to start a service because of staffing shortages. In a separate question, 28 reported going without services for that long. The groups may overlap. Compare requested start dates, first visits and unfilled hours separately.";
export const publishedPrograms:Record<string,string[]>={
 [peopleId]:["bi-waiver","cac-waiver","cadi-waiver","dd-waiver","nursing-facilities","icf-dd","lead-agency-review"],
 [outcomesId]:["home-care","cdcs","employment-services","informed-choice","county-tribal-relations","direct-care-workforce","waiver-case-management","olmstead-plan","nursing-facilities","icf-dd"],
 [reviewsId]:["mnchoices","elderly-waiver","alternative-care","bi-waiver","cac-waiver","cadi-waiver","dd-waiver","person-centered-practices","informed-choice"],
 [staffingId]:["lead-agency-review","hcbs-disability-waivers","elderly-waiver","hcbs-settings"]
};
export const ltssTerms:Record<string,string>={
 [peopleId]:"LTSS recipients January demographics age race ethnicity languages institutional HCBS population served county Tribal Nation",
 [outcomesId]:"LTSS outcomes fiscal years 2020 2024 HCBS share higher needs at home provider controlled CDCS employment earnings spending costs lead agency",
 [reviewsId]:"LTSS HCBS assessment to support plan timelines Round 4 compliance Round 5 corrective action remediation",
 [staffingId]:"LTSS direct care staffing shortages start delays missed shifts workforce wait first visit"
};
export const countyKeys= counties.map(c=>c.name).join(" ");
export const ltssUse:Record<string,string>={
 [peopleId]:"Compare January 2020 and January 2024 snapshots. Check language and age patterns before planning outreach.",
 [outcomesId]:"Compare the same group across fiscal years 2020–2024. Check local review findings and ask people which services they could actually start.",
 [reviewsId]:"Separate a delay in completing a plan from a delay finding a provider. Check the agency’s report and response.",
 [staffingId]:"Compare new starts with service interruptions. Check filled hours and whether the backup arrangement worked."
};
export const groupText=(i:number)=>i===0?"all LTSS recipients":groups[i].toLowerCase();
export function groupIndex(raw:string){
 const latestGroup=raw.match(/\b(?:all (?:ltss )?recipients|all groups|older|seniors?|non dd|other disabilities|developmental|dd)\b/g)?.at(-1);
 return !latestGroup?0:/older|senior/.test(latestGroup)?1:/non dd|other disabilities/.test(latestGroup)?3:/developmental|dd/.test(latestGroup)?2:0;
}
export function countySlug(id:string,c:Place,raw:string){
 const group=id===outcomesId?groupIndex(raw):0;
 return "agency-ltss-"+(id===peopleId?"people-":"outcomes-")+c.key+(group?"-"+group:"");
}
export function ltssMatch(raw:string,exact?:string){
 if(exact)return ltssPages.includes(exact)?exact:undefined;
 if(/\b(eligibility|eligible|qualify|apply for|statute|appeal|rule|requirements?|employment first|nci ad|aging survey)\b/.test(raw))return;
 const context=/\b(ltss|long term services|long term supports|hcbs|home and community based services)\b/.test(raw);
 const review=/lead agency review|round (4|four|5|five)|assessment to (support )?plan/.test(raw);
 if(review&&(context||/lead agency review|compliance|timelines?|support plan/.test(raw)))return reviewsId;
 if(/^ltss$|^long term services and supports$/.test(raw))return peopleId;
 if((context||/direct (support|care)/.test(raw))&&/staffing|workforce|shortages?|unfilled|missed shifts|delays? (in )?starting|wait(ing|ed)? to start/.test(raw))return staffingId;
 if(!context)return;
 if(/outcome|performance|fiscal|share|percent|proportion|how well|higher needs|provider controlled|cost per|cdcs use|institutional spending|\bltss\b.*(spending|costs?|employment|at home|cdcs)/.test(raw))return outcomesId;
 if(/demographic|dashboard|population|recipients?|snapshot|data|how many|served|who (gets|uses|receives)|spoken|language|compare|county|statistics/.test(raw))return peopleId;
}
export function ltssFact(id:string,raw:string,c=statewide){
 const name=c===statewide?c.name:c.name+" County";
 if(id===reviewsId)return reviewFacts;
 if(id===staffingId)return workforceFacts;
 if(id===peopleId){
  if(/language/.test(raw)&&c===statewide)return "The January 2024 Minnesota LTSS summary shows 5,361 people recorded under Somali, 3,814 under Hmong, 1,303 under Karen, 1,210 under Spanish and 1,097 under Russian. The dashboard lists selected languages. Ask each person about communication preferences.";
  return name+" had "+count(c.total[0])+" LTSS recipients in January 2020 and "+count(c.total[1])+" in January 2024. The corresponding home and community-based services (HCBS) counts were "+count(c.hcbs[0])+" and "+count(c.hcbs[1])+". These are monthly snapshots. Use fiscal-year data for the HCBS share.";
 }
 if(/employment|spending|at home|higher needs|cdcs|cost per|provider controlled/.test(raw))return "Use the performance dashboard for FY 2020–2024. Choose the chart icon for "+(/employment/.test(raw)?"working-age employment or competitive employment":/spending|cost/.test(raw)?"per-person costs or the share of spending":/cdcs/.test(raw)?"Consumer Directed Community Supports use":"services at home or services for people with higher needs")+". Choose the lead agency and check the recipient group and calculation. A community setting alone does not establish that the person lives in their own home.";
 const i=groupIndex(raw);
 const values=c.rates[i];
 return "Among "+groupText(i)+" in "+name+", "+values[0].toFixed(2)+"% received HCBS in FY 2020 and "+values[1].toFixed(2)+"% in FY 2024."+(c===statewide?"":" Statewide, the FY 2024 figure for the same group was "+statewide.rates[i][1].toFixed(2)+"%.")+" The denominator is LTSS recipients in that group. Check the lead agency review and first service dates before attributing a difference to staffing.";
}

