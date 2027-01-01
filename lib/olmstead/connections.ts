// Program examples, not additional agency requirements. Keep this module light enough
// for both the static landing pages and the shared application shell.
export const planPdf = "https://mn.gov/olmstead/assets/Minnesota-Olmstead-Plan_tcm1143-778063.pdf";
export const appendix = "https://mn.gov/olmstead/assets/MN-Olmstead-Plan-Appendix_tcm1143-778062.pdf";
export const statePage = "https://mn.gov/olmstead/mn-olmstead-plan/about/";
export const reports = "https://mn.gov/olmstead/mn-olmstead-plan/documents/index.jsp";
export const planLabel = "Minnesota’s Olmstead Plan";
export const seeCase = (id:string) => "/olmstead?case=" + encodeURIComponent(id) + "#decision";
export const courseSlugs = [
  "dc-s23-minnesota-s-olmstead-plan-for-staff",
  "dc-l11-the-olmstead-decision-and-minnesota-s-olmstead-p",
  "dc-t82-the-olmstead-plan-as-cross-agency-work"
];
export const jobConnections:Record<string,[string,string,string]> = {
  executive: ["moves","A report celebrates more moves into the community. What changed in how people spend their day?","Pair each volume target with a question people affected can answer. Name who will review the answers and act on them."],
  managers: ["wait","A team meets its assessment deadline, but services still start late. Where does responsibility pass to the next team?","Review an unfilled-service example with the receiving partner. Agree who owns follow-up and set a review date."],
  supervisors: ["restraint","Could an improving monthly total hide repeated incidents for one person?","Use supervision to examine prevention and support patterns through the appropriate review process. Separate reports from people affected."],
  "policy-program": ["own-home","Would a new provider rule leave people free to choose a home and change their support?","Compare two policy options with people who would live with the result. Show the provision you would change."],
  "licensing-integrity": ["reporting","What can a difference between claims and incident reports establish?","Check coverage, reporting windows and lawful access before drawing conclusions. Document the next authorized review step."],
  "eligibility-public": ["applications","When a referral comes back incomplete, did the person ever receive usable instructions?","Trace one missing document through intake, routing and follow-up. Explain what happens next in a format the person chooses."],
  "data-research": ["work-hours","Which people disappear between employment authorization, service use and paid work?","Define each population separately. Show missing data and ask people whose experience is absent what the numbers cannot explain."],
  "finance-contracts": ["rural","Would a contract reward on-time rides while ignoring return trips no provider can offer?","Price a return-trip option and define what a provider would report about unmet requests. Ask riders to test the revision."],
  "enterprise-services": ["voice","Can a participant question a decision after a listening session ends?","Design a response process with accessible formats, a responsible office and a date for explaining what changed."],
  "admin-support": ["families","Can someone review the options before the meeting in the language and format they prefer?","Check the invitation, files, scheduling and access requests together. Leave time to change the agenda."],
  "technology-partners": ["technology","Does the form distinguish a declined option from one that was never offered?","Test with assistive technology users. Keep declined, unavailable and unknown separate, then check the resulting report."]
};
export const equityConnections = [
  ["wait","A statewide average can leave out people who are still waiting. Compare who reaches a first visit and who remains without support."],
  ["voice","Invite people who use services and direct support professionals to change the proposal before it is final. Explain what changed."],
  ["peer-access","Check whether recruitment, supervision and scheduling support people with lived experience in peer roles. Ask what helps them stay."],
  ["preparedness","Practice an accessible emergency response with people who use the service. Check whether the response worked in a realistic drill."],
  ["rural","In a transportation contract, ask how providers will identify trips people could not book. Include people who need a return trip."],
  ["applications","Test a referral instruction in the languages and formats people use. Find out which documents still get requested twice."]
] as const;
type Pair = readonly [string,string];
export const hubConnections: Record<string,Pair> = {
  start:["choice","What decision could someone make differently if they had real options?"],
  work:["wait","Where does an approved service turn into support someone can actually use?"],
  areas:["lease","A lease starts before home support is ready. Which partners can close the gap?"],
  learn:["employment","How can a student’s employment goal survive the move from school to adult services?"],
  leadership:["moves","What evidence would tell you whether people who moved have more control over their day?"],
  workplace:["peer-access","How could staffing and schedules allow a person to meet a peer before discharge?"],
  communities:["voice","Who had a chance to shape the proposal, and how will people hear what changed?"],
  topics:["technology","What would it take to try a device before deciding whether it fits?"],
  inside:["work-hours","When two teams share a job goal, who checks that support led to paid work?"],
  amplify:["home-choice","How could a team celebrate a move while letting the tenant define what went well?"],
  library:["choice","What can a support plan tell you about a person’s choices, and what would you need to ask?"],
  practice:["applications","A document was already supplied. Why did the person have to send it twice?"]
};
const groups: [RegExp,string,string][] = [
  [/^\/community-briefs/,"voice","How could someone who uses these services help decide which questions should be asked?"],
  [/^\/dhs-updates/,"applications","How would someone relying on this change learn what happens to their application?"],
  [/^\/courses\/dhs-equity-analysis-toolkit/,"wait","Which people may still be without services after the approval date?"],
  [/^\/r\/employee-life-cycle/,"peer-access","Where can people with lived experience shape a peer role before recruitment starts?"],
  [/^\/hcbs\/waiver-reimagine/,"moves","When a service model changes, which supports need to be in place before and after a move?"],
  [/^\/hcbs\/equity-questions|^\/equity-review|^\/practice\/(analysis-toolkit|measurement)|^\/learn\/equity-toolkit/,"wait","If a policy shortens approval time but people still wait for a worker, what else would you measure?"],
  [/^\/learn\/clas|^\/access-and-support|^\/practice\/(clas|plain-language)|^\/support/,"applications","Can someone follow the next step in the language and format they use, without another request for the same document?"],
  [/^\/minnesota-communities\/rural/,"rural","Whose plans depend on a connection that does not run after the last shift?"],
  [/^\/minnesota-communities|^\/community-outreach|^\/culture-navigator|^\/learn\/(cultural-humility|ethnocultural-empathy)/,"voice","Whose experience is missing from the invitation list? Ask what people want to change before offering options."],
  [/^\/work\/contracts|^\/learn\/racism-and-antiracism/,"rural","Which requests never enter the performance report because no provider could accept them?"],
  [/^\/learn\/hiring|^\/trainings\/psychological-safety|^\/one-dsd\/(workplace|team)/,"peer-access","Can colleagues with lived experience influence how support is offered, including when the first meeting happens?"],
  [/^\/learn\/leadership/,"moves","What would you ask people who moved before deciding that the change worked?"],
  [/^\/one-dsd\/amplify|^\/calendar/,"choice","How could the timing of a gathering help someone keep a routine they value?"],
  [/^\/practice\/disability\/(outreach|data)/,"voice","Which change can participants trace back to their own input?"],
  [/^\/practice\/disability\/employment/,"employment","Does a successful referral lead to a job the person wants?"],
  [/^\/practice\/disability|^\/practice\/manual-companion/,"choice","What support would let the person follow through on the choice they made?"],
  [/^\/research-and-evidence|^\/learn\/tools|^\/topics|^\/library/,"job-data","Who is missing when one program’s records stand in for everyone seeking employment?"],
  [/^\/across-dhs|^\/areas/,"lease","Who will coordinate the first day of housing and the first day of support?"],
  [/^\/work($|\/)|^\/my-work|^\/learn\/equity-in-practice/,"wait","Where might people still be waiting after a decision looks complete?"],
  [/^\/(program|about|user-guide|start|onboarding|glossary|audio-library|equity-policy|equity-centered-practice|equity-framework|walkthrough|understanding-into-action)/,"choice","What would meaningful choice look like in someone’s daily routine?"]
];
export function contextFor(path:string):Pair|undefined {
  const match=groups.find(([pattern])=>pattern.test(path));
  return match && [match[1],match[2]];
}
export function referenceFor(slug:string):Pair|undefined {
  if (/^(dc-(s23|t82|l11)-|minnesota-s-olmstead-plan-2026)/.test(slug)) return;
  const rules:[RegExp,string,string][]=[
    [/^employee-life-cycle/,"peer-access","How could someone with lived experience help improve hiring and support for peer roles?"],
    [/restraint|positive-support|restrictive-procedure/,"mechanical","What might a systemwide total hide about a change in one person’s experience?"],
    [/maltreatment|abuse-and-neglect/,"notification","Which handoff needs verification before assuming a concern has reached the responsible professional?"],
    [/assistive-tech|mnchoices/,"technology","Could someone try a tool and decide against it? How would that choice appear in the assessment?"],
    [/waiver|hcbs|home-and-community-based/,"wait","Where does a person wait between an authorized service and a first visit?"],
    [/employment-first|supported-employment|vocational-rehab/,"work-hours","What does a provider authorization tell you about actual work hours?"],
    [/person-centered|informed-choice|independent-living|community-integration|self-direction/,"choice","Which choice would change the person’s day, and who will check that it happened?"],
    [/housing|transition-from/,"home-choice","How much say did the person have in choosing where and with whom to live?"],
    [/transportation|transit-/,"rural","Does the service cover the journey home as well as the trip there?"],
    [/language-access|plain-language|interpretation|translation/,"applications","What can someone do with the instructions in their preferred language and format?"],
    [/community-engagement|cultural-humility|co-design/,"voice","What was still open for change when people were invited to participate?"],
    [/disability|olmstead/,"choice","What did the person say they wanted to be able to do?"]
  ];
  const match=rules.find(([pattern])=>pattern.test(slug));
  return match && [match[1],match[2]];
}

export const hcbsConnections:Record<string,[string,string]> = {
  "options": [
    "home-choice",
    "Who chose this home?"
  ],
  "planning": [
    "choice",
    "Can the person do what the plan describes?"
  ],
  "assessment": [
    "technology",
    "Could the person try the technology?"
  ],
  "waivers": [
    "wait",
    "Who is still waiting for support?"
  ],
  "waiver-reimagine": [
    "moves",
    "What changes after the move?"
  ],
  "self-direction": [
    "own-home",
    "Who chooses the support at home?"
  ],
  "notices": [
    "applications",
    "Can someone supply a missing document once?"
  ],
  "providers": [
    "mechanical",
    "How do teams phase out restraint?"
  ],
  "lead-agencies": [
    "lease",
    "Who coordinates the move and the first visit?"
  ],
  "policy-change": [
    "work-hours",
    "How could the change affect hours of paid work?"
  ],
  "access": [
    "rural",
    "Are unfilled return trips visible?"
  ],
  "thinking-partner": [
    "voice",
    "Who could shape the decision early enough?"
  ]
};
