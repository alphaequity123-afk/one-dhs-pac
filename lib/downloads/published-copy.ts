import type { ResourceDocument, DocumentBlock } from './model';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {evidence} from '../program/evidence';

type Row=[string,string];
type Course={id:string;title:string;scene:string;who:string;line:string;file:string;short:string;harm:string;act:string;better:string;more:string;weak:string;test:string;why:string;product:string;owner:string;example:string;check:string;source:string;url:string;audio:{cues:{t:string}[]}[]};
function jsonFile(file:string,prefix:string){
 const data=readFileSync(join(process.cwd(),'public',file),'utf8');
 const start=data.indexOf(prefix);
 if(start<0)throw Error("Missing course data");
 return JSON.parse(data.slice(start+prefix.length).trim().replace(/;$/,''));
}
function prose(node:unknown):string[]{
 if(typeof node==='string')return node.trim()?[node]:[];
 if(Array.isArray(node))return node.flatMap(prose);
 if(!node||typeof node!=='object')return [];
 return Object.entries(node).filter(([k])=>!['id','src','image','photo','kind','href','character','cast','focus','base','icon','type','correct','audio','key','role'].includes(k)).flatMap(([,v])=>prose(v));
}
export function publishedCopy(path:string,origin:string,unit:string):ResourceDocument|null{
 const url=new URL(path,origin);
 const doc=(title:string,rows:Row[],sources:ResourceDocument['sources']=[]):ResourceDocument=>({
  title,kicker:unit,footer:unit,subject:title,attribution:unit,meta:[{label:'Open online',value:url.href}],
  sections:rows.filter(([,text])=>text.trim()).map(([heading,body])=>({heading,blocks:body.split(/\n+/).filter(Boolean).map((text):DocumentBlock=>({kind:'paragraph',runs:[{text}]}))})),sources});
 if(url.pathname==='/disability-courses/index.html'){
 const courses=jsonFile('disability-courses/data.js','courses=') as Course[];
 const id=url.searchParams.get('course');
 if(!id)return doc("Disability in practice",courses.map(c=>[c.title,c.scene+'\n'+c.product]));
 const c=courses.find(x=>x.id===id);if(!c)return null;
 return doc(c.title,[['The situation',c.scene], [c.who,c.line],['What the record says',c.file],['First decision',[c.short,c.harm,c.act,c.better].join('\n')],['New information',c.more],['Second decision',[c.weak,c.test,c.why].join('\n')],['Take it to work',[c.product,c.owner,c.example,c.check].join('\n')],['Narration',c.audio.map(t=>t.cues.map(r=>r.t).join(' ')).join('\n')]], [{title:c.source,href:c.url}]);
 }
 if(url.pathname==='/work/equity-data'&&url.searchParams.get('source')){
 const r=evidence.find(x=>x.id===url.searchParams.get('source'));if(!r)return null;
 return doc(r.title,[['Published by',r.publisher],['What this measures',r.metric],['How to use it',r.use],['What to keep in mind',r.limit],['Related programs',r.programs.map(p=>p.replaceAll('-',' ')).join(', ')]],[{title:r.title,href:r.url}]);
 }
 if(url.pathname==='/learn/equity-toolkit'||url.pathname==='/equity-toolkit-player/index.html'){
 const kit=jsonFile('equity-toolkit-player/course-data.js','window.COURSE =') as {title:string;lessons:{title:string;blocks:unknown[];narration?:{transcript:string};clips?:{transcript:string}[]}[];full:{stages:{title:string;description:string;questions:unknown[]}[]}};
 const match=/^#(analysis|lesson)-(\d+)$/.exec(url.hash);
 const list:Row[]=kit.lessons.map(l=>[l.title,prose(l.blocks).join('\n')+'\n'+(l.narration?.transcript??l.clips?.map(c=>c.transcript).join('\n')??'')]);
 const stages:Row[]=kit.full.stages.map(s=>[s.title,s.description+'\n'+prose(s.questions).join('\n')]);
 if(match){const row=(match[1]==='lesson'?list:stages)[Number(match[2])-1];return row?doc(row[0],[[kit.title,row[1]]]):null}
 return doc(kit.title,[...list,...stages]);
 }
 return null;
}
