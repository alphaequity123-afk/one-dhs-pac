import type {RetrievedPassage} from "@/lib/ask/retrieve";
import {passage} from "./agency";
import {serviceSteps,serviceTopic,completionText,completionUrl,serviceLimit,reviewText,timingText,timelines,heard,heardText} from "./mnchoices";

export function serviceEvidence(raw:string):RetrievedPassage[]{
 const topic=serviceTopic(raw);
 if(!topic)return [];
 const result=(i:number,title:string,heading:string,content:string,url:string)=>passage(3600+i,"agency-mnchoices-"+topic,"MnCHOICES · "+title,heading,content,url);
 if(topic==="completion")return [result(5,"Assessment completion dashboard","County and Tribal Nation timing",completionText+" "+serviceLimit,completionUrl)];
 if(topic==="interviews")return [result(6,"HEARD II community interviews","Experiences getting HCBS",heardText+" The study included 38 staff across 13 lead agencies and ten individual interviews.",heard+"#page=5")];
 if(topic==="compare")return [result(7,"From request to service","Compare waiting and service starts",reviewText+" Use approved group totals. "+serviceLimit,completionUrl)];
 const i=serviceSteps.findIndex(s=>s.id===topic);
 if(i<0)return [];
 const s=serviceSteps[i];
 const timing=topic==="assessment"&&/timeline|working days|business days|how long|due date|deadline|timely|overdue/.test(raw);
 return [result(i,s.name,s.title,[timing?timingText:"",s.inspect,s.lead+" — "+s.action,s.measure].filter(Boolean).join(" "),timing?timelines:s.source)];
}

