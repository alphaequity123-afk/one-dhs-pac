import { AREAS } from "@/lib/workforce/areas";
import { PROGRAMS, PROGRAM_ALIASES } from "@/lib/workforce/programs";
import operations from "@/data/olmstead/operations.json";
import type { RetrievedPassage } from "./retrieve";

// Program links are learning associations, never delegated authority. Preserve the program inventory's qualifications.
const crosswalk:Record<string,string>={
"hcbs-disability-waivers":"waivers","cadi-waiver":"cadi","bi-waiver":"bi","cac-waiver":"cac","dd-waiver":"dd","waiver-reimagine":"reimagine","person-centered-practices":"support","informed-choice":"support","mnchoices":"mnchoices","community-based-services-manual":"dsd","waiver-case-management":"case","cdcs":"cdcs","cfss":"cfss","employment-services":"employment","db101":"employment","ma-epd":"employment","dwrs":"dwrs","lead-agency-review":"lead","hcbs-settings":"settings","positive-supports":"positive","intervention-respite-redesign":"respite","evv":"evv","family-support-grant":"fsg","sils":"fsg","day-services":"day","icf-dd":"waivers","autism-eidbi":"eidbi","disability-hub-mn":"hub","olmstead-plan":"adsa","direct-care-workforce":"workforce",
"elderly-waiver":"elderly","alternative-care":"elderly","essential-community-supports":"elderly","long-term-care-consultation":"mnchoices","relocation-service-coordination":"moving","home-care":"homecare","nursing-facilities":"facility","adult-protection":"protect","senior-nutrition":"aging","indian-elder-desk":"tribal","deaf-hard-of-hearing-services":"deaf",
"medical-assistance":"hca","minnesotacare":"hca","health-care-renewals":"eligibility","application-help":"granthca","smrt":"eligibility","tefra":"eligibility","managed-care":"managed","mhcp-provider-enrollment":"claims","estate-recovery":"hca",
"crisis-response":"crisis","adult-mental-health":"adultmh","childrens-mental-health":"childmh","ccbhc":"bha","substance-use-disorder":"sud","behavioral-health-homes":"bha","recovery-residences":"sud",
"housing-support":"hs","general-assistance":"income","msa":"income","emergency-services-program":"shelter","homeless-grants":"housing","housing-access-services":"has","social-security-advocacy":"income","shelter-linked-mental-health":"shelter","resettlement":"rpo",
"licensing":"oig","background-studies":"studies","program-integrity":"integrity","maltreatment-investigations":"protect","workforce-development":"employee","recruitment-retention":"employee","equity-policy-toolkit":"leadership","clas":"access","tribal-urban-indian-relations":"tribal","community-relations-ceclc":"external","public-communications":"access","county-tribal-relations":"external","legislative-relations":"legislative","strategy-performance":"leadership","research-irb":"leadership","contracts-grants-procurement":"contracts","budget":"finance","appeals":"appeals","civil-rights-ada":"access","rulemaking-data-practices":"appeals","agency-direction":"directions"
};
const actions:Record<string,[string,string]>={
  eligibility:["Eliminate disparities","Compare completed decisions with all requests, including those still waiting. Who could not complete a step?"],
  "service-design":["Community engagement","Whose input could change the design before approval? Show what changed and report back."],
  notices:["Communication and accessibility","Test whether the person can understand the options, deadline and next step in their preferred format and language."],
  engagement:["Community engagement","Who has been missing from the discussion? Offer a way to shape the decision before it is final."],
  "individual-planning":["Community engagement","Ask which option the person wanted and whether it was actually available. Check back after the handoff."],
  "provider-rates":["Contracts and procurement","Compare the funded rate and actual capacity to deliver the authorized support. Check which providers can participate."],
  "data-evaluation":["Eliminate disparities","Keep the population that never entered the process visible. Check the denominator before interpreting differences."],
  implementation:["Learning and development","Practice the handoff with a realistic example, then check whether the next person received what they needed."],
  technology:["Communication and accessibility","Test the same task with assistive technology and a non-digital option. Compare completed tasks."],
  "budget-legislative":["Eliminate disparities","Trace one line of funding or statutory wording to a person who may lose an option. Test an alternative."],
  oversight:["Learning and development","Use a de-identified example to distinguish policy, program practice and a proposed improvement."],
  "review-results":["Eliminate disparities","Compare the intended benefit with actual starts, delays and unmet requests. Ask who was left out."],
  "contracts-grants":["Contracts and procurement","Check whether an application requirement screens out a qualified provider. Compare participation before and after the change."],
  workforce:["Hiring and retention","Compare who is recruited, who stays and who can get the support needed to succeed in the job."]
};
const normal=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
export const pathways=PROGRAMS.map((p,i)=>{
  const area=AREAS.find(a=>a.id===p.areaId)!;
  const work=operations.records.find(r=>r.id===crosswalk[p.id])!;
  const roles=p.id==="resettlement"?"Start with the Resettlement Programs Office. Communications and External Affairs is a related learning area.":(area.parent?"DHS → "+AREAS.find(a=>a.id===area.parent)!.title+" → ":"DHS → ")+area.title+".";
  const boundary=p.areaInferred?"This is a suggested learning connection. Confirm who has authority for the decision.":"Check program guidance for the person's circumstances and the responsible decision maker.";
  const options=[...new Set(p.decisionKinds)].map(t=>actions[t]).filter(Boolean);
  const aliases=[...new Set([normal(p.name),normal(p.id),...(PROGRAM_ALIASES[p.id]||[])])];
  return {...p,work,roles,boundary,options,aliases,slug:"pathway-"+p.id,index:i};
});
export function programQuestion(name:string){return "What decisions do staff make about "+name+"? Who is involved, and what evidence could show whether people receive the intended support?"}
export function reviewPoint(p:typeof pathways[number]){return "Agree on a review date with the people responsible. Use this related measure if it fits the decision. "+p.work.metric+" Ask the people affected what changed. If the barrier remains, identify who can revise the process and report the decision back."}
export function pathwayEvidence(question:string):RetrievedPassage[]{
 const q=" "+normal(question)+" ";
 const matched=pathways.map(p=>({p,n:Math.max(0,...p.aliases.filter(t=>t.length>=3&&q.includes(" "+t+" ")).map(t=>t.length))})).filter(x=>x.n>0).sort((a,b)=>b.n-a.n);
 if(!matched.length && /\b(what programs|which programs|programs in|services in|work of|responsibilities of)\b/.test(q)){
  const area=AREAS.find(a=>q.includes(" "+a.id+" ")||q.includes(" "+normal(a.title)+" "));
  if(area)for(const p of pathways.filter(p=>p.areaId===area.id).slice(0,2))matched.push({p,n:0});
 }
 return matched.slice(0,2).map(({p,n})=>{
  const pick=p.options.find(([goal])=>q.includes(normal(goal)))||p.options[0];
  const practical=/\b(what decisions|what can staff|how can staff|what should we|how should we|how can we|follow up|check the outcome)\b/.test(q);
  const content=[p.roles,p.description,p.boundary,"Related work — "+p.work.title+".","Decision for discussion. "+p.decisions.map(d=>/[.?!]$/.test(d)?d:d+".").join(" "),"Suggested equity connection. "+pick.join(". "),practical?reviewPoint(p):"",p.note&&!p.areaInferred?p.note:""].filter(Boolean).join(" ");
  return {slug:p.slug,title:p.name,heading:"Learning and service decisions · "+p.roles,content,kind:"program_guide",sourceUrl:p.sourceUrl,resourceId:"00000000-d5d4-4000-8000-"+String(p.index+1).padStart(12,"0"),passageId:-93000-p.index,parentTitle:null,collection:"Program decisions",tier:null,keywordRank:1,semanticRank:null,score:1,pinned:n>0&&(/\bindian elder desk\b/.test(q)||/\b(agency|division|responsible|administration|unit|programs|practi\w+|equity|decisions|who|staff|training|learn|handoff)\b/.test(q))};
 });
}
