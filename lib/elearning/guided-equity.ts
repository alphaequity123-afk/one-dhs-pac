import { procurementTopics } from "./procurement-review";
import { unitId } from "../unit";
import { EQUITY_IN_PRACTICE_COURSE as original } from "./equity-in-practice";
import type { Course, Topic } from "./types";

function guide(t: Topic): Topic {
  if (t.kind === "choice") return {kind:"text",title:t.title,paragraphs:[...t.situation,t.right.body]};
  if (t.kind === "truefalse") return {kind:"text",title:t.title==="Policy check 1"?"Where the policy applies":t.title==="Policy check 2"?"When analysis can influence a decision":"Why this matters",paragraphs:[t.right.body]};
  if (t.kind === "text" && t.title==="Your five-minute action") return {...t,title:"Putting the goal into practice"};
  return t;
}

export const EQUITY_IN_PRACTICE_COURSE: Course = unitId()!=="dsd" ? original : {
  ...original,
  putToUse:"Explore the foundation or go directly to a goal that matters in your work.",
  practice:["Follow a service access example from the first sign of a gap to possible changes.","Consider how a change would affect people receiving support and how to learn from their experience."],
  modules:original.modules.map(m=>m.id==="contracts-and-procurement" ? {...m,summary:"Explore who can compete for a public contract and whether the service works for people with disabilities.",objectives:["Distinguish disability ownership, service experience and demonstrated accessibility.","Identify barriers to learning about and submitting a bid.","Compare supplier participation and service outcomes with procurement partners."],topics:procurementTopics} : {...m,topics:m.topics.map(guide)}),
  note:"You can revisit any example at your own pace."
};
