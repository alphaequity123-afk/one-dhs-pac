import 'server-only';
import {sql} from '../db';
import {undated} from '../source-dates';
import {repairedSourceUrl} from '../kb/external-link-repairs';
import {topicById} from './catalog';
import cultural from '../../data/media/cultural-humility.json';
import safety from '../../data/media/psychological-safety.json';
import assertive from '../../data/media/assertive-communication.json';
export const mediaCourses=[cultural,safety,assertive].filter(m=>m.parts.some(p=>p.ready&&p.video&&p.audio&&p.captions&&p.transcript)).map(m=>m.course);
export type TopicResource={slug:string;title:string;summary:string;kind:string;source_url:string|null;legacy_id:string|null;legacy_href:string|null;media_available?:boolean;href?:string};
export async function topicResources(id:string,format:string,page:number){
 const topic=topicById(id);if(!topic)return {resources:[],total:0,page:1,pages:1};
 const db=sql();const mediaIdentities=mediaCourses.map(course=>`training:${course}:%`);const extra=id==='what-an-inclusive-team-culture-is'?['workplace-water-reflection']:[];
 const predicate=db`r.status='published' and r.parent_id is null and (r.topic_id=${id} or r.slug=any(${extra}::text[]) or exists (select 1 from resource_catalog_classification classification where classification.resource_id=r.id and ${id}=any(classification.topic_tags)))
 and (r.title !~* 'Water We Swim In' or r.slug='workplace-water-reflection')
 and (${format}='all' or (${format}='courses' and r.kind in ('course','curriculum','learning_lesson'))
 or (${format}='practice' and r.kind in ('reflection','job_aid','practice_note','public_practice','tool','checklist'))
 or (${format}='reading' and r.kind not in ('course','curriculum','learning_lesson','reflection','job_aid','practice_note','public_practice','tool','checklist'))
 or (${format}='media' and (r.slug=any(${mediaCourses}::text[]) or r.legacy_id like any(${mediaIdentities}::text[]))))`;
 const [count]=await db<{n:number}[]>`select count(*)::int as n from resources r where ${predicate}`;
 const pages=Math.max(1,Math.ceil(count.n/12)),current=Math.min(Math.max(1,page),pages);
 const resources=await db<TopicResource[]>`select r.slug,r.title,r.summary,r.kind,r.source_url,r.legacy_id,r.legacy_href from resources r where ${predicate}
 order by case when r.slug='workplace-water-reflection' then 0 when r.priority='starting_point' then 1 else 2 end,r.title,r.slug limit 12 offset ${(current-1)*12}`;
 return {resources:resources.map(r=>({...undated(r),source_url:repairedSourceUrl(r.source_url),media_available:mediaCourses.includes(r.slug)||mediaCourses.some(course=>r.legacy_id?.startsWith(`training:${course}:`)),href:r.legacy_id?.startsWith("training:")&&r.legacy_href?.startsWith("/trainings/")?r.legacy_href:`/r/${r.slug}`})),total:count.n,page:current,pages};
}
