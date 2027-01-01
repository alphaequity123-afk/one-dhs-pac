export const assessmentId="mnchoices-assessment-tracking-and-review";
export const interviewId="heard-ii-interviews-about-access-to-hcbs";
export const route="/work/equity-data?source="+assessmentId;
export const completionUrl="https://public.tableau.com/app/profile/mn.dhs.long.term.services.supports/viz/AssessmentCompletionDashboard/AssessmentCompletion";
export const liveAssessment="https://public.tableau.com/views/AssessmentCompletionDashboard/AssessmentCompletion?:embed=y&:showVizHome=no&:tabs=no&:toolbar=yes&:language=en-US";
const cbsm="https://www.dhs.state.mn.us/main/idcplg?IdcService=GET_DYNAMIC_CONVERSION&RevisionSelectionMethod=LatestReleased&dDocName=";
export const processGuide=cbsm+"MNDHS-086472";
export const timelines=cbsm+"DHS-291132";
export const authorization=cbsm+"MNDHS-088706";
export const statute="https://www.revisor.mn.gov/statutes/cite/256B.0911";
export const heard="https://www.norc.org/content/dam/norc-org/pdf2024/HEARD%20Phase%20II%20Final%20Report_8.27.2024.pdf";
export const workforce="https://www.dhs.state.mn.us/main/idcplg?IdcService=GET_FILE&Rendition=Primary&RevisionSelectionMethod=LatestReleased&allowInterrupt=1&dDocName=MNDHS-086660";
export const servicePrograms=["mnchoices","long-term-care-consultation","lead-agency-review","waiver-case-management","hcbs-disability-waivers","elderly-waiver","alternative-care","essential-community-supports","cadi-waiver","dd-waiver","bi-waiver","cac-waiver","cfss","home-care","direct-care-workforce","informed-choice","person-centered-practices","clas","disability-hub-mn","county-tribal-relations","managed-care","hcbs-settings"];
export const isServiceProgram=(id:string)=>servicePrograms.includes(id);
export const serviceLimit="The public completion dashboard excludes open requests. Its timeliness measures cover county and Tribal Nation initial assessments only. An assessment count cannot tell you whether a service started.";
export const completionText="For 2025, the DHS MnCHOICES dashboard shows 19,762 of 36,044 initial assessments in the timing chart completed within 20 working days (54.8%). For 2024 it shows 11,853 of 20,898 (56.7%). The interval runs from referral to assessment activity using the state holiday calendar. The overall volume also includes managed care organizations.";
export const timingText="Minnesota Statutes 256B.0911, subdivision 17, addresses beginning an assessment and giving a completion estimate within 20 working days of request or recommendation. The DHS manual describes a general 20-business-day in-person completion timeline and special situations. Check the applicable guidance and expedite urgent requests. The dashboard alone cannot establish a violation.";
export const heardText="In HEARD II, community and lead agency interviews described reliance on word of mouth, difficult forms, interpretation barriers and problems finding providers. Participants also described how timely communication helped. Ask people who left the process which step they wanted help with. These experiences cannot establish how common a barrier is in any community.";
export const reviewText="Start with all requests for the same service over the same period. Follow that group through intake, assessment, eligibility and planning, authorization and provider availability, and first delivery. Count confirmed waits, other outcomes and unknowns separately. Recheck starts and hours delivered after changing one handoff.";
export const annualTiming=[
 {year:2024,within:11853,later:9045},
 {year:2025,within:19762,later:16282}
];
export type ServiceStep={id:string;name:string;title:string;example:string;inspect:string;lead:string;action:string;measure:string;voice:string;question:string;reference:string;source:string;tool:string;toolName:string};
export const serviceSteps:ServiceStep[]=[
 {id:"request",name:"Request",title:"Did the request reach someone who could act?",
 example:"Marisol wants morning support so she can keep her job. A community navigator helps her request an assessment. Her daughter gets a voicemail in English. Marisol had asked for information in Spanish and to be contacted directly.",
 inspect:"Check the original request or recommendation date, the agency that received it, the person’s agreement and the contact method they chose. Separate inquiries and repeat referrals from distinct requests. A transfer can hide time already spent waiting.",
 lead:"Intake lead",action:"Confirm who owns the next contact. Offer a qualified interpreter and an accessible confirmation directly to the person. Confirm receipt with the referring partner where permitted.",
 measure:"Compare acknowledged requests with all requests received. Count referrals with no confirmed receiving agency and keep their original dates.",
 voice:"How would you like to hear from the person arranging your assessment?",
 question:"MnCHOICES request — how do we check a referral that went unanswered?",
 reference:"DHS assessment requests and timelines",source:timelines,tool:"/access-and-support#language",toolName:"Find language assistance"},
 {id:"assessment",name:"Assessment",title:"Who is waiting for an assessment?",
 example:"The scheduler offers a date, but no interpreter has been booked. The appointment moves twice. A report of completed interviews will leave Marisol out until the interview takes place.",
 inspect:"Check request, referral, first contact, offer and assessment activity dates separately. Count open requests by time waiting. Separate a person’s preferred date from a delay arranging access. Keep missing or conflicting dates visible.",
 lead:"Assessment supervisor",action:"Review booking failures with scheduling staff and interpreters. Confirm the language, format and appointment with the person together. Escalate urgent needs through the applicable process.",
 measure:"Track the open count and oldest unresolved requests alongside completed assessments. Compare the share rescheduled for lack of communication support across equivalent periods.",
 voice:"What would make it easier for you to take part in the conversation?",
 question:"MnCHOICES assessment — how do I check interpreter delays and people still waiting?",
 reference:"DHS MnCHOICES assessment process",source:processGuide,tool:"/practice/clas",toolName:"Practice communication access"},
 {id:"plan",name:"Eligibility and plan",title:"Did the person get a plan they could use?",
 example:"Marisol completes the interview. She receives a list of services, but she is waiting for a separate financial determination. The list leaves her unsure which document is missing or whom to contact.",
 inspect:"Separate assessed need, program and financial eligibility, disability certification where required, the decision notice and support plan. Record the owner and next date for each unresolved step. Some checks run in parallel. An initial assessment review may be relevant when opening services is delayed.",
 lead:"Assessor and case manager",action:"Coordinate with the eligibility worker. Identify the outstanding decision, explain it in the person’s chosen language and check that the plan reflects the schedule they requested. Follow applicable notice and appeal procedures.",
 measure:"Separate pending decisions from denials, other choices and eligible people awaiting a usable plan. Compare plan receipt with plan completion and check that the person understood their options.",
 voice:"Which parts of the plan fit your day, and which parts still need to change?",
 question:"MnCHOICES eligibility and plan — what if the assessment is complete but the support plan is pending?",
 reference:"DHS assessment summary and support planning",source:processGuide,tool:"/dsd-operations?program=waiver-case-management#program-work",toolName:"Review case management decisions"},
 {id:"provider",name:"Authorization and provider",title:"Could a provider cover the agreed hours?",
 example:"Morning support is authorized. Two providers appear in the directory. One serves the area only after noon. The other has a morning opening but cannot confirm a start date.",
 inspect:"Check the service authorization, requested schedule, provider acceptance, staffing capacity and agreed start separately. A provider listed for the area may have no worker available at the needed hour.",
 lead:"Case manager and provider coordinator",action:"Verify the offer with the provider and the person. Record whether the obstacle is authorization, travel, shift coverage, accessible communication or another issue. Arrange follow-up and discuss backup options without assuming family availability.",
 measure:"Among authorized requests, count those without an accepted provider and those with a provider but no workable start date separately. Review by service, region and shift.",
 voice:"Would the time being offered let you keep your work schedule?",
 question:"MnCHOICES authorization and provider — how do we check provider availability after approval?",
 reference:"DHS support planning and service authorization",source:authorization,tool:"/one-dsd/workplace/project-practice/policy-tools?tool=readiness",toolName:"Check partner readiness"},
 {id:"delivery",name:"Service delivery",title:"Did support start and continue?",
 example:"A worker arrives on the first Monday. Two of the next four morning shifts go uncovered. Marisol misses work. Counting only the first visit would miss the problem she needed the service to solve.",
 inspect:"Compare agreed start, actual first service and subsequent planned and delivered hours. Verify what happened with the person. A billing delay, a requested postponement and a missed shift call for different responses.",
 lead:"Program lead and service coordinator",action:"Check immediately for unmet needs and follow the appropriate safety process. Agree on a backup with the person and provider. Review the next month’s shifts and ask if the arrangement allows the person to keep their commitments.",
 measure:"Among people whose agreed start date has passed, count on-time starts, late starts and those still waiting. Check missed hours separately and follow up on the outcome the person chose.",
 voice:"Were you able to leave for work when you planned to?",
 question:"MnCHOICES service delivery — how do we check first visits and missed shifts?",
 reference:"DHS direct care workforce survey, pages 13–14",source:workforce+"#page=14",tool:"/one-dsd/workplace/project-practice/policy-tools?tool=continuity",toolName:"Plan for interruptions"}
];
export const serviceUrl=(topic:string)=>route+"&topic="+topic+"#"+(serviceSteps.some(s=>s.id===topic)?"stage":topic);
export function serviceTopic(q:string):string|undefined{
 const mn=/\bmn ?choices?\b/.test(q);
 const context=mn||/\b(hcbs|ltss|waiver|home and community based services)\b/.test(q);
 if(/\b(heard ii|heard 2|heard phase ii|heard phase 2)\b/.test(q))return "interviews";
 if(/\b(eligibility rules?|who qualifies|am i eligible|appeal deadline|redesign|working group|release notes|login|technical support|password|training zone)\b/.test(q))return;
 if(!context&&!/assessment completion dashboard|from request to service|assessment to service/.test(q))return;
 const draft=serviceSteps.find(s=>q===s.question.toLowerCase().replace(/[^a-z0-9]+/g," ").trim());
 if(draft)return draft.id;
 if(mn&&/community interviews|community voices|cultural barriers/.test(q))return "interviews";
 if(/completion dashboard|assessment dashboard|assessment completion data|assessment timeliness data|timeliness dashboard|assessment completion rate|20 working days.*(rate|percent)|how many.*assessments.*(completed|timely)/.test(q))return "completion";
 if(/from request to service|assessment to service|service pathway|access gaps|compare (two )?groups|where.*(stuck|break|drop)|access disparities|five stages|access review|compare waiting|service starts by/.test(q))return "compare";
 if(/^mn ?choices? (assessment|authorization and provider|eligibility and plan|service delivery)$/.test(q))return q.endsWith("provider")?"provider":q.endsWith("plan")?"plan":q.endsWith("delivery")?"delivery":"assessment";
 if(/\b(workforce survey|direct care survey|lead agency review|ltss performance|ltss demographic|aging survey|workforce data)\b/.test(q))return;
 if(/no provider|provider (acceptance|availability|capacity|shortage)|find a provider|provider.*accept|waiting for (a )?provider|pending authorization|awaiting authorization|authorization (delay|pending)|waiting after approval/.test(q))return "provider";
 if(/first (visit|shift|service|delivery)|missed shifts?|services? (never|hasnt|havent|didnt|did not|not) start|service delivery|uncovered hours|authorized but|approved but|no service after|when.*services? (actually )?start/.test(q))return "delivery";
 if(/support plan|pending (eligibility|ma|decision)|financial determination|waiting for (a )?plan|eligibility.*pending/.test(q)&&!/eligibility criteria|manual|statute/.test(q))return "plan";
 if(/referral.*(lost|transfer|unanswered|intake)|initial request|request for (help|assistance)|intake|^mn ?choices? (request|referral)$/.test(q))return "request";
 if(mn&&/interpreter|language access|waiting|delay|timelines?|overdue|working days|business days|pending|how long|timely|reschedul/.test(q)||/waiting for (an )?assessment|assessment delay/.test(q))return "assessment";
 if(mn&&(/dashboard|completion|tracking|reporting/.test(q)||q==="mnchoices data"))return "completion";
}

