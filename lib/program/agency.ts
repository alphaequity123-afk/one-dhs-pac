import book from "@/data/program/office-map.json";
import { pathways } from "@/lib/ask/pathways";
import type { RetrievedPassage } from "@/lib/ask/retrieve";
import { JOB_FAMILIES } from "@/lib/workforce/matrix";
import operations from "@/data/olmstead/operations.json";

type Value<T> = T[keyof T];
type Unit=Value<typeof book.units>;
type Method=Value<typeof book.tasks>;
type Example=Value<typeof book.scenarios>;
export const agency=book.records;
export const offices:Record<string,Unit>=book.units;
export const methods:Record<string,Method>=book.tasks;
export const examples:Record<string,Example>=book.scenarios;
export const posts=book.roles;
export const handoffs=book.transfers;
export const byId=new Map(agency.map(x=>[x.id,x]));
const programById=new Map(pathways.map(p=>[p.id,p]));
export const officeUrl=(id:string)=>"/dsd-operations?item="+id+"#office";
export const workUrl=(program:string,i:number,role?:string)=>"/dsd-operations?program="+program+"&focus="+(i+1)+(role?"&role="+role:"")+"#program-work";
const norm=(s:string)=>s.toLowerCase().replace(/[’']/g,"").replace(/[^a-z0-9]+/g," ").trim();
const words=(s:string)=>" "+norm(s)+" ";
const skip=new Set("a an the i as from and or which what when could how my me help please tell is are in it at to for of we with this on do can staff does our has where should about who responsible show learn department human services dhs program programs runs oversees leads heads manages coordinates administers start started since began years long positions position lead name role office did related history roles funding services".split(" "));
const names=agency.map((r,i)=>{
 const unit=offices[r.unit],p=programById.get(r.id);
 const aliases=[r.name,...r.aliases,r.name.replace(/\s*\(.+?\)/g,"")].map(norm).filter(x=>x.length>2);
 const org=words([unit.admin,unit.unit,unit.exec,unit.lead,unit.support,...r.roles.map(n=>posts[n].title),r.unit==="ds"||r.unit==="dw"?"dsd":"",unit.admin.startsWith("Aging")?"adsa":""].join(" "));
 return {r,i,org,aliases,headline:words(aliases.join(" ")),body:words([r.purpose,r.state,unit.scope,unit.guard,...(p?.decisions||[]),...r.related.map(t=>byId.get(t)?.name)].join(" "))};
});
function rank(q:string,browse=false){
 const query=words(q),key=norm(q);
 if(key.length<2)return [];
 const tokens=key.split(" ").filter(t=>t.length>1&&!skip.has(t));
 const pool=names.map(z=>{
   let score=z.aliases[0]===key?10000:z.aliases.includes(key)?9000:0;
   if(!score)for(const a of z.aliases)if(a.length>=3&&query.includes(" "+a+" ")&&(!skip.has(a)||a.includes(" ")))score=Math.max(score,500+a.length);
   if(!score&&z.org.includes(query))score=350;
   if(!score&&tokens.length&&tokens.every(t=>z.headline.includes(" "+t+" ")))score=260;
   if(!score&&tokens.length&&tokens.every(t=>z.org.includes(" "+t+" ")))score=230;
   if(!score&&(browse||tokens.length>=2)&&tokens.length&&tokens.every(t=>[z.body,z.headline,z.org].some(s=>s.includes(" "+t))))score=90;
   return {z,score};
 }).filter(e=>e.score>0).sort((a,b)=>b.score-a.score||a.z.i-b.z.i);
 return pool;
}
export function browseAgency(term:string){
 return term?rank(term,true).map(x=>x.z.r):agency;
}
export function officeText(r:typeof agency[number]){
 const u=offices[r.unit],h=r.history;
 const time=h?(h.kind==="Started"?"Start year "+h.year+". ":h.kind+" in "+h.year+". ")+h.note:"The original start date is unconfirmed.";
 const fiscal=r.roles.map(n=>posts[n].title+" ("+posts[n].evidence+")").join(", ");
 return [r.purpose,"Start with "+u.admin+" · "+u.unit+".","Leadership contact to verify — "+u.lead+". "+u.scope+".",fiscal?"Related fiscal or grant work — "+fiscal+".":"","Confirm the current assignment and delegated authority before acting. "+u.guard,time,"Related work includes "+r.related.map(t=>byId.get(t)?.name).join(" and ")+".",r.state==="Documented scope"?"":r.state+"."].filter(Boolean).join(" ");
}
export function passage(i:number,slug:string,title:string,heading:string,content:string,sourceUrl:string,pinned=true):RetrievedPassage {
 return {slug,title,heading,content,sourceUrl,pinned,passageId:-230000-i,resourceId:"00000000-d5d7-4000-8000-"+String(i+1).padStart(12,"0"),kind:"program_guide",tier:null,collection:"DHS programs and responsibilities",parentTitle:null,score:pinned?1:.55,keywordRank:1,semanticRank:null};
}
export function agencyEvidence(q:string):RetrievedPassage[]{
 const key=words(q);
 const old=handoffs.flatMap((t,i)=>{
   const aliases=[["mfip","diversionary work program","minnesota family investment program"],["snap","food assistance"],["parent aware","child care assistance"],["child support"],["northstar care","child protection","indian child welfare"],["child care licensing"],["direct care and treatment","minnesota sex offender program"],["housing stabilization services"],["hcbs innovation pool"]][i];
   return key===words(t.name)||aliases.some(a=>key.includes(words(a)))?[passage(800+i,"agency-moved-"+i,t.name,"Agency responsibilities",t.movedTo+". "+(t.note||"Confirm current responsibility with the receiving agency."),t.sourceUrl)]:[];
 });
 if(old.length)return old;
 const jobs=posts.flatMap((p,i)=>key.includes(words(p.title))||key.trim()==="program analyst"&&/analyst|specialist/i.test(p.title)?[passage(900+i,"agency-role-"+i,p.title,p.scope,p.scope+". "+p.tasks+" "+p.evidence+". Confirm current program placement with the unit.",p.url)]:[]);
 const ranked=rank(q);
 const top=ranked[0]?.score||0;
 const results=ranked.filter(x=>x.score===top||x.score>=500&&top<9000).slice(0,3).map(({z,score})=>passage(z.i,"agency-entry-"+z.r.id,z.r.name,offices[z.r.unit].unit,officeText(z.r),z.r.refs[0],score>=230));
 return (top>=500?[...results,...jobs]:[...jobs,...results]).slice(0,4);
}
export const practice=pathways.flatMap(p=>p.decisions.map((question,i)=>{
 const example=examples[p.id],method=methods[example.tasks[i]];
 const evidence=operations.records.find(a=>a.id===example.work)!;
 return {p,question,i,example,method,evidence};
}));
type Question=typeof practice[number];
export function draft(q:Question,title?:string){
 return q.p.name+". "+q.question.replace(/[.?!]+$/,"")+". "+(title?"I work in "+title+". ":"")+"What can I do now, who can act and what should I check afterward?";
}
const starts=practice.map(q=>q.p.name+". "+q.question.replace(/[.?!]+$/,"")+". ");
export function chosenWork(raw:string){
 const i=starts.findIndex(s=>raw.startsWith(s));
 if(i<0)return;
 const q=practice[i],role=JOB_FAMILIES.find(f=>raw===draft(q,f.title));
 if(!role&&raw!==draft(q))return;
 return {q,role};
}
export function guidedWork(q:Question,role:string){
 const {p,question,i,example,method,evidence}=q;
 const entry=byId.get(p.id)!;
 const content=["Decision to examine — "+question+".","Practice example — "+example.story,example.action,role,method.name+" — "+method.prompt,"Suggested work product — "+method.product+".",method.escalate,"Follow up — "+example.measure+" Agree on a review date and report back to the people affected.","Office to check — "+offices[entry.unit].unit+". Confirm who can authorize a change.", "Evidence to review — "+evidence.title+"."].filter(Boolean).join("\n\n");
 return passage(1000+practice.indexOf(q),"program-work-"+p.id+"--"+(i+1),p.name,method.name,content,evidence.refs[0].url);
}
export function questionEvidence(raw:string,role:string){
 const key=norm(raw);
 const q=practice.find(t=>norm(t.question)===key);
 return q?[guidedWork(q,role)]:[];
}
