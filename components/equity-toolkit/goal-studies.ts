// Fictional training cases. The outcome in each pair is a success, so higher rates are better.
// Measures are practice observations. A comparison alone cannot identify a cause.
export type Study={
 id:string;area:string;name:string;example:string;goal:number;work:string;
 why:string;proposal:string;prepare:string;groups:[string,string];counts:[number,number,number,number];
 metric:string;test:string;steps:string[];decision:string;choices:[string,string][];verify:string;
};
export const studies:Study[]=[
{
 id:"travel",area:"service",example:"appointment",goal:0,name:"Who can use the travel benefit?",work:"A recommendation on paying for travel to an assessment",
 why:"A benefit can reach people unevenly when they have to pay first. A payment report only shows people who managed to get there.",
 proposal:"A program pays back travel costs after an assessment. A director wants to renew the policy because almost every submitted claim was paid. A resident explains that the $64 round trip cost more than she could advance. Her name never reached the claims report.",
 prepare:"Put the travel policy and the payment report side by side. Identify who controls the payment terms. Ask the scheduler for the appointments that never became claims. Invite people who missed assessments into the review.",
 groups:["Trips under $40","Trips of $40 or more"],counts:[120,108,80,44],metric:"assessments attended",test:"Raise the second group’s attendance by 12. How much of the gap would remain? What evidence would connect that change to travel cost?",
 steps:[
 "Help people complete an assessment they choose, even when they cannot advance the fare. Count attendance for every scheduled person over the same period. Separately track rescheduling by choice.",
 "In a pilot month, 108 of 120 people with lower estimated fares attended, compared with 44 of 80 with higher fares. That is 90% versus 55%. The 76% overall figure hides a 35 percentage point gap. Estimates include nonattenders. Distance, weather, transportation access and appointment times could also matter.",
 "Ask people who missed visits what options they had before the trip. Offer accessible ways to participate. Ask rural partners about wheelchair-accessible rides and travel hours. Examine differences by race and language where reliable and appropriate. Fare is no substitute for either.",
 "A faster reimbursement still requires cash up front. A prepaid ride may solve that problem but a single carrier could leave some towns out. Compare a choice of accessible prepaid options with the current method. Keep reimbursement available where it works.",
 "Request a cost and authority review from the program owner and finance. Price cancellations and coverage gaps. If approved, test prepaid travel in two areas, with an alternate provider and a named contact for a missed pickup.",
 "After 60 days, compare attendance and days to assessment in each fare group. Ask whether anyone still paid up front or lost a ride. If attendance rises while accessible pickups fail, reopen the provider terms and report back to participants."],
 decision:"Finance can shorten reimbursement time this month. What would you recommend?",
 choices:[["Pay within two days","That helps people who can advance the money. The resident still needs $64 before she can travel. Keep her in the denominator."],["Test prepaid rides with a choice of carriers","That tests the advance-payment barrier. Verify coverage, cost and accessible vehicle availability before calling the pilot successful."]],
 verify:"Which people are absent from the claims report, and who can tell you why?"
},
{
 id:"sites",area:"engagement",example:"partner-input",goal:1,name:"Where should enrollment help be offered?",work:"A site recommendation and a response to participants",
 why:"People can identify barriers that demand figures hide. Their advice matters when it can still change the site, hours or use of funds.",
 proposal:"A program has money for two enrollment clinics each month. Staff propose two weekday sessions at the busiest county office. The sign-in sheet shows strong demand. A disability advisory group points out that the last accessible bus leaves before the afternoon session ends.",
 prepare:"Find the last date the room booking can change. Invite those who could not attend, community navigators, transportation partners and people who use language assistance. Explain the two-session limit up front.",
 groups:["Weekday office invitations","Evening neighborhood invitations"],counts:[80,48,40,30],metric:"enrollments completed",test:"Try 16 evening completions. Would that change your recommendation? Ask who was invited, why the groups differ and whether people could choose a location.",
 steps:[
 "Choose a location and time that lets people complete enrollment and get home. A large attendance sheet cannot tell you who stayed away. Track completed enrollments among people invited, including those who did not attend.",
 "Last month 48 of 80 invitees completed enrollment at the office. A small neighborhood trial reached 30 of 40. The office served more people. Completion was higher in the trial, 75% versus 60%. Different invitations, staffing and hours keep this from being a controlled comparison.",
 "The first survey went only to attendees and only in English. At an accessible listening session, riders identify the departure time. A community group says a translated flyer alone will not help people complete forms. Ask which languages and formats people prefer. Provide interpretation. Follow the applicable separate process for Tribal consultation.",
 "Keep one office session and test a neighborhood session with interpretation, an accessible return trip and a choice of appointments. People who work evenings still have the daytime option. Record the request for a third session and explain the funding limit.",
 "The program lead checks room access, privacy and hours before booking. The outreach specialist confirms language support and sends the revised schedule back through the people who shaped it. Invite corrections before the first clinic.",
 "Compare completion, wait times, unmet language requests and return-trip problems after two months. Share the result with participants in their requested formats. Name the next date the location may change and who will respond."],
 decision:"The reservation deadline is Friday. What can participants still change?",
 choices:[["Book both rooms and invite feedback afterward","You can improve the next cycle, but people who cannot use these sites lose this one. Tell participants exactly when their advice could first take effect."],["Hold one date while riders test two locations","Ask the venue to hold the date and verify access before committing funds. Explain which suggestion changed the booking and which option could not be funded."]],
 verify:"What would be different in the booking request because someone spoke up?"
},
{
 id:"mentors",area:"workforce",example:"onboard",goal:2,name:"Who gets an experienced mentor?",work:"A revised onboarding plan and a two-year retention check",
 why:"Informal access to coaching can determine who gets complex assignments, stays and advances. When experienced workers leave, residents may need to explain their situation again.",
 proposal:"A benefits unit assigns mentors by personal request. The newest reviewer on a remote shift has never observed a complex review. A manager proposes another recruiting campaign after noticing turnover. Before spending the funds, look at what happens after hiring.",
 prepare:"Ask HR to define the hiring cohort, transfers and departures. Invite staff on every shift to describe access to mentoring privately. Ask who controls protected time and workload. Avoid publishing small groups.",
 groups:["Assigned a mentor in month one","No mentor in month one"],counts:[60,51,40,24],metric:"employees still in the unit at two years",test:"Move five transfers out of both the numerator and denominator only if they were counted in both. Explain how your definition affects the finding.",
 steps:[
 "Give every new reviewer early access to supervised practice. Track mentor assignment within 30 days and retention at two years for the same hiring cohort. Keep internal promotions separate from avoidable departures.",
 "Of 60 reviewers matched early, 51 stayed two years. Of 40 without a match, 24 stayed. The 25 percentage point gap is a signal. Shift, supervision and promotion opportunities may influence both mentoring and retention. These numbers cannot establish racial impact.",
 "Ask HR to examine assignment and retention by race and other relevant factors with privacy protections. Invite voluntary stay interviews across locations. Ask when staff first received feedback on a difficult file and what kept them from asking for help. Return themes without personal details.",
 "A voluntary sign-up rewards people who already know whom to ask. Offer a scheduled match on every shift and a choice to change mentors. Make advanced assignments visible. Rotate the mentoring work so it does not repeatedly fall on one colleague.",
 "The supervisor reserves paid time for observation and covers the mentor’s files. HR reviews assignment criteria. Ask employees privately at 30 and 90 days whether they have received feedback they can use.",
 "Review match rates and access to complex assignments each quarter, then compare two-year retention in mature cohorts. Also check reassigned files and repeat requests for information. Investigate stalled progression even if staffing totals rise."],
 decision:"You can fund one improvement this quarter. What would you pilot?",
 choices:[["Add a mentor directory","Names help, but people on the late shift may still find no one available. Record whether a meeting actually happened."],["Schedule a supported review on every shift","This makes access visible. Check who covers the mentor’s workload and whether staff receive comparable feedback and assignments."]],
 verify:"How would you tell the difference between an assigned mentor and useful support?"
},{
 id:"language-practice",area:"training",example:"on-job",goal:3,name:"Can every shift arrange an interpreter?",work:"A practice assignment, coaching plan and service check",
 why:"Staff need opportunities to practice across differences. Knowing where a guide lives matters little to someone waiting for an interpreter if the employee cannot arrange one.",
 proposal:"Every employee completed an online lesson on language access. A supervisor sees staff delaying evening intake until a bilingual coworker returns. In a practice visit, a participant says they prefer an interpreter even though a relative is present. Who can honor that choice now?",
 prepare:"Bring in a trainer, staff from different shifts, the language access coordinator and a community advisor. Identify which steps are within staff authority. Ask for a demonstration using a fictional file.",
 groups:["Day shift practice attempts","Evening practice attempts"],counts:[30,27,20,9],metric:"successful interpreter arrangements in practice",test:"Suppose six more evening attempts succeed after a coached exercise. What would you need to observe in real service before crediting the training?",
 steps:[
 "Build a skill staff can demonstrate. Ask a person’s communication preference, locate the authorized resource, arrange qualified help and explain what happens if the first option is unavailable.",
 "All 50 completed the lesson. In equivalent practice tasks, 27 of 30 day staff and 9 of 20 evening staff arranged help. That is 90% and 45%. A missing evening account or inaccurate directory could produce the same result as a skill gap.",
 "Ask evening staff to show the exact point where they stopped. Ask participants privately whether staff addressed them directly and offered meaningful choices. Check assumptions about language, family and culture. A bilingual coworker should not carry the whole training.",
 "If the directory is outdated, fix it first. If staff hesitate to ask, let them practice with feedback. Compare another general presentation with a short coached exercise during paid time on each shift.",
 "The coordinator verifies coverage and the backup route. A trainer models a respectful question and a supervisor protects time to retry it using an unfamiliar language request. Provide an accessible version and a way to give private feedback.",
 "After a month, repeat the exercise with a different situation. Compare actual appointment delays and whether requested support was provided. If the skill improves but delays persist, return the coverage problem to the contract owner."],
 decision:"A staff member knows the steps but cannot sign in after 5 p.m. What comes first?",
 choices:[["Repeat the online lesson","You may reinforce the sequence, but no amount of repetition restores access. Identify the account owner and interim route."],["Test evening access and rehearse a backup","This separates access from skill. Verify that the participant gets help while the underlying issue is addressed."]],
 verify:"What would the participant experience differently after the coaching?"
},
{
 id:"service-lots",area:"procurement",example:"contracts-grants",goal:4,name:"Must one vendor cover every county?",work:"A procurement options memo with a coverage test",
 why:"Contract structure can determine which capable organizations can compete and where service is available. A statewide promise offers little assurance about the last mile.",
 proposal:"A draft solicitation bundles navigation services in twelve counties into one award. An experienced organization serving three rural counties cannot bid alone. The incumbent’s map covers all twelve, but some communities had no in-person appointments last quarter.",
 prepare:"Before terms are final, ask procurement what market research is permitted. Gather service records, local capacity information and input from residents. Keep the same information available to all potential bidders through authorized channels.",
 groups:["Requests in hub counties","Requests outside hubs"],counts:[160,144,80,44],metric:"requests met within the promised time",test:"Try 64 timely appointments outside hubs. What coverage condition would make an improvement verifiable without predicting who wins?",
 steps:[
 "Seek reliable navigation within the promised time for every county. Compare contract structures for service capacity, administrative cost and the ability of qualified vendors to compete.",
 "In the example, 144 of 160 hub requests and 44 of 80 outside hubs were met on time. A county on a map may have no appointment when needed. Check how unfilled requests were recorded and whether outreach reached organizations outside the usual network.",
 "Through permitted outreach, ask organizations what prevents them from proposing. Ask residents which services require local presence and which can be remote. Invite organizations serving distinct racial and language communities without assuming whom they represent.",
 "Compare one statewide agreement with regional lots and a coordinated referral standard. Smaller lots may create an opening for regional expertise. Multiple agreements can create gaps at county borders. Specify who owns a transfer and what happens if a lot draws no bids.",
 "The procurement lead reviews permitted terms and outreach. Finance prices oversight and travel. The contract manager defines a timely appointment, language coverage, referral acceptance and an escalation path. Test the reporting format before release.",
 "Compare interested organizations, responsive proposals and actual service starts by region. Ask people who waited whether the appointment met their needs. If more vendors compete but coverage stands still, use the agreed contract review process."],
 decision:"What should the director receive before the solicitation is released?",
 choices:[["A map and total vendor count","A map documents intended reach. It cannot tell the director who could actually get an appointment or which requirement limits competition."],["A comparison of lots, referrals and actual coverage","Now the director can weigh local capacity against oversight and transfer risks. Ask procurement to review feasibility before changing the terms."]],
 verify:"Which statement in the solicitation could a contract manager check against a real request?"
},
{
 id:"proof-of-receipt",area:"technology",example:"mobile",goal:5,name:"Can a person tell whether a document arrived?",work:"An accessible confirmation message and a release test",
 why:"People need to understand the next step and be able to act on it in their preferred language and format. An upload log cannot establish that the message reached them.",
 proposal:"A new portal accepts proof of income. A green check appears for three seconds and disappears. The translated page switches to English after upload. A person using a screen reader sends the file again because there is no confirmation they can find.",
 prepare:"Include program staff who know what receipt means, language reviewers, accessibility testers, a technology partner and people who use assistive technology or translated pages. Use invented documents only.",
 groups:["Standard page test","Translated page test"],counts:[40,36,40,24],metric:"participants who could find and explain the receipt",test:"If both groups reach 36 successes, what access barriers could still be hidden? Look at screen-reader use within each language and the people who never reached upload.",
 steps:[
 "A person should be able to confirm receipt, distinguish receipt from approval, know what to do next and recover the message later. Define success by asking people to show and explain the confirmation in their preferred format.",
 "The system accepted all 80 test uploads. On the standard page 36 of 40 participants could explain the receipt. On the translated page 24 of 40 could. Translation loss, a temporary visual cue and navigation order are separate issues. Do not infer a person’s language from race.",
 "Ask participants to demonstrate where they would return tomorrow. Test keyboard, screen reader, mobile and preferred languages together. Ask language partners to review what the translated wording implies about approval. Use community briefs for context and confirm preferences directly.",
 "Compare a longer green check with a persistent receipt announced to assistive technology. A receipt could read, “Your file arrived on June 3. A reviewer still needs to check it. You can find this receipt in Documents.” Avoid sensitive details in shared-device notifications.",
 "The program owner checks accuracy, the language team reviews each message, and technology partners verify focus, announcement and retrieval. Test a supported alternative for people who cannot use the portal. Resolve defects before recommending release.",
 "Retest with new participants. Track repeat uploads and people who cannot find the confirmation. If repeat uploads fall, verify that people still complete the task. Give testers an accessible account of what changed."],
 decision:"Which test would you add before release?",
 choices:[["Check that an upload landed in the database","That verifies storage. A person may still be unsure, lose time or send duplicate records."],["Ask someone to retrieve the receipt the next day","Ask what the receipt means and whether any action remains. Repeat in the requested language and with assistive technology, then check the underlying record."]],
 verify:"What could someone confidently do on their own after reading your message?"
}
];
export const assignments:Record<string,[number,string,string]>={
 executive:[4,"Review the proposed twelve-county award","Ask for the cost of administering regional awards alongside actual timely appointments. Record the condition under which you would send the proposal back."],
 managers:[1,"Choose the clinics to fund","Protect a decision date and resources for interpretation. Record which site changed after riders tested the return trip."],
 supervisors:[2,"Review a new employee’s first month","Put a supervised file review on the late shift schedule. Check 30 days later who received useful feedback and who covered the mentor’s work."],
 "policy-program":[0,"Revise a travel policy","Mark the sentence that makes the resident advance $64. Draft a prepaid option for review and identify the authority needed to test it."],
 "licensing-integrity":[4,"Check a claim of statewide coverage","Trace a sample from the original appointment request through referral and delivery. Record missing evidence separately from a verified failure."],
 "eligibility-public":[5,"Clarify what a receipt means","Try explaining the difference between an uploaded file and an approved application. Report where a person using a screen reader loses the next step."],
 "data-research":[0,"Find the missing denominator","Link scheduled assessments with travel claims in the fictional sample. Explain why paid claims omit people who never obtained a ride."],
 "finance-contracts":[4,"Price two contract structures","Include travel and oversight in each estimate. State what evidence of rural service would need to accompany a vendor’s invoice."],
 "enterprise-services":[2,"Review access to advancement","Work with HR on a two-year cohort comparison. Include voluntary stay interviews and identify how small groups will be protected."],
 "admin-support":[1,"Check the booking before it is final","Compare room availability, accessible return trips and interpreter hours. Hold a workable alternative and send the revised options to participants."],
 "technology-partners":[5,"Write a release test","Specify how a user finds a receipt tomorrow by keyboard and in a chosen language. Ask the program owner to verify the meaning of the message."]
};

