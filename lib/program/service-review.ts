import {serviceSteps} from "./mnchoices";

// Each group represents one intake cohort at a common cutoff, never a join of unrelated reports.
export const milestones=["Request acknowledged","Initial assessment completed","Eligible with plan ready","Authorized with a provider confirmed","First service delivered"];
export const fields=["Reached","Waiting","Other outcome"];
export const exampleCounts=[
 [200,184,12,2,145,28,6,118,13,10,85,26,4,67,13,2],
 [300,285,10,4,259,16,9,216,18,22,183,25,5,169,7,6]
];
export const blankCounts=()=>[Array<string>(16).fill(""),Array<string>(16).fill("")];
export const practiceCounts=()=>exampleCounts.map(c=>c.map(String));
export type StageCounts={base:number;done:number;waiting:number;other:number;unknown:number};
export type Result={error:string;position:number;start:number;rows:StageCounts[]};
export function assessCounts(raw:string[]):Result{
 const error=(message:string,position:number):Result=>({error:message,position,start:0,rows:[]});
 const rows:StageCounts[]=[];
 const values=raw.map(x=>/^[0-9]{1,8}$/.test(x)?Number(x):NaN);
 let base=values[0];
 if(!(base>0))return error("Enter a positive whole number of requests, up to eight digits.",0);
 for(let i=0;i<serviceSteps.length;i++){
  const index=1+i*3;
  const [done,waiting,other]=values.slice(index,index+3);
  const invalid=[done,waiting,other].findIndex(n=>!Number.isSafeInteger(n));
  if(invalid>=0)return error("Step "+(i+1)+" · "+fields[invalid]+". Enter a whole number from 0 to 99,999,999. A blank does not mean zero.",index+invalid);
  if(done+waiting+other>base)return error("Step "+(i+1)+" has "+(done+waiting+other)+" outcomes but only "+base+" requests entered this step. Count each request once.",index);
  rows.push({base,done,waiting,other,unknown:base-done-waiting-other});
  base=done;
 }
 return {error:"",position:-1,start:values[0],rows};
}
export const ratio=(v:number,n:number)=>n?(100*v/n).toFixed(1)+"%":"No entries";
export const totalWaiting=(r:Result)=>r.rows.reduce((s,x)=>s+x.waiting,0);
export const totalUnknown=(r:Result)=>r.rows.reduce((s,x)=>s+x.unknown,0);
export const firstService=(r:Result)=>r.rows[r.rows.length-1].done;
export function firstServiceComparison(a:Result,b:Result){
 const gap=100*(firstService(a)/a.start-firstService(b)/b.start);
 const label=Math.abs(gap)<.05?"within 0.05 percentage points of":Math.abs(gap).toFixed(1)+" percentage points "+(gap>0?"above":"below");
 return "First service reached "+ratio(firstService(a),a.start)+" of all requests in the first group, "+label+" the second group ("+ratio(firstService(b),b.start)+").";
}
export function difference(a:StageCounts,b:StageCounts){
 if(!a.base||!b.base)return "No comparison";
 const points=100*(a.waiting/a.base-b.waiting/b.base);
 return Math.abs(points)<.05?"Within 0.05 points":Math.abs(points).toFixed(1)+" points "+(points>0?"higher":"lower");
}
export const namesFor=(sample:boolean)=>sample?["Interpreter requested","Interpreter declined"]:["Group A","Group B"];
export function reviewNotes(results:Result[],sample:boolean,index:number){
 if(!results.length||results.some(r=>r.error))return "";
 const step=serviceSteps[index],names=namesFor(sample);
 return ["MnCHOICES · From request to service",sample?"Fictional example for practice. No DHS counts.":"Local working notes from entered aggregate counts. Record the program, request window, cutoff and approved group definitions before sharing.",
 "The counts describe one pathway. Waiting includes only confirmed open requests. Other outcomes may include an informed choice or a referral elsewhere. Unknown means the remaining status needs verification.",
 ...results.flatMap((r,j)=>["",names[j]+" · "+r.start+" requests",...r.rows.map((x,i)=>milestones[i]+" — "+x.base+" entered, "+x.done+" reached, "+x.waiting+" waiting ("+ratio(x.waiting,x.base)+"), "+x.other+" other, "+x.unknown+" unknown."),
 "First service delivered for "+ratio(r.rows[4].done,r.start)+" of the original requests. "+totalWaiting(r)+" confirmed waiting, "+totalUnknown(r)+" unknown across the pathway."]),
 "",...(results.length===2?[firstServiceComparison(results[0],results[1]),"Waiting share in the first group compared with the second at "+step.name+" — "+difference(results[0].rows[index],results[1].rows[index])+". Differences describe these groups only. Check missing outcomes and speak with affected people before naming a cause."]:[]),
 "Follow-up · "+step.name,step.lead+" — "+step.action,"Ask the person — "+step.voice,step.measure,
 "Agree on an owner and review date. Recheck with the same observation window and report back in the requested language and format. Follow urgent safety procedures right away.",
 "Source · "+step.reference,step.source].join("\n");
}

