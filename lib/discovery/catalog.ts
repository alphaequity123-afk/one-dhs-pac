import projectPractice from "../workplace/project-practice.json";
import data from '../../data/discovery/topics.json';
export type GlossaryTerm={term:string;definition:string;example:string;distinction:string;aliases:string[];source_slug:string};
export type Topic={id:string;label:string;introduction:string;aliases:string[];outcome:string;terms:GlossaryTerm[];sources:Array<{slug:string;title:string;href:string}>};
export const topics=(data as Topic[]).map(topic => ({ ...topic, sources: [...topic.sources,
 ...projectPractice.tools.filter(tool => tool.topic_ids.includes(topic.id)).map(tool => ({ slug: `workplace-project-${tool.id}`, title: tool.title, href: `/one-dsd/workplace/project-practice#${tool.id}` }))
]})).sort((a,b)=>a.label.localeCompare(b.label));
export const termId=(term:string)=>term.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export const glossary=Array.from(new Map(topics.flatMap(topic=>topic.terms.map(term=>[termId(term.term),{...term,id:termId(term.term),topicId:topic.id,topicLabel:topic.label,source:topic.sources.find(s=>s.slug===term.source_slug)!}] as const))).values()).sort((a,b)=>a.term.localeCompare(b.term));
export const topicById=(id:string)=>topics.find(t=>t.id===id);
export const SUBJECTS:Record<string,string>={'shared-understanding':'Equity foundations','disability-inclusion':'Disability and access','intercultural':'Culture and communication','team-culture':'Workplace and relationships','language-access':'Language access','leading-change':'Leadership and change','partnership':'Community and partnerships','policy-data':'Policy, data and decisions','workforce':'Recruitment, retention and employee experience'};
export function discoveryMatches(query:string,texts:string[]){const q=query.trim().toLocaleLowerCase();return !q||texts.some(t=>t.toLocaleLowerCase().includes(q));}
/** Controlled aliases enrich keyword retrieval; meanings remain distinct in the glossary. */
export function discoverySearchText(question:string){
 const clean=(value:string)=>' '+value.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()+' ';
 const q=clean(question);const matches=glossary.filter(t=>t.aliases.some(a=>a.length>1&&q.includes(clean(a)))).slice(0,2);
 return matches.length?question+' '+matches.map(t=>t.term).join(' '):question;
}
