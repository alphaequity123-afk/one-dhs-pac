import {pathways} from "@/lib/ask/pathways";
import {decisions,decisionUrl} from "@/lib/program/action";
import {byId,offices,officeUrl} from "@/lib/program/agency";
import {Finder} from "./finder";
import s from "./finder.module.css";
import {AREAS} from "@/lib/workforce/areas";
function office(id:string){
 const r=byId.get(id)!;
 const u=offices[r.unit];
 return {area:u.admin,tags:[...r.aliases,u.unit,u.lead,r.unit==="ds"||r.unit==="dw"?"DSD":"",u.admin.startsWith("Aging")?"ADSA":""].join(" ")};
}
export function WorkFinder({compact=false,start}:{compact?:boolean;start?:{q?:string;group?:string;show?:string}}){
 const situations=decisions.map(d=>{
 const {area,tags}=office(d.program);
 return {title:d.title,area,group:AREAS.find(a=>a.id===d.programInfo.areaId)!.title,measure:d.measure,questions:[d.doNow,d.output],related:d.programInfo.work.title,href:decisionUrl(d.id),detail:d.programInfo.name+" · "+d.goalTitle,tags:[tags,...d.terms,d.evidence,d.follow,d.id==="start"?"delayed start approved delay no worker":"",d.id==="renewal"?"renewal closed response":""].join(" ")}
 });
 const programs=pathways.map(p=>{
 const {area,tags}=office(p.id);
 return {title:p.name,area,group:AREAS.find(a=>a.id===p.areaId)!.title,measure:p.work.metric,questions:p.decisions,related:p.work.title,href:"/dsd-operations?program="+p.id+"#program",office:officeUrl(p.id),detail:p.description,tags:[tags,...p.options.flat(),p.roles,p.boundary].join(" ")}
 }).sort((a,b)=>a.title.localeCompare(b.title,"en-US"));
 return <div className={compact?s.compact:""}><Finder start={start} groups={AREAS.map(a=>a.title)} compact={compact} situations={situations} programs={programs}/></div>
}
