import {tasks,steps,type Step} from "./catalog";
import type {Fields} from "./templates";

export type RecordOfWork = {
  task:string; stage:Step; leader:boolean; at:number; plan:Fields; fields:Fields;
  follow:Fields; example:boolean; revision?:string;
};
export const emptyRecord=(task:string,stage:Step,leader:boolean):RecordOfWork=>({
  task,stage,leader,at:0,plan:{},fields:{},follow:{},example:false
});
export function restore(raw:string,task:string,known:string[]){
  const v=JSON.parse(raw);
  if(!v||v.task!==task||!Object.hasOwn(tasks,v.task)||!Object.hasOwn(steps,v.stage)||typeof v.leader!=="boolean")throw Error();
  const filtered=(data:unknown,keys:string[])=>{
    if(!data||Array.isArray(data)||typeof data!=="object")throw Error();
    return Object.fromEntries(Object.entries(data).filter(([key,value])=>keys.includes(key)&&typeof value==="string"&&value.length<=5000)) as Fields;
  };
  return {...emptyRecord(task,v.stage,v.leader),fields:filtered(v.fields,known),plan:filtered(v.plan,["barrier","voices","change","authority"]),
    follow:filtered(v.follow,["owner","date","measure","people","process","report"]),
    example:v.example===true,revision:typeof v.revision==="string"?v.revision.slice(0,32000):undefined};
}
export function calendar(date:string,task:string,origin:string){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Object.hasOwn(tasks,task))throw Error();
  const end=new Date(date+"T00:00:00Z");
  if(end.toISOString().slice(0,10)!==date)throw Error();
  end.setUTCDate(end.getUTCDate()+1);
  const stamp=new Date().toISOString().replace(/[-:]/g,"").slice(0,15)+"Z";
  const day=date.replaceAll("-","");
  // The file has no attendee, private notes, question or work product.
  return ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//One DSD//Follow up//EN","BEGIN:VEVENT",
    "UID:dsd-"+task+"-"+day+"@"+new URL(origin).hostname,"DTSTAMP:"+stamp,
    "DTSTART;VALUE=DATE:"+day,"DTEND;VALUE=DATE:"+end.toISOString().slice(0,10).replaceAll("-",""),
    "SUMMARY:Review a One DSD decision","CLASS:PRIVATE","TRANSP:TRANSPARENT",
    "DESCRIPTION:Check the effect on people and the change in practice.",
    "URL:"+origin+"/pathways/"+task+"/review","END:VEVENT","END:VCALENDAR",""
  ].map(line=>line.replace(/(.{72})(?=.)/g,"$1\r\n ")).join("\r\n");
}
export function packet(work:RecordOfWork,draft:string){
  const {task,plan,follow,example}=work;
  return ["One DSD · "+tasks[task].title,example?"Fictional example · for practice only":"Working notes · for review",
    work.leader?"Leadership perspective":"Staff perspective",
    "Decision plan", "Barrier or opportunity",plan.barrier,"People to involve",plan.voices,"Options and evidence",plan.change,"Decision authority",plan.authority,
    "Working draft",draft, "Follow-up", "Responsible role",follow.owner,"Review date",follow.date,
    "Evidence to check",follow.measure,"What changed for people?",follow.people,"What changed in the process?",follow.process,
    "How to report back",follow.report].map(s=>s?.trim()||"[Open question]").join("\n\n");
}
