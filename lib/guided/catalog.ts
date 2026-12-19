/** Shared by navigation, the practice pages and Ask. IDs stay stable across label changes. */
export const goalNames = [
  "Eliminate Disparities", "Community Engagement", "Hiring and Retention",
  "Learning and Development", "Contracts and Procurement", "Communication and Accessibility"
] as const;
export const goalSections = ["disparities","engagement","retention","development","procurement","communication"];
export const steps = {learn:"Learn",practice:"Practice",plan:"Plan",act:"Act",review:"Follow up"} as const;
export type Step = keyof typeof steps;
export const policy = "https://mn.gov/dhs/assets/equity-policy_tcm1053-646921.pdf";
export const workPlan = "/learn/equity-toolkit/goals#equity-work-plan";
export const toolkit = "/learn/equity-toolkit";
export const employeeCulture = "https://dhs.peopleaccessculture.com/areas/employee-culture";
export type Resource = [string,string];
export type Task = {
  title:string; product:string; goals:number[]; consider:string; verify:string; outcome:string;
  links:Resource[];
};
export const tasks:Record<string, Task> = {
  notice: {
    title:"Write a clear notice", product:"Notice or letter", goals:[6,1],
    consider:"Which instruction is hard to follow? Which words or conditions must stay?",
    verify:"Ask a reader to explain the next step, deadline and how to get help. Check the original program guidance with its owner.",
    outcome:"Could readers take the right step on time? Look for clarification calls and missed deadlines by format or language.",
    links:[["Compare plain-language rewrites","/practice/plain-language"],["Revise a CFSS notice","/staff-scenarios/cfss-notice"],["Review a document","/document-review"]]
  },
  reminders: {
    title:"Change how reminders reach people", product:"Reminder options brief", goals:[1,2,6],
    consider:"Who might lose a reminder if you switch from letters to texts? What other ways can people choose?",
    verify:"Compare delivery and attendance patterns with what people say about shared phones, mail and preferred formats.",
    outcome:"Whose appointments are still being missed? Compare missed visits before and after the change and ask people what got in the way.",
    links:[["Practice with Gary and Kelly",toolkit+"/practice?guide=reminders#try-a-practice-decision"],["Use the Equity Analysis Toolkit",toolkit],["Plan language access","/practice/clas"]]
  },
  meeting: {
    title:"Plan a community meeting", product:"Participation plan", goals:[2,6],
    consider:"Which choices can people still change? How will people who cannot join the meeting influence them?",
    verify:"Confirm time, accessible participation options and the resources to follow through with the people involved.",
    outcome:"What changed because people contributed? Tell participants what changed and ask whose input is still missing.",
    links:[["Prepare for a conversation","/minnesota-communities/prepare"],["Explore community briefs","/minnesota-communities"],["Check the Culture Calendar","/calendar"]]
  },
  opportunity: {
    title:"Share opportunities fairly", product:"Assignment decision", goals:[3,4],
    consider:"Who gets visible work now? Which criteria would open up the next opportunity without placing an extra burden on someone?",
    verify:"Check who heard about past opportunities and who received time and support to try them.",
    outcome:"Compare access to the next assignments. Ask whether workload and support made participation realistic.",
    links:[["Practice workplace decisions","/one-dsd/workplace/practice"],["Leadership development","/learn/leadership/development"],["Employee Culture resources",employeeCulture]]
  },
  resistance: {
    title:"Respond to resistance to equity work", product:"Response and next steps", goals:[4,3],
    consider:"What was said or left undone? What effect did it have? Separate what you observed from your interpretation of intent.",
    verify:"Ask what would make the next action possible. Identify who can authorize resources or resolve a delay.",
    outcome:"Which commitment was kept? Did the barrier change for the people who raised it?",
    links:[["Respond to an access concern","/staff-scenarios/team-access-concern"],["Workplace practice","/one-dsd/workplace/practice"],["Leadership discussion kits","/learn/leadership/team-kits"]]
  },
  disparities: {
    title:"Understand a gap in outcomes", product:"Evidence and action brief", goals:[1,2],
    consider:"Who is missing from the data? Which part of the process could contribute to the difference?",
    verify:"Compare the groups, time periods and denominators. Check possible explanations with people affected before drawing conclusions.",
    outcome:"Did the difference narrow for the people facing the barrier? What explanations remain untested?",
    links:[["Interpret a pattern in data","/decisions/interpret-pattern"],["Research and evidence","/research-and-evidence"],["Review a proposed change","/decisions/review-change"]]
  },
  hiring: {
    title:"Prepare a structured interview", product:"Interview guide", goals:[3,6],
    consider:"Which skills are essential to the job, and what different ways could people demonstrate them?",
    verify:"Check with HR on approved procedures, accessible participation and consistent criteria before use.",
    outcome:"Could people demonstrate job skills in the agreed formats? Ask what barriers remained in the process.",
    links:[["Employee Culture resources",employeeCulture],["Practice a hiring decision","/one-dsd/workplace/practice"],["Leadership courses","/learn/leadership/courses"]]
  },
  procurement: {
    title:"Review a solicitation for barriers", product:"Procurement review note", goals:[5,1,6],
    consider:"Which requirements are necessary? Could an application step prevent a qualified provider from responding?",
    verify:"Ask the procurement lead to confirm mandatory conditions, outreach rules and permissible alternatives.",
    outcome:"Which providers could complete the process? Check for recurring questions or drop-offs with the procurement lead.",
    links:[["Contracts and procurement","/learn/adsa-goals#procurement"],["Review a proposed change","/decisions/review-change"],["Analyze a document","/document-review"]]
  },
  training: {
    title:"Lead a team learning session", product:"Team practice agenda", goals:[4],
    consider:"What decision will colleagues be able to handle differently? What would help them practice safely?",
    verify:"Offer multiple ways to contribute and a fictional situation people can work through without personal disclosures.",
    outcome:"Which change did the team try in everyday work? What evidence suggests it helped?",
    links:[["Team discussion kits","/learn/leadership/team-kits"],["Learning by role","/learn?view=role#roles"],["Employee Culture resources",employeeCulture]]
  },
  conversation: {
    title:"Prepare for a difficult conversation", product:"Conversation guide", goals:[2,4,6],
    consider:"What do you want to understand? What are you assuming about the other person’s priorities?",
    verify:"Check how the person wants to participate. Offer time and communication options and explain which decisions are still open.",
    outcome:"Did both parties understand the next step? Ask what was missed and agree on a way to reconnect.",
    links:[["Culture Navigator","/culture-navigator"],["Understanding into Action","/understanding-into-action"],["Everyday practice","/one-dsd/workplace/practice"]]
  }
};
export const pathFor = (task:string,step:Step,leader=false) => "/pathways/"+task+"/"+step+(leader?"?role=leader":"");
export const activityRows = Object.entries(tasks).flatMap(([id,t]) => [
  ["Practice · "+t.title, pathFor(id,"practice")], ["Draft · "+t.product,pathFor(id,"act")],
  ["Plan · "+t.title, pathFor(id,"plan")], ["Learn · "+t.title, pathFor(id,"learn")]
] as Resource[]);
export const resourceGroups:Record<string,Resource[]> = {
  "Learning and culture":[["Begin with equity","/start"],["Courses by role, task or topic","/learn"],["Community briefs","/minnesota-communities"],["Culture Navigator","/culture-navigator"],["Watch and listen","/audio-library"],["Cultural humility","/trainings/cultural-humility"],["Approaches to equity and their impact","/approaches-and-impact"],["Disability, rights, identity and belonging","/r/disability-rights-identity-and-belonging"],["Understanding into Action","/understanding-into-action"]],
  "Decisions and tools":[["Equity Analysis Toolkit",toolkit],["Review a proposed change","/decisions/review-change"],["Revise a notice or guidance","/decisions/revise-guidance"],["Interpret a pattern in data","/decisions/interpret-pattern"],["Follow a handoff","/decisions/handoff"],["Plan meaningful participation","/decisions/participation"],["Explain options clearly","/decisions/explain-choice"],["Analyze a document","/document-review"],["Work packets","/work-packets"],["Practice tracks","/practice-tracks"],["Tools by task","/learn/tools"]],
  "Community and workplace":[["Your work","/work"],["Workplace","/one-dsd/workplace"],["Inside DSD","/one-dsd/amplify/inside-dsd"],["Amplify Equity","/one-dsd/amplify"],["One DSD Team","/one-dsd/team"],["Reflections","/one-dsd/workplace/explore"],["Employee Culture",employeeCulture],["Leadership styles","/learn/leadership?full=1#find-a-style"],["Culture Calendar","/calendar"],["Across DHS","/across-dhs"]],
  "Policy, goals and evidence":[["DHS Equity Policy (PDF)",policy],["Six ADSA goals and videos","/learn/adsa-goals"],["Three-goal work plan",workPlan],["Research and evidence","/research-and-evidence"],["Library","/library"],["Topics A–Z","/topics"],["Equity in practice","/learn/equity-in-practice"],["Program introduction","/program-introduction"],["Take the tour","/walkthrough"]]
};
