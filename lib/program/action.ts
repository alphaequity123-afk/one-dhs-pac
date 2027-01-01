import { chosenWork, guidedWork } from "./agency";
import { JOB_FAMILIES } from "@/lib/workforce/matrix";
import items from "@/data/program/decisions.json";
import goals from "@/data/equity-toolkit/equity-goals.json";
import { pathways, programQuestion, pathwayEvidence } from "@/lib/ask/pathways";
import type { RetrievedPassage } from "@/lib/ask/retrieve";

export const roleActions: Record<string,string>={
 executive:"Decide who can change the contested rule or allocation. Ask for the effect on people before signing off.",
 managers:"Name a person to resolve the handoff. Set a date to compare outcomes and make an escalation route available.",
 supervisors:"Walk through one unresolved example with staff. Check whether the barrier is authority, capacity or a step that no one owns.",
 "policy-program":"Mark the exact clause or procedural step. Identify its authority and compare the current wording with one workable alternative.",
 "licensing-integrity":"Keep the safeguard in view. Document the evidence needed to apply it consistently and the plan for service continuity.",
 "eligibility-public":"Check what the person was told, their preferred way to respond and who can resolve the barrier within the time available.",
 "data-research":"Define the population before counting successes. Keep unknowns visible and check whether the pattern changes across service areas.",
 "finance-contracts":"Price the current approach and an alternative. Identify who pays up front and who is unable to participate under each.",
 "enterprise-services":"Check whether the process gives people a usable option on every shift and in every location. Route unresolved barriers to the policy owner.",
 "admin-support":"Confirm the next contact and accessible format. Identify who will check that the person received and understood the response.",
 "technology-partners":"Test the task from start to finish with an alternate input method. Record the first point at which someone cannot continue."
};
export const decisions=items.map((r,i)=>({...r,goalTitle:goals.goals[r.goal-1].title,programInfo:pathways.find(p=>p.id===r.program)!,index:i}));
export function decisionUrl(id:string){return "/program/model?decision="+id+"#decision-use"}
const words=(s:string)=>" "+s.toLowerCase().replace(/[^a-z0-9]+/g," ").trim()+" ";
export function decisionMatch(question:string){
 const q=words(question);
 if(/\b(tribal|tribe|treaty|sovereignty|government to government|legal opinion|official requirement|disciplin(?:e|ary)|emergency|suicide)\b/.test(q))return;
 const exact=decisions.find(r=>q.includes(words(r.title)));
 if(exact)return exact;
 const action=/\b(we|our|my team|what should|how can|how do|what can|leadership|next step|what do|propose|how would|how to|what needs|why did|what could|measure|still waiting|what changed)\b/.test(q);
 if(!action&&!/\b(never|still|cannot|hasn t|not started|only|missing|unable|failed|left out|no one|losing|delay|no provider)\b/.test(q))return;
 if(/\b(approved|authorized|authorised|authorization|waiver|services|support)\b/.test(q)&&/\b(no provider|no staff|never began|no one|hasn t started|not started|still waiting|no services|can t find|unfilled|never started|cannot find|no worker|waiting for staff|unable to find|hasn t begun|didn t start|no support|weeks without)\b/.test(q))return decisions[0];
 const ranked=decisions.map(d=>({d,score:d.terms.filter(t=>q.includes(words(t))).reduce((sum,t)=>sum+(t.includes(" ")?2:1),0)})).sort((a,b)=>b.score-a.score);
 const first=ranked[0];
 if(first.score<2||first.score===ranked[1].score)return;
 return first.d;
}
export const decisionGuidance="When the question concerns a work decision, use the program logic model in the supplied evidence. Address the immediate problem first. Distinguish verified responsibility from suggested practice. Identify the assumption to test with the affected person, a concrete next action or work product, who can resolve a repeated barrier, and how to find out what changed for whom. Separate an activity count from the person's outcome. Never infer authority, facts about a person, or a policy deadline. Avoid a lesson, formula or checklist for a simple fact request.";
export function decisionEvidence(question:string,family?:string|null):RetrievedPassage[]{
 const d=decisionMatch(question);
 if(!d)return [];
 const statedRole=JOB_FAMILIES.find(f=>words(question).includes(words("I work in "+f.title)));
 const chosen=statedRole?.id||family;
 const role=chosen&&Object.hasOwn(roleActions,chosen)?roleActions[chosen]:"";
 const text=[d.doNow,role,d.evidence,d.owner,"A useful record — "+d.output,"Check the result — "+d.measure,d.follow,"Related work — "+d.programInfo.name+". "+d.programInfo.roles+" "+d.programInfo.boundary].filter(Boolean).join("\n\n");
 return [{slug:"decision-use-"+d.id,passageId:-97000-d.index,resourceId:"00000000-d5d6-4000-8000-"+String(d.index+1).padStart(12,"0"),heading:"Application of the program logic model · "+d.goalTitle,title:d.title,content:text,kind:"program_guide",collection:"Decisions at work",tier:null,parentTitle:null,sourceUrl:null,score:1,keywordRank:1,semanticRank:null,pinned:true}];
}

export function decisionQuestion(title:string,roleTitle?:string){
 return title+" "+(roleTitle?"I work in "+roleTitle+". ":"")+"What can staff act on now, what needs a leadership decision and how can someone confirm what changed?";
}
// Keep an unedited handoff with the program the person chose. Edited questions use regular retrieval.
export function workRequest(question:string,family?:string|null){
 const raw=question.trim();
 const item=chosenWork(raw);
 if(item){const id=item.role?.id||family;const advice=id&&Object.hasOwn(roleActions,id)?roleActions[id]:"";return {program:item.q.p,primary:[guidedWork(item.q,advice)]}}
 const program=pathways.find(p=>raw===programQuestion(p.name));
 if(program)return {program,primary:pathwayEvidence(raw).filter(x=>x.slug===program.slug)};
 const d=decisions.find(item=>raw.startsWith(item.title)&&(raw===decisionQuestion(item.title)||JOB_FAMILIES.some(f=>raw===decisionQuestion(item.title,f.title))));
 if(d)return {program:d.programInfo,primary:decisionEvidence(raw,family)};
}
