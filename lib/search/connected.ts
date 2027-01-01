import {staffDestination} from "./staff-destinations";
import {practiceMatches} from "../ask/guidance";
import { decisions,decisionUrl } from "@/lib/program/action";
import { pathways } from "@/lib/ask/pathways";
import {metricEvidence} from "@/lib/program/evidence";
import { agencyEvidence, agency, officeUrl } from "@/lib/program/agency";
import { canonicalHref } from "@/lib/ask/canonical-sources";
import {fieldEvidence,selectedActivity} from "@/lib/ask/staff-index";
const convert=(x:{slug:string,title:string,content:string})=>({id:x.slug,href:canonicalHref(x.slug),title:x.title,excerpt:x.content.slice(0,240)});
type Result={id:string;href:string;title:string;excerpt:string};
const normalized=(q:string)=>q.toLowerCase().replace(/[’']/g,"").replace(/[^a-z0-9]+/g," ").trim();
export function quickWork(q:string):Result[]{
 const key=normalized(q);
 if(key.length<2)return [];
 const target=staffDestination(q);
 if(target)return [{id:target.href,title:target.title,href:target.href,excerpt:target.excerpt}];
 const exactOffice=agency.find(item=>normalized(item.name)===key&&!pathways.some(program=>normalized(program.name)===key));
 if(exactOffice)return [{id:"agency-"+exactOffice.id,href:officeUrl(exactOffice.id),title:exactOffice.name,excerpt:"View the program purpose, related work and sources."}];
 const guides=practiceMatches(q);
 if(guides.length===1)return guides.map(convert);
 const match=(title:string)=>normalized(title)===key||key.length>=4&&normalized(title).includes(key);
 const cases=decisions.filter(x=>match(x.title)||x.terms.some(t=>normalized(t)===key)).sort((a,b)=>Number(normalized(b.title)===key)-Number(normalized(a.title)===key));
 const programs=pathways.filter(x=>match(x.name)||x.aliases.includes(key)).sort((a,b)=>Number(normalized(b.name)===key)-Number(normalized(a.name)===key));
 const primary=selectedActivity(q);
 const direct=primary.length?primary:fieldEvidence(q).filter(x=>x.pinned);
 const results=[...primary.map(convert),...metricEvidence(q).map(x=>({id:x.slug,href:canonicalHref(x.slug),title:x.title,excerpt:x.content.slice(0,240)})),...programs.map(p=>({id:p.slug,href:canonicalHref(p.slug),title:p.name,excerpt:p.description})),...cases.map(d=>({id:"decision-use-"+d.id,href:decisionUrl(d.id),title:d.title,excerpt:d.doNow})),...agencyEvidence(q).filter(x=>x.pinned).map(x=>({id:x.slug,href:canonicalHref(x.slug),title:x.title,excerpt:x.content.slice(0,240)})),...direct.map(convert)];
 const used=new Set<string>();return results.filter(v=>!used.has(v.href)&&used.add(v.href)).slice(0,8);
}
