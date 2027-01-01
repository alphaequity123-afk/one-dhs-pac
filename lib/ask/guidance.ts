import { passage } from "../program/agency";
import { guidance } from "./guidance-data";

// Match the situation as well as the subject. Do not override explicit resource, program or legal lookups.
export function practiceMatches(question:string) {
 const s=question.normalize("NFKC").toLowerCase().replace(/[’']/g,"").replace(/[^a-z0-9]+/g," ").trim();
 if(/\b(?:statute|appeal deadline|eligibility|eligib(le|ility)|legal advice|dollar|penalty|eligibility rules|who qualifies|court order|case number)\b/.test(s))return [];
 return guidance.flatMap(([key,title,href,body,needs,exclude],i)=>{
   if(exclude?.test(s)||!needs.every(re=>re.test(s)))return [];
   return [passage(91000+i,"agency-practice-"+key,title,"Staff practice",body,href)];
 });
}
